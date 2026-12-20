# 5. PHÂN TÍCH LUỒNG NGHIỆP VỤ (BUSINESS FLOW ANALYSIS)

**Dự án đích:** CleanHome 2.0  
**Phạm vi khảo sát:** Đối chiếu chi tiết 9 mảng nghiệp vụ từ mã nguồn `Web_DichVuTaiNha` với yêu cầu mục tiêu của CleanHome 2.0  

---

## 5.1. Đặt dịch vụ vệ sinh tại nhà (Service Booking Flow)

### Hiện trạng trong Dự án tham khảo
1. **Khám phá & Chọn dịch vụ:**
   - Dịch vụ được chia thành 3 nhóm hiển thị: `Vệ sinh` (`ve-sinh`), `Chăm sóc` (`cham-soc`), `Bảo dưỡng` (`bao-duong`). Riêng nhóm `Vệ sinh` chia tiếp thành `Phòng trọ`, `Nhà ở gia đình`, `Khác`.
   - Hỗ trợ 3 chế độ báo giá (`pricingMode` trong `customer_config`): `fixed` (giá cố định), `reference` (giá tham khảo), `survey` (cần khảo sát thực tế).
2. **Wizard Đặt lịch 4 bước (`/dat-dich-vu`):**
   - **Bước 1 (Dịch vụ):** Chọn dịch vụ và nhập khối lượng/số lượng (`quantity >= minQuantity`). Hệ thống tính tạm tính tiền và thời lượng dự kiến (`baseMinutes + quantity * minutesPerUnit`).
   - **Bước 2 (Thông tin nhà ở):** Nhập tên liên hệ, SĐT, địa chỉ, loại nhà (`phong-tro`, `can-ho`, `nha-pho`, `biet-thu`, `van-phong`), thông tin thú cưng (`hasPets`), và bắt buộc nhập `diện tích / số phòng / số tầng` nếu là dịch vụ vệ sinh nhà ở/phòng trọ.
   - **Bước 3 (Ngày giờ):** Chỉ cho phép đặt lịch trong tương lai theo bước nhảy **30 phút** nằm trong 2 ca bắt đầu cố định theo giờ Việt Nam (`UTC+7`): **Sáng `07:00–10:30`** hoặc **Chiều `13:00–16:00`**.
   - **Bước 4 (Kiểm tra & Thanh toán):** Xem lại toàn bộ yêu cầu, chọn phương thức thanh toán (`CASH`, `BANK_TRANSFER`, `VNPAY`), sinh `requestKey` (UUID) và gửi `POST /api/v1/orders` kèm `expectedUnitPrice`.
3. **Tiếp nhận, Điều phối & Thực hiện:**
   - `Order Service` kiểm tra dịch vụ đang `active`, giá khớp `expectedUnitPrice`, chi nhánh mặc định `ACTIVE`, rồi lưu `bookings` (`PENDING`) + `booking_items` (snapshot giá & tên dịch vụ).
   - **Admin** xem đơn trong `/don-dich-vu` -> vào `/don/[id]` xác nhận đơn và phân công 1 hoặc nhiều nhân viên (`assignments`), hỗ trợ thay nhân viên hoặc đổi lịch hẹn.
   - **Staff** đăng nhập cổng Staff -> thấy công việc trong `/cong-viec` -> cập nhật tuần tự theo máy trạng thái (FSM): `ASSIGNED (waiting)` -> `ACCEPTED (accepted)` -> `IN_PROGRESS (in_progress)` -> `COMPLETED/DONE (done)`. Khi Staff cập nhật tiến độ, trạng thái `bookings.status` đồng bộ sang `IN_PROGRESS` và `COMPLETED`.
   - **Hủy đơn:** Khách hàng không được tự ý hủy trực tiếp đơn mà gửi **Yêu cầu hủy** (`cancellation-requests`) khi công việc chưa `in_progress`/`done`; Admin xem xét phê duyệt hoặc từ chối.

### Đánh giá cho CleanHome 2.0
- **Nên giữ lại:** Cấu trúc Wizard 4 bước trực quan, snapshot thông tin dịch vụ/địa chỉ vào đơn, cơ chế kiểm tra `expectedUnitPrice` + `requestKey` chống đặt trùng, quy tắc chuyển trạng thái chặt chẽ giữa Admin và Staff, và luồng yêu cầu hủy đơn có kiểm soát.
- **Cần cải tiến:**
  - Cho phép khách hàng **chọn nhanh từ Sổ địa chỉ đã lưu** (`customer_addresses`) ở Bước 2 thay vì mỗi lần đặt đều phải gõ lại hoặc phải dùng tính năng "Đặt lại đơn cũ".
  - Tách bạch rõ 3 cột trạng thái độc lập trên `service_orders`: `order_status` (vòng đời đơn), `assignment_status` (tình trạng phân công), và `payment_status` (tình trạng thanh toán).

---

## 5.2. Quản lý Dịch vụ (Service Management)

### Hiện trạng trong Dự án tham khảo
- Admin có màn hình `/dich-vu` kết nối API thật (`/api/v1/admin/services`): tạo mới, cập nhật thông tin cơ bản (`categoryId`, `name`, `description`, `unit`, `price`, `durationMinutes`), bật/tắt trạng thái hoạt động (`active` / `inactive`), và cấu hình JSON `customerConfig` (nhóm dịch vụ, chế độ giá, số lượng tối thiểu/mặc định, danh sách hạng mục bao gồm/không bao gồm, URL hình ảnh).
- Mọi thao tác ghi của Admin đều bắt buộc nhập `reason` (lý do thay đổi), kiểm tra `expectedVersion` và lưu biên lai kiểm toán vào bảng `admin_change_receipts`.
- **Điểm thiếu hiện tại:** Admin chưa có giao diện và API CRUD riêng cho **Danh mục dịch vụ (`service_categories`)** — hiện chỉ có API đọc danh sách categories có sẵn từ DB (`GET /admin/services/options`).

### Đánh giá cho CleanHome 2.0
- **Cần bổ sung:** Hoàn thiện đủ **CRUD Danh mục dịch vụ (`service_categories`)** bên cạnh CRUD Dịch vụ, đồng thời chuẩn hóa các bảng `service_images` / `service_prices` rõ ràng thay vì nhồi quá nhiều cấu trúc quan trọng vào một cột JSON `customer_config`.

---

## 5.3. Kinh doanh Sản phẩm Vệ sinh & Quản lý Danh mục Sản phẩm

### Hiện trạng trong Dự án tham khảo
- **Phía Customer (`/san-pham`, `/san-pham/[slug]`):**
  - Hiển thị danh sách sản phẩm vệ sinh độc lập, tìm kiếm theo từ khóa, lọc theo danh mục sản phẩm và lọc theo dịch vụ liên quan.
  - Trang chi tiết sản phẩm hiển thị ảnh, mã SP, mô tả, đơn giá/đơn vị tính, số lượng tồn khả dụng (`quantity - reserved_quantity`), trạng thái (`Còn hàng`, `Tạm hết hàng`, `Ngừng bán`).
  - Trên trang chi tiết dịch vụ vệ sinh có khối **"Sản phẩm liên quan (Mua thêm tùy chọn)"** dựa trên bảng `product_services` — không tự động ép thêm vào đơn dịch vụ.
- **Phía Admin (`/san-pham`):**
  - Đã có API và UI CRUD đầy đủ cho cả **Danh mục sản phẩm (`product_categories`)** và **Sản phẩm (`products` + `product_images`)**, bật/tắt trạng thái kinh doanh, chặn xóa vật lý nếu danh mục/sản phẩm đã phát sinh dữ liệu liên quan (`409 CATEGORY_IN_USE` / `PRODUCT_HISTORY_IN_USE`).
  - Hình ảnh sản phẩm hiện nhập qua danh sách URL (dòng đầu tiên là ảnh chính `isPrimary = true`).

### Đánh giá cho CleanHome 2.0
- **Nên giữ lại hoàn toàn:** Triết lý bán sản phẩm độc lập + gợi ý bán chéo (cross-sell) tinh tế trên trang chi tiết dịch vụ, cùng quy tắc không xóa cứng sản phẩm đã có lịch sử đơn hàng.

---

## 5.4. Giỏ hàng (Shopping Cart)

### Hiện trạng trong Dự án tham khảo
- **Hoàn toàn ở phía Client (`packages/core/src/product-commerce.ts`):**
  - Mặc định giỏ hàng chỉ lưu mảng `{ productId, quantity }` trong biến bộ nhớ RAM của tab trình duyệt (F5 tải lại trang là mất giỏ hàng, trừ khi backend bật cờ thử nghiệm `cartPersistence` để lưu tạm vào `localStorage` theo `customerId`).
  - Giỏ hàng hỗ trợ khách vãng lai (Guest) thêm sản phẩm và giữ nguyên giỏ khi chuyển sang đăng nhập, nhưng tự động xóa sạch giỏ khi đăng xuất hoặc đổi sang tài khoản khách hàng khác để bảo mật.
  - Ràng buộc hợp lệ tốt: số lượng nguyên `1..999`, tối đa `50` mặt hàng khác nhau trong giỏ, mỗi lần mở `/gio-hang` đều gọi lại API `/catalog/products/:id` để lấy **giá mới nhất và tồn kho thực tế**, khóa nút `"Tiếp tục đặt mua"` nếu có bất kỳ mặt hàng nào ngừng bán hoặc vượt tồn kho.

### Đánh giá cho CleanHome 2.0
- **Cần cải tiến quan trọng:** Bổ sung **Server-side Cart (`carts`, `cart_items` trong MySQL)** cho khách hàng đã đăng nhập (kết hợp merge giỏ hàng tạm từ Guest khi vừa đăng nhập) để khách không bị mất giỏ hàng khi F5 tải lại trang hoặc mở trên điện thoại/máy tính khác.

---

## 5.5. Checkout & Quản lý Đơn mua Sản phẩm (Product Checkout & Product Order Lifecycle)

### Hiện trạng trong Dự án tham khảo
1. **Luồng Checkout (`POST /api/v1/product-orders`):**
   - Yêu cầu đăng nhập Customer, nhập tên người nhận, SĐT, địa chỉ nhận hàng và ghi chú (không có trường ngày/giờ hẹn dịch vụ).
   - Thực hiện theo mô hình **2-Phase Journal (`reconcileProductPurchase`)**:
     - Bước A: `Order Service` ghi ngay bản ghi `product_orders` với trạng thái `PROCESSING` (kèm `request_key` chống trùng).
     - Bước B: `Order Service` gọi nội bộ sang `Catalog Service` (`POST /internal/v1/product-reservations` với khóa `purchase-<orderId>`) để kiểm tra `expectedUnitPrice` và khóa tồn kho (`reserved_quantity += quantity`).
     - Bước C: Nếu giữ kho thành công, `Order Service` lưu `product_order_items` và chuyển đơn sang `PENDING`; nếu hết hàng hoặc lệch giá, chuyển đơn sang `FAILED` kèm `error_code` (`OUT_OF_STOCK`, `PRICE_CHANGED`,...) và giữ nguyên giỏ hàng trên UI để khách sửa lại.
2. **Điểm nghẽn lớn trong Quản lý Đơn sản phẩm hiện tại:**
   - Trạng thái của bảng `product_orders` dừng lại ở `PENDING` ("Đã tạo đơn").
   - Luồng xử lý tiếp theo của Admin (xác nhận đơn, đóng gói/giao hàng, hoàn tất đơn `COMPLETED` để trừ kho thật `CONSUMED`, hoặc hủy đơn `CANCELLED` để trả lại tồn kho `RELEASED`) được viết bổ sung trong module `product_fulfillments` (SQL `010`), nhưng đang bị tắt mặc định (`productFulfillmentEnabled = false`) và **thiếu các trạng thái trung gian chuẩn thương mại điện tử** như `CONFIRMED` (Đã xác nhận) và `SHIPPING` (Đang giao hàng).
   - Ngoài ra, dự án cũ còn phát triển nhánh proposal `011` (`product-delivery-*`) giao cho nhân viên vệ sinh (`Staff`) đi ship sản phẩm — điều này làm phức tạp hóa cổng Staff và đi ngược lại quy định của CleanHome 2.0.

### Đánh giá cho CleanHome 2.0
- **Loại bỏ:** Nhánh phân công Staff vệ sinh đi giao đơn sản phẩm (`011`). Theo đặc tả CleanHome 2.0 mục 4.2: *"Staff chỉ xử lý công việc dịch vụ được phân công. Đơn mua sản phẩm không tự động trở thành công việc vệ sinh của Staff; xử lý và giao hàng sản phẩm thuộc quy trình đơn hàng riêng."*
- **Chuẩn hóa lại vòng đời Đơn sản phẩm E2E:**
  - Customer tạo đơn -> Inventory giữ hàng có thời hạn (`stock_reservations`) -> Thanh toán (hoặc xác nhận COD/CASH) -> Admin xác nhận đơn (`CONFIRMED`) -> Admin cập nhật chuẩn bị/đang giao hàng (`PREPARING` / `SHIPPING`) -> Admin xác nhận giao hàng thành công (`DELIVERED` / `COMPLETED`, đồng thời trừ kho thật và xác nhận thu tiền COD nếu là CASH) -> Hỗ trợ hủy đơn trước khi giao hoàn tất kèm giải phóng tồn kho tự động.

---

## 5.6. Quản lý Tồn kho (Inventory Management)

### Hiện trạng trong Dự án tham khảo
- Đã có cơ chế tách `quantity` (tồn vật lý) và `reserved_quantity` (hàng đang giữ cho đơn chờ xử lý), đảm bảo `available = quantity - reserved_quantity` không bao giờ âm (sử dụng `SELECT ... FOR UPDATE` trong MySQL transaction khi giữ hàng).
- **Những gì còn thiếu:**
  1. **Chưa có cơ chế hết hạn giữ hàng (Reservation TTL / Expiration):** Bản ghi `product_stock_reservations` không có cột `expires_at` và không có worker/job thu hồi hàng giữ chỗ khi khách chọn thanh toán online (VNPAY/Chuyển khoản) nhưng bỏ ngang không thanh toán.
  2. **Chưa có Nghiệp vụ Nhập/Xuất kho & Lịch sử biến động (`stock_movements`):** Admin hiện chỉ ghi đè trực tiếp con số tổng `quantity` trong form sửa sản phẩm (`PATCH /admin/products/:id/inventory`), không lưu được phiếu nhập thêm bao nhiêu, xuất hủy bao nhiêu, ai thực hiện và lý do là gì.

### Đánh giá cho CleanHome 2.0
- Xây dựng **Inventory Service** độc lập, hỗ trợ đủ: xem tồn thực tế / tồn giữ chỗ / tồn khả dụng, tạo giao dịch nhập/xuất/điều chỉnh kho có lưu lịch sử `stock_movements`, giữ hàng có thời hạn `expires_at` khi checkout và giải phóng hàng an toàn khi đơn hết hạn hoặc bị hủy.

---

## 5.7. Thanh toán (Payment Flow: CASH, BANK TRANSFER, VNPAY)

### Hiện trạng trong Dự án tham khảo
Dự án tham khảo đang tồn tại song song **2 thế hệ thanh toán**:
1. **Thế hệ v1 (Mô phỏng):** Chỉ lưu cờ chọn `cash` hoặc `transfer`, hiển thị dòng chữ *"Thanh toán mô phỏng; chưa chuyển hoặc xác nhận nhận tiền thật"*.
2. **Thế hệ v2 (`Payment Ledger` - Migration `008`):** Thiết kế rất bài bản cho cả 3 phương thức bắt buộc của CleanHome 2.0:
   - **Liên kết đa loại đơn:** Mỗi `payment_intent` gắn chính xác với 1 `booking_id` HOẶC 1 `product_order_id`.
   - **CASH:** Đơn khởi tạo ở trạng thái `UNPAID`. Khi thu tiền thực tế xong, người có thẩm quyền (Admin) gọi `/admin/payment-ledger/:id/confirm` kèm số tiền và mã phiếu thu để chuyển sang `PAID` và ghi `payment_confirmations` + `payment_audit`.
   - **BANK_TRANSFER:** Cấp mã tham chiếu chuyển khoản (`bank_reference` duy nhất) để khách ghi vào nội dung chuyển khoản; trạng thái là `PENDING` cho đến khi Admin đối soát sao kê thực nhận và bấm xác nhận.
   - **VNPAY:** Tạo `payment_attempts` với `txn_ref` duy nhất và thời hạn `expires_at`, ký URL chuyển hướng khách sang cổng VNPAY Sandbox. Khi khách quay về `vnp_ReturnUrl`, hệ thống chỉ hiển thị kết quả xác minh chữ ký đọc; việc chốt trạng thái `PAID` dựa trên server-side **IPN callback (`/api/v1/payment-ledger/vnpay/ipn`)** và công cụ đối soát chủ động **QueryDR (`/admin/payment-ledger/:id/reconcile`)** có xử lý idempotent chống callback lặp lại.

### Đánh giá cho CleanHome 2.0
- **Loại bỏ hoàn toàn** luồng thanh toán mô phỏng v1.
- **Kế thừa và hoàn thiện thiết kế Payment Ledger v2** thành luồng thanh toán chính thức duy nhất của CleanHome 2.0 cho cả Đơn dịch vụ và Đơn sản phẩm (bỏ ràng buộc cứng `environment IN ('QA','SANDBOX')` trong `CHECK` constraint của bản cũ để cấu hình linh hoạt được cho `DEVELOPMENT / SANDBOX / PRODUCTION`).
