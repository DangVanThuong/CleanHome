# Database Seeds

Thư mục này chứa các script nạp dữ liệu khởi tạo an toàn và idempotent (`INSERT ... ON DUPLICATE KEY UPDATE`, không xóa dữ liệu hiện có, không chứa mật khẩu plaintext) cho từng Microservice:

- `auth/001_seed_auth.mjs`
- `user/001_seed_users.mjs`
- `catalog/001_seed_catalog.mjs`
- `product/001_seed_products.mjs`
- `staff/001_seed_staff.mjs`
- `inventory/001_seed_inventory.mjs`
- `payment/001_seed_payment_methods.mjs`

Thực thi qua `npm run db:seed`. Xem thêm tại [DATABASE_MIGRATIONS.md](../../docs/DATABASE_MIGRATIONS.md).
