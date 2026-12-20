# CLEANHOME 2.0 — KẾ HOẠCH XÂY DỰNG DỰ ÁN

**Phiên bản tài liệu:** 1.0  
**Ngày lập:** 20/12/2026  
**Mục đích:** Tài liệu định hướng chính thức để Antigravity, Codex và nhóm phát triển đọc, phân tích và triển khai thống nhất.

---

## 1. Tổng quan dự án

CleanHome 2.0 là nền tảng cung cấp dịch vụ vệ sinh tại nhà kết hợp kinh doanh sản phẩm vệ sinh trực tuyến.

Hệ thống có ba phân hệ:

- **Customer:** Khách hàng đặt dịch vụ và mua sản phẩm.
- **Staff:** Nhân viên tiếp nhận và thực hiện công việc dịch vụ được phân công.
- **Admin:** Quản trị viên quản lý hoạt động kinh doanh và vận hành hệ thống.

Hai nghiệp vụ kinh doanh cốt lõi phải được triển khai:

1. Đặt dịch vụ vệ sinh tại nhà.
2. Mua sản phẩm vệ sinh trực tuyến.

Không được bỏ sót các chức năng Product, Cart, Product Order và Inventory trong phân tích, thiết kế, lập trình hoặc kiểm thử.

## 2. Các quyết định đã chốt

| Hạng mục             | Phương án                                            |
| -------------------- | ---------------------------------------------------- |
| Phạm vi chức năng    | Chỉ giữ chức năng cốt lõi, bổ sung chức năng mới sau |
| Giao diện            | Giữ bố cục cũ, cải tiến giao diện và trải nghiệm     |
| Backend Architecture | Microservices                                        |
| Thanh toán           | CASH + BANK TRANSFER + VNPAY                         |
| Frontend             | Next.js + React + TypeScript                         |
| Backend              | Node.js + Express                                    |
| Database             | MySQL 8                                              |
| Quản lý source       | GitHub                                               |
| IDE                  | VS Code                                              |
| AI Coding            | Codex + Antigravity                                  |

Không tự ý thay đổi các quyết định công nghệ trên nếu chưa được chủ dự án chấp thuận.

## 3. Nguyên tắc xây dựng lại

1. Rebuild có kiểm soát: tham khảo nghiệp vụ, bố cục và luồng sử dụng của CleanHome cũ; không sao chép mù quáng code cũ.
2. Giữ bố cục giao diện hiện có làm cơ sở; cải thiện UI, UX, responsive, khả năng truy cập và tính nhất quán.
3. Ưu tiên chức năng cốt lõi có thể chạy end-to-end trước.
4. Không dùng mock data để giả lập chức năng đã được tuyên bố là hoàn thành.
5. Frontend phải gọi API backend thực tế; dữ liệu nghiệp vụ phải được lưu trong MySQL.
6. Mỗi chức năng cần có tiêu chí nghiệm thu và bằng chứng kiểm thử.
7. Thiết kế API, database và giao diện phải thống nhất trước khi triển khai sâu.
8. Không cho phép microservice truy cập trực tiếp database do service khác sở hữu.
9. Bảo mật thông tin đăng nhập, token, khóa bí mật và dữ liệu thanh toán.
10. Không đánh dấu hoàn thành nếu mới chỉ có giao diện hoặc dữ liệu tĩnh.

## 4. Phạm vi chức năng cốt lõi

### 4.1 Customer

#### A. Tài khoản và hồ sơ

- Đăng ký.
- Đăng nhập, đăng xuất.
- Quản lý thông tin cá nhân.
- Quản lý địa chỉ sử dụng dịch vụ và địa chỉ giao hàng.

#### B. Đặt dịch vụ vệ sinh

- Xem danh sách dịch vụ.
- Xem chi tiết dịch vụ, mô tả, giá và thời lượng.
- Chọn dịch vụ và thông tin tùy chọn cần thiết.
- Chọn ngày, giờ.
- Chọn hoặc nhập địa chỉ thực hiện.
- Xem tổng chi phí.
- Xác nhận đặt dịch vụ.
- Theo dõi trạng thái đơn dịch vụ.
- Xem lịch sử đặt dịch vụ.

#### C. Mua sản phẩm vệ sinh

- Xem danh sách sản phẩm.
- Tìm kiếm sản phẩm.
- Lọc sản phẩm theo danh mục và tiêu chí cơ bản.
- Xem chi tiết sản phẩm, hình ảnh, mô tả, giá và tình trạng còn hàng.
- Thêm sản phẩm vào giỏ hàng.
- Cập nhật số lượng.
- Xóa sản phẩm khỏi giỏ hàng.
- Kiểm tra giỏ hàng và tổng tiền.
- Chọn địa chỉ giao hàng.
- Tạo đơn mua sản phẩm.
- Theo dõi trạng thái đơn hàng.
- Xem lịch sử mua hàng.

#### D. Thanh toán

Hỗ trợ:

- CASH.
- BANK TRANSFER.
- VNPAY.

Trạng thái thanh toán phải được xác minh theo kết quả giao dịch thực tế. Không chuyển đơn sang PAID chỉ vì người dùng chọn phương thức thanh toán hoặc quay lại từ trang thanh toán.

### 4.2 Staff

- Đăng nhập bằng tài khoản nhân viên.
- Xem dashboard công việc.
- Xem danh sách công việc được phân công.
- Xem chi tiết công việc và thông tin cần thiết để thực hiện.
- Tiếp nhận hoặc xác nhận công việc theo quy tắc nghiệp vụ.
- Cập nhật trạng thái bắt đầu thực hiện.
- Cập nhật trạng thái hoàn thành.
- Xem lịch làm việc.
- Xem lịch sử công việc.
- Xem và cập nhật thông tin hồ sơ được phép.

Staff chỉ xử lý công việc dịch vụ được phân công. Đơn mua sản phẩm không tự động trở thành công việc vệ sinh của Staff; xử lý và giao hàng sản phẩm thuộc quy trình đơn hàng riêng.

### 4.3 Admin

#### A. Dashboard

- Tổng quan số lượng đơn dịch vụ.
- Tổng quan số lượng đơn sản phẩm.
- Doanh thu theo loại nghiệp vụ.
- Số lượng khách hàng và nhân viên.
- Thống kê dịch vụ và sản phẩm cơ bản.
- Theo dõi đơn cần xử lý.

#### B. Quản lý khách hàng

- Xem, tìm kiếm và xem chi tiết khách hàng.
- Cập nhật thông tin phù hợp.
- Khóa/mở khóa tài khoản theo quyền.

#### C. Quản lý nhân viên

- Tạo tài khoản và hồ sơ nhân viên.
- Xem, tìm kiếm, cập nhật nhân viên.
- Kích hoạt, khóa hoặc thay đổi trạng thái nhân viên.
- Quản lý thông tin cần thiết để phân công.

#### D. Quản lý dịch vụ

- CRUD dịch vụ.
- Quản lý danh mục dịch vụ.
- Quản lý mô tả, giá, thời lượng và hình ảnh.
- Ẩn/hiện dịch vụ.

#### E. Quản lý sản phẩm

- CRUD sản phẩm.
- Quản lý danh mục sản phẩm.
- Quản lý mô tả, giá và hình ảnh.
- Quản lý trạng thái kinh doanh.
- Xem tình trạng tồn kho.

#### F. Quản lý đơn dịch vụ

- Xem danh sách và chi tiết đơn.
- Xác nhận hoặc xử lý đơn theo trạng thái.
- Phân công nhân viên.
- Thay đổi phân công khi cần.
- Theo dõi tiến độ.
- Xử lý yêu cầu hủy theo chính sách.

#### G. Quản lý đơn sản phẩm

- Xem danh sách và chi tiết đơn.
- Xác nhận và xử lý đơn.
- Cập nhật trạng thái chuẩn bị/giao hàng.
- Xác nhận giao hàng thành công.
- Xử lý hủy đơn theo chính sách.

#### H. Quản lý kho

- Xem số lượng tồn.
- Ghi nhận nhập/xuất kho.
- Theo dõi lịch sử biến động.
- Giữ hàng khi checkout.
- Giải phóng hàng khi đơn hết hạn hoặc bị hủy.
- Ngăn bán vượt tồn kho.

#### I. Quản lý thanh toán

- Xem giao dịch và chi tiết giao dịch.
- Theo dõi trạng thái.
- Xác nhận CASH theo quy trình.
- Đối soát BANK TRANSFER.
- Tiếp nhận và xác minh kết quả VNPAY.
- Lưu lịch sử giao dịch.

## 5. Hai luồng nghiệp vụ chính

### 5.1 Đặt dịch vụ

```text
Customer chọn dịch vụ
        |
Chọn thời gian và địa chỉ
        |
Hệ thống kiểm tra thông tin và giá
        |
Tạo đơn dịch vụ
        |
Admin tiếp nhận và phân công
        |
Staff xác nhận công việc
        |
Staff thực hiện dịch vụ
        |
Staff cập nhật hoàn thành
        |
Hoàn tất/xác nhận thanh toán theo quy tắc
        |
Đơn dịch vụ kết thúc
```

Cần định nghĩa rõ trạng thái đơn, trạng thái phân công và trạng thái thanh toán. Không gộp các trạng thái này thành một trường duy nhất nếu chúng đại diện cho các vòng đời khác nhau.

### 5.2 Mua sản phẩm

```text
Customer xem và chọn sản phẩm
        |
Thêm vào giỏ hàng
        |
Kiểm tra số lượng và giá
        |
Chọn địa chỉ giao hàng
        |
Checkout và tạo đơn
        |
Inventory giữ hàng có thời hạn
        |
Thanh toán hoặc xác nhận COD/CASH
        |
Admin xử lý và giao hàng
        |
Xác nhận giao hàng
        |
Hoàn tất đơn sản phẩm
```

Cần có cơ chế chống tạo đơn trùng, giữ hàng an toàn, giải phóng reservation khi thất bại/hết hạn/hủy đơn và kiểm tra tồn kho trong transaction phù hợp.

## 6. Phương thức thanh toán

| Phương thức   | Quy tắc                                                              |
| ------------- | -------------------------------------------------------------------- |
| CASH          | Ghi nhận khi người có thẩm quyền xác nhận đã thu tiền theo quy trình |
| BANK TRANSFER | Chỉ ghi nhận thành công sau khi đối soát hoặc xác minh giao dịch     |
| VNPAY         | Xác minh chữ ký và kết quả qua callback/IPN phía server              |

Yêu cầu chung:

- Mỗi payment phải liên kết đúng đơn dịch vụ hoặc đơn sản phẩm.
- Lưu mã giao dịch, số tiền, phương thức, thời điểm và trạng thái.
- Xử lý callback lặp lại theo hướng idempotent.
- Không tin dữ liệu thanh toán chỉ gửi từ trình duyệt.
- Có nhật ký thay đổi trạng thái thanh toán.
- Refund là chức năng mở rộng, chưa thuộc phạm vi cốt lõi ban đầu trừ khi được chốt bổ sung.

## 7. Kiến trúc và công nghệ

### 7.1 Frontend

- Next.js.
- React.
- TypeScript.
- Tailwind CSS theo cấu hình tương thích dự án.
- Có ba ứng dụng: Customer, Staff, Admin.
- Có thể chia sẻ UI components, types, API client và validation qua workspace packages.

### 7.2 Backend

- Node.js.
- Express.js.
- REST API.
- Microservices.
- JWT cho xác thực; thuật toán, vòng đời access/refresh token và cơ chế key management phải được đặc tả trong thiết kế bảo mật.

### 7.3 Database

- MySQL 8.
- Quản lý schema bằng migration có thứ tự.
- Có foreign key, unique constraint, check constraint và index phù hợp.
- Sử dụng transaction cho các thao tác cần tính nhất quán.
- Có seed data phục vụ môi trường phát triển và kiểm thử.
- Không dùng dữ liệu production trong seed hoặc repository.

### 7.4 Công cụ

- VS Code: IDE.
- Git/GitHub: quản lý mã nguồn, branch và pull request.
- Codex: triển khai, sửa lỗi, refactor và kiểm thử code.
- Antigravity: đọc tài liệu, thiết kế và cải tiến giao diện.
- Postman: kiểm thử API.
- MySQL Workbench: quản lý và kiểm tra MySQL.

## 8. Kiến trúc microservices mục tiêu

Các service dự kiến:

| Service              | Trách nhiệm                                                                       |
| -------------------- | --------------------------------------------------------------------------------- |
| API Gateway          | Điểm vào API, định tuyến và kiểm soát truy cập                                    |
| Auth Service         | Đăng ký, đăng nhập, token và xác thực                                             |
| User Service         | Hồ sơ khách hàng và dữ liệu người dùng                                            |
| Catalog Service      | Danh mục và dịch vụ vệ sinh                                                       |
| Product Service      | Danh mục và thông tin sản phẩm                                                    |
| Order Service        | Điều phối vòng đời đơn dịch vụ và đơn sản phẩm; cần tách module/aggregate rõ ràng |
| Staff Service        | Hồ sơ nhân viên, lịch và phân công                                                |
| Inventory Service    | Tồn kho, stock movement và reservation                                            |
| Payment Service      | Thanh toán và giao dịch                                                           |
| Review Service       | Đánh giá, có thể triển khai sau                                                   |
| Notification Service | Thông báo, có thể triển khai sau                                                  |

Nguyên tắc:

- Service chỉ sở hữu và ghi dữ liệu thuộc miền nghiệp vụ của mình.
- Service khác truy cập dữ liệu thông qua API hoặc event contract, không truy cập trực tiếp bảng của nhau.
- Có timeout, retry có kiểm soát, correlation ID và logging.
- Các luồng xuyên service cần thiết kế tính nhất quán eventual consistency/Saga khi phù hợp.
- Không tạo service độc lập chỉ để tăng số lượng; phải có ranh giới nghiệp vụ rõ ràng.
- Có thể dùng một MySQL Server trong giai đoạn đầu nhưng phải xác định ownership và schema/database boundary. Không chia sẻ quyền ghi tùy tiện.

## 9. Thiết kế database — nhóm dữ liệu dự kiến

Danh sách dưới đây là nhóm thực thể định hướng, chưa phải schema cuối cùng. Tên bảng, cardinality và quyền sở hữu phải được chốt trong ERD và data dictionary.

| Nhóm         | Thực thể dự kiến                                                                     |
| ------------ | ------------------------------------------------------------------------------------ |
| Tài khoản    | users, roles, permissions, role_permissions, refresh_tokens                          |
| Địa chỉ      | customer_addresses                                                                   |
| Nhân viên    | employees, staff_profiles, staff_schedules                                           |
| Dịch vụ      | service_categories, services, service_images, service_prices                         |
| Đơn dịch vụ  | service_orders, service_order_items, staff_assignments, service_order_status_history |
| Sản phẩm     | product_categories, products, product_images                                         |
| Giỏ hàng     | carts, cart_items                                                                    |
| Đơn sản phẩm | product_orders, product_order_items, product_order_status_history                    |
| Kho          | inventories, stock_movements, stock_reservations                                     |
| Thanh toán   | payments, payment_transactions, payment_status_history                               |
| Hệ thống     | notifications, audit_logs                                                            |

Không mặc định tất cả service phải dùng chung một schema. Thiết kế database cần phản ánh ownership của từng service và nhu cầu giao dịch thực tế.

## 10. Giao diện và hướng dẫn cho Antigravity

### 10.1 Mục tiêu thiết kế

- Giữ bố cục, cấu trúc điều hướng và các luồng thao tác chính của CleanHome cũ.
- Không tự ý đổi định hướng sản phẩm hoặc loại bỏ phân hệ Sản phẩm.
- Cải thiện typography, màu sắc, khoảng cách, icon, component, trạng thái tương tác và responsive.
- Giao diện Customer phải làm rõ hai khu vực Dịch vụ và Sản phẩm.
- Giao diện Admin phải có quản lý dịch vụ và quản lý sản phẩm riêng.
- Giao diện Staff tập trung vào danh sách và tiến độ công việc dịch vụ.
- Dùng design system nhất quán giữa ba ứng dụng nhưng điều chỉnh theo vai trò.
- Có loading, empty, error, success, disabled và confirmation states.
- Không tự tạo chức năng ngoài phạm vi cốt lõi khi chưa được phê duyệt.

### 10.2 Yêu cầu Antigravity khi đọc tài liệu

1. Đọc toàn bộ tài liệu này trước khi thay đổi giao diện.
2. Khảo sát source code và giao diện CleanHome cũ để xác định bố cục thực tế.
3. Lập danh sách trang hiện có và đối chiếu với phạm vi chức năng trong tài liệu.
4. Không xóa hoặc thay đổi luồng nghiệp vụ cốt lõi nếu chưa báo cáo.
5. Đề xuất cải tiến theo từng trang, sau đó triển khai theo module.
6. Ưu tiên tái sử dụng component và style token.
7. Không thay đổi stack công nghệ.
8. Không tự viết mock API hoặc mock data để thay thế backend thật.
9. Nếu API chưa có, dùng dữ liệu mẫu chỉ trong prototype được đánh dấu rõ; không tuyên bố tích hợp hoàn chỉnh.
10. Sau mỗi module, báo cáo file đã thay đổi, trang đã hoàn thành, vấn đề còn tồn tại và cách kiểm tra.

### 10.3 Tiêu chí nghiệm thu UI

- Bố cục cũ được nhận diện và giữ lại ở mức cấu trúc/luồng chính.
- Cải thiện rõ ràng về tính nhất quán và khả năng sử dụng.
- Responsive trên desktop, tablet và mobile.
- Điều hướng giữa các trang hoạt động.
- Form có validation và thông báo lỗi phù hợp.
- Có đủ trạng thái giao diện.
- Không có nút giả hoặc thao tác không có phản hồi.
- Không làm mất chức năng Product/Cart/Order.

## 11. Lộ trình triển khai

| Giai đoạn | Công việc                       | Đầu ra                                        |
| --------- | ------------------------------- | --------------------------------------------- |
| 1         | Khảo sát source và chức năng cũ | Báo cáo hiện trạng, danh sách trang           |
| 2         | Phân tích yêu cầu               | SRS, phạm vi MVP                              |
| 3         | Mô hình hóa nghiệp vụ           | Use Case, Activity/Sequence Diagram           |
| 4         | Thiết kế kiến trúc              | Architecture và service boundaries            |
| 5         | Thiết kế database               | ERD, data dictionary, migration plan          |
| 6         | Thiết kế API                    | API contract/OpenAPI                          |
| 7         | Thiết kế UI/UX                  | Design system và ba phân hệ                   |
| 8         | Khởi tạo repository             | Monorepo/workspaces, cấu hình môi trường      |
| 9         | Xây dựng backend                | Các service MVP                               |
| 10        | Xây dựng frontend               | Customer, Staff, Admin                        |
| 11        | Tích hợp nghiệp vụ              | Booking, product checkout, inventory, payment |
| 12        | Kiểm thử và phát hành           | Test report, deployment guide                 |

Thời lượng cụ thể chỉ chốt sau khi khảo sát source cũ, xác định nhân lực và độ phức tạp thực tế.

## 12. Thứ tự ưu tiên MVP

### Ưu tiên 1 — Nền tảng

- Repository và cấu trúc workspace.
- Cấu hình môi trường.
- Database và migration.
- API Gateway.
- Authentication và authorization.
- User/profile/address.

### Ưu tiên 2 — Dịch vụ

- Catalog dịch vụ.
- Tạo booking.
- Admin quản lý booking.
- Staff nhận và cập nhật công việc.
- Đồng bộ trạng thái booking.

### Ưu tiên 3 — Sản phẩm

- Product catalog.
- Product detail.
- Cart.
- Checkout.
- Product order.
- Inventory và stock reservation.
- Admin quản lý sản phẩm, đơn hàng và kho.

### Ưu tiên 4 — Thanh toán

- CASH.
- BANK TRANSFER.
- VNPAY sandbox trước, production sau khi có thông tin merchant và cấu hình bảo mật.

### Ưu tiên 5 — Hoàn thiện

- Dashboard cơ bản.
- Lịch sử đơn.
- Thông báo cơ bản.
- Kiểm thử E2E.
- Logging, bảo mật và tài liệu triển khai.

Review, voucher, refund, payout, báo cáo nâng cao và các tính năng mở rộng khác triển khai sau khi MVP ổn định.

## 13. Kiểm thử và tiêu chí nghiệm thu

### Customer

- Đăng ký/đăng nhập và quản lý hồ sơ hoạt động đúng.
- Có thể xem dịch vụ và tạo booking.
- Có thể xem sản phẩm, thêm giỏ và checkout.
- Có thể theo dõi riêng đơn dịch vụ và đơn sản phẩm.
- Không thể xem dữ liệu của khách hàng khác.

### Staff

- Chỉ truy cập được chức năng dành cho Staff.
- Chỉ xem công việc được phân công.
- Cập nhật trạng thái theo đúng quy tắc chuyển trạng thái.
- Không thể tự ý sửa giá, thanh toán hoặc phân công.

### Admin

- Quản lý được khách hàng, nhân viên, dịch vụ và sản phẩm.
- Quản lý được booking và product order riêng biệt.
- Phân công được nhân viên.
- Quản lý tồn kho và theo dõi thanh toán.

### Hệ thống

- Frontend sử dụng API thật cho chức năng đã nghiệm thu.
- Dữ liệu được lưu đúng vào MySQL.
- Phân quyền backend được kiểm tra, không chỉ ẩn nút ở frontend.
- Có validation phía server.
- Có xử lý lỗi, logging và migration.
- Booking và checkout chống tạo trùng.
- Inventory không bán vượt tồn.
- Payment chỉ thành công sau xác minh server-side.
- Các luồng chính có integration test và E2E test.
- Có hướng dẫn cài đặt trên máy mới.

Chỉ đánh dấu `VERIFIED` khi có bằng chứng kiểm thử. Các trạng thái quản lý công việc:

- `NOT_STARTED`
- `IN_PROGRESS`
- `REVIEW`
- `BLOCKED`
- `COMPLETED`
- `VERIFIED`

## 14. Quy tắc làm việc với Codex và Antigravity

- ChatGPT: phân tích yêu cầu, rà soát thiết kế và tạo prompt/tài liệu.
- Antigravity: khảo sát giao diện cũ, đề xuất và triển khai cải tiến UI/UX.
- Codex: triển khai code, sửa lỗi, refactor và chạy kiểm thử.
- GitHub: quản lý branch, commit và pull request.

Mỗi nhiệm vụ AI phải có:

1. Mục tiêu.
2. Phạm vi file/module được phép thay đổi.
3. Tài liệu/API contract liên quan.
4. Ràng buộc công nghệ.
5. Tiêu chí nghiệm thu.
6. Lệnh kiểm tra/test.
7. Báo cáo kết quả và các vấn đề còn tồn tại.

Không yêu cầu AI xây dựng toàn bộ hệ thống trong một prompt. Làm theo từng module và kiểm tra trước khi chuyển giai đoạn.

## 15. Chỉ dẫn khởi đầu dành cho Antigravity

**Nhiệm vụ đầu tiên: KHẢO SÁT, KHÔNG CODE NGAY.**

Hãy đọc tài liệu CleanHome 2.0 này và khảo sát repository CleanHome hiện tại. Sau đó tạo báo cáo gồm:

1. Cấu trúc ba ứng dụng Customer, Staff, Admin.
2. Danh sách trang và bố cục hiện tại của từng ứng dụng.
3. Các component dùng chung.
4. Các luồng giao diện đặt dịch vụ.
5. Các luồng giao diện mua sản phẩm, giỏ hàng và checkout.
6. Các màn hình quản trị sản phẩm, đơn sản phẩm và kho.
7. Những trang thiếu, trang trùng lặp hoặc có UI chưa nhất quán.
8. Đề xuất cải tiến nhưng giữ bố cục và luồng chính.
9. Kế hoạch triển khai UI theo từng module.

Không thay đổi stack, không xóa chức năng cốt lõi, không tự ý thiết kế lại toàn bộ bố cục. Chờ xác nhận trước khi thực hiện các thay đổi diện rộng.

---

**Kết luận:** CleanHome 2.0 là hệ thống gồm hai nghiệp vụ cốt lõi: đặt dịch vụ vệ sinh và mua sản phẩm vệ sinh, vận hành qua ba phân hệ Customer, Staff và Admin. Tài liệu này là cơ sở thống nhất để phân tích, thiết kế, triển khai và nghiệm thu dự án.
