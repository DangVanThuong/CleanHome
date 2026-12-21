# CleanHome 2.0

Nền tảng đặt dịch vụ vệ sinh tại nhà (`SERVICE_ORDER`) và mua sản phẩm vệ sinh trực tuyến (`PRODUCT_ORDER`).

- **Frontend:** Next.js 15, React, TypeScript (`apps/customer`, `apps/staff`, `apps/admin`)
- **Backend:** Node.js, Express.js, TypeScript Microservices (`backend/api-gateway`, 8 services)
- **Database:** MySQL 8.0 (mỗi microservice sở hữu 1 schema riêng)

---

## 1. Yêu cầu

- **Node.js** `>= 22.0.0`, **npm** `>= 10.0.0`
- **MySQL Server 8.0** (cài trên Windows hoặc chạy qua Docker Compose)

---

## 2. Cấu hình & Cài đặt (Windows PowerShell)

```powershell
# 1. Cài dependencies
npm install

# 2. Tạo file .env và cấp phát 8 database + tài khoản MySQL local
npm run db:provision
# (Hoặc tự copy: Copy-Item .env.example .env rồi điền cấu hình)

# 3. Kiểm tra .env hợp lệ
npm run verify:env

# 4. Chạy migration và seed dữ liệu mẫu
npm run db:migrate
npm run db:seed

# 5. Build toàn bộ monorepo
npm run build
```

> **Lưu ý `.env`:** Không commit `.env` lên Git. `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET` và `INTERNAL_SERVICE_SECRET` phải dài tối thiểu 32 ký tự (trong production `INTERNAL_SERVICE_SECRET` phải khác `JWT_ACCESS_SECRET`). Nếu dùng thanh toán ngân hàng/VNPay, điền `BANK_*` và `VNPAY_*`.

Nếu dùng **Docker Compose** cho MySQL:

```powershell
npm run db:up
npm run db:migrate
npm run db:seed
```

---

## 3. Chạy & Dừng hệ thống

```powershell
# Khởi chạy nền toàn bộ (9 Backend + 3 Frontend) và tự kiểm tra health
npm run start:all

# Kiểm tra trạng thái hệ thống
npm run health:all

# Dừng toàn bộ tiến trình CleanHome
npm run stop:all
```

Chạy riêng từng phần (nếu cần):

```powershell
npm run start:backend    # API Gateway + 8 Microservices (4000-4008)
npm run start:apps       # 3 ứng dụng Frontend (3001-3003)
npm run dev:customer     # http://localhost:3001
npm run dev:staff        # http://localhost:3002
npm run dev:admin        # http://localhost:3003
npm run dev:all          # Chạy trực tiếp trong terminal hiện tại
```

---

## 4. Cổng dịch vụ & Database

| Thành phần        | Port | Database Schema       |
| ----------------- | ---: | --------------------- |
| Customer App      | 3001 | —                     |
| Staff App         | 3002 | —                     |
| Admin App         | 3003 | —                     |
| API Gateway       | 4000 | —                     |
| Auth Service      | 4001 | `cleanhome_auth`      |
| User Service      | 4002 | `cleanhome_user`      |
| Catalog Service   | 4003 | `cleanhome_catalog`   |
| Product Service   | 4004 | `cleanhome_product`   |
| Order Service     | 4005 | `cleanhome_order`     |
| Staff Service     | 4006 | `cleanhome_staff`     |
| Inventory Service | 4007 | `cleanhome_inventory` |
| Payment Service   | 4008 | `cleanhome_payment`   |

Health check tổng hợp: `http://localhost:4000/api/v1/health`

---

## 5. Kiểm tra & Kiểm thử

```powershell
npm run typecheck
npm run lint
npm run format:check

# Test Backend & DB (chạy độc lập)
npm run test:db
npm run test:auth
npm run test:user
npm run test:catalog
npm run test:product
npm run test:order
npm run test:staff
npm run test:inventory
npm run test:payment

# Test Browser E2E trên Chrome (cần chạy npm run start:all trước)
npm run test:e2e:browser
```

---

## 6. Tài liệu chi tiết

- Cài đặt Windows & xử lý lỗi: `docs/WINDOWS_SETUP.md`
- Hướng dẫn sử dụng (Customer / Staff / Admin): `docs/USER_GUIDE.md`
- Kiến trúc Database: `docs/DATABASE_ARCHITECTURE.md`
