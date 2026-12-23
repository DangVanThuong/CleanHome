# Báo cáo Redesign Admin Portal — CleanHome 2.0 (Enterprise Dashboard & Business Analytics)

- **Phạm vi thực hiện:** `apps/admin` và `docs/ADMIN_UI_REDESIGN_REPORT.md` (không chỉnh sửa `apps/customer`, `apps/staff`, backend microservices, database schema, API contracts hay logic thanh toán/tồn kho).
- **Phong cách thiết kế:** Enterprise Admin Dashboard & Business Analytics (Modern SaaS, data-driven, clean & minimal).
- **Hệ màu & Typography:**
  - Primary: `#0F766E` · Primary Dark: `#115E59` · Primary Light: `#CCFBF1` (tint `#F0FDFA`, border `#99F6E4`)
  - Background: `#F8FAFC` · Surface: `#FFFFFF` · Text Primary: `#0F172A` · Text Secondary: `#64748B` · Border: `#E2E8F0`
  - Semantic: Success `#16A34A` · Warning `#D97706` · Danger `#DC2626` · Info `#0284C7`
  - Font chữ: `Be Vietnam Pro` + `JetBrains Mono` (tabular numerals cho số liệu, doanh thu, mã đơn hàng), tải qua Google Fonts `<link>` trong `layout.tsx` để tương thích tốt trên Windows và Next.js 15.
  - Kiến trúc CSS: Pure CSS (`apps/admin/src/app/admin-enterprise.css`), không chuyển sang Tailwind, không nâng cấp major dependencies.

---

## 1. Danh sách Routes đã redesign

Toàn bộ 14 trang App Router trong `apps/admin` đã được đồng bộ hóa theo hệ thống thiết kế Enterprise mới (thiết kế chuyên sâu cho Layout, Dashboard, Reports, Login và đồng bộ token `--ch-*` + table/card/filter/modal cho toàn bộ các trang CRUD):

| Nhóm | Route | Phạm vi cải tiến |
|---|---|---|
| **Core Layout** | Tất cả routes (`AdminShell`) | Sidebar thu gọn (`260px` / `74px` + mobile drawer), 12 mục chia 4 nhóm nghiệp vụ, Topbar cố định (`64px`) có Breadcrumb và Admin Profile Dropdown + Đăng xuất. |
| **Tổng quan & Phân tích** | `/dashboard` | Redesign toàn diện: Header có bộ lọc khoảng thời gian + mốc cập nhật gần nhất, 7 KPI Cards, 7 biểu đồ tương tác (Doanh thu, Đơn hàng, Trạng thái, Top Dịch vụ, Top Sản phẩm, Kho hàng, Tăng trưởng Khách hàng), bảng Đơn hàng gần đây hợp nhất. |
| **Báo cáo kinh doanh** | `/reports` | Redesign thành Business Reports Hub với 6 tab báo cáo (`Tổng hợp`, `Doanh thu`, `Đơn hàng`, `Dịch vụ`, `Sản phẩm`, `Kho hàng`), đồng bộ bộ lọc thời gian, phân tích phương thức thanh toán và bảng SKU sắp hết hàng. |
| **Đơn hàng & Thanh toán** | `/orders/services`, `/orders/products`, `/payments` | Đồng bộ Enterprise Data Table, status badges, filter bar, modal & action buttons thông qua `admin-enterprise.css` (giữ nguyên toàn bộ luồng phân công nhân viên, cập nhật trạng thái đơn và xác nhận thanh toán). |
| **Danh mục & Kho hàng** | `/services`, `/services/categories`, `/products`, `/products/categories`, `/inventory` | Đồng bộ giao diện quản trị dữ liệu Enterprise, giữ nguyên tách biệt `Stock on Hand` / `Reserved Stock` / `Available Stock` và nghiệp vụ nhập/điều chỉnh kho. |
| **Nhân sự & Khách hàng** | `/customers`, `/staff` | Đồng bộ giao diện danh sách, tìm kiếm, bộ lọc trạng thái và thao tác quản lý tài khoản. |
| **Xác thực** | `/login`, `/` | Redesign trang đăng nhập Admin phong cách Enterprise (`#0F766E` / `#F8FAFC`), bổ sung nút ẩn/hiện mật khẩu, giữ nguyên `useAdminAuth().login()`. |

---

## 2. Danh sách Components & Stylesheet đã tạo/cập nhật

- `apps/admin/src/app/admin-enterprise.css`: Hệ thống thiết kế Enterprise pure-CSS hoàn chỉnh (`--adm-*` và override cục bộ `--ch-*` trong phạm vi Admin), định nghĩa KPI grid, Bento grid, chart cards, interactive legend/tooltip, data tables, collapsible sidebar, topbar và responsive breakpoints (`1200px`, `960px`, `640px`, `375px`).
- `apps/admin/src/app/layout.tsx`: Nạp `Be Vietnam Pro` + `JetBrains Mono` qua `<link>` và import `./admin-enterprise.css`.
- `apps/admin/src/components/admin-shell.tsx`: Layout quản trị Enterprise gồm Sidebar 4 nhóm (12 mục), nút thu gọn sidebar trên desktop, mobile drawer, Topbar breadcrumb và menu tài khoản Admin.
- `apps/admin/src/components/analytics-charts.tsx`: Bộ thư viện biểu đồ React/SVG thuần (không cần cài thêm thư viện ngoài) hỗ trợ hover readout, tabular numerals và click-through:
  - `RevenueAnalyticsChart`
  - `OrderAnalyticsChart`
  - `OrderStatusDonutChart`
  - `HorizontalRankBarChart`
  - `InventoryOverviewChart`
  - `CustomerGrowthChart`
  - Giữ lại alias tương thích ngược `RevenueAreaChart` và `HorizontalBreakdownBars`.

---

## 3. Danh sách Biểu đồ đã triển khai

1. **Revenue Analytics (`RevenueAnalyticsChart`)**: Biểu đồ Area + Line so sánh Tổng doanh thu, Doanh thu Dịch vụ và Doanh thu Sản phẩm theo từng ngày; có tương tác hover hiển thị chi tiết từng điểm thời gian. Chỉ tính các giao dịch `SUCCESS` (không cộng giao dịch hủy/thất bại).
2. **Order Analytics (`OrderAnalyticsChart`)**: Biểu đồ cột theo ngày so sánh Đơn dịch vụ và Đơn sản phẩm, có nút chuyển đổi chế độ **Nhóm (Grouped)** và **Xếp chồng (Stacked)** kèm hover readout.
3. **Order Status Distribution (`OrderStatusDonutChart`)**: Biểu đồ Donut phân bổ trạng thái đơn dịch vụ và đơn sản phẩm, hỗ trợ hover xem tỷ trọng % và click điều hướng trực tiếp sang trang quản lý đơn hàng tương ứng.
4. **Top Services (`HorizontalRankBarChart`)**: Biểu đồ cột ngang xếp hạng dịch vụ được đặt nhiều nhất theo số lượng đơn và doanh thu.
5. **Best Selling Products (`HorizontalRankBarChart`)**: Biểu đồ cột ngang xếp hạng sản phẩm bán chạy nhất theo số lượng bán và doanh thu.
6. **Inventory Overview (`InventoryOverviewChart`)**: Biểu đồ Donut tình trạng sức khỏe SKU (`Còn hàng`, `Sắp hết hàng`, `Hết hàng`) kết hợp thanh so sánh tách bạch **Tồn kho thực tế (On Hand)**, **Đang giữ chỗ (Reserved)** và **Có thể bán (Available)** — tuyệt đối không gộp Reserved vào Stock on Hand.
7. **Customer Growth (`CustomerGrowthChart`)**: Biểu đồ Area + Line thể hiện xu hướng tăng trưởng khách hàng mới theo thời gian tạo tài khoản (`createdAt`).

---

## 4. API sử dụng cho từng Biểu đồ & KPI

| Biểu đồ / Khu vực | Endpoint API thực tế | Ghi chú dữ liệu |
|---|---|---|
| KPI Doanh thu & Payment Summary, `RevenueAnalyticsChart`, Payment Method Breakdown | `GET /payments/admin/analytics?range=...` | Lấy `totalSuccessRevenue`, `serviceSuccessRevenue`, `productSuccessRevenue`, `totalRefundedAmount`, `pendingCount`, `successCount`, `failedCount`, `byStatus`, `byMethod`, `dailyRevenue`. |
| KPI Đơn dịch vụ/Sản phẩm, `OrderAnalyticsChart`, `OrderStatusDonutChart`, `HorizontalRankBarChart` (Top Services & Top Products) | `GET /orders/admin/analytics?range=...` | Lấy `serviceOrders`, `productOrders`, `topServices`, `topProducts`, `dailyOrders`. |
| KPI Tổng khách hàng & `CustomerGrowthChart` | `GET /users?page=1&limit=100` | Lấy `meta.total` và gom nhóm theo `createdAt` của danh sách khách hàng. |
| KPI Nhân viên hoạt động | `GET /staff?page=1&limit=100` | Lấy `meta.total` và đếm nhân viên có `workStatus === 'ACTIVE'`. |
| KPI Cảnh báo kho, `InventoryOverviewChart`, Bảng Low Stock | `GET /inventory?page=1&limit=100`, `GET /inventory/low-stock` | Tách biệt `quantityOnHand`, `quantityReserved`, `quantityAvailable`, `reorderLevel`. |
| Bảng Đơn hàng gần đây (Dashboard) | `GET /orders/admin/services`, `GET /orders/admin/products` | Hợp nhất 8 đơn mới nhất theo `createdAt`, hiển thị mã đơn, loại đơn, tên khách/người nhận, tổng tiền và trạng thái `orderStatus`. |

---

## 5. Biểu đồ / Bộ lọc không khả dụng do giới hạn Backend

- **Bộ lọc thời gian `Yesterday`, `Last month` và `Custom date range` (`startDate`/`endDate`):** Backend hiện tại chỉ hỗ trợ 5 giá trị `AnalyticsRange` cố định là `today`, `7d`, `30d`, `month`, `year`. UI chỉ hiển thị đúng 5 bộ lọc có dữ liệu thật từ API.
- **Phần trăm tăng trưởng so với kỳ trước (Trend `%` trên KPI Cards):** API `/orders/admin/analytics` và `/payments/admin/analytics` hiện chưa trả về số liệu kỳ trước (`previousPeriod`), do đó không hiển thị phần trăm tăng/giảm giả lập.
- **Tính năng Export CSV / Excel ở trang Reports:** Backend chưa cung cấp endpoint xuất báo cáo nên giao diện không đặt nút Export giả.
- **API thống kê tăng trưởng khách hàng chuyên biệt:** Chưa có endpoint `/users/admin/analytics`; biểu đồ `CustomerGrowthChart` hiện tổng hợp từ tối đa 100 bản ghi gần nhất của `GET /users?page=1&limit=100` (có chú thích rõ ràng trên giao diện).
- **Tài liệu `docs/UI_UX_DESIGN_SPECIFICATION.md`:** Không tồn tại trong repository hiện tại (repo chỉ có `docs/cleanhome_ui_implementation_guide.md`), nên các token thiết kế được đối chiếu trực tiếp từ yêu cầu dự án và source code thực tế.

---

## 6. Kiểm tra chức năng & Giao diện

- Kiểm tra đầy đủ contract DTO giữa `@cleanhome/contracts` và `apps/admin` (`ServiceOrderDto`, `ProductOrderDto`, `OrderAnalyticsDto`, `PaymentAnalyticsDto`, `InventoryItemDto`, `UserSummaryDto`, `StaffProfileDto`).
- Xác minh không làm thay đổi luồng xác thực (`useAdminAuth`), phân quyền, phân công nhân viên, xử lý tồn kho hay xác nhận thanh toán.
- Xác minh responsive CSS cho các mốc màn hình `1440px`, `1200px`, `960px`, `640px`, `375px` (collapsible sidebar, mobile drawer, scroll ngang an toàn cho bảng dữ liệu).
- Xác minh đầy đủ trạng thái Loading, Error (kèm nút Thử lại) và Empty state trên Dashboard và Reports.

---

## 7. Hạn chế còn lại

- Các biểu đồ hiện tại xây dựng bằng React/SVG thuần để không tự ý thêm dependency mới; nếu sau này cần zoom/pan hoặc xuất ảnh PNG trực tiếp từ biểu đồ có thể cân nhắc bổ sung `recharts` hoặc `echarts` khi dự án cho phép.
- Khi dữ liệu khách hàng vượt quá 100 người dùng, nên bổ sung endpoint tổng hợp theo ngày từ `user-service` để `CustomerGrowthChart` phản ánh toàn bộ tập dữ liệu thay vì trang đầu (`limit=100`).

---

## 8. Kết quả TypeScript, ESLint & Production Build

Tất cả lệnh kiểm tra được chạy trực tiếp trong workspace `@cleanhome/admin`:

- **TypeScript (`npx --workspace=@cleanhome/admin tsc --noEmit`):** PASS — 0 lỗi.
- **ESLint (`npm run lint --workspace=@cleanhome/admin --if-present`):** PASS — 0 lỗi.
- **Next.js Production Build (`npm run build --workspace=@cleanhome/admin`):** PASS — Biên dịch thành công trong 5.4s, tạo đầy đủ **17/17** static pages (`/`, `/_not-found`, `/customers`, `/dashboard`, `/inventory`, `/login`, `/orders/products`, `/orders/services`, `/payments`, `/products`, `/products/categories`, `/reports`, `/services`, `/services/categories`, `/staff`).
