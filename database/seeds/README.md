# Database Seeds

Thư mục này chứa các script nạp dữ liệu khởi tạo vận hành an toàn và idempotent (`INSERT ... ON DUPLICATE KEY UPDATE`, không xóa dữ liệu hiện có, không chứa mật khẩu plaintext) cho từng Microservice:

- `auth/001_seed_auth.mjs`
- `user/001_seed_users.mjs`
- `catalog/001_seed_catalog.mjs`
- `product/001_seed_products.mjs`
- `staff/001_seed_staff.mjs`
- `inventory/001_seed_inventory.mjs`
- `payment/001_seed_payment_methods.mjs`

Thực thi lại dữ liệu đang có qua `npm run db:seed`.

Để xóa toàn bộ dữ liệu nghiệp vụ hiện tại trong 8 database rồi tạo lại dữ liệu khởi tạo mới, chạy lệnh có chủ đích:

```powershell
npm run db:seed:reset
```

Lệnh reset giữ lại bảng `schema_migrations`, không xóa schema hoặc migration history. Mật khẩu mặc định của tài khoản khởi tạo là `Cleanhome@123`; có thể ghi đè bằng `DEV_SEED_DEFAULT_PASSWORD`. Mật khẩu chỉ được lưu dưới dạng hash trong database.

Xem thêm tại [DATABASE_MIGRATIONS.md](../../docs/DATABASE_MIGRATIONS.md).
