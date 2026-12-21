# Sitemap, Wireframes, Design System & Component Inventory — CleanHome 2.0

## 1. Design System

- **Phong cách**: Light Theme · Minimalist · Editorial Commerce (Customer) · Mobile-first Workforce (Staff) · Minimal SaaS Admin (Admin)
- **Bảng màu**:
  - Primary Blue: `#1769AA` (Hover `#145A91`, Deep `#104C80`)
  - Soft Blue: `#EAF4FC` (Subtle Surface `#F5F9FD`)
  - Background: `#F8FAFC` (Secondary `#F1F5F9`)
  - Card Surface: `#FFFFFF`
  - Border: `#E2E8F0` (Strong `#CBD5E1`)
  - Typography: `#172B4D` (Heading), `#334155` (Body), `#64748B` (Muted)
  - Semantic: Success `#16A36A`, Warning `#E9A23B`, Error `#DC4545`
- **Typography**: `Be Vietnam Pro`
- **Icons**: Lucide SVG (`18px–20px`, `strokeWidth={1.75}`)

## 2. Sitemap 3 Ứng dụng

### A. Customer (`apps/customer` — port `3001`)

- `/` — Trang chủ (Editorial Hero + Dịch vụ nổi bật + Sản phẩm vệ sinh + Quy trình 3 bước)
- `/services` — Danh sách dịch vụ (Sidebar danh mục + danh sách ngang)
- `/services/[id]` — Chi tiết dịch vụ (Ảnh lớn trái + Gói/Tiện ích/CTA đặt lịch phải)
- `/booking` — Đặt lịch 4 bước (Form trái + Tóm tắt dịch vụ phải)
- `/products` — Cửa hàng sản phẩm (Tab danh mục + Lưới 4:3 tối giản)
- `/products/[id]` — Chi tiết sản phẩm (Ảnh lớn trái + Phân loại/Số lượng/Mua hàng phải)
- `/cart` — Giỏ hàng
- `/checkout` — Thanh toán 2 cột (Địa chỉ + 3 phương thức thanh toán trái | Tóm tắt đơn phải)
- `/orders/services`, `/orders/products`, `/orders/products/[id]` — Đơn dịch vụ & Đơn sản phẩm tách biệt
- `/dashboard`, `/profile`, `/addresses`, `/login`, `/register`

### B. Staff (`apps/staff` — port `3002`)

- `/dashboard` — Tổng quan (Việc tiếp theo + 4 chỉ số + việc gần nhất)
- `/jobs` — Danh sách công việc (`SERVICE_ORDER` + công tắc lọc việc chưa xong)
- `/jobs/[id]` — Chi tiết công việc (Header trạng thái + Nút 1 chạm + Ghi chú)
- `/schedule` — Lịch làm việc nhóm theo ngày
- `/leave-requests` — Yêu cầu nghỉ phép
- `/profile` — Hồ sơ cá nhân

### C. Admin (`apps/admin` — port `3003`)

- `/dashboard` — Tổng quan & Analytics (4 KPI thật + Biểu đồ doanh thu + Phân bổ trạng thái + Vận hành)
- `/reports` — Báo cáo tổng hợp
- `/orders/services`, `/orders/products`, `/payments` — Đơn dịch vụ, Đơn sản phẩm, Đối soát thanh toán
- `/services`, `/services/categories` — Dịch vụ & Danh mục dịch vụ
- `/products`, `/products/categories` — Sản phẩm (tự sinh mã hàng + ảnh từ máy tính) & Danh mục sản phẩm
- `/inventory` — Kho hàng (tồn, giữ chỗ, khả dụng, ngưỡng cảnh báo, lịch sử)
- `/staff`, `/customers` — Nhân viên & Khách hàng

## 3. Wireframe Cấu trúc Mới

### Customer Detail & Checkout (2-Column Editorial Split)

```
[Header 68px: CH CleanHome | Nav | Search | Giỏ hàng | Tài khoản]
+----------------------------------+-------------------------------+
|  [Ảnh lớn 4:3] / [Form Địa chỉ]  |  [Tiêu đề / Tóm tắt đơn]      |
|  [Chọn phương thức thanh toán]   |  [Chọn gói / phân loại]       |
|                                  |  [CTA: Đặt lịch / Đặt hàng]   |
+----------------------------------+-------------------------------+
```

### Staff Mobile-first Task Detail (Linear / Todoist inspired)

```
[Header: CH CleanHome STAFF | Đăng xuất]
[Pill Nav: Tổng quan | Công việc | Lịch | Nghỉ phép | Hồ sơ]
+--------------------------------------------------------------+
|  SVO-xxxxxx                           [StatusBadge tiếng Việt]|
|  Thời gian thực hiện · Chi tiết                              |
|  [ CTA 1 chạm: Bắt đầu thực hiện / Hoàn thành công việc ]    |
+--------------------------------------------------------------+
|  Ghi chú thực hiện (Timeline gọn)                            |
+--------------------------------------------------------------+
```

### Admin Minimal Enterprise SaaS

```
+------------+---------------------------------------------------+
| CH Clean   | [Quản trị / Trang]        [Email] [Đăng xuất]     |
| [Icons]    +---------------------------------------------------+
| 240px /    |  Tiêu đề + Tìm kiếm + Hành động chính             |
| 68px       |  [Bảng / Biểu đồ / Form sạch]                     |
+------------+---------------------------------------------------+
```

## 4. Component Inventory (`@cleanhome/ui`)

- `BrandMark`, `StatusBadge` (`translateStatusLabel`, `translatePaymentMethod`), `UiCard`, `UiButton`, `UiTooltip`, `UiToggleSwitch`, `UiLoader`, `UiSearchInput`, `UiSkeleton`, `UiEmptyState`.
