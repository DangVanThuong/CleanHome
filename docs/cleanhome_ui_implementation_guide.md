# CleanHome 2.0 — Tài liệu Thiết kế Bố cục & Hướng dẫn Triển khai Giao diện (Kèm Mã nguồn Uiverse.io cho AI)

> **Mục đích:** Tài liệu hướng dẫn kỹ thuật hoàn chỉnh để AI coding agent (Google Antigravity + `ui-ux-pro-max`, Cursor, Claude Code, GitHub Copilot) đọc và triển khai trực tiếp toàn bộ giao diện cho dự án **CleanHome 2.0** (`https://github.com/DangVanThuong/CleanHome`).
> **Nguồn tham khảo bố cục:** bTaskee & JupViec (đặt dịch vụ tại nhà Việt Nam), Handy (luồng booking theo bước), Blueland (bán sản phẩm vệ sinh), Stripe Dashboard (quản trị & đối soát thanh toán).
> **Nguồn thành phần giao diện:** `https://uiverse.io/` (Giấy phép MIT — hỗ trợ Copy as HTML/CSS, Tailwind, React, Figma; đã chuẩn hóa toàn bộ sang thuần CSS + React/TypeScript dùng biến `--ch-*` cho CleanHome 2.0).

---

## 1. Quy tắc Bắt buộc dành cho AI Agent (Đọc trước khi viết code)

1. **Thuần CSS — Tuyệt đối không cài Tailwind CSS:** Kho mã nguồn sử dụng Next.js 15 (`^15.2.4`), React 19 (`^19.0.0`), TypeScript, `src/app/globals.css`, CSS Modules và gói dùng chung `@cleanhome/ui` (`packages/ui`). Nếu lấy mẫu từ Uiverse.io ở chế độ `Tailwind`, AI bắt buộc phải **dịch sang thuần CSS dùng biến `var(--ch-*)`**, tuyệt đối không thêm `tailwindcss` vào `package.json`.
2. **Bảo toàn API gói `@cleanhome/ui`:** Giữ nguyên các export hiện có trong `packages/ui/src/index.tsx` gồm `CLEANHOME_TOKENS`, `BrandMark` (hỗ trợ `inverted` cho Admin) và `PortalFoundationShell`.
3. **Tiền tố lớp `.ch-*`:** Mọi class CSS dùng chung trong `packages/ui` đều phải bắt đầu bằng `.ch-` để không xung đột giữa 3 cổng `apps/customer` (`3001`), `apps/staff` (`3002`), `apps/admin` (`3003`).
4. **Quy tắc cổng API & bảo mật thanh toán:** Mọi yêu cầu mạng đi qua `API Gateway` (`http://localhost:4000/api/v1/*`). Tại `/payment/result`, **không bao giờ** tự chuyển trạng thái `PAID` dựa vào query URL trên trình duyệt — phải đọc trạng thái đã xác minh từ `Payment Service` (`:4008`) cho 3 phương thức `CASH`, `BANK TRANSFER`, `VNPAY`.
5. **Quy tắc giữ hàng tồn kho:** Tại `/products`, `/cart`, `/checkout` và Admin `/inventory`, phải phân tách rõ tồn kho thực tế, số lượng đang giữ hàng (`stock_reservations`) và tồn khả dụng.
6. **Quy tắc kiểm duyệt từ `ui-ux-pro-max`:** Không dùng emoji làm icon (chỉ dùng SVG nội tuyến hoặc bộ icon SVG thống nhất), mọi phần tử bấm được phải có `cursor: pointer`, tương phản chữ ≥ 4.5:1 (WCAG 2.1 AA), giữ nguyên `:focus-visible`, hỗ trợ `prefers-reduced-motion`, áp dụng `font-variant-numeric: tabular-nums` cho mọi số tiền VND/KPI và kiểm thử đủ 4 mốc màn hình `375px`, `768px`, `1024px`, `1440px`.

---

## 2. Quy chuẩn chuyển đổi 4 chế độ Copy từ Uiverse.io sang CleanHome 2.0

Trên trang `https://uiverse.io/`, mỗi thành phần cung cấp 4 chế độ sao chép. AI phải xử lý theo bảng quy đổi sau:

| Chế độ trên Uiverse.io              | Cách áp dụng vào CleanHome 2.0                                                                                                                                                       |
| :---------------------------------- | :----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Copy as HTML/CSS** (Ưu tiên số 1) | Dán trực tiếp vào `packages/ui/src/uiverse-primitives.css`, đổi toàn bộ màu hex cứng sang `var(--ch-*)`, đổi tên class sang tiền tố `.ch-*`, giữ animation trong khoảng `150–220ms`. |
| **Export React**                    | Chuyển sang `.tsx` có khai báo interface TypeScript rõ ràng, đặt trong `packages/ui/src/components/`, tách CSS ra file stylesheet chung hoặc CSS Module.                             |
| **Copy as Tailwind**                | **Không dùng trực tiếp.** Dịch các utility class sang thuộc tính CSS chuẩn dùng biến `--ch-*`.                                                                                       |
| **Copy to Figma**                   | Dùng khi cần dựng mockup thuyết trình đồ án; ánh xạ các màu trong Figma về đúng 12 biến màu gốc của `CLEANHOME_TOKENS` + 4 cặp màu Semantic.                                         |

---

## 3. Hệ thống Design Tokens (`packages/ui/src/tokens.css`)

Tạo tệp `packages/ui/src/tokens.css` và import vào đầu `src/app/globals.css` của cả 3 ứng dụng (`customer`, `staff`, `admin`):

```css
:root {
  /* 1. Màu thương hiệu & bề mặt (đồng bộ 1:1 với CLEANHOME_TOKENS) */
  --ch-ink: #16263e;
  --ch-blue: #2563eb;
  --ch-blue-hover: #1d4ed8;
  --ch-blue-text: #1e3a8a;
  --ch-navy: #0f1f3d;
  --ch-navy-line: #2a3b5e;
  --ch-navy-muted: #c7d4ec;
  --ch-surface: #ffffff;
  --ch-surface-alt: #f4f6fa;
  --ch-line: #dbe2ee;
  --ch-muted: #4b5b73;
  --ch-tint-bg: #eaf1ff;
  --ch-tint-border: #bfdbfe;

  /* 2. Màu trạng thái nghiệp vụ (Semantic Status) */
  --ch-success: #0f766e;
  --ch-success-bg: #ecfdf5;
  --ch-success-border: #a7f3d0;
  --ch-warn: #b45309;
  --ch-warn-bg: #fffbeb;
  --ch-warn-border: #fde68a;
  --ch-danger: #b91c1c;
  --ch-danger-bg: #fef2f2;
  --ch-danger-border: #fecaca;
  --ch-info: #1e40af;
  --ch-info-bg: #eff6ff;
  --ch-info-border: #bfdbfe;

  /* 3. Kiểu chữ hỗ trợ tốt dấu tiếng Việt */
  --ch-font-sans: 'Plus Jakarta Sans', 'Be Vietnam Pro', system-ui, -apple-system, sans-serif;
  --ch-font-mono: 'JetBrains Mono', ui-monospace, SFMono-Regular, monospace;

  /* 4. Thang khoảng cách (bội số 4px) */
  --ch-sp-1: 4px;
  --ch-sp-2: 8px;
  --ch-sp-3: 12px;
  --ch-sp-4: 16px;
  --ch-sp-5: 20px;
  --ch-sp-6: 24px;
  --ch-sp-8: 32px;
  --ch-sp-10: 40px;
  --ch-sp-12: 48px;

  /* 5. Bo góc & đổ bóng */
  --ch-rad-sm: 6px;
  --ch-rad-md: 10px;
  --ch-rad-lg: 14px;
  --ch-rad-pill: 999px;
  --ch-shadow-sm: 0 1px 2px rgba(15, 31, 61, 0.06);
  --ch-shadow-md: 0 8px 20px rgba(15, 31, 61, 0.08);
  --ch-shadow-cta: 0 6px 16px rgba(37, 99, 235, 0.24);
  --ch-ring-focus: 0 0 0 3px rgba(37, 99, 235, 0.22);

  /* 6. Chuyển động & lớp hiển thị */
  --ch-ease: cubic-bezier(0.2, 0.8, 0.2, 1);
  --ch-dur-fast: 150ms;
  --ch-dur-base: 220ms;
  --ch-z-sticky: 20;
  --ch-z-header: 30;
  --ch-z-drawer: 40;
  --ch-z-modal: 50;
  --ch-z-tooltip: 60;
}

*,
*::before,
*::after {
  box-sizing: border-box;
}

body {
  margin: 0;
  font-family: var(--ch-font-sans);
  color: var(--ch-ink);
  background: var(--ch-surface);
  line-height: 1.6;
  -webkit-font-smoothing: antialiased;
}

.ch-num {
  font-variant-numeric: tabular-nums;
}
```

---

## 4. Bộ Thành phần Uiverse.io Đính kèm Sẵn (HTML/CSS + React TSX)

Mỗi thành phần bên dưới đều trích xuất mẫu thiết kế từ `https://uiverse.io/` (MIT License), đã chuẩn hóa sang CSS thuần dùng biến `--ch-*` và đi kèm mã React/TypeScript sẵn sàng đặt vào `packages/ui/src/components/`.

### 4.1. `ChButton` — Nút bấm tương tác (Tham khảo Uiverse Buttons: `https://uiverse.io/buttons`, mẫu viền xanh tối giản `alshahwan/sour-baboon-86`)

**HTML/CSS (`packages/ui/src/uiverse-primitives.css`):**

```css
.ch-btn {
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  min-height: 44px;
  padding: 10px 20px;
  border-radius: var(--ch-rad-md);
  border: 1px solid transparent;
  font-family: var(--ch-font-sans);
  font-size: 14.5px;
  font-weight: 600;
  line-height: 1.2;
  cursor: pointer;
  text-decoration: none;
  transition:
    transform var(--ch-dur-fast) var(--ch-ease),
    background-color var(--ch-dur-fast) var(--ch-ease),
    border-color var(--ch-dur-fast) var(--ch-ease),
    box-shadow var(--ch-dur-fast) var(--ch-ease);
}

.ch-btn--primary {
  background: var(--ch-blue);
  color: #ffffff;
}

.ch-btn--primary:hover:not(:disabled) {
  background: var(--ch-blue-hover);
  transform: translateY(-1px);
  box-shadow: var(--ch-shadow-cta);
}

.ch-btn--secondary {
  background: var(--ch-surface);
  color: var(--ch-blue-text);
  border-color: var(--ch-tint-border);
}

.ch-btn--secondary:hover:not(:disabled) {
  background: var(--ch-tint-bg);
  border-color: var(--ch-blue);
}

.ch-btn--ghost {
  background: transparent;
  color: var(--ch-ink);
}

.ch-btn--ghost:hover:not(:disabled) {
  background: var(--ch-surface-alt);
}

.ch-btn--danger {
  background: var(--ch-danger);
  color: #ffffff;
}

.ch-btn--danger:hover:not(:disabled) {
  filter: brightness(0.92);
}

.ch-btn--sm {
  min-height: 36px;
  padding: 7px 14px;
  font-size: 13.5px;
}
.ch-btn--full {
  width: 100%;
}

.ch-btn:focus-visible {
  outline: 3px solid var(--ch-tint-border);
  outline-offset: 2px;
}

.ch-btn:disabled {
  opacity: 0.55;
  cursor: not-allowed;
  transform: none;
  box-shadow: none;
}
```

**React/TypeScript (`packages/ui/src/components/ChButton.tsx`):**

```tsx
import React from 'react';
import { ChLoader } from './ChLoader';

export interface ChButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  size?: 'sm' | 'md';
  loading?: boolean;
  fullWidth?: boolean;
}

export function ChButton({
  variant = 'primary',
  size = 'md',
  loading = false,
  fullWidth = false,
  disabled,
  className = '',
  children,
  ...rest
}: ChButtonProps) {
  const classes = [
    'ch-btn',
    `ch-btn--${variant}`,
    size === 'sm' ? 'ch-btn--sm' : '',
    fullWidth ? 'ch-btn--full' : '',
    className,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <button className={classes} disabled={disabled || loading} aria-busy={loading} {...rest}>
      {loading && <ChLoader size="sm" inverted={variant === 'primary' || variant === 'danger'} />}
      <span>{children}</span>
    </button>
  );
}
```

---

### 4.2. `ChCard` — Thẻ Dịch vụ & Sản phẩm (Tham khảo Uiverse Cards: `https://uiverse.io/ui/card-components`)

**HTML/CSS:**

```css
.ch-card {
  display: flex;
  flex-direction: column;
  background: var(--ch-surface);
  border: 1px solid var(--ch-line);
  border-radius: var(--ch-rad-lg);
  overflow: hidden;
  transition:
    transform var(--ch-dur-base) var(--ch-ease),
    border-color var(--ch-dur-base) var(--ch-ease),
    box-shadow var(--ch-dur-base) var(--ch-ease);
}

.ch-card--interactive:hover {
  border-color: var(--ch-tint-border);
  transform: translateY(-3px);
  box-shadow: var(--ch-shadow-md);
}

.ch-card__media {
  position: relative;
  aspect-ratio: 16 / 10;
  background: var(--ch-surface-alt);
  overflow: hidden;
}

.ch-card__media img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
  transition: transform var(--ch-dur-base) var(--ch-ease);
}

.ch-card--interactive:hover .ch-card__media img {
  transform: scale(1.03);
}

.ch-card__body {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: var(--ch-sp-4);
  flex: 1;
}

.ch-card__title {
  margin: 0;
  font-size: 17px;
  font-weight: 700;
  color: var(--ch-ink);
  line-height: 1.35;
}

.ch-card__desc {
  margin: 0;
  font-size: 14px;
  color: var(--ch-muted);
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.ch-card__footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: var(--ch-sp-3) var(--ch-sp-4) var(--ch-sp-4);
  border-top: 1px solid var(--ch-line);
}

.ch-card__price {
  font-family: var(--ch-font-mono);
  font-size: 16px;
  font-weight: 700;
  color: var(--ch-blue-text);
  font-variant-numeric: tabular-nums;
}
```

**React/TypeScript (`packages/ui/src/components/ChCard.tsx`):**

```tsx
import React from 'react';
import { ChStatusBadge } from './ChStatusBadge';

export interface ChCardProps {
  title: string;
  description: string;
  priceLabel: string;
  metaLabel?: string;
  imageUrl?: string;
  badge?: { label: string; tone: 'info' | 'success' | 'warn' | 'danger' };
  action?: React.ReactNode;
}

export function ChCard({
  title,
  description,
  priceLabel,
  metaLabel,
  imageUrl,
  badge,
  action,
}: ChCardProps) {
  return (
    <article className="ch-card ch-card--interactive">
      {imageUrl && (
        <div className="ch-card__media">
          <img src={imageUrl} alt={title} loading="lazy" />
        </div>
      )}
      <div className="ch-card__body">
        {badge && <ChStatusBadge tone={badge.tone} label={badge.label} />}
        <h3 className="ch-card__title">{title}</h3>
        <p className="ch-card__desc">{description}</p>
        {metaLabel && <span style={{ fontSize: 13, color: 'var(--ch-muted)' }}>{metaLabel}</span>}
      </div>
      <div className="ch-card__footer">
        <span className="ch-card__price">{priceLabel}</span>
        {action}
      </div>
    </article>
  );
}
```

---

### 4.3. `ChInput` — Ô nhập liệu có nhãn & viền Focus (Tham khảo Uiverse Inputs: `https://uiverse.io/forms`, mẫu nhãn sạch `PriyanshuGupta28/bitter-bulldog-63`)

**HTML/CSS:**

```css
.ch-field {
  display: flex;
  flex-direction: column;
  gap: 6px;
  width: 100%;
}

.ch-field__label {
  font-size: 13.5px;
  font-weight: 600;
  color: var(--ch-ink);
}

.ch-field__req {
  color: var(--ch-danger);
  margin-left: 3px;
}

.ch-input {
  width: 100%;
  min-height: 44px;
  padding: 10px 14px;
  font-family: var(--ch-font-sans);
  font-size: 15px;
  color: var(--ch-ink);
  background: var(--ch-surface);
  border: 1px solid var(--ch-line);
  border-radius: var(--ch-rad-md);
  transition:
    border-color var(--ch-dur-fast) var(--ch-ease),
    box-shadow var(--ch-dur-fast) var(--ch-ease),
    background-color var(--ch-dur-fast) var(--ch-ease);
}

.ch-input::placeholder {
  color: var(--ch-muted);
  opacity: 0.78;
}

.ch-input:focus {
  outline: none;
  border-color: var(--ch-blue);
  box-shadow: var(--ch-ring-focus);
}

.ch-input--error {
  border-color: var(--ch-danger);
  background: var(--ch-danger-bg);
}

.ch-field__error {
  font-size: 12.5px;
  font-weight: 500;
  color: var(--ch-danger);
}

.ch-field__hint {
  font-size: 12.5px;
  color: var(--ch-muted);
}
```

**React/TypeScript (`packages/ui/src/components/ChInput.tsx`):**

```tsx
import React, { useId } from 'react';

export interface ChInputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label: string;
  error?: string;
  hint?: string;
}

export function ChInput({
  label,
  error,
  hint,
  required,
  id,
  className = '',
  ...rest
}: ChInputProps) {
  const autoId = useId();
  const inputId = id ?? autoId;
  const msgId = `${inputId}-msg`;

  return (
    <div className="ch-field">
      <label className="ch-field__label" htmlFor={inputId}>
        {label}
        {required && (
          <span className="ch-field__req" aria-hidden="true">
            *
          </span>
        )}
      </label>
      <input
        id={inputId}
        required={required}
        aria-invalid={Boolean(error)}
        aria-describedby={error || hint ? msgId : undefined}
        className={`ch-input ${error ? 'ch-input--error' : ''} ${className}`.trim()}
        {...rest}
      />
      {error ? (
        <span id={msgId} className="ch-field__error" role="alert">
          {error}
        </span>
      ) : hint ? (
        <span id={msgId} className="ch-field__hint">
          {hint}
        </span>
      ) : null}
    </div>
  );
}
```

---

### 4.4. `ChToggle` — Công tắc gạt thuần CSS (Tham khảo Uiverse Switches: `https://uiverse.io/switches`, mẫu tối giản `KINGFRESS/gentle-chicken-96`)

**HTML/CSS:**

```css
.ch-toggle-wrap {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  cursor: pointer;
  user-select: none;
}

.ch-toggle {
  position: relative;
  display: inline-block;
  width: 44px;
  height: 24px;
  flex-shrink: 0;
}

.ch-toggle input {
  position: absolute;
  opacity: 0;
  width: 0;
  height: 0;
}

.ch-toggle__slider {
  position: absolute;
  inset: 0;
  border-radius: var(--ch-rad-pill);
  background: var(--ch-line);
  transition: background-color var(--ch-dur-fast) var(--ch-ease);
}

.ch-toggle__slider::after {
  content: '';
  position: absolute;
  top: 3px;
  left: 3px;
  width: 18px;
  height: 18px;
  border-radius: 50%;
  background: #ffffff;
  box-shadow: var(--ch-shadow-sm);
  transition: transform var(--ch-dur-fast) var(--ch-ease);
}

.ch-toggle input:checked + .ch-toggle__slider {
  background: var(--ch-blue);
}

.ch-toggle input:checked + .ch-toggle__slider::after {
  transform: translateX(20px);
}

.ch-toggle input:focus-visible + .ch-toggle__slider {
  box-shadow: var(--ch-ring-focus);
}

.ch-toggle__label {
  font-size: 14px;
  color: var(--ch-ink);
}
```

**React/TypeScript (`packages/ui/src/components/ChToggle.tsx`):**

```tsx
import React from 'react';

export interface ChToggleProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label?: string;
  disabled?: boolean;
}

export function ChToggle({ checked, onChange, label, disabled = false }: ChToggleProps) {
  return (
    <label className="ch-toggle-wrap" style={{ opacity: disabled ? 0.55 : 1 }}>
      <span className="ch-toggle">
        <input
          type="checkbox"
          role="switch"
          checked={checked}
          disabled={disabled}
          onChange={(e) => onChange(e.target.checked)}
        />
        <span className="ch-toggle__slider" />
      </span>
      {label && <span className="ch-toggle__label">{label}</span>}
    </label>
  );
}
```

---

### 4.5. `ChLoader` & `ChSkeleton` — Bộ tải xoay 10 cánh & Khung xương (Tham khảo Uiverse Loaders: `https://uiverse.io/ui/css-loaders`, mẫu `PriyanshuGupta28/calm-earwig-94`)

**HTML/CSS:**

```css
/* 10-blade minimal spinner kế thừa cấu trúc từ PriyanshuGupta28/calm-earwig-94 */
.ch-spinner {
  position: relative;
  display: inline-block;
  width: 24px;
  height: 24px;
  color: var(--ch-blue);
}

.ch-spinner--sm {
  width: 16px;
  height: 16px;
}
.ch-spinner--lg {
  width: 36px;
  height: 36px;
}
.ch-spinner--inverted {
  color: #ffffff;
}

.ch-spinner span {
  position: absolute;
  left: 46%;
  top: 6%;
  width: 8%;
  height: 26%;
  border-radius: 999px;
  background: currentColor;
  transform-origin: center 170%;
  animation: ch-blade-fade 0.9s linear infinite;
}

.ch-spinner span:nth-child(1) {
  transform: rotate(0deg);
  animation-delay: -0.9s;
}
.ch-spinner span:nth-child(2) {
  transform: rotate(36deg);
  animation-delay: -0.81s;
}
.ch-spinner span:nth-child(3) {
  transform: rotate(72deg);
  animation-delay: -0.72s;
}
.ch-spinner span:nth-child(4) {
  transform: rotate(108deg);
  animation-delay: -0.63s;
}
.ch-spinner span:nth-child(5) {
  transform: rotate(144deg);
  animation-delay: -0.54s;
}
.ch-spinner span:nth-child(6) {
  transform: rotate(180deg);
  animation-delay: -0.45s;
}
.ch-spinner span:nth-child(7) {
  transform: rotate(216deg);
  animation-delay: -0.36s;
}
.ch-spinner span:nth-child(8) {
  transform: rotate(252deg);
  animation-delay: -0.27s;
}
.ch-spinner span:nth-child(9) {
  transform: rotate(288deg);
  animation-delay: -0.18s;
}
.ch-spinner span:nth-child(10) {
  transform: rotate(324deg);
  animation-delay: -0.09s;
}

@keyframes ch-blade-fade {
  0%,
  100% {
    opacity: 1;
  }
  50% {
    opacity: 0.18;
  }
}

/* Shimmer Skeleton cho thẻ & bảng */
.ch-skeleton {
  border-radius: var(--ch-rad-sm);
  background: linear-gradient(90deg, #eef2f7 25%, #e2e8f0 50%, #eef2f7 75%);
  background-size: 200% 100%;
  animation: ch-shimmer 1.4s ease-in-out infinite;
}

@keyframes ch-shimmer {
  0% {
    background-position: 200% 0;
  }
  100% {
    background-position: -200% 0;
  }
}
```

**React/TypeScript (`packages/ui/src/components/ChLoader.tsx`):**

```tsx
import React from 'react';

export interface ChLoaderProps {
  size?: 'sm' | 'md' | 'lg';
  inverted?: boolean;
  label?: string;
}

export function ChLoader({ size = 'md', inverted = false, label = 'Đang tải...' }: ChLoaderProps) {
  const cls = [
    'ch-spinner',
    size === 'sm' ? 'ch-spinner--sm' : size === 'lg' ? 'ch-spinner--lg' : '',
    inverted ? 'ch-spinner--inverted' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <span className={cls} role="status" aria-label={label}>
      {Array.from({ length: 10 }).map((_, i) => (
        <span key={i} />
      ))}
    </span>
  );
}
```

---

### 4.6. `ChStatusBadge` & `ChTooltip` — Nhãn trạng thái & Chú thích thuần CSS (Tham khảo Uiverse Tooltips: `https://uiverse.io/ui/tooltip-ui`)

**HTML/CSS:**

```css
/* Status Pill */
.ch-badge {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 3px 10px;
  border-radius: var(--ch-rad-pill);
  font-size: 12.5px;
  font-weight: 600;
  line-height: 1.4;
  white-space: nowrap;
}

.ch-badge::before {
  content: '';
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: currentColor;
}

.ch-badge--success {
  background: var(--ch-success-bg);
  color: var(--ch-success);
}
.ch-badge--warn {
  background: var(--ch-warn-bg);
  color: var(--ch-warn);
}
.ch-badge--danger {
  background: var(--ch-danger-bg);
  color: var(--ch-danger);
}
.ch-badge--info {
  background: var(--ch-info-bg);
  color: var(--ch-info);
}

/* Pure-CSS Tooltip */
.ch-tooltip {
  position: relative;
  display: inline-flex;
  align-items: center;
}

.ch-tooltip__bubble {
  position: absolute;
  bottom: calc(100% + 8px);
  left: 50%;
  transform: translateX(-50%) translateY(4px);
  padding: 6px 10px;
  border-radius: var(--ch-rad-sm);
  background: var(--ch-navy);
  color: #ffffff;
  font-size: 12.5px;
  line-height: 1.4;
  white-space: nowrap;
  opacity: 0;
  pointer-events: none;
  z-index: var(--ch-z-tooltip);
  transition:
    opacity var(--ch-dur-fast) var(--ch-ease),
    transform var(--ch-dur-fast) var(--ch-ease);
}

.ch-tooltip:hover .ch-tooltip__bubble,
.ch-tooltip:focus-within .ch-tooltip__bubble {
  opacity: 1;
  transform: translateX(-50%) translateY(0);
}

@media (prefers-reduced-motion: reduce) {
  .ch-btn,
  .ch-card,
  .ch-card__media img,
  .ch-input,
  .ch-toggle__slider,
  .ch-toggle__slider::after,
  .ch-tooltip__bubble {
    transition: none !important;
  }
  .ch-skeleton {
    animation: none !important;
  }
}
```

**React/TypeScript (`packages/ui/src/components/ChStatusBadge.tsx`):**

```tsx
import React from 'react';

export interface ChStatusBadgeProps {
  tone: 'info' | 'success' | 'warn' | 'danger';
  label: string;
}

export function ChStatusBadge({ tone, label }: ChStatusBadgeProps) {
  return <span className={`ch-badge ch-badge--${tone}`}>{label}</span>;
}
```

---

## 5. Thiết kế Bố cục Chi tiết theo 3 Cổng Ứng dụng

### 5.1. Cổng Khách hàng (`apps/customer` — Port `3001`)

**Khung vỏ chung (`src/components/layout/`):**

- **Top Navbar (`68px`, sticky, nền `#ffffff`, viền đáy `1px solid var(--ch-line)`):** Trái là `BrandMark`; giữa là 4 liên kết (`Dịch vụ`, `Đặt lịch`, `Sản phẩm`, `Đơn của tôi`); phải là nút Giỏ hàng (kèm số lượng dạng badge) và Tài khoản / Đăng nhập.
- **Khung chứa chính:** `max-width: 1240px; margin: 0 auto; padding: 0 24px;` (Mobile `< 768px`: `padding: 0 16px`).

**Bố cục từng nhóm trang trọng yếu:**

1. **Trang chủ `/` (Tham khảo bTaskee + Handy):**
   - **Khối Hero 2 cột (60% nội dung / 40% ảnh):** Tiêu đề ngắn nêu giá trị cốt lõi, 2 nút CTA (`Đặt dịch vụ ngay` — `primary`, `Mua sản phẩm vệ sinh` — `secondary`) và dải 3 chỉ số uy tín (số đơn hoàn thành, đánh giá, bảo hành dịch vụ).
   - **Khối Dịch vụ phổ biến:** Lưới 3 cột (`grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 24px;`) dùng `ChCard`, có nút xem toàn bộ tới `/services`.
   - **Khối Sản phẩm bán chạy (Tham khảo Blueland):** Dải lọc danh mục nhanh + lưới 4 cột sản phẩm có badge tồn kho.
   - **Khối Quy trình 3 bước & Đánh giá khách hàng:** 3 cột ngang tách bằng đường kẻ mảnh `1px solid var(--ch-line)`.
2. **Đặt dịch vụ `/booking` (Tham khảo Handy):**
   - Bố cục 2 cột `grid-template-columns: minmax(0, 1fr) 360px; gap: 32px;`.
   - **Cột trái (8 cột):** Chia 4 cụm rõ ràng — (1) Chọn gói dịch vụ & thời lượng, (2) Chọn ngày & khung giờ dạng chip có nền active `--ch-tint-bg`, (3) Chọn địa chỉ đã lưu hoặc nhập mới, (4) Ghi chú cho nhân viên.
   - **Cột phải (`position: sticky; top: 92px`):** Tóm tắt đơn dịch vụ gồm tên dịch vụ, ngày giờ, địa chỉ, tạm tính (`.ch-num`) và nút `Xác nhận đặt lịch` (`fullWidth`). Trên Mobile `< 900px`, chuyển sang 1 cột và neo thanh tổng tiền + nút CTA ở đáy màn hình.
3. **Mua sắm & Thanh toán `/products`, `/cart`, `/checkout`, `/payment/result`:**
   - `/products`: Sidebar lọc trái `240px` (danh mục, khoảng giá, chỉ hiện còn hàng dùng `ChToggle`) + lưới 3 cột `ChCard`. Khóa nút thêm giỏ khi tồn khả dụng = 0.
   - `/checkout`: Bố cục 2 cột tương tự `/booking`. Khu vực chọn phương thức thanh toán dùng 3 Radio Card lớn cho `CASH`, `BANK TRANSFER`, `VNPAY`; hiển thị thông báo giữ hàng (`stock_reservations`).
   - `/payment/result`: Khung căn giữa `max-width: 560px` hiển thị `ChLoader` trong lúc gọi `Payment Service` kiểm tra trạng thái thực tế, sau đó render badge thành công / chờ đối soát / thất bại kèm mã đơn và nút về `/orders`.
4. **Tài khoản & Xác thực (`/login`, `/register`, `/forgot-password`, `/reset-password`, `/dashboard`, `/orders`, `/addresses`, `/profile`):**
   - Nhóm Auth: Split 2 cột (Trái nền `--ch-navy` giới thiệu CleanHome; Phải form `420px` dùng `ChInput` + `ChButton`).
   - Nhóm Account: Menu dọc trái `240px` + vùng nội dung phải; trang `/orders` có 2 tab tách biệt `Đơn dịch vụ (SERVICE_ORDER)` và `Đơn sản phẩm (PRODUCT_ORDER)`.

### 5.2. Cổng Nhân viên (`apps/staff` — Port `3002`)

**Khung vỏ (`src/components/staff-shell.tsx` dùng `PortalFoundationShell`):**

- Desktop: Sidebar sáng `240px` bên trái, viền phải `1px solid var(--ch-line)`.
- Mobile (`< 768px`): Ẩn sidebar, hiển thị **Bottom Navigation Bar** cố định đáy cao `56px` gồm 4 mục (`Tổng quan`, `Công việc`, `Lịch làm`, `Hồ sơ`).
- **Trang `/jobs`:** Hiển thị dạng thẻ công việc 1 cột trên Mobile (2 cột trên Desktop). Mỗi thẻ có mã đơn mono, khung giờ nổi bật, địa chỉ, trạng thái `ChStatusBadge` và 1 nút hành động chính cao tối thiểu `44px` đi đúng luồng 1 chiều (`Tiếp nhận` → `Bắt đầu làm` → `Hoàn thành`, có hộp thoại xác nhận trước khi chốt hoàn thành).
- **Trang `/schedule` & `/leave-requests`:** Lịch ca trực tách theo ngày tránh trùng giờ; biểu mẫu gửi đơn nghỉ phép nằm ngay trên bảng lịch sử duyệt (`PENDING` / `APPROVED` / `REJECTED`).

### 5.3. Cổng Quản trị (`apps/admin` — Port `3003` — Tham khảo Stripe Dashboard)

**Khung vỏ (`src/components/admin-shell.tsx` dùng `PortalFoundationShell` + `BrandMark inverted`):**

- Sidebar cố định trái `256px` nền Navy `--ch-navy` (`#0f1f3d`), đường kẻ `--ch-navy-line`, chữ menu thường `--ch-navy-muted`, mục active có thanh nhấn dọc `3px` màu `--ch-blue` và nền `rgba(37, 99, 235, 0.18)`.
- Topbar trắng `60px` chứa tiêu đề trang hiện tại, ô tìm kiếm nhanh và thông tin tài khoản Admin.

**Bố cục chuẩn cho toàn bộ màn hình quản trị:**

- **Dải KPI đầu trang (`/dashboard`, `/reports`):** `grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 16px;` tách rõ doanh thu `SERVICE_ORDER` và `PRODUCT_ORDER`, số đơn chờ xử lý và cảnh báo tồn kho thấp.
- **Bảng dữ liệu chuẩn Stripe (`.ch-table-wrap` cho `/orders`, `/services`, `/products`, `/inventory`, `/customers`, `/staff`, `/payments`):**
  - Thanh công cụ phía trên: Ô tìm kiếm (`ChInput`), bộ lọc trạng thái (`select`), và nút hành động chính (`+ Thêm mới`).
  - Bảng đặt trong `.ch-table-wrap { width: 100%; overflow-x: auto; border: 1px solid var(--ch-line); border-radius: var(--ch-rad-lg); }`, `thead th` cố định nền `--ch-surface-alt`, các cột tiền tệ/số lượng căn phải và gắn class `.ch-num`.
  - **Trang `/orders`:** Có tab chuyển đổi `Đơn dịch vụ` / `Đơn sản phẩm`; bấm vào một dòng mở ngăn kéo chi tiết bên phải (`440px`) để phân công/đổi nhân viên hoặc cập nhật giao hàng.
  - **Trang `/inventory`:** Bắt buộc tách 3 cột số liệu: `Tồn thực tế`, `Đang giữ (Reserved)` (kèm `ChTooltip` giải thích `stock_reservations`), và `Khả dụng`.
  - **Trang `/payments`:** Bộ lọc phương thức (`CASH`, `BANK TRANSFER`, `VNPAY`), nút xác nhận thu tiền mặt/đối soát chuyển khoản (có modal xác nhận) và xem log callback/IPN VNPay.

---

## 6. Lộ trình Triển khai cho AI Agent (4 Giai đoạn)

| Giai đoạn                     | Phạm vi tệp                                                                         | Mục tiêu hoàn thành                                                                                                    |
| :---------------------------- | :---------------------------------------------------------------------------------- | :--------------------------------------------------------------------------------------------------------------------- |
| **1. Lõi Design System**      | `packages/ui/src/tokens.css`, `uiverse-primitives.css`, `components/*`, `index.tsx` | Export đủ `ChButton`, `ChCard`, `ChInput`, `ChToggle`, `ChLoader`, `ChStatusBadge`, `ChTooltip`, giữ nguyên export cũ. |
| **2. Customer App (`:3001`)** | `apps/customer/src/app/globals.css`, `layout.tsx`, 15 routes                        | Hoàn thiện giao diện storefront, booking 2 cột, e-commerce, checkout và xác minh `/payment/result`.                    |
| **3. Staff App (`:3002`)**    | `apps/staff/src/components/staff-shell.tsx`, 7 routes                               | Giao diện mobile-first, bottom nav `< 768px`, thẻ công việc nút chạm `>= 44px`.                                        |
| **4. Admin App (`:3003`)**    | `apps/admin/src/components/admin-shell.tsx`, 11 routes                              | Sidebar Navy nghịch đảo, dải KPI, bảng dữ liệu kiểu Stripe, drawer chi tiết đơn và đối soát kho/thanh toán.            |

---

## 7. Checklist Nghiệm thu & Lệnh Kiểm thử (Windows PowerShell)

Trước khi bàn giao mỗi giai đoạn, AI phải tự kiểm tra đủ 7 tiêu chí:

- [ ] Không có Tailwind utility class hay màu hex cứng ngoài `tokens.css`.
- [ ] Không dùng emoji làm icon; toàn bộ icon là SVG sạch.
- [ ] Đủ 5 trạng thái cho mọi màn hình gọi API: `Loading` (`ChSkeleton`/`ChLoader`), `Empty`, `Validation Error`, `API Error + Retry`, `Success`.
- [ ] Mọi nút bấm/liên kết có `cursor: pointer`, `:focus-visible` rõ ràng và độ tương phản ≥ 4.5:1.
- [ ] Đã kiểm tra bố cục không tràn ngang ở 4 độ rộng `375px`, `768px`, `1024px`, `1440px`.
- [ ] Đã tôn trọng `@media (prefers-reduced-motion: reduce)`.
- [ ] Chạy vượt qua toàn bộ lệnh kiểm tra của kho mã nguồn trên Windows PowerShell:

```powershell
npm run typecheck
npm run lint
npm run format:check
npm run build
```

Kiểm thử toàn hệ thống trên Chrome sau khi hoàn thiện từng cổng:

```powershell
npm run start:all
npm run health:all
npm run test:e2e:browser
npm run stop:all
```
