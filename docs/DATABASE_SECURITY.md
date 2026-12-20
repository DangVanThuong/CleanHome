# CLEANHOME 2.0 — DATABASE SECURITY SPECIFICATION

## 1. Phân quyền Tối thiểu theo từng Microservice (Least-Privilege Isolation)

Khác với mô hình dùng chung một tài khoản `root` cho toàn bộ hệ thống, CleanHome 2.0 thiết lập **8 tài khoản MySQL tách biệt** tương ứng với 8 Microservices:

| Microservice        | Tài khoản MySQL    | Phạm vi `GRANT` duy nhất | Quyền bị cấm                                                                           |
| ------------------- | ------------------ | ------------------------ | -------------------------------------------------------------------------------------- |
| `auth-service`      | `ch_auth_svc`      | `cleanhome_auth.*`       | Cấm truy cập 7 schemas còn lại, cấm `SUPER`, `FILE`, `GRANT OPTION`, `SHUTDOWN`.       |
| `user-service`      | `ch_user_svc`      | `cleanhome_user.*`       | Cấm đọc `cleanhome_auth.user_credentials` và mọi schema khác.                          |
| `catalog-service`   | `ch_catalog_svc`   | `cleanhome_catalog.*`    | Cấm truy cập 7 schemas còn lại.                                                        |
| `product-service`   | `ch_product_svc`   | `cleanhome_product.*`    | Cấm truy cập trực tiếp `cleanhome_inventory` và các schemas khác.                      |
| `order-service`     | `ch_order_svc`     | `cleanhome_order.*`      | Cấm truy cập trực tiếp `cleanhome_auth`, `cleanhome_inventory`, `cleanhome_payment`... |
| `staff-service`     | `ch_staff_svc`     | `cleanhome_staff.*`      | Cấm truy cập 7 schemas còn lại.                                                        |
| `inventory-service` | `ch_inventory_svc` | `cleanhome_inventory.*`  | Cấm truy cập 7 schemas còn lại.                                                        |
| `payment-service`   | `ch_payment_svc`   | `cleanhome_payment.*`    | Cấm truy cập 7 schemas còn lại.                                                        |

> **Lưu ý Production:** Trong môi trường Production, các tài khoản chạy ứng dụng runtime (`ch_*_svc`) chỉ nên được cấp `SELECT, INSERT, UPDATE, DELETE` (quyền DML), còn quyền DDL (`CREATE, ALTER, INDEX, DROP`) chỉ cấp cho tài khoản chạy CI/CD Migration riêng biệt. Tuyệt đối không sử dụng tài khoản `root` cho bất kỳ ứng dụng nào.

---

## 2. Bảo vệ Mật khẩu, Token và Bí mật Môi trường

1. **Không lưu mật khẩu dạng Plaintext:**
   - Bảng `cleanhome_auth.user_credentials` chỉ lưu chuỗi băm `scrypt$<salt_hex>$<derived_key_hex>` (có `CHECK` constraint từ chối giá trị rỗng/ngắn bất thường).
   - Bảng `cleanhome_user.users` hoàn toàn không có cột mật khẩu.
   - Các bảng `refresh_tokens` và `password_reset_tokens` chỉ lưu **bản băm SHA-256 (`CHAR(64)`)** của token, không lưu chuỗi token thô.
2. **Bảo vệ biến môi trường (`.env`):**
   - File `.env` được chặn cứng trong `.gitignore`.
   - File `.env.example` chỉ chứa giá trị mẫu `replace_with_...`.
   - Script `npm run db:provision` tự sinh mật khẩu ngẫu nhiên độ dài cao (`crypto.randomBytes(18)`) cho từng tài khoản service trong `.env` local và không bao giờ in mật khẩu ra màn hình hay log file.

---

## 3. Phòng chống SQL Injection & Bảo vệ Toàn vẹn Giao dịch

1. **100% Parameterized Queries (Prepared Statements):**
   - Toàn bộ truy vấn thông qua `IsolatedMysqlDatabase.queryRows(sql, params)` và `executeMutation(sql, params)` sử dụng `pool.execute(sql, params)` của `mysql2/promise` với dấu giữ chỗ `?`.
   - Cấu hình `multipleStatements: false` luôn được bật cố định trên mọi connection pool để vô hiệu hóa kỹ thuật nối chuỗi câu lệnh SQL (`; DROP TABLE ...`).
2. **Không rò rỉ thông tin nhạy cảm qua API & Logs:**
   - Khi kiểm tra `/health/ready` hoặc xử lý lỗi truy vấn, hệ thống chỉ trả về mã trạng thái an toàn (ví dụ `MySQL connectivity check failed (ECONNREFUSED)`), không bao giờ trả về chuỗi kết nối, mật khẩu, IP nội bộ hay toàn bộ câu lệnh SQL ra HTTP response.
3. **Khóa giao dịch chống Race Condition tài chính & tồn kho:**
   - **Chống Overselling (`Inventory Service`):** Kết hợp khóa dòng `SELECT ... FOR UPDATE` trong transaction với ràng buộc cứng `CHECK (on_hand_qty >= 0 AND reserved_qty >= 0 AND on_hand_qty >= reserved_qty)` ở tầng InnoDB.
   - **Chống Thanh toán hai lần (`Payment Service`):** Kết hợp khóa dòng `SELECT ... FOR UPDATE`, ràng buộc `UNIQUE(idempotency_digest)` trên `payment_callbacks`, `UNIQUE(method_code, external_reference)` trên `payment_reconciliations`, và `CHECK` bất biến trạng thái `PAID` trên bảng `payments`.
