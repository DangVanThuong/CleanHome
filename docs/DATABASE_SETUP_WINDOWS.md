# CLEANHOME 2.0 — HƯỚNG DẪN CÀI ĐẶT & KẾT NỐI MYSQL 8.0 TRÊN WINDOWS

Tài liệu này hướng dẫn cách cấu hình, khởi tạo 8 schemas, chạy migrations/seeds và kiểm tra kết nối **MySQL 8.0** thực tế trên hệ điều hành **Windows** (hỗ trợ cả **MySQL Server 8.0 cài trực tiếp trên Windows** và **Docker Compose**).

---

## 1. Phương án A (Khuyến nghị trên máy hiện tại): Sử dụng Dịch vụ Windows `MySQL80`

Máy phát triển hiện tại đã cài sẵn **MySQL Community Server 8.0** chạy dưới dạng Windows Service `MySQL80` tại `127.0.0.1:3306`.

### Bước 1: Kiểm tra dịch vụ `MySQL80` đang chạy

Mở PowerShell và chạy:

```powershell
Get-Service MySQL80
```

Nếu trạng thái là `Stopped`, khởi động dịch vụ bằng quyền Administrator:

```powershell
Start-Service MySQL80
```

### Bước 2: Cấu hình quyền Admin để tạo Schema lần đầu (chọn 1 trong 2 cách)

- **Cách 1 — Dùng `mysql_config_editor` (An toàn nhất, không cần lưu mật khẩu root dạng chữ):**
  ```powershell
  mysql_config_editor set --login-path=cleanhome-v2 --host=127.0.0.1 --port=3306 --user=root --password
  ```
- **Cách 2 — Khai báo tạm trong file `.env` local (gitignored):**
  Sao chép `.env.example` thành `.env` và điền `MYSQL_ROOT_PASSWORD=<mật_khẩu_root_local>` chỉ để chạy bước khởi tạo schema.

### Bước 3: Tự động khởi tạo `.env`, 8 Schemas và 8 Tài khoản Service riêng biệt

Tại thư mục gốc dự án (`d:\DACN\CleanHome`), chạy:

```powershell
npm run db:provision
```

Lệnh này thực hiện an toàn và không ảnh hưởng tới bất kỳ database nào khác có sẵn trên máy:

1. Tạo file `.env` từ `.env.example` (nếu chưa có) và tự sinh 8 mật khẩu ngẫu nhiên mạnh cho 8 microservices.
2. Tạo 8 database schemas (`cleanhome_auth`, `cleanhome_user`, `cleanhome_catalog`, `cleanhome_product`, `cleanhome_order`, `cleanhome_staff`, `cleanhome_inventory`, `cleanhome_payment`) với chuẩn `utf8mb4_0900_ai_ci`.
3. Tạo và cấp quyền cô lập cho 8 tài khoản MySQL tương ứng (`ch_auth_svc` .. `ch_payment_svc`).

### Bước 4: Chạy Migrations, Kiểm tra Trạng thái và Nạp Seeds

```powershell
npm run db:migrate
npm run db:status
npm run db:seed
```

---

## 2. Phương án B: Sử dụng Docker Compose (khi máy có cài Docker Desktop)

Nếu chạy trên máy đã cài đặt và bật **Docker Desktop**:

```powershell
Copy-Item .env.example .env
# Cập nhật các biến *_DB_PASSWORD và MYSQL_ROOT_PASSWORD trong file .env
npm run db:up
npm run db:migrate
npm run db:seed
```

_(Lưu ý: Nếu cổng `3306` trên Windows đang được dịch vụ `MySQL80` sử dụng, hãy đổi `MYSQL_EXPOSE_PORT=3307` và `DB_PORT=3307` trong `.env` trước khi chạy `npm run db:up` để tránh đụng cổng)._

---

## 3. Cách Kiểm tra Kết nối Thực tế

1. **Chạy bộ kiểm thử tự động toàn diện Database Foundation (6 nhóm kiểm thử thực tế trên MySQL 8.0):**
   ```powershell
   npm run build:packages
   npm run test:db
   ```
2. **Kiểm tra Health Check `/health/ready` của toàn bộ 8 Microservices & API Gateway:**
   - Terminal 1: `npm run dev:backend`
   - Terminal 2: `npm run health:backend`
   - Mọi service phải hiển thị `HTTP 200 | status: ok | db(<schema>): up [tables X/X, migrations=...]`.

---

## 4. Xử lý Lỗi Thường gặp trên Windows

| Triệu chứng / Mã lỗi                                    | Nguyên nhân                                                                                                                    | Cách xử lý                                                                                                                                                                                |
| ------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ECONNREFUSED 127.0.0.1:3306`                           | Dịch vụ `MySQL80` hoặc container Docker MySQL chưa chạy, hoặc sai `DB_PORT`.                                                   | Kiểm tra `Get-Service MySQL80` (hoặc `docker ps`) và đối chiếu `DB_PORT` trong `.env`.                                                                                                    |
| `ER_ACCESS_DENIED_ERROR (1045)`                         | Mật khẩu trong `.env` không khớp với tài khoản `ch_*_svc` trong MySQL.                                                         | Chạy lại `npm run db:provision` để đồng bộ lại mật khẩu các tài khoản `ch_*_svc` với `.env`.                                                                                              |
| `caching_sha2_password` RSA public key retrieval error  | MySQL 8.0 mặc định dùng `caching_sha2_password`, yêu cầu TLS hoặc `allowPublicKeyRetrieval` khi kết nối lần đầu trên loopback. | `IsolatedMysqlDatabase` và các scripts đã tự động bật `allowPublicKeyRetrieval` riêng cho loopback (`127.0.0.1`/`localhost`); với DB từ xa trên production hãy bật `DB_SSL_ENABLED=true`. |
| `/health/ready` trả `HTTP 503` với `status: "degraded"` | Kết nối MySQL thành công nhưng schema chưa chạy đủ migrations.                                                                 | Chạy `npm run db:status` để xem bản migration còn thiếu rồi chạy `npm run db:migrate`.                                                                                                    |
| `ER_TABLEACCESS_DENIED_ERROR (1142)`                    | Một service cố tình truy vấn bảng nằm ngoài schema mà nó sở hữu.                                                               | Đây là cơ chế bảo vệ đúng thiết kế Microservices; hãy giao tiếp qua API/Event của service sở hữu dữ liệu đó.                                                                              |
