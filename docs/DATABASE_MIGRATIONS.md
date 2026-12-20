# CLEANHOME 2.0 — DATABASE MIGRATIONS & SEEDS GUIDE

## 1. Kiến trúc Quản lý Migration

CleanHome 2.0 quản lý schema database thông qua hệ thống **Per-Service SQL Migration Runner** (`scripts/db-migrate.mjs`):

- **Tách thư mục theo Service:** Mỗi Microservice có thư mục migration độc lập tại `database/migrations/<service>/`, gồm cặp file `<NNN>_<description>.up.sql` và `<NNN>_<description>.down.sql`.
- **Kết nối theo đúng quyền sở hữu:** Khi chạy migration cho service nào, runner sử dụng chính tài khoản MySQL riêng của service đó (ví dụ `ch_inventory_svc` cho `cleanhome_inventory`).
- **Bảng theo dõi lịch sử `schema_migrations`:** Tự động tạo trong từng schema với các cột:
  - `migration_name`: Tên định danh bản migration (`UNIQUE`).
  - `checksum_sha256`: Mã băm SHA-256 chuẩn hóa LF của nội dung `.up.sql` — nếu file migration đã áp dụng bị sửa đổi trái phép, runner sẽ báo lỗi `Checksum mismatch` để bảo vệ tính nhất quán giữa các môi trường.
  - `execution_ms` & `applied_at`: Thời gian chạy và mốc thời điểm áp dụng (UTC).
- **Khóa chống chạy đồng thời (`MySQL Named Lock`):** Sử dụng `GET_LOCK('ch2_migrate_<schema>', 10)` và `RELEASE_LOCK(...)` để ngăn hai tiến trình chạy migration chồng chéo trên cùng một schema.

---

## 2. Danh sách Các Lệnh Migration

| Lệnh npm                           | Tác dụng                                                                                                                             |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| `npm run db:status`                | Kiểm tra trạng thái đã chạy / chờ chạy và đối chiếu checksum SHA-256 trên toàn bộ 8 schemas.                                         |
| `npm run db:migrate`               | Thực thi tuần tự các bản migration chưa chạy cho cả 8 Microservices.                                                                 |
| `npm run db:migrate:auth`          | Chỉ chạy migration của `auth-service` (`cleanhome_auth`).                                                                            |
| `npm run db:migrate:user`          | Chỉ chạy migration của `user-service` (`cleanhome_user`).                                                                            |
| `npm run db:migrate:catalog`       | Chỉ chạy migration của `catalog-service` (`cleanhome_catalog`).                                                                      |
| `npm run db:migrate:product`       | Chỉ chạy migration của `product-service` (`cleanhome_product`).                                                                      |
| `npm run db:migrate:order`         | Chỉ chạy migration của `order-service` (`cleanhome_order`).                                                                          |
| `npm run db:migrate:staff`         | Chỉ chạy migration của `staff-service` (`cleanhome_staff`).                                                                          |
| `npm run db:migrate:inventory`     | Chỉ chạy migration của `inventory-service` (`cleanhome_inventory`).                                                                  |
| `npm run db:migrate:payment`       | Chỉ chạy migration của `payment-service` (`cleanhome_payment`).                                                                      |
| `npm run db:rollback -- <service>` | Hoàn tác (rollback) bản migration gần nhất của một service chỉ định bằng file `.down.sql` tương ứng (chỉ dùng khi phát triển local). |

---

## 3. Quy trình Nạp Dữ liệu Ban đầu (Idempotent Seeding)

Hệ thống seed (`scripts/db-seed.mjs` và `database/seeds/<service>/*.mjs`) tuân thủ nghiêm ngặt các nguyên tắc an toàn:

1. **Chạy lại nhiều lần an toàn (Idempotent):** Mọi bản ghi seed đều dùng `INSERT INTO ... ON DUPLICATE KEY UPDATE ...` hoặc kiểm tra khóa nghiệp vụ (`idempotency_key`, `code`, `sku`) bên trong giao dịch `BEGIN ... COMMIT`.
2. **Không bao giờ xóa dữ liệu hiện có:** Không chứa `DROP DATABASE`, `TRUNCATE TABLE`, hay `DELETE` dữ liệu của người dùng.
3. **Đồng bộ lịch sử tồn kho:** Khi seed tồn kho khởi tạo trong `cleanhome_inventory`, script ghi nhận thông qua chứng từ `inventory_transactions` (`idempotency_key = 'seed-initial-inbound-<SKU>'`) và `stock_movements` để tổng biến động khớp tuyệt đối với `on_hand_qty` và không cộng dồn trùng khi chạy `npm run db:seed` lần thứ hai.

### Thực thi Seed

```powershell
# Chạy toàn bộ dữ liệu seed cho các service
npm run db:seed

# Hoặc chạy riêng cho một service cụ thể (ví dụ catalog hoặc inventory)
node scripts/db-seed.mjs catalog
node scripts/db-seed.mjs inventory
```

---

## 4. Quy tắc Tạo Migration Mới cho Nhóm Phát triển

1. **Tuyệt đối không sửa nội dung file `.up.sql` đã được commit và chạy trên database chung.** Khi cần thêm cột, thêm bảng hoặc thêm index, hãy tạo file tiếp theo (ví dụ `002_add_...up.sql` và `002_add_...down.sql`).
2. Mọi câu lệnh DDL trong MySQL 8.0 đều có hành vi _implicit commit_, do đó mỗi bản migration nên chia nhỏ, rõ ràng và kiểm tra kỹ bằng `npm run db:status` trước và sau khi áp dụng.
