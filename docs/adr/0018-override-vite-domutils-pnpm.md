# ADR 0018 — Nới override vite, thêm override domutils, nâng pnpm lên bản vá

Ngày: 2026-12-27 · Trạng thái: Đã chấp nhận · Mốc: bảo trì

## Bối cảnh

Job CI `audit` (`pnpm audit --audit-level high`) fail với 3 nhóm advisory:

- vite `>=8.3.0 <8.3.7`: GHSA-p4f5-76q4-ffq7, critical (dev server mở ra mạng cho phép thực thi mã từ xa). Một đường
  `astro>vitefu>vite` (cùng vitest). Bản vá `>=8.3.7`. Override của ADR 0016 (`<8.3.3: ^8.3.3`) không còn đủ.
- pnpm `>=12.0.0 <12.10.0`: GHSA-jg5c-8mvg-5wph, critical (path traversal qua manifest khi dùng global virtual store).
  Đường `packageManagerDependencies>pnpm`, tức là chính phiên bản pnpm ghim ở `packageManager`. Bản vá `>=12.10.0`.
- domutils `>=1.3.0 <=4.0.2`: GHSA-42h4-gpjh-8xhf và GHSA-67qx-9g9r-35qr, high (tốn CPU với tài liệu lồng sâu/rộng ở
  `removeSubsets()`; nhân đôi media khi `getFeed()` gặp feed lồng nhau). Đường `astro>svgo>css-select>domutils`. Bản vá `>=4.1.0`.

Cả ba là công cụ build/dev, không chạy trên trang tĩnh.

## Các phương án

1. Nâng astro, vitest: thay đổi lớn, không tương xứng.
2. pnpm overrides theo khoảng lỗi (như ADR 0011, 0016, 0017); pnpm nâng qua trường `packageManager`.
3. `minimumReleaseAgeExclude`: không cần, mọi bản vá đã quá 1 ngày tuổi.
4. Với domutils, dự phòng: `auditConfig.ignoreGhsas` nếu bản 4.x làm vỡ build. Không phải dùng (xem Hệ quả).

## Quyết định

Chọn phương án 2:

- `pnpm-workspace.yaml`: `vite@>=8.3.0 <8.3.7: ~8.3.7` (thay `^8.3.3`) và thêm `domutils@>=1.3.0 <=4.0.2: ^4.1.0`.
- `package.json`: `packageManager` từ `pnpm@12.8.1` lên `pnpm@12.10.1` (kèm hash sha512 dạng hex từ `dist.integrity` của
  npm). Dev Container và CI chỉ chạy `corepack enable`, không ghim phiên bản riêng, nên tự dùng bản mới; không sửa
  `Dockerfile` hay `.gitlab-ci.yml`.

**domutils đổi major:** `css-select@6.0.0` (nơi duy nhất dùng domutils, qua svgo 4.1.0) khai `domutils: ^3.2.2`, lockfile
trước đó là 3.2.2. Override ép lên 4.x, vượt dải khai báo của css-select. Vì vậy phải kiểm chứng đầu ra (bên dưới).

Tuổi bản vá lúc cài (2026-12-27, `minimumReleaseAge: 1440`): vite 8.3.7 ra 09/11, 8.3.8 ra 11/11; pnpm 12.10.0/12.10.1 ra
06/10; domutils 4.1.0 ra 03/12, 4.1.2 ra 04/12: đều đủ tuổi. `minimumReleaseAge` giữ nguyên.
Kết quả cài: vite 8.3.8, pnpm 12.10.1, domutils 4.1.2.

## Hệ quả

- `pnpm audit --audit-level high` sạch (còn 4 low, 11 moderate, ngoài phạm vi); lint, typecheck, test, build,
  test:dist, format:check và `wrangler deploy --dry-run` đều qua.
- Kiểm domutils 4: build trước và sau khi thêm override (cùng vite 8.3.8), `diff -r apps/web/dist` không có khác biệt
  (gồm `favicon.svg` và 174 ảnh OG). Chạy trực tiếp svgo 4.1.0 trên SVG có `<style>` và selector (đường dùng css-select)
  cho kết quả đúng với domutils 4.1.2.
- Đích vite dùng `~8.3.7` (không phải `^8.3.7`): `^` cho phép nhánh 8.4, khi đó pnpm chọn vite 8.4.6 và rolldown
  1.2.16 → 1.6.0, tức là một đợt nâng minor lớn lẫn vào bản vá. `~` giữ ở nhánh 8.3 (cài 8.3.8, rolldown 1.2.19 theo
  `~1.2.18` của vite 8.3.8). Lên vite 8.4 (cùng rolldown 1.6) để thành một mốc nâng cấp riêng, không làm trong bản vá này.
- Override domutils kéo theo dom-serializer 3.2.0, domhandler 6.0.1, domelementtype 3.0.0, entities 9.0.0 cho nhánh
  css-select (chỉ dùng lúc build). `pagefind-entry.json` chỉ khác thứ tự khóa `languages` giữa các lần build (hash giống nhau).
- Lockfile có `@emnapi/core` và `@emnapi/runtime` 2.0.0-beta.2, do `@rolldown/binding-wasm32-wasi@1.2.19` khai. Binding này
  optional, không cài trên linux-x64 (Dev Container, CI) nên bản beta không chạy. Xem lại khi nâng vite/rolldown.
- Gỡ từng override khi astro/vitest/css-select tự dùng bản đã vá, rồi chạy lại audit.
