# Database Migrations

Thư mục này chứa các bản SQL Migration có thứ tự (`*.up.sql` & `*.down.sql`) trên **MySQL 8.0**, phân tách theo từng Microservice:

- `auth/` (`cleanhome_auth` — 7 bảng)
- `user/` (`cleanhome_user` — 3 bảng)
- `catalog/` (`cleanhome_catalog` — 5 bảng)
- `product/` (`cleanhome_product` — 7 bảng)
- `order/` (`cleanhome_order` — 9 bảng: `001` đơn dịch vụ + `002` đơn sản phẩm)
- `staff/` (`cleanhome_staff` — 4 bảng)
- `inventory/` (`cleanhome_inventory` — 6 bảng)
- `payment/` (`cleanhome_payment` — 5 bảng)

Xem hướng dẫn chi tiết tại [DATABASE_MIGRATIONS.md](../../docs/DATABASE_MIGRATIONS.md).
