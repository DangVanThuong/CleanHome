# CLEANHOME 2.0 — DATABASE SCHEMA SPECIFICATION

Tài liệu này mô tả chi tiết **46 bảng nghiệp vụ** (cùng bảng quản lý `schema_migrations` trên mỗi schema) thuộc 8 cơ sở dữ liệu MySQL 8.0 của CleanHome 2.0. Tất cả các bảng đều sử dụng `ENGINE=InnoDB`, `CHARSET=utf8mb4`, `COLLATE=utf8mb4_0900_ai_ci`.

---

## 1. `cleanhome_auth` (Auth Service — 7 bảng)

| Bảng                    | Khóa chính (PK)                  | Cột & Ràng buộc tiêu biểu                                                                          | Mục đích nghiệp vụ                                                                    |
| ----------------------- | -------------------------------- | -------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| `roles`                 | `id` (`BIGINT UNSIGNED AI`)      | `UNIQUE(code)`, `CHECK(code IN ('CUSTOMER','STAFF','ADMIN'))`                                      | Định nghĩa 3 vai trò chuẩn của hệ thống.                                              |
| `permissions`           | `id` (`BIGINT UNSIGNED AI`)      | `UNIQUE(code)`, `INDEX(module)`                                                                    | Danh mục quyền hạn chi tiết theo module.                                              |
| `role_permissions`      | `(role_id, permission_id)`       | FK `role_id -> roles(id)`, FK `permission_id -> permissions(id)`                                   | Bảng ánh xạ N-N giữa vai trò và quyền hạn.                                            |
| `user_credentials`      | `user_id` (`BIGINT UNSIGNED AI`) | `UNIQUE(email)`, `UNIQUE(phone)`, `password_hash`, `password_algo`, `account_status`, `deleted_at` | Lưu thông tin xác thực và trạng thái đăng nhập. Không bao giờ lưu mật khẩu plaintext. |
| `refresh_tokens`        | `id` (`BIGINT UNSIGNED AI`)      | `UNIQUE(token_hash)`, `session_family_id`, `expires_at`, `revoked_at`, `replaced_by_token_id`      | Quản lý vòng đời Refresh Token (lưu SHA-256 hash) và thu hồi phiên đăng nhập.         |
| `password_reset_tokens` | `id` (`BIGINT UNSIGNED AI`)      | `UNIQUE(token_hash)`, `expires_at`, `used_at`                                                      | Quản lý mã khôi phục mật khẩu có thời hạn sử dụng một lần.                            |
| `login_attempts`        | `id` (`BIGINT UNSIGNED AI`)      | `INDEX(identifier_hash, attempted_at)`, `INDEX(ip_address, attempted_at)`                          | Ghi nhận lịch sử thử đăng nhập phục vụ chống brute-force và kiểm toán bảo mật.        |

---

## 2. `cleanhome_user` (User Service — 3 bảng)

| Bảng             | Khóa chính (PK)             | Cột & Ràng buộc tiêu biểu                                                                                                           | Mục đích nghiệp vụ                                                                            |
| ---------------- | --------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| `users`          | `id` (`BIGINT UNSIGNED`)    | `UNIQUE(user_code)`, `UNIQUE(email)`, `UNIQUE(phone)`, `role_code`, `status`, `deleted_at`                                          | Danh bạ tài khoản người dùng đồng bộ với `user_id` từ Auth Service (không chứa cột mật khẩu). |
| `user_profiles`  | `id` (`BIGINT UNSIGNED AI`) | `UNIQUE(user_id)`, FK `user_id -> users(id)`, `full_name`, `avatar_url`, `gender`, `date_of_birth`                                  | Thông tin hồ sơ cá nhân mở rộng của người dùng.                                               |
| `user_addresses` | `id` (`BIGINT UNSIGNED AI`) | FK `user_id -> users(id)`, `address_usage` (`SERVICE`/`DELIVERY`/`BOTH`), `is_default_service`, `is_default_delivery`, `deleted_at` | Quản lý nhiều địa chỉ thực hiện dịch vụ vệ sinh và địa chỉ giao nhận sản phẩm cho khách hàng. |

---

## 3. `cleanhome_catalog` (Catalog Service — 5 bảng)

| Bảng                 | Khóa chính (PK)             | Cột & Ràng buộc tiêu biểu                                                                                                                                             | Mục đích nghiệp vụ                                                                                |
| -------------------- | --------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| `service_categories` | `id` (`BIGINT UNSIGNED AI`) | `UNIQUE(code)`, `UNIQUE(slug)`, `status`, `sort_order`, `deleted_at`                                                                                                  | Phân nhóm danh mục dịch vụ vệ sinh tại nhà.                                                       |
| `services`           | `id` (`BIGINT UNSIGNED AI`) | `UNIQUE(code)`, `UNIQUE(slug)`, FK `category_id -> service_categories(id)`, `base_price DECIMAL(15,2)`, `base_duration_minutes`, `required_staff_count`, `deleted_at` | Thông tin cốt lõi của dịch vụ vệ sinh, đơn vị tính, giá cơ sở, thời lượng và số nhân sự yêu cầu.  |
| `service_options`    | `id` (`BIGINT UNSIGNED AI`) | `UNIQUE(service_id, code)`, FK `service_id -> services(id)`, `option_type`, `price_delta`, `duration_delta_minutes`                                                   | Các gói lựa chọn / phụ trội đi kèm dịch vụ (theo quy mô nhà, gói chuyên sâu, tiện ích cộng thêm). |
| `service_prices`     | `id` (`BIGINT UNSIGNED AI`) | FK `service_id -> services(id)`, FK `service_option_id -> service_options(id)`, `unit_price DECIMAL(15,2)`, `effective_from`, `effective_to`                          | Bảng giá chi tiết theo bậc số lượng và khoảng thời gian hiệu lực.                                 |
| `service_images`     | `id` (`BIGINT UNSIGNED AI`) | FK `service_id -> services(id)`, `image_url`, `is_primary`, `sort_order`                                                                                              | Bộ sưu tập hình ảnh minh họa dịch vụ.                                                             |

---

## 4. `cleanhome_product` (Product Service — 7 bảng)

| Bảng                 | Khóa chính (PK)             | Cột & Ràng buộc tiêu biểu                                                                                                     | Mục đích nghiệp vụ                                                                    |
| -------------------- | --------------------------- | ----------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| `product_categories` | `id` (`BIGINT UNSIGNED AI`) | `UNIQUE(code)`, `UNIQUE(slug)`, `status`, `sort_order`, `deleted_at`                                                          | Danh mục sản phẩm vệ sinh bán trực tuyến.                                             |
| `products`           | `id` (`BIGINT UNSIGNED AI`) | `UNIQUE(sku)`, `UNIQUE(slug)`, FK `category_id -> product_categories(id)`, `base_price DECIMAL(15,2)`, `status`, `deleted_at` | Thông tin sản phẩm, thương hiệu, mô tả và trạng thái kinh doanh (không chứa tồn kho). |
| `product_variants`   | `id` (`BIGINT UNSIGNED AI`) | `UNIQUE(sku)`, FK `product_id -> products(id)`, `variant_name`, `price DECIMAL(15,2)`, `weight_grams`, `deleted_at`           | Hỗ trợ biến thể đóng gói/dung tích theo từng mã `SKU` riêng.                          |
| `product_attributes` | `id` (`BIGINT UNSIGNED AI`) | FK `product_id -> products(id)`, FK `variant_id -> product_variants(id)`, `attribute_key`, `attribute_value`                  | Thuộc tính mô tả kỹ thuật (dung tích, thành phần, xuất xứ, quy cách).                 |
| `product_images`     | `id` (`BIGINT UNSIGNED AI`) | FK `product_id -> products(id)`, FK `variant_id -> product_variants(id)`, `image_url`, `is_primary`                           | Hình ảnh sản phẩm và biến thể.                                                        |
| `carts`              | `id` (`BIGINT UNSIGNED AI`) | `INDEX(customer_id, status)`, `status` (`ACTIVE`/`CONVERTED`/`ABANDONED`)                                                     | Giỏ hàng mua sản phẩm trực tuyến của khách hàng.                                      |
| `cart_items`         | `id` (`BIGINT UNSIGNED AI`) | `UNIQUE(cart_id, variant_id)`, FK `cart_id -> carts(id)`, FK `product_id`, FK `variant_id`, `quantity`                        | Chi tiết các mặt hàng và số lượng khách lưu trong giỏ.                                |

---

## 5. `cleanhome_order` (Order Service — 9 bảng)

### A. Nhóm bảng Đơn đặt dịch vụ vệ sinh (5 bảng)

| Bảng                           | Khóa chính (PK)             | Cột & Ràng buộc tiêu biểu                                                                                                                                                                | Mục đích nghiệp vụ                                                                          |
| ------------------------------ | --------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| `service_orders`               | `id` (`BIGINT UNSIGNED AI`) | `UNIQUE(order_code)`, `UNIQUE(customer_id, idempotency_key)`, `scheduled_start_at`, `scheduled_end_at`, `total_amount DECIMAL(15,2)`, `order_status`, `payment_status`, `payment_method` | Đơn đặt lịch dịch vụ vệ sinh; tách riêng trạng thái thực hiện đơn và trạng thái thanh toán. |
| `service_order_items`          | `id` (`BIGINT UNSIGNED AI`) | FK `service_order_id -> service_orders(id)`, `service_id`, `service_name_snapshot`, `quantity`, `unit_price`, `line_total`                                                               | Snapshot chi tiết dịch vụ và đơn giá tại thời điểm khách đặt lịch.                          |
| `service_order_addresses`      | `id` (`BIGINT UNSIGNED AI`) | `UNIQUE(service_order_id)`, FK `service_order_id -> service_orders(id)`, `full_address`, `dwelling_type`, `area_sqm`, `has_pets`                                                         | Snapshot địa chỉ và đặc điểm nơi thực hiện dịch vụ vệ sinh.                                 |
| `service_order_assignments`    | `id` (`BIGINT UNSIGNED AI`) | FK `service_order_id -> service_orders(id)`, `staff_id`, `assignment_status`, `assigned_at`, `accepted_at`, `started_at`, `completed_at`                                                 | Lưu thông tin phân công nhân viên vệ sinh và mốc thời gian thực hiện trên đơn dịch vụ.      |
| `service_order_status_history` | `id` (`BIGINT UNSIGNED AI`) | FK `service_order_id -> service_orders(id)`, `from_status`, `to_status`, `actor_type`, `actor_user_id`, `reason`                                                                         | Nhật ký lịch sử chuyển trạng thái bất biến của đơn dịch vụ.                                 |

### B. Nhóm bảng Đơn mua sản phẩm vệ sinh (4 bảng)

| Bảng                           | Khóa chính (PK)             | Cột & Ràng buộc tiêu biểu                                                                                                                                             | Mục đích nghiệp vụ                                                                                                              |
| ------------------------------ | --------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| `product_orders`               | `id` (`BIGINT UNSIGNED AI`) | `UNIQUE(order_code)`, `UNIQUE(customer_id, idempotency_key)`, `reservation_code`, `subtotal_amount`, `shipping_fee`, `total_amount`, `order_status`, `payment_status` | Đơn mua sản phẩm trực tuyến (`PENDING_CONFIRMATION -> CONFIRMED -> PACKING -> SHIPPING -> DELIVERED -> COMPLETED / CANCELLED`). |
| `product_order_items`          | `id` (`BIGINT UNSIGNED AI`) | `UNIQUE(product_order_id, sku_snapshot)`, FK `product_order_id -> product_orders(id)`, `quantity`, `unit_price`, `line_total`                                         | Snapshot từng dòng SKU sản phẩm, số lượng và giá bán tại thời điểm đặt hàng.                                                    |
| `product_order_addresses`      | `id` (`BIGINT UNSIGNED AI`) | `UNIQUE(product_order_id)`, FK `product_order_id -> product_orders(id)`, `recipient_name`, `recipient_phone`, `full_address`                                          | Snapshot thông tin người nhận và địa chỉ giao hàng của đơn sản phẩm.                                                            |
| `product_order_status_history` | `id` (`BIGINT UNSIGNED AI`) | FK `product_order_id -> product_orders(id)`, `from_status`, `to_status`, `actor_type` (`CUSTOMER`/`ADMIN`/`SYSTEM`)                                                   | Lịch sử chuyển trạng thái đơn mua sản phẩm (không có vai trò `STAFF`).                                                          |

---

## 6. `cleanhome_staff` (Staff Service — 4 bảng)

| Bảng                    | Khóa chính (PK)             | Cột & Ràng buộc tiêu biểu                                                                                                              | Mục đích nghiệp vụ                                                                  |
| ----------------------- | --------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| `staff_profiles`        | `id` (`BIGINT UNSIGNED AI`) | `UNIQUE(user_id)`, `UNIQUE(staff_code)`, `UNIQUE(phone)`, `verification_status`, `work_status`, `is_accepting_jobs`, `deleted_at`      | Hồ sơ nghiệp vụ nhân viên vệ sinh, khu vực phục vụ và khả năng nhận việc.           |
| `staff_schedules`       | `id` (`BIGINT UNSIGNED AI`) | `UNIQUE(staff_id, service_order_id)`, FK `staff_id -> staff_profiles(id)`, `scheduled_start_at`, `scheduled_end_at`, `schedule_status` | Lịch công việc dịch vụ đã phân công cho nhân viên (chỉ gắn với `service_order_id`). |
| `staff_availability`    | `id` (`BIGINT UNSIGNED AI`) | FK `staff_id -> staff_profiles(id)`, `day_of_week`, `specific_date`, `start_time`, `end_time`, `availability_status`                   | Khung giờ đăng ký làm việc hoặc báo nghỉ của nhân viên.                             |
| `staff_service_history` | `id` (`BIGINT UNSIGNED AI`) | FK `staff_id -> staff_profiles(id)`, `service_order_id`, `event_type`, `occurred_at`, `duration_minutes`                               | Nhật ký lịch sử nhận và hoàn thành các ca dịch vụ vệ sinh của nhân viên.            |

---

## 7. `cleanhome_inventory` (Inventory Service — 6 bảng)

| Bảng                     | Khóa chính (PK)             | Cột & Ràng buộc tiêu biểu                                                                                                                                                 | Mục đích nghiệp vụ                                                                                                     |
| ------------------------ | --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| `warehouses`             | `id` (`BIGINT UNSIGNED AI`) | `UNIQUE(code)`, `status`, `is_default`, `deleted_at`                                                                                                                      | Danh mục kho chứa hàng hóa sản phẩm vệ sinh.                                                                           |
| `inventory_items`        | `id` (`BIGINT UNSIGNED AI`) | `UNIQUE(warehouse_id, sku)`, FK `warehouse_id -> warehouses(id)`, `on_hand_qty`, `reserved_qty`, `available_qty` (STORED GENERATED), `CHECK(on_hand_qty >= reserved_qty)` | Quản lý số lượng tồn thực tế, giữ chỗ và khả dụng theo từng SKU tại kho; chặn bán âm từ tầng engine.                   |
| `inventory_transactions` | `id` (`BIGINT UNSIGNED AI`) | `UNIQUE(transaction_code)`, `UNIQUE(idempotency_key)`, FK `warehouse_id`, `transaction_type`, `reference_type`, `reference_id`                                            | Chứng từ gốc cho mọi giao dịch kho (`INBOUND`, `OUTBOUND`, `RESERVE`, `RELEASE`, `CONSUME_RESERVATION`, `ADJUSTMENT`). |
| `stock_movements`        | `id` (`BIGINT UNSIGNED AI`) | FK `inventory_transaction_id`, FK `inventory_item_id`, `movement_type`, `quantity`, `on_hand_before/after`, `reserved_before/after`                                       | Sổ cái chi tiết ghi lại biến động trước – sau của từng dòng tồn kho.                                                   |
| `stock_reservations`     | `id` (`BIGINT UNSIGNED AI`) | `UNIQUE(reservation_code)`, `UNIQUE(idempotency_key)`, FK `inventory_item_id`, `product_order_code`, `quantity`, `status`, `expires_at`                                   | Quản lý giữ chỗ tồn kho có thời hạn khi checkout và giải phóng khi đơn hủy/hết hạn.                                    |
| `stock_adjustments`      | `id` (`BIGINT UNSIGNED AI`) | `UNIQUE(adjustment_code)`, `UNIQUE(inventory_transaction_id)`, FK `inventory_item_id`, `counted_on_hand_qty`, `quantity_delta`, `reason_code`                             | Biên bản kiểm kê và điều chỉnh chênh lệch tồn kho có người phê duyệt.                                                  |

---

## 8. `cleanhome_payment` (Payment Service — 5 bảng)

| Bảng                      | Khóa chính (PK)             | Cột & Ràng buộc tiêu biểu                                                                                                                                    | Mục đích nghiệp vụ                                                                                                   |
| ------------------------- | --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------- |
| `payment_methods`         | `id` (`BIGINT UNSIGNED AI`) | `UNIQUE(code)` (`CASH`, `BANK_TRANSFER`, `VNPAY`), `requires_online_callback`, `requires_manual_verification`                                                | Cấu hình 3 phương thức thanh toán chuẩn.                                                                             |
| `payments`                | `id` (`BIGINT UNSIGNED AI`) | `UNIQUE(payment_code)`, `UNIQUE(idempotency_key)`, `UNIQUE(service_order_id)`, `UNIQUE(product_order_id)`, `CHECK` XOR loại đơn, `CHECK` bất biến `PAID`     | Hồ sơ thanh toán gắn chính xác với 1 đơn dịch vụ HOẶC 1 đơn sản phẩm; không tự động `PAID` khi mới chọn phương thức. |
| `payment_transactions`    | `id` (`BIGINT UNSIGNED AI`) | `UNIQUE(transaction_ref)`, `UNIQUE(idempotency_key)`, `UNIQUE(provider, provider_transaction_no)`, FK `payment_id -> payments(id)`                           | Lưu từng lần khởi tạo thanh toán, thu tiền mặt, đối soát ngân hàng hoặc giao dịch cổng VNPAY.                        |
| `payment_callbacks`       | `id` (`BIGINT UNSIGNED AI`) | `UNIQUE(idempotency_digest)`, FK `payment_id`, FK `payment_transaction_id`, `callback_channel` (`IPN`/`RETURN_URL`), `signature_valid`, `processing_outcome` | Lưu vết mọi callback từ VNPAY/webhook và chống xử lý lặp callback trùng bằng SHA-256 digest.                         |
| `payment_reconciliations` | `id` (`BIGINT UNSIGNED AI`) | `UNIQUE(reconciliation_code)`, `UNIQUE(method_code, external_reference)`, FK `payment_id`, `expected_amount`, `verified_amount`, `verified_by_user_id`       | Biên bản xác nhận thu tiền mặt hoặc đối soát sao kê chuyển khoản ngân hàng.                                          |
