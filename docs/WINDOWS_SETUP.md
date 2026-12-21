# Hướng Dẫn Cài Đặt & Vận Hành CleanHome 2.0 Trên Windows

Tài liệu này hướng dẫn từng bước cài đặt, cấu hình MySQL 8, chạy migrations, khởi chạy toàn bộ hệ thống và xử lý sự cố phổ biến trên **Windows PowerShell**.

---

## 1. Cài đặt Node.js

- Yêu cầu: **Node.js >= 22.0.0** và **npm >= 10.0.0**.
- Kiểm tra phiên bản trong PowerShell:

```powershell
node -v
npm -v
```

---

## 2. Cài đặt MySQL 8.0

Bạn có thể sử dụng một trong hai phương án:

1. **MySQL Server 8.0 trên Windows** (khuyến nghị cho máy phát triển Windows, service `MySQL80` chạy tại `127.0.0.1:3306`).
2. **Docker Desktop** với cấu hình có sẵn tại `infrastructure/docker/docker-compose.yml` (`npm run db:up`).

Kiểm tra dịch vụ MySQL trên Windows:

```powershell
Get-Service -Name MySQL80
```

---

## 3. Tạo Database & Phân Quyền Tối Thiểu (8 Schemas)

CleanHome 2.0 tách biệt 8 database schemas độc lập cho 8 microservices:

- `cleanhome_auth` (`ch_auth_svc`)
- `cleanhome_user` (`ch_user_svc`)
- `cleanhome_catalog` (`ch_catalog_svc`)
- `cleanhome_product` (`ch_product_svc`)
- `cleanhome_order` (`ch_order_svc`)
- `cleanhome_staff` (`ch_staff_svc`)
- `cleanhome_inventory` (`ch_inventory_svc`)
- `cleanhome_payment` (`ch_payment_svc`)

Nếu dùng MySQL 8.0 local trên Windows (đã cấu hình `mysql_config_editor` login-path hoặc tài khoản root), chạy lệnh tự động khởi tạo:

```powershell
npm run db:provision
```

Lệnh này tạo 8 schemas (`utf8mb4` / `utf8mb4_0900_ai_ci`), tạo 8 tài khoản MySQL chỉ có quyền trên schema tương ứng và sinh các khóa bí mật ngẫu nhiên vào file `.env` local.

---

## 4. Cấu Hình `.env`

1. Nếu chưa có `.env`, sao chép từ `.env.example`:
   ```powershell
   Copy-Item .env.example .env
   ```
2. Cập nhật các biến bắt buộc trong `.env`:
   - Thông tin kết nối MySQL (`DB_HOST`, `DB_PORT`, `*_DB_NAME`, `*_DB_USER`, `*_DB_PASSWORD`).
   - Các khóa bảo mật dài tối thiểu 32 ký tự và khác nhau:
     - `JWT_ACCESS_SECRET`
     - `JWT_REFRESH_SECRET`
     - `INTERNAL_SERVICE_SECRET` (bắt buộc riêng biệt với `JWT_ACCESS_SECRET` trong production)
   - Cấu hình thanh toán chuyển khoản (`BANK_NAME`, `BANK_ACCOUNT_NUMBER`, `BANK_ACCOUNT_NAME`) và VNPay Sandbox (`VNPAY_TMN_CODE`, `VNPAY_HASH_SECRET`, `VNPAY_URL`, `VNPAY_RETURN_URL`, `VNPAY_IPN_URL`).
   - URL Frontend công khai (`NEXT_PUBLIC_API_GATEWAY_URL`, `NEXT_PUBLIC_CUSTOMER_APP_URL`, `NEXT_PUBLIC_STAFF_APP_URL`, `NEXT_PUBLIC_ADMIN_APP_URL`). Tuyệt đối không đặt khóa bí mật vào biến `NEXT_PUBLIC_*`.
3. Kiểm tra tính hợp lệ của `.env`:
   ```powershell
   npm run verify:env
   ```

---

## 5. Cài Đặt Dependencies & Build Packages

```powershell
npm install
npm run build
```

---

## 6. Chạy Database Migrations & Seed Dữ Liệu

```powershell
npm run db:migrate
npm run db:status
npm run db:seed
```

---

## 7. Khởi Chạy Backend (Ports 4000–4008)

- Khởi chạy nền bằng PowerShell script (có kiểm tra xung đột port):
  ```powershell
  npm run start:backend
  ```
- Hoặc chạy trực tiếp gắn với cửa sổ terminal hiện tại:
  ```powershell
  npm run dev:backend
  ```

---

## 8. Khởi Chạy Frontend (Ports 3001–3003)

- Khởi chạy nền cả 3 ứng dụng Frontend (`Customer: 3001`, `Staff: 3002`, `Admin: 3003`):
  ```powershell
  npm run start:apps
  ```
- Hoặc khởi chạy đồng thời toàn bộ Backend + Frontend bằng một lệnh duy nhất:
  ```powershell
  npm run start:all
  ```

---

## 9. Kiểm Tra Health Hệ Thống

```powershell
npm run health:backend   # Kiểm tra API Gateway (4000) và 8 Microservices (4001-4008)
npm run health:all       # Kiểm tra toàn bộ Backend + 3 Frontend Apps (3001-3003)
```

---

## 10. Dừng Hệ Thống

```powershell
npm run stop:all
```

Script `scripts/stop-all.ps1` chỉ dừng đúng các tiến trình CleanHome đã được ghi nhận trong `pids/cleanhome-pids.json`, không ảnh hưởng tới các tiến trình Node.js khác trên máy.

---

## 11. Xử Lý Lỗi Phổ Biến

1. **Lỗi port đã bị chiếm (`Cannot start CleanHome 2.0 because the following ports are already in use`)**:
   - Chạy `npm run stop:all` nếu phiên chạy trước của CleanHome chưa tắt.
   - Hoặc kiểm tra tiến trình đang giữ port:
     ```powershell
     Get-NetTCPConnection -LocalPort 4000 -State Listen
     ```
2. **Lỗi `Local .env is missing keys` hoặc `Security check failed on .env`**:
   - Đối chiếu với `.env.example` và đảm bảo `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `INTERNAL_SERVICE_SECRET` đều dài tối thiểu 32 ký tự, không chứa chuỗi `replace_with_*` và `INTERNAL_SERVICE_SECRET` khác `JWT_ACCESS_SECRET`.
3. **Lỗi kết nối MySQL (`ECONNREFUSED 127.0.0.1:3306` hoặc `ER_ACCESS_DENIED_ERROR`)**:
   - Kiểm tra service `MySQL80` đã chạy chưa (`Start-Service MySQL80`).
   - Chạy lại `npm run db:status` hoặc `npm run test:db` để xác minh tài khoản của từng service.
4. **Lỗi CORS trên trình duyệt**:
   - Đảm bảo `CUSTOMER_ORIGIN`, `STAFF_ORIGIN`, `ADMIN_ORIGIN` trong `.env` khớp với địa chỉ truy cập trình duyệt (`http://localhost:3001`, `http://localhost:3002`, `http://localhost:3003`).
