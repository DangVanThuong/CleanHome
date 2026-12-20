# 4. PHÂN TÍCH CƠ SỞ DỮ LIỆU (DATABASE ANALYSIS)

**Dự án đích:** CleanHome 2.0  
**Phạm vi khảo sát:** `databases/schema.sql`, `databases/migrations/001..009`, và `databases/proposals/010..012` (MySQL 8.0+, Engine InnoDB, Charset `utf8mb4`)

---

## 4.1. Tổng quan Tiến hóa Schema trong Dự án tham khảo

Cơ sở dữ liệu của dự án tham khảo tất cả đều nằm trong **một MySQL database duy nhất** tên là `dich_vu_ve_sinh`, phát triển qua 3 lớp:

1. **Base Schema (`databases/schema.sql`):** **32 bảng** ban đầu (bao gồm cả nhiều phân hệ mở rộng như gói dịch vụ định kỳ, voucher, chia sẻ doanh thu, chat).
2. **Applied Migrations (`001` -> `009`):** Cộng thêm **18 bảng mới** và chỉnh sửa một số bảng gốc, nâng tổng số lên **50 bảng nghiệp vụ** (76 Foreign Keys, 35 Check Constraints).
3. **Reviewed/Proposed Migrations (`010` -> `012`):** Đề xuất thêm **7 bảng mới** phục vụ hoàn tất/giao đơn sản phẩm và biên lai ghi catalog (tổng cộng **57 bảng** nếu áp dụng hết).

---

## 4.2. Chi tiết Các Bảng, Khóa Chính (PK), Khóa Ngoại (FK) & Nghiệp vụ

### Nhóm 1: Tài khoản, Địa chỉ & Nhân sự (Users, Addresses, Branches, Staff)

| Bảng | Nguồn | Khóa chính (PK) | Khóa ngoại (FK) & Ràng buộc chính | Nghiệp vụ hỗ trợ & Đánh giá |
|---|---|---|---|---|
| `users` | Base + `001` | `id` (BIGINT AI) | `UNIQUE(phone)`, `UNIQUE(email)` (nullable từ `001`) | Lưu chung cả `CUSTOMER`, `EMPLOYEE`, `ADMIN`; trạng thái `ACTIVE`/`INACTIVE`. *Thiếu bảng `roles`, `permissions`, `refresh_tokens`.* |
| `addresses` | Base | `id` (BIGINT AI) | `user_id -> users(id)` | Sổ địa chỉ khách hàng, bắt buộc `latitude` & `longitude` `NOT NULL` (gây khó khăn khi khách chỉ nhập địa chỉ chữ mà chưa dùng bản đồ, nên ở bản cũ tính năng sửa địa chỉ bị khóa!). |
| `branches` | Base | `id` (BIGINT AI) | — | Chi nhánh/đối tác, tọa độ và `service_area` (JSON). |
| `employees` | Base | `id` (BIGINT AI) | `UNIQUE(user_id) -> users(id)`, `branch_id -> branches(id)` | Hồ sơ nghiệp vụ nhân viên (`verification_status`, `experience_years`, `status`). |
| `employee_availability` | Base | `id` (BIGINT AI) | `employee_id -> employees(id)` | Khung giờ làm việc/rảnh (`starts_at`, `ends_at`, `status`). |
| `skills` | Base | `id` (BIGINT AI) | — | Danh mục kỹ năng nghề nghiệp. |
| `employee_skills` | Base | `(employee_id, skill_id)` | `employee_id -> employees(id)`, `skill_id -> skills(id)` | Kỹ năng và trình độ (`level`) của từng nhân viên. |
| `certificates` | Base | `id` (BIGINT AI) | `employee_id -> employees(id)`, `skill_id -> skills(id)` | Chứng chỉ hành nghề của nhân viên (ít dùng trong luồng cốt lõi). |

### Nhóm 2: Danh mục Dịch vụ & Điều phối Tự động (Service Catalog & Auto-dispatch)

| Bảng | Nguồn | Khóa chính (PK) | Khóa ngoại (FK) & Ràng buộc chính | Nghiệp vụ hỗ trợ & Đánh giá |
|---|---|---|---|---|
| `service_categories` | Base | `id` (BIGINT AI) | — | Danh mục dịch vụ (`name`, `description`, `is_active`). |
| `services` | Base + `002` | `id` (BIGINT AI) | `category_id -> service_categories(id)` | Dịch vụ vệ sinh (`unit`, `base_price`, `duration_minutes`, `is_active`) + cột `customer_config JSON` (thêm ở `002` để chứa ảnh, nhóm dịch vụ, phạm vi bao gồm/không bao gồm, chế độ giá). |
| `branch_services` | `006` | `(branch_id, service_id)` | `branch_id -> branches(id)`, `service_id -> services(id)` | Ánh xạ chi nhánh nào cung cấp dịch vụ nào. |
| `branch_service_areas` | `006` | `id` (BIGINT AI) | `branch_id -> branches(id)`, `UNIQUE(branch_id, region_key)` | Vùng/khu vực địa lý mà chi nhánh phục vụ. |
| `service_auto_assignment_config` | `006` | `service_id` | `service_id -> services(id)` | Cấu hình bật kiểm tra kỹ năng khi tự động phân công. |
| `service_required_skills` | `006` | `(service_id, skill_id)` | `service_id -> service_auto_assignment_config`, `skill_id -> skills` | Kỹ năng bắt buộc cho từng dịch vụ. |

### Nhóm 3: Đơn Đặt Dịch vụ & Phân công Công việc (Service Bookings & Staff Assignments)

| Bảng | Nguồn | Khóa chính (PK) | Khóa ngoại (FK) & Ràng buộc chính | Nghiệp vụ hỗ trợ & Đánh giá |
|---|---|---|---|---|
| `bookings` | Base + `003`, `006`, `007` | `id` (BIGINT AI) | `customer_id -> users(id)`, `branch_id -> branches(id)` (nullable từ `006`); `UNIQUE(customer_id, customer_request_key)` | Đơn đặt dịch vụ: lưu `address_snapshot JSON`, `scheduled_start`, `scheduled_end`, `duration_minutes`, `status`, `total_amount`, idempotency (`customer_request_key`, `customer_request_hash`), trạng thái điều phối (`decision_state`, `decision_reason`) và số lượng nhân sự yêu cầu (`required_staff_count`, `staffing_snapshot`). |
| `booking_items` | Base | `id` (BIGINT AI) | `booking_id -> bookings(id)`, `service_id -> services(id)`, `entitlement_id -> entitlements(id)` | Chi tiết dịch vụ đã đặt kèm snapshot tên, đơn vị, số lượng, đơn giá tại thời điểm đặt. |
| `assignments` | Base | `id` (BIGINT AI) | `booking_id -> bookings(id)`, `employee_id -> employees(id)` | Phân công nhân viên thực hiện đơn dịch vụ (`ASSIGNED`, `ACCEPTED`, `IN_PROGRESS`, `COMPLETED`/`DONE`, `check_in_at`, `check_out_at`). |
| `staff_assignment_transition_operations` | `005` | `id` (BIGINT AI) | `assignment_id -> assignments(id)`, `UNIQUE(operation_id)` | Nhật ký idempotency khi nhân viên bấm Nhận việc / Bắt đầu / Hoàn thành. |
| `booking_status_history` | Base | `id` (BIGINT AI) | `booking_id -> bookings(id)`, `changed_by -> users(id)` | Lịch sử thay đổi trạng thái đơn dịch vụ (cũng được tận dụng để lưu trạng thái yêu cầu hủy đơn ở luồng cũ). |
| `booking_decision_history` | `006` | `id` (BIGINT AI) | `booking_id -> bookings(id)`, `actor_id -> users(id)` | Nhật ký kiểm toán các quyết định điều phối của Hệ thống / Admin. |

### Nhóm 4: Sản phẩm, Tồn kho & Đơn mua Sản phẩm (Products, Inventory & Product Orders)

| Bảng | Nguồn | Khóa chính (PK) | Khóa ngoại (FK) & Ràng buộc chính | Nghiệp vụ hỗ trợ & Đánh giá |
|---|---|---|---|---|
| `product_categories` | Base | `id` (BIGINT AI) | `UNIQUE(name)` | Danh mục sản phẩm vệ sinh (`is_active`, timestamps). |
| `products` | Base | `id` (BIGINT AI) | `category_id -> product_categories(id)` | Thông tin sản phẩm (`name`, `description`, `unit`, `price`, `status`: `AVAILABLE` / `OUT_OF_STOCK` / `INACTIVE`). |
| `product_images` | Base | `id` (BIGINT AI) | `product_id -> products(id)` | Nhiều hình ảnh cho 1 sản phẩm (`image_url`, `is_primary`, `sort_order`). |
| `product_services` | `002` | `(product_id, service_id)` | `product_id -> products(id)`, `service_id -> services(id)` | Liên kết N-N để gợi ý sản phẩm phù hợp trên trang chi tiết dịch vụ. |
| `product_inventory` | Base + `010` | `id` (BIGINT AI) | `UNIQUE(product_id) -> products(id)`; `CHECK(quantity >= 0 AND reserved_quantity >= 0 AND reserved_quantity <= quantity)` | Tồn kho hiện tại: tổng tồn (`quantity`), đang giữ chỗ (`reserved_quantity`), ngưỡng cảnh báo (`min_stock`). *Thiếu bảng lịch sử nhập/xuất kho tổng quát (`stock_movements`).* |
| `product_stock_reservations` | `002` + `010` | `id` (BIGINT AI) | `UNIQUE(operation_key)`; `CHECK(status IN ('RESERVED','RELEASED','CONSUMED'))` | Bản ghi giữ hàng khi checkout. *Lưu ý: thiếu cột `expires_at` để tự động giải phóng hàng khi đơn quá hạn thanh toán, và thiếu FK từ `customer_id`.* |
| `product_orders` | `002`, `004`, `008` | `id` (BIGINT AI) | `UNIQUE(customer_id, request_key)`; `CHECK(status IN ('PROCESSING','PENDING','FAILED'))` | Header đơn mua sản phẩm (`items_request JSON`, `contact_snapshot JSON`, `total_amount`, `payment_method` / `payment_choice`). *Thiếu FK tường minh `customer_id -> users(id)` và trạng thái đơn bị bó hẹp ở khâu tạo đơn.* |
| `product_order_items` | `002` | `id` (BIGINT AI) | `product_order_id -> product_orders(id)`, `UNIQUE(product_order_id, product_id)` | Dòng chi tiết sản phẩm đã mua kèm snapshot mã, tên, đơn vị, số lượng, đơn giá, thành tiền. |
| `product_fulfillments`, `product_fulfillment_commands`, `product_stock_operations` | Proposal `010` | `product_order_id` / `operation_id` | FK nối `product_orders`, `product_stock_reservations`, `payment_confirmations`, `users` | Tách vòng đời xử lý giao hàng (`PENDING`, `COMPLETED`, `CANCELLED`) và trừ kho thật (`CONSUMED`). Thiết kế rất chặt nhưng khá nặng nề vì phải nối bù cho bảng `product_orders` cũ. |
| `product_delivery_contracts`, `product_delivery_assignments`, `product_delivery_commands` | Proposal `011` | `product_order_id` / `id` / `operation_id` | FK nối `product_orders`, `employees`, `payment_confirmations` | Phân công nhân viên đi giao sản phẩm lẻ — **KHÔNG áp dụng cho CleanHome 2.0** (vì Staff chỉ nhận việc dịch vụ vệ sinh). |

### Nhóm 5: Thanh toán (Payments v1 & Payment Ledger v2)

| Bảng | Nguồn | Khóa chính (PK) | Khóa ngoại (FK) & Ràng buộc chính | Nghiệp vụ hỗ trợ & Đánh giá |
|---|---|---|---|---|
| `payments` | Base | `id` (BIGINT AI) | `booking_id -> bookings(id)`, `subscription_id -> subscriptions(id)` | Bảng thanh toán v1 cũ — **chỉ liên kết được với `bookings` và `subscriptions`, không có cột cho `product_orders`**. |
| `payment_intents` | `008` | `id` (CHAR(32)) | `booking_id -> bookings(id)`, `product_order_id -> product_orders(id)`, `customer_id -> users(id)`, `CHECK` XOR giữa `booking_id` và `product_order_id` | Sổ thanh toán v2: hỗ trợ cả **Đơn dịch vụ** và **Đơn sản phẩm** với 3 phương thức `CASH`, `BANK_TRANSFER`, `VNPAY` và trạng thái `UNPAID`, `PENDING`, `PAID`, `REVIEW_REQUIRED`, `CANCELLED`. |
| `payment_attempts` | `008` | `id` (CHAR(32)) | `intent_id -> payment_intents(id)`, `UNIQUE(txn_ref)` | Lưu từng lần tạo giao dịch sang cổng VNPAY (`txn_ref`, `expires_at`, `response_code`, `transaction_status`, `callback_digest`). |
| `payment_confirmations` | `008` | `id` (CHAR(32)) | `intent_id -> payment_intents(id)`, `attempt_id -> payment_attempts(id)`, `actor_user_id -> users(id)` | Biên lai xác nhận đã thực thu tiền (từ VNPAY IPN hoặc Admin xác nhận CASH/BANK_TRANSFER kèm mã chứng từ). |
| `payment_audit` | `008` | `id` (BIGINT AI) | `intent_id -> payment_intents(id)`, `actor_user_id -> users(id)` | Nhật ký bất biến ghi mọi sự kiện thay đổi trạng thái thanh toán. |
| `refund_obligations`, `refund_transactions` | `008` | `id` (CHAR(32)) | FK tới `payment_intents`, `payment_confirmations`, `users` | Nghĩa vụ và giao dịch hoàn tiền (đang khóa ở bản cũ; thuộc phạm vi mở rộng sau MVP của CleanHome 2.0). |

### Nhóm 6: Đánh giá, Thông báo, Kiểm toán & Các Bảng Dư thừa ngoài phạm vi MVP

- **Đánh giá & Thông báo:** `reviews` (Base), `review_moderation` (`009`), `notifications` (Base), `admin_change_receipts` (`009`), `catalog_write_receipts` (Proposal `012`).
- **Các bảng CÓ trong `schema.sql` gốc nhưng KHÔNG thuộc phạm vi MVP CleanHome 2.0 (nên loại bỏ để tránh phình schema):**
  1. `service_packages`, `package_items`, `subscriptions`, `entitlements` (4 bảng gói thuê bao dịch vụ định kỳ — ngay cả bản tham khảo cũng không triển khai UI/API cho nhóm này).
  2. `vouchers`, `voucher_services`, `voucher_redemptions` (3 bảng mã giảm giá — tài liệu CleanHome 2.0 mục 12 xếp vào giai đoạn mở rộng sau MVP).
  3. `revenue_shares` (1 bảng chia hoa hồng chi nhánh/nhân viên — chưa thuộc MVP).
  4. `conversations`, `conversation_members`, `messages` (3 bảng chat hỗ trợ / AI — chưa thuộc MVP).

---

## 4.3. Các Vấn đề Thiết kế Database cần Lưu ý và Khắc phục ở CleanHome 2.0

1. **Xóa bỏ mô hình "Shared Monolithic Schema" có Foreign Key xuyên Microservices:**
   - Trong bản cũ, bảng `payment_intents` có FK cứng trỏ trực tiếp tới `bookings(id)`, `product_orders(id)` và `users(id)`; bảng `assignments` nối cứng `bookings` và `employees`; bảng `product_services` nối cứng `products` và `services`. Điều này khiến các Microservices bị khóa chặt ở tầng DB, không thể tách rời hay deploy/migrate độc lập.
   - **Giải pháp cho CleanHome 2.0:** Có thể dùng chung một MySQL 8 Server vật lý ở giai đoạn đầu, nhưng **tách Database/Schema riêng theo từng Service** (ví dụ: `cleanhome_auth`, `cleanhome_user`, `cleanhome_catalog`, `cleanhome_product`, `cleanhome_inventory`, `cleanhome_order`, `cleanhome_staff`, `cleanhome_payment`). Chỉ dùng Foreign Key **bên trong cùng một service schema**; liên kết xuyên service dùng ID tham chiếu logic (`customer_id`, `service_id`, `product_id`, `order_id`) và xác thực qua API/Event contract.
2. **Bổ sung Bảng Giỏ hàng Server-side (`carts`, `cart_items`):**
   - Bản tham khảo không có bảng giỏ hàng trong MySQL (giỏ hàng chỉ sống trên RAM tab trình duyệt hoặc `localStorage`), dẫn đến mất giỏ hàng khi đổi thiết bị. CleanHome 2.0 đã định hướng rõ nhóm bảng `carts`, `cart_items` để đồng bộ giỏ hàng bền vững.
3. **Thiết kế sạch lại Vòng đời `product_orders` và `inventories` ngay từ đầu:**
   - Thay vì giới hạn `product_orders.status` chỉ ở `PROCESSING/PENDING/FAILED` rồi phải đẻ thêm bảng `product_fulfillments` chồng lên như bản cũ, CleanHome 2.0 nên thiết kế bảng `product_orders` có vòng đời chuẩn xác ngay từ đầu:
     - `order_status`: `PENDING_CONFIRMATION` -> `CONFIRMED` -> `PREPARING` -> `SHIPPING` -> `DELIVERED` -> `COMPLETED` (hoặc `CANCELLED`).
     - `payment_status`: tách thành trường riêng (`UNPAID`, `PENDING`, `PAID`, `FAILED`), không gộp chung với trạng thái xử lý đơn hàng.
   - Trong `Inventory Service`, thiết kế đủ bộ 3 bảng chuẩn:
     1. `inventories` (`product_id`, `on_hand_qty`, `reserved_qty`, `min_stock_level`).
     2. `stock_reservations` (`id`, `order_id`, `product_id`, `quantity`, `status`: `ACTIVE`/`CONFIRMED`/`RELEASED`/`EXPIRED`, **`expires_at`**).
     3. `stock_movements` (`id`, `product_id`, `movement_type`: `INBOUND`/`OUTBOUND`/`ADJUSTMENT`/`ORDER_CONSUME`, `quantity_delta`, `reference_type`, `reference_id`, `actor_id`, `note`, `created_at`) để Admin quản lý nhập/xuất kho minh bạch.
4. **Sửa thiết kế Bảng `customer_addresses`:**
   - Cho phép `latitude` và `longitude` là `NULL` (tùy chọn), thêm các trường cấu trúc rõ ràng (`province/city`, `district`, `ward`, `street_address`, `is_default`, `address_type`) để khách hàng quản lý địa chỉ đặt dịch vụ và địa chỉ nhận hàng dễ dàng mà không phụ thuộc bắt buộc vào Google Maps API.
