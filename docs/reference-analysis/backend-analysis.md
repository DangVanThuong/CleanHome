# 3. PHÂN TÍCH BACKEND (BACKEND ANALYSIS)

**Dự án đích:** CleanHome 2.0  
**Phạm vi khảo sát:** Toàn bộ thư mục `backend/` của repository `Web_DichVuTaiNha`  

---

## 3.1. Tổng quan Kiến trúc Backend hiện tại

Backend của dự án tham khảo được viết bằng **Node.js (ESM - JavaScript thuần, không dùng TypeScript)**, chia thành **1 API Gateway**, **7 dịch vụ nghiệp vụ**, và **1 thư mục `shared/`**:

| Service | Thư mục | Cổng Portal | Cổng Native Staff | Trách nhiệm trong dự án tham khảo |
|---|---|---|---|---|
| **API Gateway** | `backend/api-gateway` | `4000` | — | Điểm vào `/api/v1/*`, proxy HTTP request/cookie tới các service đích, xử lý riêng endpoint GET cho VNPAY IPN. Không kết nối DB. |
| **Auth Service** | `backend/auth-service` | `4001` | `4401` | Đăng ký Customer, đăng nhập Customer/Portal, cấp JWT RS256, cung cấp JWKS và endpoint `/internal/v1/introspect`. |
| **User Service** | `backend/user-service` | `4002` | — | Hồ sơ cá nhân Customer (`/users/me`), địa chỉ mặc định, và CRUD quản lý tài khoản của Admin (`/admin/accounts`). |
| **Catalog Service** | `backend/service-service` | `4003` | — | Gánh **cả hai mảng**: Danh mục & Dịch vụ vệ sinh (`/catalog/services`, `/admin/services`) **LẪN** Danh mục sản phẩm, Sản phẩm và Giữ/Trừ tồn kho (`/catalog/products`, `/admin/products`, `/internal/v1/product-reservations`). |
| **Order Service** | `backend/order-service` | `4004` | `4404` | Tạo và quản lý cả **Đơn đặt dịch vụ** (`/orders`, `/admin/orders`, staffing, reschedule, cancellation) **LẪN** **Đơn mua sản phẩm** (`/product-orders`, `/admin/product-orders`, fulfillment, product delivery). |
| **Staff Service** | `backend/staff-service` | `4005` | `4405` | Hồ sơ nhân viên, chi nhánh, lịch rảnh (`availability`), thông báo nhân viên, ước tính thu nhập và chuyển trạng thái công việc được giao (`/staff/jobs`, `/staff/me/*`). |
| **Payment Service** | `backend/payment-service` | `4006` | — | Thanh toán mô phỏng v1 (`/payments`) và Sổ thanh toán v2 (`/payment-ledger/*`, `/admin/payment-ledger/*`) hỗ trợ `CASH`, `BANK_TRANSFER`, `VNPAY` Sandbox. |
| **Review Service** | `backend/review-service` | `4007` | — | Đánh giá đơn dịch vụ sau khi hoàn thành và kiểm duyệt đánh giá từ phía Admin (`/reviews`, `/admin/reviews`). |

---

## 3.2. Phân tích Vấn đề Lớn nhất: Kiến trúc "Hai Tầng Chồng Chéo" (Dual-Stack)

Khi đọc sâu vào `auth-service`, `order-service`, và `staff-service`, mỗi service này chứa **hai ứng dụng HTTP hoàn toàn khác nhau** trong cùng một thư mục (`src/app.js` và `src/app.staff.js`):

1. **Tầng Portal (`createPortalApp`):**
   - Khởi chạy qua `backend/scripts/start-customer.js` (cổng `4000`–`4007`).
   - **Không dùng Express.js** ở tầng chính mà tự viết một mini HTTP framework bằng `node:http` trong `backend/shared/http.js` (`createHttpApp`), tự cắt chuỗi regex URL, tự đọc stream JSON body (giới hạn 64KB), tự xử lý CORS. (Chỉ có một vài router con ghép thêm sau này như `admin-product-routes.js` mới bọc `express.Router()`).
   - Các thư mục chuẩn MVC như `src/controllers/`, `src/routes/`, `src/models/`, `src/services/` đều tồn tại trong cây thư mục nhưng **bên trong chỉ chứa file `.gitkeep` rỗng**! Toàn bộ code thực tế bị dồn thẳng vào các file khổng lồ ở `src/` (ví dụ `order-service/src/app.js` dài 565 dòng và `order-service/src/repository.portal.js` nặng tới **90.8 KB**).
2. **Tầng Native Staff (`app.staff.js`):**
   - Khởi chạy riêng lẻ ở cổng `4401`, `4404`, `4405` bằng **Express.js** thực sự, có `package.json` riêng trong từng thư mục con.
   - Dùng cơ chế xác thực Bearer JWT riêng (kết hợp bảng vault thông tin đăng nhập riêng và Next.js BFF ở `frontend/apps/staff`), tách rời khỏi hệ thống Portal Auth ở cổng `4001`.

> **Nhận định kiến trúc cho CleanHome 2.0:** Sự chia tách Portal Stack vs Native Staff Stack là hệ quả lịch sử khi ghép bài làm của các thành viên khác nhau trong nhóm cũ. Khi xây dựng mới **CleanHome 2.0**, tuyệt đối **KHÔNG lặp lại mô hình dual-stack này**. Toàn bộ microservices phải thống nhất **100% trên Express.js**, dùng chung một chuẩn cấu trúc thư mục (`routes -> controllers -> services -> repositories -> middlewares`) và đi qua **1 API Gateway duy nhất**.

---

## 3.3. Cấu trúc API & Giao tiếp Liên Service (Inter-service Communication)

### A. Chuẩn REST API công khai (`/api/v1/*`)
- **Envelope phản hồi nhất quán:**
  - Thành công: `{ "data": ... }`
  - Thất bại: `{ "error": { "code": "MÃ_LỖI_VIẾT_HOA", "message": "Thông báo tiếng Việt an toàn", "fields": {...} }, "requestId": "uuid" }`
  - Không bao giờ trả stack trace, câu lệnh SQL hay thông tin nhạy cảm ra trình duyệt.
- **API Gateway Routing (`api-gateway/src/app.js`):**
  - Định nghĩa danh sách tĩnh `[method, path, targetService]` và dùng `fetch` (timeout 10 giây) chuyển tiếp request, `Origin` header và `Cookie` / `Set-Cookie` giữa trình duyệt và service đích.
  - Riêng webhook server-to-server `/api/v1/payment-ledger/vnpay/ipn` (GET) được tách nhánh xử lý riêng, không yêu cầu Cookie/Origin trình duyệt mà xác thực bằng chữ ký HMAC của VNPAY và luôn chuẩn hóa mã phản hồi `{ RspCode, Message }`.

### B. Giao tiếp Nội bộ (`/internal/v1/*`)
- Các service gọi nhau đồng bộ qua HTTP bằng `createInternalClient(config, caller)` (`backend/shared/service-client.js`) với timeout 5 giây.
- **Xác thực Service-to-Service:** Gửi cặp header `X-Internal-Caller: <service_name>` và `X-Internal-Token: <shared_secret_32+_chars>`. Service nhận dùng `timingSafeEqual` và danh sách whitelist `callers: ['order', ...]` để kiểm tra quyền gọi nội bộ.
- **Nhược điểm hiệu năng hiện tại:**
  - Trong `payment-service` và `review-service`, để lấy danh sách thanh toán/đánh giá của khách hàng, hàm `ownedOrders()` gọi vòng lặp tối đa 100 trang sang `order-service` (`/internal/v1/customers/:id/orders?page=...`) chỉ để gom danh sách `orderId` rồi mới lọc trong DB của mình (N+1 / fan-out anti-pattern). Giải pháp đúng ở CleanHome 2.0 là lưu sẵn `customer_id` có index ngay trên bảng `payments` (như `payment_intents` v2 đã sửa) và `reviews`.

---

## 3.4. Authentication & Authorization (Xác thực & Phân quyền)

### Hiện trạng trong bản tham khảo
1. **Mật khẩu:** Sử dụng thuật toán `scrypt` của `node:crypto` (có giới hạn concurrency chống DoS CPU khi băm mật khẩu đồng thời và dùng `dummy` hash chống timing-attack dò tài khoản).
2. **Token & Cookie (Portal Auth):**
   - Ký **JWT RS256** (khóa bất đối xứng RSA >= 2048-bit, công bố public key qua `/api/v1/auth/jwks`).
   - Lưu JWT trong cookie `HttpOnly; SameSite=Lax; Path=/` (tên mặc định `cleanhome_access`), không lưu token vào `localStorage` để chống XSS.
   - Bảo vệ CSRF cho các request thay đổi dữ liệu (`POST/PUT/PATCH/DELETE`) bằng cách bắt buộc kiểm tra header `Origin` khớp với danh sách origin được phép theo từng role (`CUSTOMER_ORIGIN`, `STAFF_ORIGIN`, `ADMIN_ORIGIN`) và `Content-Type: application/json`.
3. **Điểm yếu lớn của Quản lý Phiên (Session Management) hiện tại:**
   - Portal Auth (`auth-service/src/app.js`) giữ danh sách phiên hoạt động trong biến `const sessions = new Map()` trên RAM (giới hạn 10.000 phiên). Khi khởi động lại `auth-service`, toàn bộ người dùng bị đăng xuất; đồng thời không thể scale nhiều instance.
   - Mỗi request được bảo vệ ở các service khác (`createAuthenticator` trong `service-client.js`) đều thực hiện **2 cuộc gọi HTTP nội bộ liên tiếp** sang `auth-service` (`GET /api/v1/auth/jwks` mà không cache + `POST /internal/v1/introspect`), gây độ trễ không cần thiết trên mọi API call.
   - Ngược lại, một số router viết sau (`shared/session-auth.js`) lại tự verify JWT bằng `JWT_PUBLIC_KEY` rồi **truy vấn thẳng vào bảng `users` trong MySQL** từ bên trong `order-service` và `service-service` — vi phạm nguyên tắc cô lập database của Microservices.
4. **Phân quyền (RBAC):**
   - Dựa trên 3 vai trò cố định trong cột `users.role`: `CUSTOMER`, `EMPLOYEE` (ánh xạ sang `staff`), và `ADMIN`.
   - Kiểm tra chặt cả quyền sở hữu tài nguyên (resource ownership): Customer chỉ đọc/sửa được đơn hàng của chính `principal.sub`; Staff chỉ xem và cập nhật được `assignment` được giao cho `employee_id` gắn với `user_id` của mình.

---

## 3.5. Các Điểm Sáng về Kỹ thuật Nghiệp vụ Backend nên Kế thừa

Dù cấu trúc tổ chức file và dual-stack còn rối, mã nguồn backend tham khảo có **nhiều kỹ thuật thiết kế an toàn giao dịch rất đáng giá** mà CleanHome 2.0 nên học hỏi:

1. **Zero-Trust với dữ liệu từ Client:** Không bao giờ nhận `userId`, `role`, `status`, `price`, hay `totalAmount` từ body của khách hàng. Client chỉ gửi `expectedUnitPrice` để server đối chiếu — nếu giá trong DB vừa thay đổi thì trả `409 PRICE_CHANGED` yêu cầu khách xác nhận lại.
2. **Idempotency & Chống tạo đơn trùng:** Mọi thao tác quan trọng (tạo booking, tạo đơn mua sản phẩm, chuyển trạng thái việc của Staff, xác nhận thanh toán, Admin CRUD) đều gắn `requestKey` hoặc `operationId` (UUID v4) kèm `request_hash` (SHA-256 của payload) để mạng chập chờn retry lại vẫn trả về đúng kết quả cũ mà không nhân đôi đơn hàng hay trừ kho hai lần.
3. **Optimistic Concurrency Control (OCC):** Sử dụng `revision` hoặc `expectedVersion` (hash phiên bản trước khi sửa) trong các API cập nhật của Admin và Staff để chống ghi đè dữ liệu khi hai người cùng thao tác trên một đơn/sản phẩm.
4. **Kiểm tra chữ ký VNPAY nghiêm ngặt (`vnpay-sandbox.js`):** Sắp xếp tham số chuẩn xác, ký HMAC-SHA512, so sánh bằng `timingSafeEqual`, kiểm tra khớp `vnp_TmnCode`, `vnp_Amount` (nhân 100), kiểm tra `vnp_ResponseCode === '00'` & `vnp_TransactionStatus === '00'`, và không bao giờ tin dữ liệu chỉ gửi về qua trình duyệt (`vnp_ReturnUrl`) để chốt trạng thái tiền.

---

## 3.6. Đề xuất Tái cấu trúc Backend cho CleanHome 2.0

1. **Tách `service-service` quá tải thành 3 service đúng theo Kiến trúc Mục tiêu của CleanHome 2.0:**
   - `Catalog Service`: Chỉ phụ trách Danh mục dịch vụ & Dịch vụ vệ sinh.
   - `Product Service`: Phụ trách Danh mục sản phẩm, Sản phẩm & Hình ảnh sản phẩm.
   - `Inventory Service`: Phụ trách Tồn kho (`inventories`), Lịch sử nhập/xuất (`stock_movements`) và Giữ hàng có thời hạn (`stock_reservations`).
2. **Tách rõ 2 Aggregate trong `Order Service`:**
   - Module `service-orders` (Booking vòng đời đặt lịch vệ sinh) và Module `product-orders` (Đơn mua sản phẩm trực tuyến), tuyệt đối không nhét chung vào một file repository 90KB.
3. **Chuẩn hóa Auth & Gateway:**
   - Dùng **Access Token (JWT ngắn hạn, verify stateless tại Gateway/Service qua cached JWKS hoặc Public Key)** kết hợp **Refresh Token lưu trong bảng `refresh_tokens` của MySQL** (thay vì `Map` trên RAM) để phiên đăng nhập bền vững qua các lần restart.
   - API Gateway xác thực JWT, gắn thông tin định danh đã ký/xác thực (hoặc chuyển tiếp Bearer token nội bộ kèm `X-Correlation-Id`), giúp các service nghiệp vụ không phải chọc thẳng vào bảng `users` của Auth/User Service.
