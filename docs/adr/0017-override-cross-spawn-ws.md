# ADR 0017 — Override cross-spawn, ws lên bản vá

Ngày: 2026-12-03 · Trạng thái: Đã chấp nhận · Mốc: bảo trì

## Bối cảnh

Job CI `audit` (`pnpm audit --audit-level high`) fail với 2 advisory ở dependency gián tiếp:

- cross-spawn 7.0.6 (`>=7.0.0 <7.1.0`): GHSA-ghv9-86vm-4v8m, critical (command injection trên Windows khi chạy file batch).
  27 đường qua eslint và typescript-eslint. Bản vá `>=7.1.0`.
- ws 8.21.0 (`>=8.0.0 <8.23.0`): GHSA-37g9-w4hg-h9qr, high (cạn bộ nhớ do pong tự động không giới hạn).
  Một đường `wrangler>miniflare>ws`; miniflare ghim đúng `8.21.0`. Bản vá `>=8.23.0`.

Cả hai là công cụ lint/dev, không chạy trên trang tĩnh.

## Các phương án

1. Nâng eslint, wrangler: thay đổi lớn, không tương xứng để vá dependency con (miniflare ghim phiên bản chính xác).
2. pnpm overrides theo khoảng lỗi, đích có cận trên `^` (như ADR 0011, 0016).
3. `minimumReleaseAgeExclude`: không cần, mọi bản vá đã quá 1 ngày tuổi.

## Quyết định

Chọn phương án 2, đặt trong `pnpm-workspace.yaml`:

- `cross-spawn@>=7.0.0 <7.1.0: ^7.1.0`: cận `^7` bắt buộc vì dist-tag `latest` của cross-spawn là 8.0.0 (major mới).
- `ws@>=8.0.0 <8.23.0: ^8.23.0`

Tuổi bản vá lúc cài (2026-12-03, `minimumReleaseAge: 1440`): cross-spawn 7.1.0/7.1.1/7.1.2 phát hành 28–29/11 (~4 ngày),
ws 8.23.0/8.23.1 phát hành 12/11 và 27/11 (6–21 ngày): đều đủ tuổi. `minimumReleaseAge` giữ nguyên.
Kết quả cài: cross-spawn 7.1.2, ws 8.23.1. Ba override ADR 0016 (undici, zod, vite) giữ nguyên.

## Hệ quả

- `pnpm audit --audit-level high` sạch (còn 4 low, 6 moderate, ngoài phạm vi); lint, typecheck, test, build,
  test:dist, format:check đều qua.
- ws bị ép lên 8.23.x trong khi miniflare ghim 8.21.0: chỉ ảnh hưởng `wrangler dev`/test, không vào bản build.
- Gỡ từng override khi eslint/wrangler tự dùng bản đã vá, rồi chạy lại audit.
