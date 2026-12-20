# 1. TỔNG QUAN DỰ ÁN THAM KHẢO (PROJECT OVERVIEW)

**Dự án đích:** CleanHome 2.0  
**Repository tham khảo:** `https://github.com/nguyendinhtrung2005/Web_DichVuTaiNha`  
**Ngày khảo sát:** 20/12/2026  
**Vai trò khảo sát:** Software Architect & Senior Full-stack Developer  

---

## 1.1. Mục đích & Giới hạn khảo sát

Tài liệu này tổng hợp hiện trạng kỹ thuật và nghiệp vụ của repository tham khảo `Web_DichVuTaiNha` (phiên bản bàn giao ngày `01/12/2026`) để làm cơ sở thiết kế lại **CleanHome 2.0** từ đầu trong một thư mục mới hoàn toàn.

- **Khả năng truy cập:** Đã truy cập và đọc trực tiếp toàn bộ cây thư mục (1.361 nodes), tài liệu kiến trúc, mã nguồn Frontend, Backend, và các file SQL Schema/Migrations qua GitHub mà **không clone hay sao chép mã nguồn** vào workspace dự án mới.
- **Nguyên tắc:** Phân biệt rạch ròi giữa **chức năng hiện có trong bản tham khảo** (bao gồm mức độ hoàn thiện thực tế: chạy thật với MySQL, đang ở mức migration/proposal hay chỉ là mock/demo) và **chức năng định hướng/đề xuất cho CleanHome 2.0**.

---

## 1.2. Bức tranh tổng thể của Dự án tham khảo

Dự án tham khảo là một nền tảng kết hợp **hai mô hình kinh doanh**:
1. **Đặt dịch vụ vệ sinh tại nhà (Service Booking):** Đặt lịch theo giờ/diện tích/gói công việc, điều phối chi nhánh & nhân viên, theo dõi tiến độ thực hiện tại nhà.
2. **Kinh doanh sản phẩm vệ sinh trực tuyến (Product E-Commerce):** Danh mục dụng cụ/hóa chất vệ sinh bán lẻ độc lập (không ép buộc kèm lịch dịch vụ), có giỏ hàng, giữ tồn kho (stock reservation) và đơn mua riêng.

### Cấu trúc kho mã nguồn tham khảo

| Khu vực | Công nghệ sử dụng trong bản cũ | Tổ chức thực tế |
|---|---|---|
| **Frontend** (`frontend/`) | Next.js 16.3.6, React 19, TypeScript 5.7, Tailwind CSS v4, `@base-ui/react` / shadcn, Lucide Icons, Recharts, font `Be Vietnam Pro` | npm workspaces gồm 3 ứng dụng độc lập: `apps/customer` (cổng 3001), `apps/staff` (cổng 3002), `apps/admin` (cổng 3003) và 2 gói dùng chung: `packages/core`, `packages/ui`. |
| **Backend** (`backend/`) | Node.js (ESM, yêu cầu Node >= 22.9), kết hợp custom `node:http` router (`shared/http.js`) và `express` ^4.22.3, `mysql2` 3.24.6, `jsonwebtoken` ^9.0.3 | Chia thành `api-gateway` (cổng 4000) và 7 service nghiệp vụ: `auth-service`, `user-service`, `service-service` (Catalog), `order-service`, `staff-service`, `payment-service`, `review-service` cùng thư mục dùng chung `backend/shared/`. |
| **Database** (`databases/`) | MySQL 8.0+ (InnoDB, `utf8mb4`, sử dụng mạnh `CHECK` constraints và `JSON`) | `schema.sql` gốc gồm **32 bảng**, cộng thêm **9 bản migration** (`001`–`009`, nâng tổng số lên **50 bảng nghiệp vụ**) và **3 bản proposal** (`010`, `011`, `012` nâng lên ~57 bảng). **Tất cả các service đang kết nối chung vào 1 MySQL schema duy nhất (`dich_vu_ve_sinh`)**. |
| **QA & Scripts** (`qa/`, `scripts/`) | Node test runner, Chrome DevTools Protocol (CDP), PowerShell scripts | Bộ kiểm thử E2E/integration rất đồ sộ nhưng gắn chặt với cấu hình máy cá nhân (owner-local QA ports 3401–3403, 4300, MySQL 3309). |

---

## 1.3. Hiện trạng hoàn thiện thực tế của Dự án tham khảo

Qua đối chiếu mã nguồn và tài liệu trạng thái `docs/PROJECT_STATUS.md`, dự án tham khảo là sản phẩm ghép nối qua nhiều giai đoạn phát triển nhóm, dẫn đến **sự phân mảnh kiến trúc rõ rệt**:

### A. Những phần đã chạy thật (End-to-End với MySQL) trong bản cũ
1. **Customer Service Booking:** Đăng ký/đăng nhập (SĐT hoặc Email), xem dịch vụ (3 nhóm: Vệ sinh, Chăm sóc, Bảo dưỡng), đặt lịch 4 bước có idempotency key (`requestKey`) và kiểm tra giá (`expectedUnitPrice`), gửi yêu cầu hủy đơn, đánh giá đơn hoàn thành.
2. **Customer Product Storefront & Checkout cơ bản:** Xem danh mục/chi tiết sản phẩm, gợi ý sản phẩm liên quan trên trang dịch vụ, giỏ hàng client-side, tạo đơn mua sản phẩm (`product_orders`) kèm giữ hàng (`product_stock_reservations`) qua internal API.
3. **Admin Service Order Dispatch & CRUD cơ bản:** Xem hàng đợi đơn dịch vụ, xác nhận/từ chối/phân công nhân viên/đổi nhân viên/đổi lịch, quản lý tài khoản, quản lý dịch vụ, kiểm duyệt đánh giá (qua cơ chế biên lai `admin_change_receipts` ở migration `009`), CRUD danh mục sản phẩm & sản phẩm.
4. **Payment Ledger V2 (tiền mặt & khung đối soát):** Ghi nhận `payment_intents` cho `CASH`, xác nhận thu tiền mặt từ phía Admin.

### B. Những phần bị phân mảnh, dở dang hoặc chạy Mock/Demo trong bản cũ
1. **Kiến trúc Backend "Hai tầng chồng chéo" (Dual-stack Backend):**
   - Tầng **Portal Stack** (cổng `4000`–`4007`): chạy bằng custom `node:http` (`createHttpApp`), phục vụ Customer, Admin và một phần Staff cơ bản; lưu phiên đăng nhập trong `Map` trên RAM (restart Auth là mất sạch phiên).
   - Tầng **Native Staff Stack** (cổng `4401`, `4404`, `4405`): chạy bằng `Express.js` (`app.staff.js`) riêng biệt cho `auth-service`, `order-service`, `staff-service`, kết hợp với một tầng **Next.js BFF** (`frontend/apps/staff/app/api/*` và `lib/server/*.mjs`) chỉ để phục vụ riêng ứng dụng Staff. Để chạy đủ hệ thống phải mở 8–9 tiến trình/terminal khác nhau.
2. **Trạng thái nửa API thật – nửa `localStorage` Demo ở Frontend:**
   - Khi cờ `PORTAL_API_ENABLED` tắt hoặc ở các màn hình chưa nối kịp API (như Legacy Admin Dashboard, Admin Calendar cũ, một số tab Staff như Thành tích, Hỗ trợ AI, Khu vực, Thu nhập), giao diện vẫn đọc/ghi từ `mock-data.ts` và `localStorage` (`cleanhome-demo-state-*`).
3. **Vòng đời Đơn sản phẩm (Product Fulfillment) chưa khép kín E2E:**
   - Đơn mua sản phẩm trong migration `002` chỉ dừng ở trạng thái tạo đơn (`PROCESSING` -> `PENDING` / `FAILED`).
   - Phần xử lý giao hàng/hoàn tất/hủy đơn (`product_fulfillments` - SQL `010`) và giao hàng bởi nhân viên (`product_delivery_assignments` - SQL `011`) mới dừng ở mức code + DDL clone/proposal, chưa mở chạy chính thức end-to-end.
4. **Thanh toán BANK TRANSFER & VNPAY:**
   - Đã viết code tạo URL thanh toán, kiểm tra chữ ký HMAC-SHA512, IPN và QueryDR cho VNPAY Sandbox, cũng như đối soát Bank Transfer, nhưng đang bị khóa cấu hình (`OFF / NOT_CONFIGURED`) và chưa hoàn tất luồng E2E chuẩn.
5. **Vi phạm ranh giới dữ liệu Microservices:**
   - Tuy chia thư mục thành 7 microservices, nhưng tất cả đều trỏ chung vào 1 database `dich_vu_ve_sinh`, có khóa ngoại (Foreign Keys) nối trực tiếp xuyên qua bảng của các service khác nhau, thậm chí middleware `shared/session-auth.js` trong `order-service` và `service-service` còn chạy câu lệnh `SELECT id, role, status FROM users` trực tiếp vào bảng của Auth/User.

---

## 1.4. Đối chiếu Tổng quan với Định hướng CleanHome 2.0

| Tiêu chí | Hiện trạng Dự án tham khảo | Định hướng CleanHome 2.0 | Đánh giá chuyển đổi |
|---|---|---|---|
| **Nghiệp vụ cốt lõi** | Đặt dịch vụ vệ sinh + Mua sản phẩm vệ sinh + nhiều tính năng phụ (Gói hội viên, Voucher, Chia doanh thu, Chat AI, Thành tích) | Tập trung **2 nghiệp vụ cốt lõi**: Đặt dịch vụ vệ sinh & Mua sản phẩm vệ sinh trực tuyến (chạy E2E thật 100%) | **Thu gọn phạm vi thừa**, giữ trọn vẹn và hoàn thiện sâu cả nhánh Dịch vụ lẫn Sản phẩm/Kho. |
| **Phân hệ người dùng** | 3 Web Apps: Customer, Staff, Admin | 3 Web Apps: Customer, Staff, Admin | **Giữ nguyên mô hình 3 phân hệ** trong monorepo workspace. |
| **Giao diện & Bố cục** | Hệ thiết kế "Hướng B – Tin cậy" (`Be Vietnam Pro`, Navy `#0f1f3d` + Blue `#2563eb`, đường kẻ `1.5px`) | Giữ bố cục giao diện và cấu trúc điều hướng cũ, cải tiến UI/UX, responsive và tính nhất quán | **Kế thừa rất thuận lợi** ngôn ngữ thiết kế Hướng B, loại bỏ phần CSS legacy chồng chéo và dùng Next.js App Router chuẩn. |
| **Frontend Stack** | Next.js 16 + React 19 + TypeScript (nhưng gom toàn bộ route vào 1 file catch-all `[[...slug]]`) | Next.js + React + TypeScript | **Chuẩn hóa App Router** thành các route thật thay vì catch-all SPA giả lập; xóa bỏ toàn bộ mock store `localStorage`. |
| **Backend Stack** | Pha trộn custom `node:http` và `Express.js`, tách đôi Portal stack & Native Staff stack | **Node.js + Express.js** thống nhất theo kiến trúc **Microservices** | **Hợp nhất về 1 chuẩn Express.js + TypeScript/JS**, 1 API Gateway duy nhất, xóa bỏ kiến trúc dual-stack phức tạp. |
| **Database** | MySQL 8+ (50–57 bảng dùng chung 1 schema, FK xuyên service) | **MySQL 8** tuân thủ ownership theo từng Microservice | **Tách schema/boundary rõ ràng cho từng service**, loại bỏ truy vấn chéo trực tiếp giữa các service. |
| **Thanh toán** | Mô phỏng v1 + Ledger v2 (`CASH`, `BANK_TRANSFER`, `VNPAY` đang khóa cấu hình) | **CASH + BANK TRANSFER + VNPAY** xác minh thực tế phía server | **Thiết kế thống nhất 1 luồng Payment chuẩn** ngay từ đầu cho cả Đơn dịch vụ và Đơn sản phẩm. |

---

## 1.5. Tóm tắt Kết luận Khảo sát Mở đầu

1. **Những gì nên giữ lại (về mặt ý tưởng, bố cục và nghiệp vụ):**
   - Mô hình Monorepo 3 ứng dụng (`customer`, `staff`, `admin`) chia sẻ UI components và contracts.
   - Hệ thống nhận diện thị giác **"Hướng B – Tin cậy"** (bảng màu Navy/Blue, typography `Be Vietnam Pro`, bố cục Header/Hero/4-step Booking của Customer, Sidebar trái của Admin, Topbar + Bottom Nav mobile + thẻ "Việc tiếp theo" của Staff).
   - Tư duy bảo vệ toàn vẹn nghiệp vụ rất tốt của bản cũ: không tin giá từ client (`expectedUnitPrice`), chống tạo đơn trùng (`Idempotency-Key` / `requestKey`), giữ hàng tồn kho trước khi xác nhận đơn, và chỉ cho phép chuyển trạng thái thanh toán `PAID` khi có xác nhận server-side.
2. **Những gì cần loại bỏ triệt để khi xây dựng mới:**
   - Kiến trúc Backend chạy song song 2 stack (Portal vs Native Staff) và tầng BFF cồng kềnh riêng của Staff.
   - Toàn bộ cơ chế `mock-data.ts`, `localStorage` demo state và trang sao lưu `/du-lieu`.
   - Các bảng/tính năng ngoài phạm vi MVP gây loãng dự án: Subscriptions/Packages (`service_packages`, `subscriptions`, `entitlements`), Vouchers, Revenue Shares, AI Support Chat, Staff Gamification/Achievements, và nhánh Staff đi giao sản phẩm lẻ (`011_product_staff_delivery` — trái với quy tắc CleanHome 2.0 là Staff chỉ làm dịch vụ vệ sinh).
3. **Trọng tâm khi xây mới CleanHome 2.0:**
   - Thiết kế ranh giới Microservices sạch sẽ trên **Express.js** và **MySQL 8** (mỗi service sở hữu schema/bảng riêng).
   - Hoàn thiện vòng đời **Product Order & Inventory** khép kín từ Giỏ hàng -> Checkout -> Giữ kho -> Thanh toán -> Admin xử lý/giao hàng -> Trừ kho thật / Giải phóng kho khi hủy.
