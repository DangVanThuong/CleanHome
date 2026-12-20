# 2. PHÂN TÍCH FRONTEND (FRONTEND ANALYSIS)

**Dự án đích:** CleanHome 2.0  
**Phạm vi khảo sát:** Toàn bộ thư mục `frontend/` của repository `Web_DichVuTaiNha`  

---

## 2.1. Kiến trúc Workspace & Công nghệ Frontend hiện tại

Frontend của dự án tham khảo được tổ chức theo mô hình **npm workspaces** trong thư mục `frontend/`:

- **Apps (`frontend/apps/`):**
  - `@cleanhome/customer` (`apps/customer`, cổng `3001`): Website dành cho khách hàng.
  - `@cleanhome/staff` (`apps/staff`, cổng `3002`): Cổng làm việc dành cho nhân viên dịch vụ.
  - `@cleanhome/admin` (`apps/admin`, cổng `3003`): Cổng quản trị vận hành hệ thống.
- **Shared Packages (`frontend/packages/`):**
  - `@cleanhome/core` (`packages/core`): Chứa TypeScript interfaces (`types.ts`), HTTP client (`api-client.ts`), state stores (`store.ts`, `customer-api-store.ts`, `product-commerce.ts`, `payment-ledger.ts`), validation và dữ liệu mẫu (`mock-data.ts`).
  - `@cleanhome/ui` (`packages/ui`): Chứa gần như toàn bộ màn hình của cả 3 ứng dụng (`components/customer`, `components/staff`, `components/admin`), các shared components (`components/shared`), bộ primitive UI (`components/ui` dựa trên `@base-ui/react` & `shadcn`), và các file CSS toàn cục (`portal.css`, `theme-b.css`).

### Điểm bất cập lớn về Routing trong bản tham khảo
Mặc dù sử dụng **Next.js App Router**, cả 3 ứng dụng đều **không tận dụng file-based routing chuẩn của Next.js** mà gom tất cả đường dẫn vào một route catch-all duy nhất `app/[[...slug]]/page.tsx`:
- Ở `customer` và `admin`, `[[...slug]]/page.tsx` chỉ gọi `<Portal role="..." path={p.slug || []} />` (một Client Component khổng lồ trong `packages/ui/src/portal.tsx` dùng chuỗi `if / else if` để render từng trang).
- Ngoài ra `apps/customer/app/` còn chứa cả thư mục `admin/[[...slug]]` và `staff/[[...slug]]` cho chế độ "Unified App" cũ (1 cổng chạy cả 3 role), gây dư thừa và rối cấu trúc.
- Ở `staff`, `[[...slug]]/page.tsx` gọi `<StaffAuthPortal />` kết hợp với 20+ Next.js Route Handlers (`apps/staff/app/api/...`) đóng vai trò BFF riêng biệt, hoàn toàn lệch chuẩn so với cách `customer` và `admin` gọi trực tiếp tới API Gateway.

---

## 2.2. Cấu trúc Trang & Điều hướng (Navigation) của 3 Phân hệ

### A. Phân hệ Customer (`localhost:3001`)

| Đường dẫn (URL) | Tên trang | Trạng thái truy cập | Chức năng hiện có trong bản tham khảo |
|---|---|---|---|
| `/` | Trang chủ (`Home`) | Công khai | Hero banner + ô chọn nhanh dịch vụ, thanh lối tắt dịch vụ (`ServiceTicker`), 4 cam kết, danh sách dịch vụ nổi bật có ô tìm kiếm nhanh, quy trình 4 bước, FAQ, CTA đặt lịch. |
| `/dang-nhap`, `/dang-ky` | Xác thực (`CustomerAuth`) | Công khai | Đăng nhập bằng SĐT hoặc Email + mật khẩu; Đăng ký tài khoản khách hàng mới; hỗ trợ tham số `?next=` để quay lại trang đang thao tác. |
| `/dich-vu` | Danh sách dịch vụ (`ServiceCatalog`) | Công khai | Hiển thị dịch vụ theo 3 nhóm (`Vệ sinh`, `Chăm sóc`, `Bảo dưỡng`), lọc loại vệ sinh (`Phòng trọ`, `Nhà ở gia đình`), tìm kiếm từ khóa. |
| `/dich-vu/[slug]` | Chi tiết dịch vụ (`ServiceDetail`) | Công khai | Ảnh, mô tả, chế độ giá (Cố định / Tham khảo / Cần khảo sát), phạm vi bao gồm & không bao gồm, điểm đánh giá tóm tắt, nút "Đặt dịch vụ này", và **khối gợi ý Sản phẩm liên quan (mua thêm tùy chọn)**. |
| `/dat-dich-vu`, `/dat-dich-vu/[id]` | Đặt lịch dịch vụ (`CustomerBooking`) | Yêu cầu đăng nhập | Wizard 4 bước: (1) Dịch vụ & số lượng -> (2) Thông tin nhà ở & liên hệ -> (3) Ngày & khung giờ -> (4) Kiểm tra yêu cầu & chọn phương thức thanh toán. Hỗ trợ `?rebook=<orderId>` và lưu nháp trong bộ nhớ tab. |
| `/san-pham` | Danh sách sản phẩm (`ProductCatalog`) | Công khai | Tìm kiếm tên/mô tả, lọc theo Danh mục sản phẩm, lọc theo Dịch vụ liên quan, hiển thị tồn kho và nút "Thêm vào giỏ". |
| `/san-pham/[slug]` | Chi tiết sản phẩm (`ProductDetail`) | Công khai | Ảnh sản phẩm, mã SP, danh mục, giá/đơn vị tính, số lượng tồn khả dụng, nút thêm vào giỏ, liên kết tới các dịch vụ liên quan. |
| `/gio-hang` | Giỏ sản phẩm (`ProductCartPage`) | Công khai | Xem danh sách SP đã chọn, chỉnh số lượng (kiểm tra tồn kho trực tiếp từ API), xóa SP, xem tạm tính, cảnh báo khôi phục nếu có đơn đang gửi dở (`PendingPurchaseNotice`). |
| `/thanh-toan-san-pham` | Checkout sản phẩm (`ProductCheckoutPage`) | Yêu cầu đăng nhập | Nhập người nhận, SĐT, địa chỉ giao hàng, ghi chú; chọn phương thức thanh toán (`CheckoutPayment`); xác nhận giá & tạo đơn mua sản phẩm. |
| `/don-cua-toi` | Lịch dịch vụ (`CustomerOrders`) | Yêu cầu đăng nhập | Danh sách các đơn đặt dịch vụ đang hoạt động, lọc theo trạng thái. |
| `/lich-su` | Lịch sử dịch vụ (`CustomerOrders history`) | Yêu cầu đăng nhập | Danh sách đơn dịch vụ đã hoàn thành/đã hủy, cho phép bấm "Đặt lại". |
| `/don/[id]` | Chi tiết đơn dịch vụ (`CustomerOrderDetail`) | Yêu cầu đăng nhập | Timeline tiến độ đơn dịch vụ, thông tin nhân viên thực hiện, panel thanh toán, gửi yêu cầu hủy đơn, gửi đánh giá sao & nhận xét khi hoàn thành. |
| `/don-san-pham`, `/don-san-pham/[id]` | Đơn mua sản phẩm (`ProductOrdersPage`) | Yêu cầu đăng nhập | Danh sách & chi tiết đơn mua sản phẩm tách biệt hoàn toàn với đơn dịch vụ; hiển thị trạng thái giữ hàng/giao hàng/thanh toán và nút thử lại nếu lỗi mạng. |
| `/thanh-toan`, `/thanh-toan/ket-qua` | Lịch sử & Return URL thanh toán | Yêu cầu đăng nhập | Xem lịch sử giao dịch Payment Ledger V2 và trang đón kết quả trả về từ VNPAY (`vnp_ReturnUrl`). |
| `/ho-so` | Hồ sơ cá nhân (`CustomerProfile`) | Yêu cầu đăng nhập | Cập nhật họ tên, SĐT, email; phần quản lý sổ địa chỉ (`customer-address-mvp.tsx`) đang bị khóa chờ bật capability từ backend. |
| `/du-lieu` | Sao lưu dữ liệu demo | Công cụ kỹ thuật | Xuất JSON state demo (tàn dư từ giai đoạn chưa có backend). |

**Bố cục & Điều hướng Customer:**
- **Header (`SiteHeader`):** Sticky top (`min-h-[76px]`), nền trắng, viền dưới `1.5px`. Trái: Logo CleanHome. Giữa (desktop): 7 liên kết (`Trang chủ`, `Dịch vụ`, `Sản phẩm`, `Lịch dịch vụ`, `Đơn sản phẩm`, `Lịch sử`, `Hồ sơ`). Phải: Icon Hồ sơ, Đăng xuất, Icon Giỏ hàng (có badge đếm số lượng realtime), nút CTA nổi bật `"Đặt dịch vụ"` màu xanh `#2563eb`.
- **Lưu ý điểm nghẽn Responsive trên Header Customer:** Do nhồi tới 7 mục menu chữ dài + cụm nút bên phải, code cũ phải đặt breakpoint đóng/mở hamburger menu ở mức rất cao (`min-[1600px]:hidden`), khiến màn hình laptop phổ biến `1366px`–`1440px` vừa hiện nav ngang (`lg:flex`) vừa hiện nút hamburger menu. Đây là lỗi UX cần khắc phục ở CleanHome 2.0.
- **Footer (`SiteFooter`):** Chia 5 cột trên desktop (Thương hiệu + 3 nhóm liên kết: Dịch vụ, Tài khoản, Tìm hiểu thêm) kèm nút cuộn `"Về đầu trang"`.

---

### B. Phân hệ Staff (`localhost:3002`)

| Đường dẫn (URL) | Tên trang | Ghi chú hiện trạng (API thật vs Demo/Ngoài phạm vi) |
|---|---|---|
| `/dang-nhap` | Đăng nhập nhân viên (`StaffLogin`) | API thật qua Staff BFF -> Native Auth. Không cho phép tự đăng ký (`/dang-ky` hiện thông báo liên hệ quản lý). |
| `/` | Tổng quan (`StaffDashboardRemote`) | API thật: hiển thị Panel Navy **"Việc tiếp theo"** (giờ hẹn, địa chỉ, nút hành động nhanh), danh sách việc trong ngày và thống kê tóm tắt. |
| `/cong-viec` | Danh sách công việc (`StaffJobsRemote`) | API thật: lọc theo trạng thái (`Chờ nhận`, `Đã nhận`, `Đang làm`, `Hoàn thành`), lọc khoảng ngày, tìm kiếm và sắp xếp theo giờ hẹn. |
| `/don/[id]` | Chi tiết công việc (`StaffJobDetailRemote`) | API thật: bố cục 2 cột (Thông tin khách, địa chỉ, yêu cầu đặc biệt, đội làm cùng \| Tracker dọc `ASSIGNED -> ACCEPTED -> IN_PROGRESS -> DONE` và nút cập nhật trạng thái có chờ ACK). |
| `/lich-lam-viec` | Lịch làm việc (`StaffScheduleRemote`) | API thật: xem lịch công việc theo Tuần / Tháng / Danh sách và đăng ký khung giờ rảnh (`availability`). |
| `/ho-so` | Hồ sơ cá nhân (`StaffProfileRemote`) | Nửa API / nửa Demo flag: xem và chỉnh sửa thông tin cá nhân cơ bản. |
| `/lich-su` | Lịch sử công việc (`StaffHistoryRemote`) | API thật: tra cứu các công việc đã hoàn thành. |
| `/thong-bao` | Thông báo (`StaffNotifications`) | Hỗ trợ cả API thật (đếm chưa đọc, đánh dấu đã đọc) và chế độ demo. |
| `/giao-san-pham` | Giao sản phẩm (`StaffProductDeliveries`) | **Ngoài phạm vi CleanHome 2.0** (thuộc proposal `011`; tài liệu CleanHome 2.0 quy định rõ Staff chỉ xử lý công việc dịch vụ vệ sinh). |
| `/thu-nhap`, `/khu-vuc`, `/thanh-tich`, `/thong-ke-cong-viec`, `/ho-tro`, `/cai-dat` | Thu nhập, Bản đồ khu vực, Thành tích, Thống kê, Chat AI hỗ trợ, Cài đặt hiển thị | Phần lớn là các module mở rộng/demo (`*-demo-adapter.ts`), vượt ngoài phạm vi MVP cốt lõi của CleanHome 2.0. |

**Bố cục & Điều hướng Staff:**
- **Desktop:** Khác với Admin để tránh nhầm lẫn vai trò — sử dụng **Topbar ngang nền trắng** (`min-h-[72px]`, viền dưới `1.5px`), gồm 5 mục chính (`Tổng quan`, `Công việc`, `Lịch`, `Thông báo`, `Cá nhân`) và menu thả xuống `"Mục khác"`.
- **Mobile/Tablet:** Có cả **Left Drawer (`Sheet`)** khi bấm nút menu trên header VÀ **Bottom Navigation Bar cố định 5 tab** (`StaffBottomNavigation`) rất thuận tiện cho nhân viên thao tác một tay trên điện thoại khi đi làm thực tế.

---

### C. Phân hệ Admin (`localhost:3003`)

| Đường dẫn (URL) | Tên trang | Nhóm Menu | Hiện trạng trong bản tham khảo |
|---|---|---|---|
| `/dang-nhap` | Đăng nhập quản trị (`InternalAuth`) | Auth | Đăng nhập qua `/api/v1/portal-auth/login` với `role: 'admin'`. |
| `/` | Tổng quan (`AdminDashboard` / `AdminApiOverview`) | Điều hành | Có 2 phiên bản: bản API thật chỉ mới thống kê số lượng đơn dịch vụ + xuất CSV; bản Legacy Demo có đủ thẻ doanh thu, khách hàng, nhân viên và biểu đồ nhưng đọc dữ liệu giả. |
| `/don-dich-vu` | Đơn dịch vụ (`AdminBookings`) | Điều hành | API thật: hàng đợi điều phối đơn dịch vụ, lọc theo trạng thái đơn, trạng thái quyết định (`decisionState`), chi nhánh, khoảng ngày. |
| `/don/[id]` | Chi tiết đơn dịch vụ (`AdminOrderDetail`) | Điều hành | API thật: xem toàn diện đơn dịch vụ, xác nhận/từ chối, phân công đội nhân viên (`admin-staffing-plan`), thay người (`replacement`), đổi lịch (`reschedule`), duyệt/từ chối yêu cầu hủy đơn. |
| `/don-mua`, `/don-mua/[id]` | Đơn mua sản phẩm (`AdminProductOrders`) | Điều hành | API thật (đọc danh sách/chi tiết) + module Fulfillment/Delivery (`AdminProductFulfillment`, `AdminProductDelivery`) đang khóa sau feature flag `010`/`011`. |
| `/phan-cong` | Phân công (`AdminAssignment`) | Điều hành | Màn hình điều phối nhanh nhân viên cho các đơn chờ phân công (dựa nhiều trên state cũ, trùng lặp một phần với thao tác trong `/don-dich-vu` và `/don/[id]`). |
| `/lich-lam-viec` | Lịch làm việc (`AdminCalendar`) | Điều hành | Theo dõi lịch phân công tổng thể theo ngày/tuần. |
| `/tai-khoan` | Tài khoản (`AdminAccounts`) | Quản lý | API thật (migration `009`): xem danh sách/chi tiết tài khoản Khách hàng & Nhân viên, tạo tài khoản, khóa/mở khóa, xác minh hồ sơ nhân viên (`verification`). |
| `/dich-vu` | Dịch vụ (`AdminServices`) | Quản lý | API thật (migration `009`): CRUD dịch vụ, cấu hình nhóm dịch vụ/chế độ giá/phạm vi công việc (`customerConfig`), ẩn/hiện dịch vụ. |
| `/san-pham` | Sản phẩm (`AdminProducts`) | Quản lý | API thật: CRUD Danh mục sản phẩm + CRUD Sản phẩm + cập nhật trạng thái bán + chỉnh sửa trực tiếp số lượng tồn kho (`quantity`) và tồn tối thiểu (`minStock`). **Chưa có màn hình quản lý kho/lịch sử nhập xuất kho chuyên biệt.** |
| `/thanh-toan` | Thanh toán (`AdminPayments` / `AdminPaymentLedger`) | Quản lý | Bản API (`AdminPaymentLedger`): tra cứu sổ thanh toán cả Dịch vụ & Sản phẩm, xác nhận thu tiền mặt/chuyển khoản kèm mã chứng từ, đối soát VNPAY, xem nhật ký kiểm toán (`audit`). |
| `/danh-gia` | Đánh giá (`AdminReviews`) | Quản lý | API thật (migration `009`): kiểm duyệt đánh giá của khách hàng (`PENDING -> APPROVED / REJECTED`). |
| `/bao-cao` | Báo cáo (`AdminReports`) | Quản lý | Thống kê & xuất CSV đơn dịch vụ. |
| `/ho-so` | Hồ sơ (`Profile`) | Quản lý | Thông tin tài khoản quản trị viên đang đăng nhập. |

**Bố cục & Điều hướng Admin:**
- **Sidebar cố định bên trái** trên desktop (`248px`, nền Navy đậm `#0f1f3d`, hỗ trợ thu gọn `collapsed` thành thanh icon nhỏ), chia thành 2 nhóm rõ ràng: **Điều hành** và **Quản lý**.
- **Top Header trắng** có Breadcrumb động, ô **Tìm nhanh màn hình (`AdminQuickSearch` Popover)** và Dropdown tài khoản Admin.
- **Responsive:** Dưới breakpoint `lg` (`1024px`), Sidebar tự động ẩn và chuyển thành ngăn kéo trượt từ bên trái (`Sheet`), bảng dữ liệu lớn tự động chuyển đổi sang dạng **Card danh sách dọc** (`lg:hidden` cho Card / `hidden lg:block` cho Table) — đây là một pattern responsive rất tốt nên giữ lại.

---

## 2.3. Hệ thống Component Dùng chung (`packages/ui`)

1. **UI Primitives (`components/ui/`):** Bộ 28 component nền tảng chuẩn chỉnh xây dựng trên `@base-ui/react` và Tailwind CSS: `Button`, `Input`, `Textarea`, `Select`, `Dialog`, `AlertDialog`, `Sheet`, `DropdownMenu`, `Popover`, `Tabs`, `Table`, `Card`, `Badge`, `Avatar`, `Calendar`, `Chart` (Recharts), `Pagination`, `Skeleton`, `Sonner` (toast), `Switch`, `Checkbox`, `RadioGroup`, `Tooltip`, `Empty`, `Field`.
2. **Domain Shared Components (`components/shared/`):**
   - `Logo`, `PageHeader`, `StatCard`, `ToneBadge` / `StatusBadge` (hiển thị nhãn trạng thái ngữ nghĩa có icon + màu đạt chuẩn tương phản).
   - `OrderTimeline` (tracker dọc theo dõi tiến độ đơn), `ConfirmDialog` (hộp thoại xác nhận thao tác quan trọng), `DataPagination`, `PasswordField`, `SimpleSelect`, `StarRating`.
   - `AreaRoutesProvider` & `AreaLink`: lớp bọc link để chạy chung cả chế độ 3 web độc lập lẫn unified mode (khi sang CleanHome 2.0 chạy 3 app độc lập hoàn toàn thì không cần sự phức tạp của `unified` mode này nữa).

---

## 2.4. Đánh giá Kỹ thuật Frontend cho CleanHome 2.0

### Những điểm mạnh nên giữ lại
- **Cấu trúc Monorepo 3 apps (`customer`, `staff`, `admin`) + shared packages (`ui`, `types/api-client`):** Giúp đồng bộ tuyệt đối Design System, kiểu dữ liệu TypeScript và tiết kiệm công sức bảo trì component.
- **Bộ UI Primitives & Responsive Table-to-Card pattern:** Các màn hình danh sách đơn hàng/thanh toán của Admin chuyển từ bảng ngang trên desktop sang thẻ dọc trên mobile rất sạch sẽ, chống vỡ khung nhìn.
- **Xử lý trạng thái giao diện cẩn thận:** Hầu hết màn hình có API thật đều đã chú ý xử lý `loading` (Skeleton), `empty`, `error` (kèm nút Thử lại), khóa nút chống double-submit (`useRef` lock) và hỗ trợ accessibility (`aria-live`, `role="alert"`, skip-to-content link, quản lý focus khi đóng/mở dialog).

### Những tồn tại cần cải tiến triệt để trong CleanHome 2.0
1. **Bỏ kiến trúc Catch-all `[[...slug]]` và `<Portal>` khổng lồ:** Chuyển sang **Next.js App Router chuẩn** (mỗi trang là một thư mục route thực sự như `app/dich-vu/page.tsx`, `app/san-pham/[slug]/page.tsx`, sử dụng `layout.tsx` và middleware/route groups `(public)`, `(protected)` rõ ràng) để tối ưu code-splitting, SEO, metadata và tải trang nhanh hơn.
2. **Loại bỏ hoàn toàn `mock-data.ts`, `store.ts` (`localStorage`) và Dual-mode (`PORTAL_API_ENABLED`):** Mọi màn hình phải làm việc 100% với REST API thật thông qua một tầng API Client / Data Fetching thống nhất (ví dụ TanStack Query hoặc SWR kết hợp typed fetch client).
3. **Loại bỏ tầng Staff BFF riêng lẻ (`apps/staff/app/api/*` & `lib/server/*.mjs`):** Cả 3 ứng dụng Customer, Staff và Admin nên giao tiếp thống nhất qua **API Gateway** với cùng một chuẩn xác thực JWT/HttpOnly Cookie để tránh việc bảo trì 2 cơ chế session khác nhau trên Frontend.
4. **Tách các file Component quá lớn (> 1.000 dòng):** Ví dụ `customer-booking.tsx` (~1.118 dòng, 51KB), `admin-order-detail.tsx` (46KB), `product-pages.tsx` (40KB) cần được tách nhỏ thành các sub-components theo từng bước/khu vực để dễ kiểm thử và bảo trì.
5. **Bổ sung các màn hình còn thiếu/chưa tách rõ so với yêu cầu CleanHome 2.0:**
   - **Customer:** Trang quản lý Sổ địa chỉ (địa chỉ dịch vụ & địa chỉ giao hàng) hoạt động thực tế.
   - **Admin:** Tách khu vực **Quản lý Kho (`Inventory`)** rõ ràng (xem tồn thực tế, tồn đang giữ chỗ `reserved`, nhập/xuất kho và xem lịch sử biến động `stock_movements`) thay vì chỉ là 2 ô số `quantity` và `minStock` nằm lẫn trong popup sửa sản phẩm.
   - **Admin:** Dashboard tổng hợp thực tế từ API cho **cả hai mảng**: Đơn dịch vụ & Đơn sản phẩm (số đơn, doanh thu theo loại nghiệp vụ, số khách hàng/nhân viên, danh sách đơn cần xử lý).
