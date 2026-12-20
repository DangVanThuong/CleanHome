# CleanHome 2.0 — Database Workspace

Thư mục này chứa toàn bộ định nghĩa **SQL Migrations** và **Idempotent Seeds** cho 8 Microservices của hệ thống CleanHome 2.0 trên nền tảng **MySQL 8.0** (`InnoDB`, `utf8mb4_0900_ai_ci`, lưu thời gian theo chuẩn `UTC`).

---

## 1. Cấu trúc thư mục

```text
database/
├── migrations/
│   ├── auth/         # cleanhome_auth (7 bảng xác thực & phân quyền)
│   ├── user/         # cleanhome_user (3 bảng hồ sơ & sổ địa chỉ người dùng)
│   ├── catalog/      # cleanhome_catalog (5 bảng danh mục & dịch vụ vệ sinh)
│   ├── product/      # cleanhome_product (7 bảng danh mục, sản phẩm, SKU & giỏ hàng)
│   ├── order/        # cleanhome_order (9 bảng: 5 bảng đơn dịch vụ + 4 bảng đơn sản phẩm)
│   ├── staff/        # cleanhome_staff (4 bảng hồ sơ, lịch & lịch sử dịch vụ nhân viên)
│   ├── inventory/    # cleanhome_inventory (6 bảng kho, tồn kho, biến động, giữ chỗ & điều chỉnh)
│   └── payment/      # cleanhome_payment (5 bảng phương thức, thanh toán, giao dịch, callback & đối soát)
├── seeds/
│   ├── auth/         # Seed roles, permissions, role_permissions và 3 tài khoản mẫu (scrypt hash)
│   ├── user/         # Seed users, user_profiles và địa chỉ mẫu (SERVICE / DELIVERY)
│   ├── catalog/      # Seed danh mục dịch vụ, dịch vụ, gói tùy chọn, bảng giá & ảnh
│   ├── product/      # Seed danh mục sản phẩm, sản phẩm vệ sinh, biến thể SKU, thuộc tính & ảnh
│   ├── staff/        # Seed hồ sơ nhân viên vệ sinh và ca làm việc tiêu chuẩn
│   ├── inventory/    # Seed kho trung tâm và tồn kho ban đầu kèm phiếu nhập kho chuẩn
│   └── payment/      # Seed 3 phương thức thanh toán: CASH, BANK_TRANSFER, VNPAY
└── README.md
```

---

## 2. Các lệnh vận hành Database

```powershell
# 1. Khởi tạo 8 database schemas và 8 tài khoản MySQL phân quyền tối thiểu trên máy local
npm run db:provision

# 2. Kiểm tra trạng thái migrations trên toàn bộ 8 schemas
npm run db:status

# 3. Chạy toàn bộ migrations hoặc chạy riêng cho từng service
npm run db:migrate
npm run db:migrate:auth
npm run db:migrate:user
npm run db:migrate:catalog
npm run db:migrate:product
npm run db:migrate:order
npm run db:migrate:staff
npm run db:migrate:inventory
npm run db:migrate:payment

# 4. Nạp dữ liệu seed an toàn (hỗ trợ chạy lại nhiều lần không trùng lặp, không xóa dữ liệu)
npm run db:seed

# 5. Rollback bản migration gần nhất của một service cụ thể (chỉ dùng trên môi trường dev)
npm run db:rollback -- inventory
```

Xem chi tiết kiến trúc, sơ đồ quan hệ và quy trình bảo mật trong thư mục `docs/DATABASE_*.md`.
