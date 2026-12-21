# Uiverse.io Component Integration & MIT License Attribution — CleanHome 2.0

## 1. Giấy phép sử dụng (License)

Tất cả các component tham khảo từ [Uiverse.io](https://uiverse.io/) và kho lưu trữ mã nguồn mở chính thức [uiverse-io/galaxy](https://github.com/uiverse-io/galaxy) được phát hành theo **MIT License** (`Copyright (c) 2023 Uiverse.io`).

Các component được điều chỉnh lại toàn bộ về màu sắc, typography và accessibility để tuân thủ **CleanHome 2.0 Light Design System** (`#1769AA`, `#EAF4FC`, `#F8FAFC`, `#FFFFFF`, `#E2E8F0`, font `Be Vietnam Pro`, hỗ trợ `prefers-reduced-motion`).

---

## 2. Danh sách Component đã tham khảo & tích hợp vào `@cleanhome/ui`

| Nhóm                | Component CleanHome (`@cleanhome/ui`)                                      | Nguồn Uiverse (`uiverse-io/galaxy`)                                                                                                                       | Tác giả          | Giấy phép | Phạm vi sử dụng                                                        |
| ------------------- | -------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------- | --------- | ---------------------------------------------------------------------- |
| **Buttons**         | `UiButton` (`primary`, `secondary`, `danger`, `ghost`, `arrow`, `loading`) | [Buttons/0x-Sarthak_hungry-penguin-30.html](https://github.com/uiverse-io/galaxy/blob/main/Buttons/0x-Sarthak_hungry-penguin-30.html)                     | `0x-Sarthak`     | MIT       | Admin Dashboard (`Làm mới`), shared UI                                 |
| **Tooltips**        | `UiTooltip` (hover + `focus-within` accessible)                            | [Tooltips/Cksunandh_afraid-snail-51.html](https://github.com/uiverse-io/galaxy/blob/main/Tooltips/Cksunandh_afraid-snail-51.html)                         | `Cksunandh`      | MIT       | Admin Dashboard KPI chú thích (`Doanh thu đã thu`)                     |
| **Toggle Switches** | `UiToggleSwitch` (`role="switch"`, `aria-checked`)                         | [Toggle-switches/AIVIIID_spicy-horse-27.html](https://github.com/uiverse-io/galaxy/blob/main/Toggle-switches/AIVIIID_spicy-horse-27.html)                 | `AIVIIID`        | MIT       | Staff Jobs (`Chỉ hiện việc chưa xong`)                                 |
| **Loaders**         | `UiLoader` (4-block pulse blue) & `UiSkeleton`                             | [loaders/A-nshuman_fluffy-fox-90.html](https://github.com/uiverse-io/galaxy/blob/main/loaders/A-nshuman_fluffy-fox-90.html)                               | `A-nshuman`      | MIT       | Customer `Loading`, Homepage Skeleton, Staff `jobs`, Admin `dashboard` |
| **Inputs / Search** | `UiSearchInput` (icon + focus ring + clear button)                         | [Inputs/Alanav29_tough-ape-65.html](https://github.com/uiverse-io/galaxy/blob/main/Inputs/Alanav29_tough-ape-65.html)                                     | `Alanav29`       | MIT       | `@cleanhome/ui` shared search input                                    |
| **Checkboxes**      | CSS checkbox pattern (tham khảo đối chiếu)                                 | [Checkboxes/Cornerstone-04_terrible-kangaroo-96.html](https://github.com/uiverse-io/galaxy/blob/main/Checkboxes/Cornerstone-04_terrible-kangaroo-96.html) | `Cornerstone-04` | MIT       | Tham khảo chuẩn hóa trạng thái focus/checked                           |

---

## 3. Files triển khai

- `packages/ui/src/index.tsx`: Export `UiButton`, `UiTooltip`, `UiToggleSwitch`, `UiLoader`, `UiSearchInput`, `UiSkeleton`, `UiCard`, `UiEmptyState`, `StatusBadge`.
- `packages/ui/src/styles.css`: Scoped `.ch-ui-*` styles (không xung đột global CSS, hỗ trợ `prefers-reduced-motion`).
- `packages/ui/package.json`: Export `./styles.css`.
