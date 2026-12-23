# CleanHome 2.0 — Staff Portal UI Redesign Report

- **Ngày thực hiện:** 2026-12-23
- **Phạm vi:** Chỉ trong `apps/staff` và tài liệu báo cáo `docs/STAFF_UI_REDESIGN_REPORT.md` (không chỉnh sửa `apps/customer`, `apps/admin`, backend, database, hay API contracts).
- **Phong cách thiết kế:** Professional Workspace – Modern Field Service Dashboard (tham khảo luồng thao tác hiện trường từ Jobber & Housecall Pro).
- **Hệ màu áp dụng:** Primary `#0F766E`, Background `#F8FAFC`, Surface `#FFFFFF`, Text `#0F172A`, Secondary Text `#64748B`, Border `#E2E8F0`, Success `#16A34A`, Warning `#D97706`, Danger `#DC2626`.
- **Typography:** `Be Vietnam Pro` + `JetBrains Mono` (nạp qua Google Fonts `<link>` để tương thích ổn định trên Windows).
- **Kiến trúc CSS:** Thuần CSS (`apps/staff/src/app/staff-workspace.css`), tương thích hoàn toàn với `@cleanhome/ui`, không sử dụng Tailwind.

---

## 1. Kết quả Audit Source Code

- Kiểm tra thư mục `docs/`: Không tồn tại tệp `docs/UI_UX_DESIGN_SPECIFICATION.md`; tài liệu UI hiện có trong repo là `docs/cleanhome_ui_implementation_guide.md`.
- Kiểm tra toàn bộ 16 tệp trong `apps/staff/src/` và DTO tại `packages/contracts/src/index.ts`:
  - **Routes hiện có:** `/`, `/login`, `/dashboard`, `/jobs`, `/jobs/[id]`, `/schedule`, `/leave-requests`, `/profile`.
  - **API Endpoints qua API Gateway (`staff.service.ts`):**
    - `GET /staff/me` & `PATCH /staff/me` (`phone`, `bio`, `avatarUrl`)
    - `GET /staff/me/jobs` (phân trang `page`, `limit`, lọc `status`)
    - `GET /staff/me/jobs/:id`
    - `PATCH /staff/me/jobs/:id/status` (`IN_PROGRESS` | `COMPLETED`)
    - `POST /staff/me/jobs/:id/notes` (`note`)
    - `GET /staff/me/schedule` (`StaffAvailabilityDto[]`)
    - `GET /staff/me/leave-requests` & `POST /staff/me/leave-requests` (`startAt`, `endAt`, `reason`)
  - **Ràng buộc hợp đồng dữ liệu thực tế:** `StaffAssignmentDto` trả về `id`, `serviceOrderId`, `serviceOrderCode`, `scheduledStartAt`, `scheduledEndAt`, `scheduleStatus`, `customerAddressSummary`, `notes[]`, `createdAt`, `updatedAt` — **không** có trường `customerName` hay `serviceName` riêng biệt nên giao diện hiển thị trung thực `serviceOrderCode`, `serviceOrderId` và `customerAddressSummary` thay vì tạo dữ liệu giả.

---

## 2. Các trang đã redesign

| Route | Tệp nguồn | Cải tiến chính |
| --- | --- | --- |
| Layout & Theme | `apps/staff/src/app/layout.tsx`, `apps/staff/src/app/staff-workspace.css` | Nạp `Be Vietnam Pro` + `JetBrains Mono`, xây dựng toàn bộ biến màu `#0F766E` / `#F8FAFC` / `#FFFFFF` và breakpoint responsive (`1024px`, `900px`, `640px`, `375px`). |
| Main Shell | `apps/staff/src/components/staff-shell.tsx` | Kết hợp `StaffSidebar` (5 mục chuẩn, hỗ trợ thu gọn), `StaffTopbar` (breadcrumb động + menu tài khoản), mobile drawer và thanh điều hướng đáy 5 nút cho thao tác một tay. |
| `/dashboard` | `apps/staff/src/app/dashboard/page.tsx` | Welcome header theo tên & khu vực phụ trách, 4 thẻ KPI thực tế, khối **Công việc tiếp theo (Next Job)** nổi bật nền `#0F766E`, danh sách **Công việc sắp tới** và **Cập nhật gần đây**. |
| `/jobs` | `apps/staff/src/app/jobs/page.tsx` | Thanh tìm kiếm nhanh (theo mã đơn, địa chỉ, ghi chú), bộ lọc trạng thái dạng pill, công tắc `Chỉ hiện việc chưa xong`, lưới `JobCard` 2 cột desktop / 1 cột mobile và phân trang. |
| `/jobs/[id]` | `apps/staff/src/app/jobs/[id]/page.tsx` | Bố cục 2 cột với thẻ thông tin lịch hẹn & địa chỉ, `JobTimeline` 3 chặng, danh sách ghi chú hiện trường, modal thêm ghi chú, bảng thao tác sticky bên phải (`Bắt đầu thực hiện` / `Hoàn thành công việc` / `+ Cập nhật ghi chú`) có `ConfirmDialog` và `Toast`. |
| `/schedule` | `apps/staff/src/app/schedule/page.tsx` | Tải đồng thời khung giờ trực (`getMySchedule`) và ca làm việc (`listMyJobs`), hỗ trợ chuyển đổi **Theo tuần** / **Theo ngày** cùng `ScheduleCalendar` và `ScheduleCard`. |
| `/leave-requests` | `apps/staff/src/app/leave-requests/page.tsx` | 4 thẻ thống kê tổng quan (Tổng, Chờ duyệt, Đã duyệt, Từ chối), danh sách `LeaveRequestCard` hiển thị số ngày & ghi chú phản hồi từ quản trị (`reviewNote`), modal tạo đơn có validation (`endDate >= startDate`, lý do tối thiểu 5 ký tự). |
| `/profile` | `apps/staff/src/app/profile/page.tsx` | Hiển thị Avatar (ảnh URL hoặc chữ cái viết tắt), mã nhân viên, khu vực, kinh nghiệm, ngày gia nhập, trạng thái xác minh, kỹ năng (`skills[]`) và form cập nhật `phone`, `avatarUrl`, `bio` qua `PATCH /staff/me`. |
| `/login` | `apps/staff/src/app/login/page.tsx` | Giao diện đăng nhập CleanHome Staff sạch sẽ, có nút **Hiện/Ẩn mật khẩu**, validation đầu vào, trạng thái loading và thông báo lỗi rõ ràng, giữ nguyên `useStaffAuth().login()`. |

---

## 3. Các component mới đã xây dựng

- `apps/staff/src/components/layout/staff-sidebar.tsx` — `StaffSidebar` & `STAFF_NAV_ITEMS` (5 mục: `Dashboard`, `Công việc của tôi`, `Lịch làm việc`, `Đơn xin nghỉ`, `Hồ sơ cá nhân`).
- `apps/staff/src/components/layout/staff-topbar.tsx` — `StaffTopbar` (nút mở drawer mobile, breadcrumb tự động theo route, user profile dropdown menu).
- `apps/staff/src/components/ui/staff-primitives.tsx` — `PageHeader`, `StatCard`, `JobStatusBadge`, `FormField`, `EmptyState`, `LoadingState`, `ErrorState`, `ConfirmDialog`, `Toast`, cùng các hàm định dạng ngày/giờ tiếng Việt.
- `apps/staff/src/components/jobs/job-card.tsx` — `JobCard`.
- `apps/staff/src/components/jobs/job-timeline.tsx` — `JobTimeline`.
- `apps/staff/src/components/schedule/schedule-widgets.tsx` — `ScheduleCalendar`, `ScheduleCard`.
- `apps/staff/src/components/leave/leave-request-card.tsx` — `LeaveRequestCard`.

---

## 4. Kết quả kiểm tra kỹ thuật

| Hạng mục kiểm tra | Kết quả | Chi tiết |
| --- | --- | --- |
| TypeScript (`npx --workspace=@cleanhome/staff tsc --noEmit`) | **Đạt (0 lỗi)** | Toàn bộ kiểu dữ liệu khớp `@cleanhome/contracts`. |
| ESLint (`npm run lint --workspace=@cleanhome/staff`) | **Đạt (0 lỗi mới)** | Không phát sinh lỗi lint mới. |
| Production Build (`npm run build --workspace=@cleanhome/staff`) | **Đạt (10/10 routes)** | Build Next.js 15.5.31 thành công toàn bộ routes `/`, `/dashboard`, `/jobs`, `/jobs/[id]`, `/schedule`, `/leave-requests`, `/profile`, `/login`. |
| Trạng thái Loading / Empty / Error | **Đầy đủ** | Mọi trang gọi API đều có `LoadingState`, `EmptyState` và `ErrorState` kèm nút `Thử tải lại`. |
| Responsive (`375px`, `768px`, `1024px`, `1440px`) | **Đạt** | Không tràn ngang (`overflow-x: hidden`), lưới thẻ tự chuyển 1 cột dưới `900px`, nút thao tác đạt chiều cao tối thiểu `42px–46px` thân thiện thao tác một tay. |
| Bảo toàn nghiệp vụ & không nút giả | **Đạt** | Không thêm nút giả (GPS, chấm công, đổi ca, upload ảnh, ký tên). Giữ nguyên toàn bộ luồng Auth & API Gateway. |

---

## 5. Giới hạn hiện tại do hợp đồng Backend (Không phải lỗi UI)

1. `StaffAssignmentDto` hiện chưa trả về tách biệt `customerName` và `serviceName`; giao diện đang hiển thị `serviceOrderCode`, `serviceOrderId` và `customerAddressSummary` từ API thực tế.
2. Endpoint `GET /staff/me/jobs` hiện hỗ trợ lọc `status`, `page`, `limit` ở server; chức năng tìm kiếm theo từ khóa tại `/jobs` đang lọc trực tiếp trên danh sách công việc đã tải ở trang hiện tại.
3. Chưa có API cho tính năng GPS, chấm công, đổi ca, nhận/từ chối việc, tải ảnh trước/sau hay ký xác nhận nên các nút này không được tạo để đảm bảo đúng ràng buộc kỹ thuật.
