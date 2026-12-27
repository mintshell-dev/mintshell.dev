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
- ~~Lockfile có `@emnapi/core` và `@emnapi/runtime` 2.0.0-beta.2, do `@rolldown/binding-wasm32-wasi@1.2.19` khai. Binding này
  optional, không cài trên linux-x64 (Dev Container, CI) nên bản beta không chạy. Xem lại khi nâng vite/rolldown.~~
  **Sai (đính chính 2026-12-27, xem mục Cập nhật):** binding tùy chọn chỉ là đường đưa bản beta vào cây; runtime beta có
  được cài và chạy trên linux-x64 qua `@astrojs/check`, làm `astro check` crash.
- Gỡ từng override khi astro/vitest/css-select tự dùng bản đã vá, rồi chạy lại audit.

## Cập nhật (2026-12-27): @emnapi beta lệch cặp làm hỏng `astro check`

### Triệu chứng

Sau commit `3aa219a` (ADR này), `pnpm typecheck` ở máy dev đỏ. Astro báo `@astrojs/check` "chưa cài", hỏi cài rồi crash
với `TypeError: this.bridge.deleteEnv is not a function`. Riêng `import('@astrojs/check')` đã ném
`this.bridge.setLastError is not a function`. Cài lại sạch (`rm -rf node_modules …` rồi `pnpm install --frozen-lockfile`)
vẫn đỏ, nên lỗi nằm trong lockfile, không phải store lệch.

### Nguyên nhân

- `@astrojs/check` → `@astrojs/language-server` → `@astrojs/astro2tsx@0.1.2`. Gói này chỉ có bản wasm (nạp bằng
  `@napi-rs/wasm-runtime`), nên chạy trên mọi nền tảng, kể cả linux-x64.
- astro2tsx khai `@emnapi/core: 1.11.3` (ghim cứng) nhưng không khai `@emnapi/runtime`. `@napi-rs/wasm-runtime@1.2.4` nhận
  cả hai qua peer (`^1.7.1 || ^2.0.0-alpha.4`). Peer runtime thiếu nên pnpm tự giải theo bản cao nhất có trong cây.
- Trước `3aa219a`, bản cao nhất là 1.11.3, nên cặp khớp. Vite 8.3.8 kéo `rolldown@1.2.19`, và
  `@rolldown/binding-wasm32-wasi@1.2.19` (tùy chọn, không cài trên linux-x64) là mục duy nhất khai `@emnapi/core` +
  `@emnapi/runtime` `2.0.0-beta.2` làm dependency thật. Nhờ đó bản beta có mặt trong cây, và peer runtime của astro2tsx bị
  giải thành beta.
- Snapshot `@napi-rs/wasm-runtime@1.2.4(@emnapi/core@1.11.3)(@emnapi/runtime@2.0.0-beta.2)` không có `optional: true`,
  nên được cài trên linux-x64. Core 1.x và runtime 2.x-beta khác API bridge, nên nạp module thì crash.

### Vì sao CI vẫn xanh

Đã tái hiện trên lockfile cũ, cảnh không tương tác như job `typecheck` (`CI=true`, stdin `/dev/null`):

- `astro check` in `Packages cannot be installed automatically in CI environments` và
  `[ERROR] [check] The @astrojs/check and typescript packages are required…`, nhưng **thoát 0**.
- `pnpm typecheck` báo `5 successful, 5 total`. Pipeline xanh mà `astro check` không kiểm file nào: **xanh giả**.
- Ở máy dev (không có `CI`), Astro hỏi cài rồi crash, nên mới thấy đỏ.
- Chưa xác minh được vì sao lần kiểm cục bộ lúc làm ADR này báo typecheck qua. Có thể là chạy trên `node_modules` cũ,
  hoặc trong môi trường có `CI`.

### Cách sửa

- `pnpm-workspace.yaml`: override `'@emnapi/core@2.0.0-beta.2': 1.11.3` và `'@emnapi/runtime@2.0.0-beta.2': 1.11.3`.
  Override chỉ nhắm đúng bản beta: 1.11.1 (`@bruits/satteri-wasm32-wasi`, tùy chọn) và 1.11.3 giữ nguyên. 1.11.3 đã có
  trong lockfile từ tháng 10, nên qua `minimumReleaseAge`; không dùng `minimumReleaseAgeExclude`.
- Kết quả: lockfile không còn bản `@emnapi` prerelease nào (`@emnapi/wasi-threads@2.2.0` của core beta cũng mất).
  astro2tsx thành `(@emnapi/runtime@1.11.3)`, mọi snapshot `@napi-rs/wasm-runtime` có core = runtime. `dist` giống hệt từng
  byte với bản build trước override (`diff -r`).
- Đánh đổi: `@rolldown/binding-wasm32-wasi` (chỉ dùng trên host wasm32, không phải Dev Container/CI) nhận emnapi 1.11.3
  thay vì beta. Peer của `@napi-rs/wasm-runtime@1.2.6` (`^1.7.1 || 2.0.0-beta.2`) chấp nhận 1.11.3.
- `pnpm peers check` vẫn báo `@emnapi` "Installed: 1.11.1, Wanted: 1.11.3" cho `@napi-rs/wasm-runtime@1.2.4`. Bản 1.11.1
  chỉ đến từ nhánh `@bruits/satteri-wasm32-wasi` (tùy chọn, `cpu: wasm32`, không cài trên linux-x64), mà override này
  không đụng tới. Thử lại với lockfile cũ thì ra cùng nội dung, nhưng chưa loại trừ được khả năng lệnh này đọc
  `node_modules` đang cài chứ không đọc lockfile, nên chưa coi là bằng chứng chắc.

### Chốt chặn

- **Typecheck không còn xanh giả:** script `typecheck` của `apps/web` chạy `scripts/require-astro-check.ts` trước
  `astro check`. Script nạp thử `@astrojs/check`, lỗi thì thoát 1. Đột biến: trên lockfile cũ, `CI=true pnpm typecheck
< /dev/null` thoát 1 với thông báo rõ ràng (trước khi có chốt là thoát 0). Trên lockfile đã sửa, lệnh này xanh và kiểm
  thật 103 file, 0 lỗi.
- **Lockfile:** `scripts/lockfile.ts` + `lockfile.test.ts` (trong `pnpm test`, 0 dependency). Mọi snapshot
  `@napi-rs/wasm-runtime@…(@emnapi/core@X)(@emnapi/runtime@Y)` phải có X = Y, và không có `@emnapi/*` prerelease nào ngoài
  khóa override. Chạy trên lockfile cũ báo 3 vấn đề: lệch cặp, core beta, runtime beta.

### Gỡ override

Gỡ khi emnapi 2.x có bản ổn định và astro2tsx (`@astrojs/check`) cùng rolldown dùng chung một major, hoặc khi astro2tsx
tự khai `@emnapi/runtime`. Sau khi gỡ, chạy `pnpm test` (test lockfile) và `CI=true pnpm typecheck < /dev/null`.
