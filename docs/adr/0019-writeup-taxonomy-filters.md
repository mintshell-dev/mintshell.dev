# ADR 0019 — Phân loại write-up bằng bảng ánh xạ trong repo, bộ lọc phía client

Ngày: 2026-12-27 · Trạng thái: Đã chấp nhận · Mốc: M7a

## Bối cảnh

Có 98 write-up công khai trên một trang danh sách dài. Frontmatter có `platform` (98 TryHackMe, 1 Hack The Box),
`difficulty` (gần như toàn `medium`), 96 giá trị `vulnClasses` viết tự do và 105 `tags`. Trước mốc này, 11 bài viết
dạng flow Title Case. Lọc thẳng theo `vulnClasses` hay `tags` thì quá nhiều lựa chọn, còn lọc theo platform/difficulty
thì gần như không chia được gì. Cần vài nhóm cố định, ít lựa chọn, có nhãn song ngữ.

## Quyết định

### 12 nhóm lỗ hổng, 7 mảng mục tiêu, cố định trong `packages/shared/src/taxonomy.ts`

- Nhóm (`VULN_GROUPS`): credentials-auth, access-control, injection-rce, file-handling, client-side, exposed-services,
  cryptography, linux-privesc, windows-ad, container-cloud, binary-exploitation, other. Mảng (`DOMAINS`): web, linux,
  windows, container, binary, crypto, other. Mỗi mục có id `[a-z0-9-]` và nhãn vi/en.
- Nhóm suy từ `vulnClasses` qua `VULN_CLASS_GROUP` (mỗi giá trị đúng một nhóm). Mảng suy từ `tags` qua `TAG_DOMAIN`
  (một bài có thể thuộc nhiều mảng). So khớp sau `trim().toLowerCase()`. Bảng là `Map`, không phải object, nên
  `__proto__`/`constructor` không bao giờ khớp. Khóa trùng ở hai dòng làm module ném lỗi ngay khi nạp.
- **Không thêm trường `category` vào schema hay Notion.** Phân loại là hàm của dữ liệu đã có, nên không có nguồn thứ
  hai để lệch.

### Ánh xạ nằm trong repo, không để agent chọn nhóm cho từng bài

- Ánh xạ là một bảng viết tay, được duyệt trong diff như code. Cùng đầu vào luôn ra cùng kết quả, giữa các lần build
  cũng như giữa các lần chạy agent.
- Nếu để agent (hay script gọi LLM) gán nhóm từng bài lúc viết hoặc lúc kéo Notion, kết quả sẽ trôi theo lần chạy,
  không review được ở một chỗ, và nội dung bài (dữ liệu từ Notion/trang ngoài) có thể lái lựa chọn. Theo CLAUDE.md,
  nội dung là dữ liệu, không phải chỉ dẫn.
- Giá trị mới bắt buộc phải có người quyết: `pnpm test` (`apps/web/test-dist/writeup-taxonomy.test.ts`) duyệt mọi bài,
  kể cả draft, trừ fixture, và đỏ kèm danh sách `slug/locale: giá trị` cho vulnClass hoặc tag chưa có dòng. Build cũng
  ném lỗi nếu bài trên danh sách chưa phân loại được, nên không bao giờ lặng lẽ thiếu data-*.
- `TAG_DOMAIN` là bảng **đầy đủ**: tag không quyết định mảng vẫn có dòng, với giá trị `null` (vd. `smb`, `ssh`, `nfs`,
  `file-upload`). Nhờ vậy tag mới cũng phải qua một quyết định, không tự rơi vào "không mảng".

### Đích `privesc` theo mảng

Ba vulnClass leo thang có ở cả bài Linux lẫn Windows: `insecure privileged service`, `writable scheduled task`,
`weak service executable permissions`. Chúng ánh xạ tới đích đặc biệt `privesc`: bài thuộc mảng linux được
`linux-privesc`, thuộc windows được `windows-ad`, thuộc cả hai thì có cả hai nhóm. Không thuộc mảng nào trong hai mảng đó
thì test đỏ và in tên bài, không đoán. Quy tắc vẫn tất định và nằm trong bảng.

### Định dạng frontmatter

`tags` và `vulnClasses` là danh sách khối. Tag ở dạng kebab-case chữ thường, vulnClass ở dạng chữ thường
(`writeup-frontmatter.test.ts`, áp cả draft và fixture). Bài kéo từ Notion còn Title Case sẽ đỏ ở bước chuyển bài;
`notion:pull` không tự chuẩn hóa (vẫn giữ nguyên tắc chỉ báo, không sửa, của ADR 0013).

### Bộ lọc phía client trên data-*

- Thẻ bài ở `/writeups` và `/en/writeups` mang `data-groups`, `data-domains`, `data-difficulty`, `data-platform`
  (id từ allowlist, Astro escape). Trang chủ không có. Script `src/scripts/writeup-filter.ts` được Astro bundle thành
  file `/_astro/…js`: không inline, không `style=`, không `on*=`, nên CSP `script-src 'self'` không đổi.
- Trục lọc: nhóm lỗ hổng, mảng mục tiêu, độ khó, và nền tảng khi có ≥2 nền tảng, mỗi nền tảng ≥1 bài (hiện có, vì có
  `layover`). Trong một trục là OR, giữa các trục là AND. Số cạnh mỗi lựa chọn là số bài khớp các trục khác. Chỉ hiện
  lựa chọn có ≥1 bài.
- Trạng thái nằm trên URL (`?group=a,b&domain=web&difficulty=easy`) và được ghi bằng `history.replaceState` (không làm
  đầy lịch sử). Lúc tải trang, chỉ id có trong allowlist của chính trang (lấy từ checkbox) mới được nhận. DOM chỉ đổi
  `hidden`, `checked`, `textContent`, `open`, `data-zero`.
- Không có JS: khối bộ lọc mang sẵn `hidden`, danh sách đầy đủ, không có điều khiển hỏng.
- Truy cập: mỗi trục là `fieldset`/`legend`, lựa chọn là checkbox trong `label`, `aria-live="polite"` báo số kết quả,
  `<details>` thu gọn ở màn hẹp, transition tắt khi `prefers-reduced-motion`.
- Không dùng filter của Pagefind: Pagefind chỉ tải ở `/search` (CSP `wasm-unsafe-eval` riêng, ADR 0014), còn ~100 thẻ
  thì lọc bằng data-* là đủ, không cần chỉ mục.

## Hệ quả

- Kích thước trang danh sách (build 2026-12-27, 98 bài): vi 91 304 → 113 805 B thô, 6 656 → 8 579 B gzip; en
  91 060 → 113 474 B thô, 6 480 → 8 300 B gzip. Phần thêm chủ yếu là data-* trên từng thẻ và khối bộ lọc. Phân trang
  để lại cho mốc thumbnail, quyết định dựa trên các số này.
- Gặp vulnClass/tag mới phải thêm một dòng vào `taxonomy.ts` (hướng dẫn trong `workflow.md`).
- 11 bài từng viết vulnClass Title Case giờ hiện chữ thường ở trang chi tiết và ảnh OG, giống các bài còn lại.
