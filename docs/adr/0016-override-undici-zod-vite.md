# ADR 0016 — Override undici, zod, vite lên bản vá

Ngày: 2026-11-04 · Trạng thái: Đã chấp nhận · Mốc: bảo trì

## Bối cảnh

Job CI `audit` (`pnpm audit --audit-level high`) fail với 10 advisory high ở dependency gián tiếp:

- undici: GHSA-xjj6-f33q-929c, 4w7w-5xrc-9h26, 2m5v-pch6-74hx, qrxm-fqhp-jwvm. Nhánh 8.x (<8.12.2) qua astro>unifont,
  nhánh 7.x (<7.30.1) qua wrangler>miniflare.
- zod <4.6.6: GHSA-mrhx-c7xc-m3w5 (qua astro, @astrojs/mdx, @astrojs/rss).
- vite 8.3.0–8.3.2: GHSA-587h-7wmj-h5pm (qua vitest và astro).

Advisory GHSA-587h-7wmj-h5pm có tiêu đề nhắc `launch-editor`, nhưng audit gắn nó vào gói `vite` và
`launch-editor` không có trong cây dependency (`pnpm why launch-editor` rỗng). Vì vậy không có override cho launch-editor.
Tất cả đều là công cụ build/dev, không chạy trên trang tĩnh.

## Các phương án

1. Nâng astro, vitest, wrangler: thay đổi lớn, không tương xứng để vá dependency con.
2. pnpm overrides theo khoảng lỗi, đích có cận trên `^` (như ADR 0011).
3. `minimumReleaseAgeExclude`: không cần, mọi bản vá đã quá 1 ngày tuổi.

## Quyết định

Chọn phương án 2, đặt trong `pnpm-workspace.yaml`:

- `undici@>=8.0.0 <8.12.2: ^8.12.2` và `undici@>=7.0.0 <7.30.1: ^7.30.1` (tách nhánh để miniflare không bị kéo lên major 8)
- `zod@<4.6.6: ^4.6.6`
- `vite@>=8.3.0 <8.3.3: ^8.3.3`

`minimumReleaseAge` giữ nguyên. Kết quả cài: undici 8.12.3 và 7.30.1, zod 4.6.7, vite 8.3.5 (bản mới nhất trong `^`
đã đủ tuổi).

## Hệ quả

- `pnpm audit --audit-level high` sạch (còn 2 low, 3 moderate, ngoài phạm vi); lint, typecheck, test, build,
  test:dist, format:check đều qua.
- Gỡ từng override khi astro/vitest/wrangler tự dùng bản đã vá, rồi chạy lại audit.

## Cập nhật (ADR 0018, 2026-12-27)

Override vite đã được nới thành `vite@>=8.3.0 <8.3.7: ~8.3.7` (thêm GHSA-p4f5-76q4-ffq7). Undici và zod giữ nguyên.
