# 6. PHÂN TÍCH GIAO DIỆN & TRẢI NGHIỆM NGƯỜI DÙNG (UI/UX ANALYSIS)

**Dự án đích:** CleanHome 2.0  
**Phạm vi khảo sát:** Hệ thiết kế `B_DESIGN_SYSTEM.md`, `theme-b.css`, `portal.css` và toàn bộ các màn hình giao diện của 3 phân hệ Customer, Staff, Admin  

---

## 6.1. Ngôn ngữ Thiết kế Hiện tại ("Hướng B – Tin cậy")

Dự án tham khảo đã định hình một ngôn ngữ thiết kế rất rõ nét mang tên **"Hướng B – Tin cậy"**, lấy cảm hứng từ phong cách biên tập hiện đại (Editorial & Trustworthy), ưu tiên độ tương phản cao, đường kẻ rõ ràng và trạng thái minh bạch.

### Hệ thống Design Tokens cốt lõi
- **Typography:** Sử dụng duy nhất font **`Be Vietnam Pro`** (đóng gói cục bộ qua `@fontsource/be-vietnam-pro`, weights `400, 500, 600, 700, 800`), hỗ trợ dấu tiếng Việt rất đẹp và hiện đại. Kèm theo `tabular-nums` cho toàn bộ giá tiền, số lượng, mã đơn và thống kê.
- **Bảng màu thương hiệu (Light Mode chuẩn tương phản WCAG AA/AAA):**
  - Màu chữ chính / Mực (`--ch-ink`): `#16263e` (tương phản `15.2:1` trên nền trắng).
  - Màu hành động chính (`--ch-blue`): `#2563eb` (hover `#1d4ed8`).
  - Màu điểm nhấn thương hiệu (`--ch-navy`): `#0f1f3d` — dùng có chọn lọc cho **1 khối quan trọng nhất trên trang** (Panel hành động nhanh, Sidebar Admin, thẻ "Việc tiếp theo" của Staff, Footer).
  - Nền bề mặt: Trắng `#ffffff` kết hợp vùng xen kẽ `#f4f6fa` và tint xanh nhạt `#eaf1ff` (viền `#bfdbfe`).
  - Đường kẻ phân vùng đặc trưng: độ dày **`1.5px`** màu `#dbe2ee` / viền ô nhập `#8392a8` (đạt tương phản `>= 3:1` cho thành phần form).
- **Ngữ nghĩa Trạng thái (Semantic Badges):** Mọi trạng thái luôn kết hợp **Icon + Chữ + Nền màu ngữ nghĩa** (Xanh dương: Đang diễn ra; Xanh lá: Hoàn thành/Đã thu tiền; Vàng hổ phách: Chờ xử lý; Đỏ: Lỗi/Đã hủy; Xám: Nháp/Ngừng hoạt động).

---

## 6.2. Phân tích Bố cục & Trải nghiệm theo từng Phân hệ

### 6.2.1. Customer UI (Thoáng đãng, dẫn dắt theo từng bước)
- **Điểm tốt cần giữ lại:**
  - Bố cục Trang chủ rất sáng sủa: Hero 2 cột (Thông điệp + Form chọn nhanh dịch vụ bên trái, Ảnh không gian sống ấm cúng bên phải), dải lối tắt dịch vụ, 4 cam kết đánh số `01..04`, lưới thẻ dịch vụ kèm tìm kiếm tức thì.
  - Luồng đặt lịch 4 bước (`/dat-dich-vu`) có thanh tiến độ rõ ràng, cột tóm tắt chi phí/thời lượng bám bên phải trên desktop, tự động focus vào ô lỗi đầu tiên khi submit sai.
  - Đã tách riêng 2 mục trên thanh điều hướng cho đơn hàng: `"Lịch dịch vụ"` và `"Đơn sản phẩm"`, kèm biểu tượng Giỏ hàng có badge số lượng ở góc phải.
- **Điểm yếu UX & Sự thiếu nhất quán cần cải tiến:**
  1. **Thanh Header quá chật chội:** Nhét 7 mục điều hướng chữ + 4 nút hành động trên một hàng ngang khiến giao diện bị chật ở màn hình `1024px–1599px` và gây lỗi hiện đồng thời cả menu ngang lẫn nút hamburger menu (do đặt breakpoint mobile menu tới `1600px`).
     - *Hướng cải tiến (vẫn giữ nguyên cấu trúc điều hướng):* Gom `"Lịch dịch vụ"`, `"Đơn sản phẩm"`, `"Lịch sử"`, `"Hồ sơ"`, `"Đăng xuất"` vào **Menu Tài khoản (User Dropdown)** trên góc phải khi đã đăng nhập; thanh điều hướng chính ở giữa chỉ cần giữ thật thoáng 3–4 mục cốt lõi (`Trang chủ`, `Dịch vụ`, `Sản phẩm`, và `Đơn của tôi`), giúp hiển thị hoàn hảo từ `1024px` trở lên.
  2. **Độ chênh lệch phong cách giữa trang Dịch vụ và trang Sản phẩm:**
     - Trang Chủ và trang Dịch vụ được trau chuốt kỹ theo `theme-b.css` (viền `1.5px`, font đậm editorial, nút cao `52px`), trong khi các trang Sản phẩm (`/san-pham`, `/gio-hang`, `/thanh-toan-san-pham`) được ghép thêm sau bằng class shadcn mặc định (`bg-slate-50`, `shadow-sm`, `border-border` 1px), nhìn như hai website khác nhau ghép lại.
     - *Hướng cải tiến:* Áp dụng đồng bộ hệ token Hướng B (`--ch-*`) cho toàn bộ phân hệ Sản phẩm, Giỏ hàng và Checkout; thêm bộ chọn số lượng `[- 1 +]` trực quan ngay trên trang Chi tiết sản phẩm và Giỏ hàng (hiện tại trang chi tiết SP chỉ có nút `"Thêm vào giỏ"` mỗi lần +1, còn trong Giỏ hàng dùng `<input type="number">` phải blur/Enter mới cập nhật).
  3. **Trang Chủ thiếu khu vực giới thiệu Sản phẩm vệ sinh:**
     - Dù Kinh doanh sản phẩm là 1 trong 2 trụ cột của CleanHome 2.0, Trang chủ hiện tại chỉ toàn nội dung về Dịch vụ, khách muốn mua sản phẩm phải tự chú ý tới chữ `"Sản phẩm"` trên thanh menu.
     - *Hướng cải tiến:* Bổ sung một section **"Sản phẩm chăm sóc nhà cửa nổi bật"** ngay bên dưới section Dịch vụ nổi bật trên Trang chủ để làm rõ hai khu vực kinh doanh ngay từ điểm chạm đầu tiên.

---

### 6.2.2. Staff UI (Tối giản, ưu tiên thao tác hiện trường trên Mobile)
- **Điểm tốt cần giữ lại:**
  - Phân biệt thị giác rất tốt với Admin: dùng Topbar trắng thay vì Sidebar tối, kèm **Bottom Navigation 5 tab trên mobile** và thẻ điểm nhấn màu Navy **"Việc tiếp theo"** ngay đầu Dashboard.
  - Màn hình Chi tiết công việc (`/don/[id]`) bố cục 2 cột rõ ràng, nút chuyển trạng thái lớn (`48px`), có trạng thái `"Đang chờ xác nhận"` để nhân viên không bấm nhầm nhiều lần khi sóng 4G yếu.
- **Điểm yếu UX cần cải tiến:**
  - Bị phình to bởi quá nhiều trang phụ/demo trong menu `"Mục khác"` (`Giao sản phẩm`, `Thu nhập`, `Khu vực & ca làm`, `Thành tích & đánh giá`, `Hỗ trợ AI`, `Thống kê`), làm loãng trải nghiệm cốt lõi.
  - File `apps/staff/app/globals.css` nặng tới **172 KB** (lớn gấp 30 lần `admin` và `customer`), chứa rất nhiều CSS trùng lặp.
  - *Hướng cải tiến:* Giữ đúng 5 màn hình gọn gàng, sắc nét phục vụ đúng phạm vi MVP của Staff: **Tổng quan (Dashboard)**, **Công việc được giao**, **Chi tiết công việc**, **Lịch làm việc & Lịch sử**, và **Hồ sơ cá nhân**.

---

### 6.2.3. Admin UI (Mật độ thông tin cao, thao tác quản trị rõ ràng)
- **Điểm tốt cần giữ lại:**
  - Bố cục Sidebar trái cố định `248px` nền Navy `#0f1f3d` (có nút Thu gọn) + Header trắng có Breadcrumb và hộp tìm kiếm nhanh màn hình (`AdminQuickSearch`).
  - Phân tách rõ 2 mục menu riêng biệt: `"Đơn dịch vụ"` và `"Đơn mua sản phẩm"`, cũng như `"Dịch vụ"` và `"Sản phẩm"`.
  - Cơ chế chuyển đổi Bảng sang Thẻ (`Table -> Card`) mượt mà trên màn hình nhỏ.
- **Điểm yếu UX & Màn hình trùng lặp/thiếu cần cải tiến:**
  1. **Trùng lặp giữa `/don-dich-vu` và `/phan-cong`:** Cả hai đều giải quyết bài toán xem đơn chờ điều phối và gán nhân viên, nhưng một bên chạy API mới, một bên còn vướng cấu trúc cũ (`admin-legacy ch-app`). Nên hợp nhất luồng phân công mượt mà ngay trong **Quản lý Đơn dịch vụ** (có tab lọc nhanh `"Chờ xác nhận"`, `"Chờ phân công"`, `"Yêu cầu hủy"`) hoặc giữ trang Điều phối chuyên biệt nhưng dùng chung 1 nguồn dữ liệu API thật.
  2. **Thiếu không gian Quản lý Kho (`Inventory`) chuyên biệt:** Trong `/san-pham`, danh mục sản phẩm được xếp thành lưới thẻ dài ngay phía trên danh sách sản phẩm khiến người dùng phải cuộn rất xa mới tới bảng sản phẩm; đồng thời không có nơi xem lịch sử nhập/xuất kho hay danh sách hàng đang giữ chỗ (`stock_reservations`).
     - *Hướng cải tiến:* Dùng Tabs gọn gàng hoặc tách màn hình **Quản lý Kho (`/kho-hang`)** riêng trong nhóm Quản lý của Sidebar Admin, hiển thị rõ: `Tồn thực tế`, `Đang giữ chỗ`, `Khả dụng`, cảnh báo `Sắp hết hàng`, nút `Nhập/Xuất kho` và bảng `Lịch sử biến động kho`.
  3. **Dashboard Admin bị thiếu một nửa bức tranh kinh doanh:** Bản API thật của Dashboard hiện chỉ đếm số lượng đơn dịch vụ, hoàn toàn **vắng bóng số liệu Đơn mua sản phẩm, Doanh thu sản phẩm, Cảnh báo sản phẩm sắp hết kho**. Cần bổ sung đầy đủ trên Dashboard của CleanHome 2.0.
  4. **Nhập ảnh bằng chuỗi URL thô trong Textarea:** Form thêm/sửa sản phẩm bắt Admin gõ từng dòng URL ảnh vào ô `<textarea>` không có xem trước (preview), rất dễ nhập sai link hỏng. Cần có danh sách preview ảnh trực quan và kiểm tra định dạng rõ ràng.

---

## 6.3. Đánh giá Responsive & Accessibility (Khả năng truy cập)

- **Accessibility (Điểm cộng rất lớn của bản tham khảo):** Đã có `Skip to main content`, thuộc tính `aria-current="page"`, `aria-invalid`, `aria-describedby` gắn với thông báo lỗi từng ô input, `role="status"` / `role="alert"`, kích thước vùng chạm tối thiểu `44x44px` (`min-h-11`), vòng focus `3px #60a5fa` rõ nét và tôn trọng `@media (prefers-reduced-motion: reduce)`. CleanHome 2.0 cần **giữ vững tiêu chuẩn a11y này**.
- **Responsive:** Cần chuẩn hóa trên 3 mốc thiết bị (`Mobile < 768px`, `Tablet 768px–1023px`, `Desktop >= 1024px`), đặc biệt sửa lỗi tràn thanh điều hướng của Customer ở khoảng `1024px–1440px` và hợp nhất 3 file CSS rời rạc (`portal.css`, `theme-b.css`, `globals.css` 172KB) thành một bộ Design Tokens Tailwind CSS gọn nhẹ, nhất quán.
