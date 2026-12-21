# Hướng Dẫn Sử Dụng CleanHome 2.0

Hệ thống CleanHome 2.0 gồm 3 cổng giao diện tách biệt cho 3 nhóm người dùng và phục vụ 2 nghiệp vụ độc lập:

1. **Đặt dịch vụ vệ sinh tại nhà (`SERVICE_ORDER`)**
2. **Mua sản phẩm vệ sinh trực tuyến (`PRODUCT_ORDER`)**

---

## 1. Cổng Khách Hàng — CUSTOMER (`http://localhost:3001`)

### Tài khoản & Cá nhân

- **Đăng ký / Đăng nhập (`/register`, `/login`)**: Tạo tài khoản khách hàng (`CUSTOMER`), đăng nhập, quên/đặt lại mật khẩu (`/forgot-password`, `/reset-password`).
- **Tổng quan (`/dashboard`)**: Xem lối tắt nhanh và các đơn dịch vụ, đơn sản phẩm gần nhất.
- **Hồ sơ & Địa chỉ (`/profile`, `/addresses`)**: Cập nhật họ tên, số điện thoại, ngày sinh, giới tính; thêm/sửa/xóa địa chỉ và đặt một địa chỉ mặc định.

### Nghiệp vụ 1: Đặt dịch vụ vệ sinh (`SERVICE_ORDER`)

1. Vào **Dịch vụ vệ sinh (`/services`)** để tìm kiếm, lọc theo danh mục và xem chi tiết dịch vụ (`/services/[id]`).
2. Nhấn **Đặt dịch vụ (`/booking`)** và thực hiện quy trình 4 bước:
   - Bước 1: Chọn dịch vụ và gói dịch vụ (`PACKAGE_TIER`).
   - Bước 2: Chọn tiện ích bổ sung (`ADDON`, `PROPERTY_SIZE`).
   - Bước 3: Chọn địa chỉ đã lưu, ngày thực hiện và khung giờ.
   - Bước 4: Kiểm tra thông tin và xác nhận tạo `SERVICE_ORDER` (giá cuối cùng do Backend tính và lưu snapshot).
3. Theo dõi hoặc hủy đơn (khi còn ở trạng thái cho phép) tại **Đơn dịch vụ (`/orders/services`)**.

### Nghiệp vụ 2: Mua sản phẩm vệ sinh (`PRODUCT_ORDER`)

1. Vào **Cửa hàng (`/products`)** để xem danh mục, tìm kiếm sản phẩm và mở trang chi tiết (`/products/[id]`).
2. Chọn biến thể **SKU**, số lượng và thêm vào **Giỏ hàng (`/cart`)** (giỏ hàng chỉ chứa sản phẩm, không trộn dịch vụ).
3. Nhấn **Tiến hành thanh toán (`/checkout`)**:
   - Chọn địa chỉ giao hàng.
   - Chọn phương thức thanh toán: `CASH` (tiền mặt khi nhận hàng), `BANK_TRANSFER` (chuyển khoản ngân hàng theo hướng dẫn từ Backend), hoặc `VNPAY` (chuyển hướng cổng VNPay).
   - Xác nhận đặt hàng: Backend tạo `PRODUCT_ORDER`, giữ chỗ tồn kho tại Inventory Service và khởi tạo giao dịch tại Payment Service.
4. Xem trạng thái xác minh thanh toán tại `/payment/result` và quản lý/hủy đơn tại **Đơn sản phẩm (`/orders/products`, `/orders/products/[id]`)**.

---

## 2. Cổng Nhân Viên — STAFF (`http://localhost:3002`)

> Chỉ tài khoản có vai trò `STAFF` mới đăng nhập được vào cổng này. Nhân viên chỉ thực hiện **đơn dịch vụ vệ sinh (`SERVICE_ORDER`)**, không xử lý hoặc giao đơn sản phẩm (`PRODUCT_ORDER`).

- **Đăng nhập (`/login`)**: Đăng nhập bằng tài khoản nhân viên do Admin cấp.
- **Tổng quan (`/dashboard`)**: Xem thống kê số lượng công việc được giao, công việc hôm nay, đang thực hiện và đã hoàn thành.
- **Công việc được giao (`/jobs`, `/jobs/[id]`)**:
  - Lọc danh sách công việc theo trạng thái.
  - Cập nhật tiến độ theo quy trình hợp lệ: `ASSIGNED` → `IN_PROGRESS` → `COMPLETED` (đồng bộ trạng thái với Order Service).
  - Thêm và xem lịch sử ghi chú quá trình thực hiện công việc.
- **Lịch làm việc (`/schedule`)**: Xem khung giờ làm việc cá nhân trong tuần.
- **Nghỉ phép (`/leave-requests`)**: Gửi yêu cầu xin nghỉ phép (ngày bắt đầu, ngày kết thúc, lý do) và theo dõi trạng thái phê duyệt (`PENDING`, `APPROVED`, `REJECTED`).
- **Hồ sơ (`/profile`)**: Xem thông tin mã nhân viên và cập nhật số điện thoại, giới thiệu cá nhân.

---

## 3. Cổng Quản Trị — ADMIN (`http://localhost:3003`)

> Chỉ tài khoản có vai trò `ADMIN` mới đăng nhập được vào cổng này.

- **Tổng quan (`/dashboard`)**: Xem số liệu thực tế từ hệ thống (dịch vụ, sản phẩm, đơn dịch vụ, đơn sản phẩm, nhân viên, giao dịch thanh toán).
- **Quản lý Đơn dịch vụ (`/orders/services`)**: Xem danh sách `SERVICE_ORDER` và phân công nhân viên (`STAFF`) thực hiện; Staff Service tự động kiểm tra kỹ năng, lịch làm việc, nghỉ phép và chống trùng lịch.
- **Quản lý Đơn sản phẩm (`/orders/products`)**: Xem danh sách `PRODUCT_ORDER` và xác nhận đơn hàng (kích hoạt commit trừ tồn kho theo quy tắc nghiệp vụ). Không có chức năng phân công nhân viên vệ sinh cho đơn sản phẩm.
- **Quản lý Dịch vụ & Danh mục (`/services`, `/services/categories`)**: Xem danh sách dịch vụ và tạo/xem danh mục dịch vụ.
- **Quản lý Sản phẩm & Danh mục (`/products`, `/products/categories`)**: Xem danh sách sản phẩm, số lượng SKU và tạo/xem danh mục sản phẩm.
- **Quản lý Kho hàng (`/inventory`)**: Theo dõi tồn kho thực tế, số lượng đang giữ chỗ (`reserved`), số lượng khả dụng (`available`) và mức tồn tối thiểu theo từng SKU.
- **Quản lý Thanh toán (`/payments`)**: Theo dõi các giao dịch `CASH`, `BANK_TRANSFER`, `VNPAY` và xác nhận đã thu tiền mặt / nhận chuyển khoản đối với giao dịch `PENDING`.
- **Quản lý Nhân viên (`/staff`)**: Xem danh sách, mã nhân viên, thông tin liên hệ và trạng thái làm việc.
- **Tra cứu Khách hàng (`/customers`)**: Tra cứu thông tin hồ sơ khách hàng theo `User ID` (lưu ý: User Service hiện chưa có API liệt kê toàn bộ danh sách khách hàng).
- **Báo cáo (`/reports`)**: Xem tổng hợp số lượng đơn dịch vụ, đơn sản phẩm và tổng doanh thu từ các giao dịch thanh toán `SUCCESS`.
