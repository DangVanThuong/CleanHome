# CLEANHOME 2.0 — DATABASE ARCHITECTURE

## 1. Tổng quan Kiến trúc Database-per-Service

CleanHome 2.0 áp dụng mô hình **Database-per-Service** trên nền tảng **MySQL 8.0 (`InnoDB`, `utf8mb4_0900_ai_ci`, lưu trữ thời gian chuẩn `UTC`)**.

Mỗi Microservice sở hữu **một Database Schema độc lập** và kết nối bằng **tài khoản MySQL phân quyền tối thiểu riêng biệt**. API Gateway tuyệt đối không kết nối tới MySQL.

```mermaid
flowchart TD
    GW["API Gateway (:4000)<br/>No Database Connection"]

    subgraph Services["Backend Microservices"]
        S_AUTH["Auth Service (:4001)"]
        S_USER["User Service (:4002)"]
        S_CAT["Catalog Service (:4003)"]
        S_PROD["Product Service (:4004)"]
        S_ORD["Order Service (:4005)"]
        S_STF["Staff Service (:4006)"]
        S_INV["Inventory Service (:4007)"]
        S_PAY["Payment Service (:4008)"]
    end

    subgraph MySQL["MySQL 8.0 Server (8 Isolated Schemas + 8 Least-Privilege Accounts)"]
        DB_AUTH[("cleanhome_auth<br/>user: ch_auth_svc")]
        DB_USER[("cleanhome_user<br/>user: ch_user_svc")]
        DB_CAT[("cleanhome_catalog<br/>user: ch_catalog_svc")]
        DB_PROD[("cleanhome_product<br/>user: ch_product_svc")]
        DB_ORD[("cleanhome_order<br/>user: ch_order_svc")]
        DB_STF[("cleanhome_staff<br/>user: ch_staff_svc")]
        DB_INV[("cleanhome_inventory<br/>user: ch_inventory_svc")]
        DB_PAY[("cleanhome_payment<br/>user: ch_payment_svc")]
    end

    GW --> S_AUTH & S_USER & S_CAT & S_PROD & S_ORD & S_STF & S_INV & S_PAY

    S_AUTH --> DB_AUTH
    S_USER --> DB_USER
    S_CAT --> DB_CAT
    S_PROD --> DB_PROD
    S_ORD --> DB_ORD
    S_STF --> DB_STF
    S_INV --> DB_INV
    S_PAY --> DB_PAY
```

---

## 2. Ma trận Quyền sở hữu Dữ liệu (Data Ownership Matrix)

| Microservice          | Schema sở hữu         | Tài khoản MySQL riêng | Số bảng nghiệp vụ | Phạm vi trách nhiệm dữ liệu độc quyền                                                                                                                                              |
| --------------------- | --------------------- | --------------------- | ----------------: | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Auth Service**      | `cleanhome_auth`      | `ch_auth_svc`         |                 7 | Vai trò (`CUSTOMER`, `STAFF`, `ADMIN`), quyền hạn, thông tin đăng nhập đã băm (`scrypt`), refresh tokens, password reset tokens, lịch sử đăng nhập.                                |
| **User Service**      | `cleanhome_user`      | `ch_user_svc`         |                 3 | Danh bạ người dùng, hồ sơ cá nhân, sổ địa chỉ (địa chỉ sử dụng dịch vụ & địa chỉ nhận hàng). **Không lưu mật khẩu.**                                                               |
| **Catalog Service**   | `cleanhome_catalog`   | `ch_catalog_svc`      |                 5 | Danh mục dịch vụ vệ sinh, dịch vụ, gói tùy chọn, bảng giá theo hiệu lực, hình ảnh dịch vụ.                                                                                         |
| **Product Service**   | `cleanhome_product`   | `ch_product_svc`      |                 7 | Danh mục sản phẩm vệ sinh, sản phẩm, biến thể SKU, thuộc tính kỹ thuật, hình ảnh và giỏ hàng (`carts`, `cart_items`). **Không lưu số lượng tồn kho.**                              |
| **Order Service**     | `cleanhome_order`     | `ch_order_svc`        |                 9 | Tách biệt 2 Aggregate: **Đơn đặt dịch vụ** (5 bảng) và **Đơn mua sản phẩm** (4 bảng). Tách rõ `order_status` và `payment_status`.                                                  |
| **Staff Service**     | `cleanhome_staff`     | `ch_staff_svc`        |                 4 | Hồ sơ nhân viên vệ sinh, lịch thực hiện đơn dịch vụ, khung giờ làm việc khả dụng, lịch sử thực hiện dịch vụ. **Không nhận giao đơn sản phẩm.**                                     |
| **Inventory Service** | `cleanhome_inventory` | `ch_inventory_svc`    |                 6 | Kho hàng, tồn kho thực tế (`on_hand_qty`), tồn giữ chỗ (`reserved_qty`), tồn khả dụng (`available_qty`), giao dịch kho, biến động kho, giữ chỗ khi checkout và kiểm kê/điều chỉnh. |
| **Payment Service**   | `cleanhome_payment`   | `ch_payment_svc`      |                 5 | Phương thức thanh toán (`CASH`, `BANK_TRANSFER`, `VNPAY`), khoản thanh toán gắn duy nhất 1 loại đơn, giao dịch thanh toán, callback idempotent và biên bản đối soát.               |

---

## 3. Các Nguyên tắc Kiến trúc Cốt lõi

1. **Không truy cập xuyên Schema:** Không có bất kỳ Foreign Key hay câu lệnh `JOIN / SELECT / UPDATE` nào vượt qua ranh giới hai schemas. Ở tầng MySQL 8.0, tài khoản của từng service chỉ được `GRANT` trên duy nhất schema mà service đó sở hữu.
2. **Độ chính xác tiền tệ & Thời gian chuẩn:**
   - Toàn bộ giá tiền và giá trị giao dịch sử dụng kiểu `DECIMAL(15, 2)` (driver `mysql2` cấu hình `decimalNumbers: false` để đọc chuỗi chính xác, tránh sai số dấu phẩy động).
   - Toàn bộ thời điểm lưu bằng `DATETIME(3)` theo múi giờ **`UTC`** (`timezone: 'Z'`).
3. **Tách biệt Vòng đời Nghiệp vụ:**
   - `service_orders` và `product_orders` là hai tập bảng hoàn toàn riêng biệt trong `cleanhome_order`.
   - Trạng thái vận hành đơn (`order_status`) và trạng thái thanh toán (`payment_status`) luôn là hai trường độc lập.
   - Nhân viên vệ sinh (`Staff Service`) chỉ gắn với `service_order_id`, tuyệt đối không gắn với `product_order_id`.
4. **Quản lý Connection Pool & Health Check trung thực:**
   - Mỗi service khởi tạo một instance `IsolatedMysqlDatabase` (`packages/shared/src/database.ts`) với connection pool riêng và tự động đóng pool khi nhận tín hiệu `SIGINT` / `SIGTERM`.
   - `/health/live` phản ánh tiến trình ứng dụng còn sống (`200 OK`); `/health/ready` chỉ trả `200 OK` khi kết nối MySQL thực tế thành công và xác minh đủ các bảng nghiệp vụ của schema.
