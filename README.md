# CleanHome 2.0

Nền tảng đặt dịch vụ vệ sinh tại nhà kết hợp kinh doanh sản phẩm vệ sinh trực tuyến, được xây dựng mới theo kiến trúc **Monorepo (npm Workspaces)**, **Next.js + React + TypeScript** ở Frontend, **Node.js + Express.js Microservices** ở Backend và **MySQL 8**.

---

## 1. Cấu trúc Monorepo

```text
CleanHome/
├── apps/
│   ├── customer/                      # Ứng dụng Khách hàng (Next.js - cổng 3001)
│   ├── staff/                         # Ứng dụng Nhân viên dịch vụ (Next.js - cổng 3002)
│   └── admin/                         # Ứng dụng Quản trị viên (Next.js - cổng 3003)
├── backend/
│   ├── api-gateway/                   # Điểm vào API tập trung (Express.js - cổng 4000)
│   └── services/
│       ├── auth-service/              # Xác thực & Token (cổng 4001 - DB: cleanhome_auth)
│       ├── user-service/              # Hồ sơ & Địa chỉ khách hàng (cổng 4002 - DB: cleanhome_user)
│       ├── catalog-service/           # Danh mục & Dịch vụ vệ sinh (cổng 4003 - DB: cleanhome_catalog)
│       ├── product-service/           # Danh mục, Sản phẩm & Giỏ hàng (cổng 4004 - DB: cleanhome_product)
│       ├── order-service/             # Đơn dịch vụ & Đơn sản phẩm (cổng 4005 - DB: cleanhome_order)
│       ├── staff-service/             # Hồ sơ nhân viên, Lịch & Phân công (cổng 4006 - DB: cleanhome_staff)
│       ├── inventory-service/         # Tồn kho, Biến động & Giữ hàng (cổng 4007 - DB: cleanhome_inventory)
│       └── payment-service/           # Thanh toán CASH, BANK TRANSFER, VNPAY (cổng 4008 - DB: cleanhome_payment)
├── packages/
│   ├── contracts/                     # TypeScript types & API/Health envelopes dùng chung
│   ├── shared/                        # Tiện ích Backend: env loader, Express bootstrap, isolated MySQL pool
│   └── ui/                            # Design tokens & React UI components dùng chung cho 3 apps
├── database/
│   ├── migrations/                    # Thư mục chứa SQL migrations theo thứ tự
│   └── seeds/                         # Thư mục chứa dữ liệu seed môi trường dev/test
├── infrastructure/
│   └── docker/                        # Docker Compose cho MySQL 8 & script khởi tạo 8 schemas độc lập
├── docs/
│   └── reference-analysis/            # Báo cáo khảo sát & phân tích dự án tham khảo
└── scripts/                           # Scripts chạy nhóm tiến trình, kiểm tra biến môi trường & health check
```

---

## 2. Yêu cầu Môi trường

- **Node.js:** `>= 22.0.0` (khuyến nghị Node 22 LTS hoặc Node 24)
- **npm:** `>= 10.0.0`
- **Docker Desktop** (để chạy MySQL 8 bằng Docker Compose) hoặc **MySQL Server 8.0** cài đặt local trên Windows.

---

## 3. Hướng dẫn Cài đặt (Windows PowerShell)

### Bước 1: Cài đặt dependencies cho toàn bộ Workspaces

Tại thư mục gốc dự án (`d:\DACN\CleanHome`):

```powershell
npm install
```

### Bước 2: Thiết lập biến môi trường

Sao chép file mẫu `.env.example` thành `.env` và cập nhật mật khẩu local phù hợp (tuyệt đối không commit file `.env` lên Git):

```powershell
Copy-Item .env.example .env
npm run verify:env
```

### Bước 3: Build các gói dùng chung (`packages/*`)

```powershell
npm run build:packages
```

### Bước 4: Khởi tạo 8 Schemas MySQL 8.0, chạy Migrations và Seeds

#### Cách 1: Dùng MySQL Server 8.0 cài trên Windows (`MySQL80` service)

```powershell
npm run db:provision   # Tự tạo .env, 8 database schemas và 8 tài khoản MySQL phân quyền tối thiểu
npm run db:migrate     # Chạy toàn bộ SQL migrations cho 8 microservices
npm run db:status      # Kiểm tra trạng thái và checksum migrations
npm run db:seed        # Nạp dữ liệu khởi tạo an toàn (hỗ trợ chạy lại nhiều lần)
npm run test:db        # Chạy bộ kiểm thử thực tế MySQL 8.0 (Schema, Isolation, Health, Inventory, Payment)
```

#### Cách 2: Dùng Docker Compose (khi máy bật Docker Desktop)

```powershell
npm run db:up
npm run db:migrate
npm run db:seed
```

Để xem log hoặc dừng MySQL container:

```powershell
npm run db:logs
npm run db:down
```

Xem chi tiết tài liệu kiến trúc và cài đặt Database trong thư mục `docs/DATABASE_*.md`.

---

## 4. Các Lệnh Chạy Dự Án

### A. Chạy từng ứng dụng Frontend độc lập

```powershell
npm run dev:customer     # http://localhost:3001
npm run dev:staff        # http://localhost:3002
npm run dev:admin        # http://localhost:3003
```

Hoặc chạy đồng thời cả 3 ứng dụng Frontend:

```powershell
npm run dev:apps
```

### B. Chạy API Gateway và các Microservices Backend

Chạy đồng thời toàn bộ Backend (API Gateway + 8 services):

```powershell
npm run dev:backend
```

Hoặc chạy riêng lẻ từng service khi phát triển module cụ thể:

```powershell
npm run dev:gateway        # http://localhost:4000
npm run dev:auth           # http://localhost:4001
npm run dev:user           # http://localhost:4002
npm run dev:catalog        # http://localhost:4003
npm run dev:product        # http://localhost:4004
npm run dev:order          # http://localhost:4005
npm run dev:staff-service  # http://localhost:4006
npm run dev:inventory      # http://localhost:4007
npm run dev:payment        # http://localhost:4008
```

### C. Chạy toàn bộ hệ thống (Backend + 3 Frontend Apps)

```powershell
npm run dev:all
```

---

## 5. Kiểm tra Chất lượng & Health Check

### Kiểm tra Health Check của Backend

Khi Backend đang chạy, mở một terminal khác và chạy:

```powershell
npm run health:backend
```

Các endpoint health check tiêu chuẩn trên từng service:

- `GET /health/live`: Kiểm tra tiến trình HTTP của service đang sống.
- `GET /health/ready`: Kiểm tra trạng thái sẵn sàng kèm kết nối tới database schema riêng của service.
- `GET /health`: Thông tin tổng quan service, trách nhiệm nghiệp vụ và trạng thái schema.
- `GET http://localhost:4000/api/v1/health`: Health check tổng hợp từ API Gateway tới toàn bộ 8 downstream microservices.

### Kiểm tra TypeScript, ESLint, Prettier & Production Build

```powershell
npm run typecheck      # Kiểm tra kiểu TypeScript trên toàn bộ workspaces
npm run lint           # Kiểm tra quy tắc mã nguồn với ESLint
npm run format:check   # Kiểm tra định dạng code với Prettier
npm run build          # Build packages -> backend -> 3 ứng dụng Next.js
```

---

## 6. Nguyên tắc Kiến trúc Bắt buộc

1. **Cô lập dữ liệu Microservices:** API Gateway không kết nối MySQL. Mỗi microservice chỉ kết nối và sở hữu duy nhất schema MySQL của chính mình, tuyệt đối không truy vấn trực tiếp bảng của service khác.
2. **Không dùng Mock API / Mock Data để giả lập hoàn thành:** Mọi luồng nghiệp vụ ở các task tiếp theo đều phải kết nối qua API thật và lưu trữ vào MySQL 8.
3. **Bảo mật cấu hình:** Mọi khóa bí mật, mật khẩu DB và cấu hình cổng thanh toán (`VNPAY`) chỉ khai báo qua `.env` ở máy chạy, không đưa vào mã nguồn hay GitHub.
