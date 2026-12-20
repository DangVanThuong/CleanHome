# 7. ĐỀ XUẤT KIẾN TRÚC & XÂY DỰNG CLEANHOME 2.0 (RECOMMENDATIONS)

**Dự án đích:** CleanHome 2.0  
**Mục tiêu:** Tổng hợp các quyết định kiến trúc, phân loại rõ những gì giữ lại / cải tiến / loại bỏ / bổ sung, và những lưu ý kỹ thuật cốt lõi trước khi bước vào giai đoạn Thiết kế chi tiết & Lập trình.

---

## 7.1. Bảng Tổng hợp Quyết định: Giữ lại – Cải tiến – Loại bỏ – Bổ sung

### A. Những gì NÊN GIỮ LẠI (Kế thừa tinh hoa từ bản tham khảo)
1. **Hai trụ cột kinh doanh rõ ràng:** Đặt dịch vụ vệ sinh tại nhà & Mua sản phẩm vệ sinh trực tuyến (độc lập với nhau, có gợi ý sản phẩm liên quan tùy chọn trên trang dịch vụ).
2. **Mô hình 3 phân hệ người dùng độc lập trên Frontend:** `Customer`, `Staff`, `Admin` đặt trong cùng một Monorepo workspace, chia sẻ UI primitives và TypeScript contracts.
3. **Bố cục giao diện & Hệ thiết kế "Hướng B – Tin cậy":**
   - Bảng màu Navy `#0f1f3d` + Blue `#2563eb` trên nền sáng `#ffffff`/`#f4f6fa`, đường kẻ phân vùng `1.5px`, font chữ `Be Vietnam Pro`, hệ thống Badge trạng thái kèm icon và chuẩn Accessibility (WCAG contrast, touch target >= 44px, focus ring, reduced-motion).
   - Bố cục đặc trưng của từng vai trò: Customer (Top Header + Hero + Wizard đặt lịch 4 bước), Staff (Topbar + Mobile Bottom Nav 5 tab + thẻ Navy "Việc tiếp theo" + Tracker dọc cập nhật tiến độ), Admin (Sidebar trái Navy cố định chia nhóm Điều hành/Quản lý + Header Breadcrumb + Table chuyển sang Card trên mobile).
4. **Các nguyên tắc an toàn nghiệp vụ ở Backend:**
   - Server tính giá 100%, đối chiếu `expectedUnitPrice` từ client để chống lệch giá.
   - Chống tạo đơn trùng bằng `Idempotency-Key` / `requestKey`.
   - Tách tồn kho vật lý và tồn kho giữ chỗ (`reserved_quantity`) bằng transaction khóa dòng an toàn.
   - Không bao giờ đánh dấu đơn `PAID` chỉ từ tín hiệu trình duyệt; xác minh chữ ký HMAC server-side cho VNPAY và quy trình xác nhận có mã chứng từ + audit log cho `CASH` và `BANK_TRANSFER`.

---

### B. Những gì CẦN CẢI TIẾN (Nâng cấp kiến trúc & chất lượng)
1. **Hợp nhất Backend về 1 chuẩn duy nhất (Node.js + Express.js + TypeScript/ESM sạch):**
   - Xóa bỏ tình trạng chạy 2 stack song song (custom `node:http` Portal stack vs `Express` Native Staff stack). Tất cả Microservices dùng **Express.js** với cấu trúc phân tầng rõ ràng (`routes -> controllers -> services -> repositories -> middlewares -> validators`).
2. **Thiết lập Ranh giới Dữ liệu Microservices thực thụ trên MySQL 8:**
   - Tách schema/database riêng cho từng Microservice (trên cùng 1 MySQL 8 instance ở môi trường dev), nghiêm cấm một service `JOIN` hoặc `SELECT/UPDATE` trực tiếp bảng của service khác, và không đặt Foreign Key xuyên qua ranh giới hai service.
3. **Chuẩn hóa Authentication & Session:**
   - Thay thế `Map` lưu session trên RAM của bản cũ bằng mô hình **JWT Access Token ngắn hạn + Refresh Token lưu trong bảng `refresh_tokens` (MySQL)**, lưu qua `HttpOnly` cookie, dùng thống nhất cho cả Customer, Staff và Admin qua API Gateway (loại bỏ tầng Staff Next.js BFF riêng lẻ).
4. **Chuẩn hóa Next.js App Router & Xóa bỏ Mock Store:**
   - Thay thế route catch-all `[[...slug]]` và component `<Portal>` khổng lồ bằng **file-based routing chuẩn của Next.js App Router**.
   - Loại bỏ toàn bộ `localStorage` demo store (`mock-data.ts`, `store.ts`); 100% màn hình đọc/ghi từ API thật.
5. **Đồng bộ hóa UI/UX:**
   - Tối ưu lại thanh Header của Customer (đưa các mục cá nhân vào User Dropdown để không vỡ bố cục ở `1024px–1440px`), thêm section Sản phẩm nổi bật trên Trang chủ, và áp dụng đồng bộ style Hướng B cho các trang Sản phẩm / Giỏ hàng / Checkout.

---

### C. Những gì KHÔNG CẦN TRIỂN KHAI trong MVP CleanHome 2.0 (Loại bỏ để giữ hệ thống tinh gọn)
1. **Không triển khai luồng phân công Staff đi giao đơn sản phẩm lẻ** (`011_product_staff_delivery`, màn hình `/giao-san-pham` trên cổng Staff) — Staff chỉ nhận và thực hiện công việc dịch vụ vệ sinh; đơn mua sản phẩm đi theo quy trình xử lý/giao hàng riêng của Admin.
2. **Không triển khai các bảng/module ngoài phạm vi cốt lõi đã nêu trong `schema.sql` cũ:**
   - Gói thuê bao định kỳ (`service_packages`, `package_items`, `subscriptions`, `entitlements`).
   - Mã khuyến mãi (`vouchers`, `voucher_services`, `voucher_redemptions`) — để dành cho giai đoạn mở rộng sau MVP.
   - Chia sẻ doanh thu/quyết toán lương tự động (`revenue_shares`, màn hình `/thu-nhap` của Staff).
   - Hệ thống hội thoại & Chatbot AI (`conversations`, `messages`, màn hình `/ho-tro` của Staff).
   - Các module gamification/bản đồ mở rộng của Staff (`/thanh-tich`, `/khu-vuc` Google Maps nâng cao) và trang xuất dữ liệu demo `/du-lieu`.
   - Hoàn tiền tự động (`refund_obligations`, `refund_transactions`) — theo tài liệu định hướng, Refund là tính năng mở rộng sau khi MVP ổn định.

---

### D. Những chức năng CÒN THIẾU trong bản tham khảo CẦN BỔ SUNG cho CleanHome 2.0
1. **Quản lý Địa chỉ Khách hàng (`customer_addresses`) hoạt động E2E:** CRUD địa chỉ không ép buộc phải có tọa độ GPS, hỗ trợ chọn địa chỉ đã lưu ngay trong cả luồng Đặt dịch vụ lẫn Checkout sản phẩm.
2. **Giỏ hàng đồng bộ Server-side (`carts`, `cart_items`):** Lưu giỏ hàng vào MySQL cho khách đã đăng nhập, hỗ trợ gộp giỏ hàng tạm khi đăng nhập để không mất dữ liệu khi tải lại trang.
3. **Vòng đời Đơn sản phẩm (`Product Order`) hoàn chỉnh E2E:** Bổ sung đầy đủ các bước chuyển trạng thái rõ ràng từ lúc tạo đơn -> giữ kho -> thanh toán -> Admin xác nhận -> chuẩn bị/giao hàng -> giao thành công (trừ kho thật) hoặc hủy đơn (giải phóng kho), tách riêng `order_status` và `payment_status`.
4. **Quản lý Kho chuyên biệt (`Inventory Service` & Admin Inventory UI):**
   - Bổ sung cơ chế giữ hàng có thời hạn (`expires_at` trên `stock_reservations`) và job thu hồi giữ chỗ quá hạn.
   - Bổ sung chức năng ghi nhận **Nhập kho / Xuất kho / Điều chỉnh tồn** và theo dõi **Lịch sử biến động kho (`stock_movements`)**.
5. **CRUD Danh mục Dịch vụ (`service_categories`) cho Admin:** Bổ sung API và giao diện quản lý danh mục dịch vụ (bản cũ mới chỉ có CRUD danh mục sản phẩm).
6. **Admin Dashboard hợp nhất 2 mảng kinh doanh:** Hiển thị số liệu thực tế từ API cho cả **Đơn dịch vụ** lẫn **Đơn sản phẩm**, doanh thu theo từng mảng, tổng khách hàng/nhân viên và danh sách đơn cần xử lý.

---

## 7.2. Đề xuất Phân ranh giới Microservices & Database Ownership cho CleanHome 2.0

Tuân thủ chặt chẽ Mục 8 và Mục 9 của Kế hoạch CleanHome 2.0, hệ thống Backend MVP gồm **9 Services cốt lõi** (còn `Review Service` và `Notification Service` có thể bổ sung ở pha hoàn thiện/mở rộng):

```mermaid
flowchart TD
    subgraph FE["Frontend Monorepo (Next.js + React + TypeScript)"]
        C["Customer App (:3001)"]
        S["Staff App (:3002)"]
        A["Admin App (:3003)"]
    end

    GW["API Gateway (:4000)<br/>Express.js · Routing · JWT Verify · Rate Limit · Correlation ID"]

    C --> GW
    S --> GW
    A --> GW

    subgraph MS["Backend Microservices (Node.js + Express.js)"]
        AUTH["Auth Service<br/>DB: cleanhome_auth"]
        USER["User Service<br/>DB: cleanhome_user"]
        CAT["Catalog Service<br/>DB: cleanhome_catalog"]
        PROD["Product Service<br/>DB: cleanhome_product"]
        INV["Inventory Service<br/>DB: cleanhome_inventory"]
        ORD["Order Service<br/>DB: cleanhome_order"]
        STF["Staff Service<br/>DB: cleanhome_staff"]
        PAY["Payment Service<br/>DB: cleanhome_payment"]
    end

    GW --> AUTH
    GW --> USER
    GW --> CAT
    GW --> PROD
    GW --> INV
    GW --> ORD
    GW --> STF
    GW --> PAY

    ORD -. "Kiểm tra giá/dịch vụ" .-> CAT
    ORD -. "Kiểm tra giá/SP & Giữ/Trừ kho" .-> PROD
    ORD -. "Reserve / Confirm / Release" .-> INV
    ORD -. "Phân công & Tiến độ việc" .-> STF
    PAY -. "Đồng bộ trạng thái thanh toán" .-> ORD
```

### Bảng phân quyền sở hữu dữ liệu (Database Ownership Matrix)

| Microservice | Schema sở hữu (MySQL 8) | Các bảng chính do Service độc quyền Ghi/Đọc |
|---|---|---|
| **Auth Service** | `cleanhome_auth` | `auth_accounts` (hoặc `users` phần định danh/mật khẩu), `roles`, `permissions`, `role_permissions`, `refresh_tokens` |
| **User Service** | `cleanhome_user` | `user_profiles`, `customer_addresses` |
| **Catalog Service** | `cleanhome_catalog` | `service_categories`, `services`, `service_images`, `service_prices` |
| **Product Service** | `cleanhome_product` | `product_categories`, `products`, `product_images`, `carts`, `cart_items` *(hoặc đặt Cart làm module riêng rõ ràng)* |
| **Inventory Service** | `cleanhome_inventory` | `inventories`, `stock_movements`, `stock_reservations` |
| **Staff Service** | `cleanhome_staff` | `staff_profiles` (`employees`), `staff_schedules`, `staff_assignments` |
| **Order Service** | `cleanhome_order` | **Module Dịch vụ:** `service_orders`, `service_order_items`, `service_order_status_history`<br/>**Module Sản phẩm:** `product_orders`, `product_order_items`, `product_order_status_history` |
| **Payment Service** | `cleanhome_payment` | `payments`, `payment_transactions`, `payment_status_history` |

---

## 7.3. Những Điểm Cần Đặc Biệt Lưu Ý Khi Xây Dựng Mới

1. **Chuẩn hóa Môi trường Chạy Local Đơn giản (Developer Experience):**
   - Bản tham khảo bắt lập trình viên mở tới 8 terminal riêng biệt và chạy nhiều bước tạo key thủ công phức tạp. CleanHome 2.0 cần cung cấp **1 lệnh khởi chạy đồng bộ** (ví dụ qua `concurrently`/`turbo` hoặc `docker-compose` cho MySQL 8 + migration runner có thứ tự + seed script an toàn) để mọi thành viên cài mới trên máy bất kỳ đều chạy được ngay.
2. **Quản lý Giao dịch Xuyên Service (Saga / Orchestration gọn nhẹ):**
   - Với luồng **Checkout Sản phẩm**: `Order Service` đóng vai trò Orchestrator: (1) Lấy thông tin & giá SP từ `Product Service` -> (2) Gọi `Inventory Service` tạo `stock_reservation` có `expires_at` (ví dụ 15–30 phút cho VNPAY, hoặc giữ cho tới khi Admin xác nhận/hủy với COD/Bank Transfer) -> (3) Tạo `product_order` trong transaction của `Order Service` -> (4) Khởi tạo bản ghi thanh toán bên `Payment Service`. Nếu bước sau thất bại, gọi hàm bù trừ (compensating action) giải phóng reservation ngay lập tức.
3. **Tách biệt Vòng đời Trạng thái (State Machines):**
   - Không bao giờ gộp trạng thái thanh toán vào trạng thái đơn hàng. Ví dụ: một đơn dịch vụ làm xong trả tiền mặt có thể có `order_status = COMPLETED` trong khi `payment_status` đang chờ xác nhận thu tiền `UNPAID -> PAID`; hoặc đơn sản phẩm thanh toán VNPAY thành công ngay lúc đặt sẽ có `payment_status = PAID` trong khi `order_status` mới ở bước `CONFIRMED -> SHIPPING`.
4. **Kiểm soát chặt cấu hình VNPAY & Thanh toán:**
   - Tách toàn bộ cấu hình nhạy cảm (`VNP_TMNCODE`, `VNP_HASHSECRET`, `VNP_URL`, `VNP_RETURNURL`, khóa JWT) ra biến môi trường `.env` (có `.env.example` mẫu rõ ràng, tuyệt đối không commit secret vào Git).
   - Xử lý IPN callback từ VNPAY hoàn toàn idempotent theo mã giao dịch và kiểm tra khớp số tiền `amount_vnd` trước khi cập nhật `PAID`.
5. **Tuân thủ Lộ trình Triển khai Từng bước (Incremental Delivery):**
   - Không viết ôm đồm cả hệ thống trong một lần. Đi đúng lộ trình ưu tiên: **(1) Kiến trúc, ERD & OpenAPI Contract -> (2) Nền tảng Workspace, MySQL Migrations, Gateway, Auth & User/Address -> (3) Luồng Dịch vụ (Customer - Admin - Staff) -> (4) Luồng Sản phẩm, Giỏ hàng & Kho -> (5) Thanh toán CASH / BANK TRANSFER / VNPAY -> (6) Dashboard & Kiểm thử E2E.**
