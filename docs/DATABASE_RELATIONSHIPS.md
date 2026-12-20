# CLEANHOME 2.0 — DATABASE RELATIONSHIPS & INDEX STRATEGY

## 1. Nguyên tắc Quan hệ Nội bộ vs Quan hệ Xuyên Service

Hệ thống phân tách rạch ròi hai loại quan hệ dữ liệu:

1. **Quan hệ Nội bộ trong cùng một Schema (Intra-Service Foreign Keys):**
   - Sử dụng `FOREIGN KEY` vật lý của InnoDB (`ON DELETE RESTRICT / CASCADE / SET NULL`) để đảm bảo toàn vẹn tham chiếu chặt chẽ bên trong phạm vi một Microservice.
2. **Quan hệ Xuyên Microservices (Cross-Service Logical References):**
   - **Tuyệt đối KHÔNG tạo Foreign Key xuyên database** và **KHÔNG `JOIN` trực tiếp giữa hai schemas**.
   - Lưu ID định danh hoặc mã nghiệp vụ tham chiếu (`customer_id`, `user_id`, `service_id`, `product_id`, `variant_id`, `sku_snapshot`, `staff_id`, `service_order_id`, `product_order_id`, `reservation_code`) kèm theo **dữ liệu Snapshot** tại thời điểm giao dịch (tên dịch vụ, tên sản phẩm, đơn giá, địa chỉ giao nhận).
   - Đồng bộ trạng thái giữa các service được thực hiện qua **Internal REST API** hoặc **Domain Event / Saga Orchestration**.

---

## 2. Sơ đồ ERD Nội bộ của các Miền Nghiệp vụ Trọng tâm

### 2.1. Auth Service (`cleanhome_auth`) & User Service (`cleanhome_user`)

```mermaid
erDiagram
    ROLES ||--o{ ROLE_PERMISSIONS : grants
    PERMISSIONS ||--o{ ROLE_PERMISSIONS : assigned_to
    ROLES ||--o{ USER_CREDENTIALS : classifies
    USER_CREDENTIALS ||--o{ REFRESH_TOKENS : owns
    USER_CREDENTIALS ||--o{ PASSWORD_RESET_TOKENS : requests
    USER_CREDENTIALS ||--o{ LOGIN_ATTEMPTS : records

    USERS ||--|| USER_PROFILES : has
    USERS ||--o{ USER_ADDRESSES : manages
```

- **Tham chiếu logic xuyên service:** `cleanhome_user.users.id` và `cleanhome_staff.staff_profiles.user_id` tham chiếu logic tới `cleanhome_auth.user_credentials.user_id`.

---

### 2.2. Order Service (`cleanhome_order` — Hai Aggregate Tách biệt)

```mermaid
erDiagram
    SERVICE_ORDERS ||--|{ SERVICE_ORDER_ITEMS : contains
    SERVICE_ORDERS ||--|| SERVICE_ORDER_ADDRESSES : located_at
    SERVICE_ORDERS ||--o{ SERVICE_ORDER_ASSIGNMENTS : dispatches
    SERVICE_ORDERS ||--|{ SERVICE_ORDER_STATUS_HISTORY : tracks

    PRODUCT_ORDERS ||--|{ PRODUCT_ORDER_ITEMS : contains
    PRODUCT_ORDERS ||--|| PRODUCT_ORDER_ADDRESSES : ships_to
    PRODUCT_ORDERS ||--|{ PRODUCT_ORDER_STATUS_HISTORY : tracks
```

- **Tham chiếu logic xuyên service:**
  - `service_orders.customer_id` / `product_orders.customer_id` -> `cleanhome_user.users.id`
  - `service_order_items.service_id` / `service_option_id` -> `cleanhome_catalog.services.id` / `service_options.id`
  - `service_order_assignments.staff_id` -> `cleanhome_staff.staff_profiles.id`
  - `product_order_items.product_id` / `variant_id` -> `cleanhome_product.products.id` / `product_variants.id`
  - `product_orders.reservation_code` -> `cleanhome_inventory.stock_reservations.reservation_code`

---

### 2.3. Inventory Service (`cleanhome_inventory`) & Payment Service (`cleanhome_payment`)

```mermaid
erDiagram
    WAREHOUSES ||--o{ INVENTORY_ITEMS : stores
    WAREHOUSES ||--o{ INVENTORY_TRANSACTIONS : logs
    INVENTORY_TRANSACTIONS ||--|{ STOCK_MOVEMENTS : records
    INVENTORY_ITEMS ||--o{ STOCK_MOVEMENTS : mutates
    INVENTORY_ITEMS ||--o{ STOCK_RESERVATIONS : holds
    INVENTORY_TRANSACTIONS ||--o| STOCK_ADJUSTMENTS : audits
    INVENTORY_ITEMS ||--o{ STOCK_ADJUSTMENTS : adjusts

    PAYMENT_METHODS ||--o{ PAYMENTS : configures
    PAYMENTS ||--|{ PAYMENT_TRANSACTIONS : executes
    PAYMENTS ||--o{ PAYMENT_CALLBACKS : receives
    PAYMENT_TRANSACTIONS ||--o{ PAYMENT_CALLBACKS : matches
    PAYMENTS ||--o{ PAYMENT_RECONCILIATIONS : verifies
```

- **Ràng buộc XOR đơn hàng trên `payments`:**
  - Khi `order_type = 'SERVICE_ORDER'` -> `service_order_id IS NOT NULL AND product_order_id IS NULL`.
  - Khi `order_type = 'PRODUCT_ORDER'` -> `product_order_id IS NOT NULL AND service_order_id IS NULL`.

---

## 3. Các Index & Unique Constraints Quan trọng

| Schema.Bảng                                       | Tên Index / Unique                                        | Cột đánh chỉ mục                                   | Mục đích tối ưu truy vấn & toàn vẹn                                |
| ------------------------------------------------- | --------------------------------------------------------- | -------------------------------------------------- | ------------------------------------------------------------------ |
| `cleanhome_auth.user_credentials`                 | `uq_auth_credentials_email`, `uq_auth_credentials_phone`  | `(email)`, `(phone)`                               | Đảm bảo duy nhất email/SĐT và tra cứu đăng nhập `O(log N)`.        |
| `cleanhome_auth.refresh_tokens`                   | `idx_auth_refresh_user_active`                            | `(user_id, revoked_at, expires_at)`                | Liệt kê và thu hồi nhanh các phiên đang hoạt động của người dùng.  |
| `cleanhome_user.user_addresses`                   | `idx_user_addresses_user_usage`                           | `(user_id, address_usage, deleted_at)`             | Tải nhanh sổ địa chỉ theo mục đích `SERVICE` hoặc `DELIVERY`.      |
| `cleanhome_catalog.services`                      | `idx_catalog_services_category_status`                    | `(category_id, status, sort_order)`                | Lọc danh sách dịch vụ đang hiển thị theo danh mục.                 |
| `cleanhome_product.products` & `product_variants` | `uq_products_sku`, `uq_product_variants_sku`              | `(sku)`                                            | Đảm bảo mỗi mã SKU duy nhất trên toàn bộ danh mục sản phẩm.        |
| `cleanhome_order.service_orders`                  | `uq_service_orders_code`, `uq_service_orders_idempotency` | `(order_code)`, `(customer_id, idempotency_key)`   | Chống tạo đơn đặt lịch trùng lặp khi khách retry mạng.             |
| `cleanhome_order.service_orders`                  | `idx_service_orders_status_schedule`                      | `(order_status, scheduled_start_at)`               | Tối ưu hàng đợi điều phối của Admin theo trạng thái và giờ hẹn.    |
| `cleanhome_order.product_orders`                  | `uq_product_orders_code`, `uq_product_orders_idempotency` | `(order_code)`, `(customer_id, idempotency_key)`   | Chống tạo đơn mua sản phẩm trùng lặp khi checkout.                 |
| `cleanhome_staff.staff_schedules`                 | `idx_staff_schedules_window`                              | `(staff_id, scheduled_start_at, scheduled_end_at)` | Kiểm tra xung đột trùng ca làm việc khi phân công nhân viên.       |
| `cleanhome_inventory.inventory_items`             | `uq_inv_items_warehouse_sku`                              | `(warehouse_id, sku)`                              | Khóa dòng chính xác (`SELECT ... FOR UPDATE`) khi giữ/trừ tồn kho. |
| `cleanhome_inventory.stock_reservations`          | `idx_stock_reservations_expiry`                           | `(status, expires_at)`                             | Quét và giải phóng nhanh các bản ghi giữ hàng quá hạn thanh toán.  |
| `cleanhome_payment.payment_callbacks`             | `uq_payment_callbacks_digest`                             | `(idempotency_digest)`                             | Ngăn chặn tuyệt đối việc xử lý trùng callback IPN từ VNPAY.        |
| `cleanhome_payment.payment_reconciliations`       | `uq_payment_reconciliations_ext_ref`                      | `(method_code, external_reference)`                | Ngăn dùng lại một mã sao kê ngân hàng/phiếu thu cho nhiều đơn.     |
