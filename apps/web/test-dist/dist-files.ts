import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { relative } from 'node:path';
import { fileURLToPath } from 'node:url';

import { classifyWriteup } from '@mintshell/shared';

export const DIST = new URL('../dist/', import.meta.url);

export const SITE = 'https://mintshell.dev';

export interface DistFile {
  /** Đường dẫn tương đối trong dist, dùng `/` (vd. `en/writeups.html`). */
  path: string;
  content: string;
}

/** Mọi file trong dist có đuôi `ext`, sắp theo đường dẫn. */
export function distFiles(ext: string): DistFile[] {
  const root = fileURLToPath(DIST);
  return readdirSync(root, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith(ext))
    .map((entry) => {
      const full = `${entry.parentPath}/${entry.name}`;
      return { path: relative(root, full), content: readFileSync(full, 'utf8') };
    })
    .sort((a, b) => a.path.localeCompare(b.path));
}

export function readDist(path: string): string {
  return readFileSync(new URL(path, DIST), 'utf8');
}

/** Thẻ mở khớp `tag`, kèm chuỗi thuộc tính. */
export function tags(html: string, tag: string): string[] {
  return [...html.matchAll(new RegExp(`<${tag}\\b[^>]*>`, 'gi'))].map((m) => m[0]);
}

/** Giá trị thuộc tính `name` trong một thẻ mở. */
export function attr(tag: string, name: string): string | undefined {
  return new RegExp(`\\s${name}="([^"]*)"`, 'i').exec(tag)?.[1];
}

/** Nội dung chữ của phần tử đầu tiên khớp `tag` (bỏ thẻ con). */
export function textOf(html: string, tag: string): string {
  const match = new RegExp(`<${tag}\\b[^>]*>([\\s\\S]*?)</${tag}>`, 'i').exec(html);
  if (!match?.[1]) throw new Error(`Không tìm thấy <${tag}>`);
  return match[1].replace(/<[^>]+>/g, '');
}

export const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

/** Chunk metadata không được có trong PNG xuất ra (C2PA, văn bản, EXIF, thời điểm tạo). */
export const PNG_METADATA_CHUNKS = ['caBX', 'tEXt', 'iTXt', 'zTXt', 'eXIf', 'tIME'];

/** Danh sách loại chunk của một file PNG. */
export function pngChunks(buf: Buffer): string[] {
  const types: string[] = [];
  for (let i = PNG_SIGNATURE.length; i + 8 <= buf.length;) {
    const length = buf.readUInt32BE(i);
    types.push(buf.toString('latin1', i + 4, i + 8));
    i += 12 + length;
  }
  return types;
}

/** Kích thước PNG đọc từ IHDR (chunk đầu tiên, ngay sau chữ ký). */
export function pngSize(buf: Buffer): { width: number; height: number } {
  return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
}

export const isNotFound = (path: string): boolean => /(^|\/)404\.html$/.test(path);

/** URL công khai của một file HTML trong dist: `index.html` → `/`, `en.html` → `/en`, `a/b.html` → `/a/b`. */
export function pageUrl(path: string): string {
  if (path === 'index.html') return `${SITE}/`;
  return `${SITE}/${path.replace(/\.html$/, '')}`;
}

/** URL tuyệt đối, đúng domain, không `.html`, không `/` cuối (trừ gốc) (ADR 0007). */
export function isCleanUrl(url: string | undefined): boolean {
  if (url === `${SITE}/`) return true;
  return !!url?.startsWith(`${SITE}/`) && !/\.html$/.test(url) && !/\/$/.test(url);
}

/** Trang có `<meta name="robots" content="noindex">` (404, bản dịch pending, fixture). */
export const isNoindex = (content: string): boolean =>
  tags(content, 'meta').some(
    (m) => attr(m, 'name') === 'robots' && /\bnoindex\b/.test(attr(m, 'content') ?? ''),
  );

const CONTENT = new URL('../../../content/writeups/', import.meta.url);

/**
 * Thư mục write-up thật: bỏ thư mục bắt đầu bằng `_` (vd. `_import/` của `pnpm notion:pull`, ADR 0013)
 * và `.` (thư mục tạm/ẩn), nhất quán với collection Astro (glob không tự bỏ qua thư mục `_`,
 * `content.config.ts` loại trừ tường minh).
 */
export const isWriteupDir = (name: string): boolean =>
  !name.startsWith('_') && !name.startsWith('.');

/** Tên thư mục write-up thật trong `dir`, sắp xếp. */
export function writeupDirs(dir: URL = CONTENT): string[] {
  return readdirSync(dir, { withFileTypes: true })
    .filter((d) => d.isDirectory() && isWriteupDir(d.name))
    .map((d) => d.name)
    .sort();
}

/** Bài `name` có bản `locale` (bài chỉ có một ngôn ngữ là hợp lệ, ADR 0015). */
export const hasLocale = (name: string, locale: 'vi' | 'en', dir: URL = CONTENT): boolean =>
  existsSync(new URL(`${name}/${locale}.mdx`, dir));

/** Frontmatter thô (giữa hai dòng `---`) của `<name>/<locale>.mdx`. */
export function frontOf(name: string, locale: 'vi' | 'en', dir: URL = CONTENT): string {
  const source = readFileSync(new URL(`${name}/${locale}.mdx`, dir), 'utf8');
  return /^---\n([\s\S]*?)\n---/.exec(source)?.[1] ?? '';
}

/**
 * Slug write-up công khai của một ngôn ngữ, tính độc lập từ frontmatter nguồn (không dùng lại
 * code của site): bỏ bài không có bản ngôn ngữ đó, `draft: true`, `fixture: true` và `translation: pending`
 * (cả vi lẫn en: mỗi trang chỉ liệt kê bài có bản ngôn ngữ đó thật).
 * `dir` chỉ để test; mặc định là `content/writeups/`.
 */
export function publicSlugs(locale: 'vi' | 'en', dir: URL = CONTENT): string[] {
  return writeupDirs(dir).filter((name) => {
    if (!hasLocale(name, locale, dir)) return false;
    const front = frontOf(name, locale, dir);
    const flag = (line: string) => new RegExp(`^${line}\\s*$`, 'm').test(front);
    if (flag('draft: true') || flag('fixture: true')) return false;
    return !flag('translation: pending');
  });
}

/** Giá trị thô một khóa frontmatter (một dòng `key: value`) của `<slug>/<locale>.mdx`, đọc thẳng từ nguồn. */
export function frontmatterValue(
  slug: string,
  locale: 'vi' | 'en',
  key: string,
  dir: URL = CONTENT,
): string | undefined {
  const source = readFileSync(new URL(`${slug}/${locale}.mdx`, dir), 'utf8');
  const front = /^---\n([\s\S]*?)\n---/.exec(source)?.[1] ?? '';
  return new RegExp(`^${key}:\\s*(.+?)\\s*$`, 'm').exec(front)?.[1];
}

/**
 * Danh sách YAML một khóa frontmatter, đọc thẳng từ nguồn: dạng `key: [a, b]` hoặc khối `- a` thụt lề.
 * Chỉ đủ cho tag (chuỗi không dấu phẩy); bỏ ngoặc kép/đơn bao quanh.
 */
export function frontmatterList(
  slug: string,
  locale: 'vi' | 'en',
  key: string,
  dir: URL = CONTENT,
): string[] {
  const source = readFileSync(new URL(`${slug}/${locale}.mdx`, dir), 'utf8');
  const front = /^---\n([\s\S]*?)\n---/.exec(source)?.[1] ?? '';
  const unquote = (s: string) => s.trim().replace(/^(['"])(.*)\1$/, '$2');
  const inline = new RegExp(`^${key}:\\s*\\[(.*)\\]\\s*$`, 'm').exec(front);
  if (inline) return (inline[1] ?? '').split(',').map(unquote).filter(Boolean);
  const block = new RegExp(`^${key}:\\s*\\n((?:\\s+-.*\\n?)+)`, 'm').exec(front);
  return (block?.[1] ?? '')
    .split('\n')
    .map((l) => l.replace(/^\s+-\s*/, ''))
    .map(unquote)
    .filter(Boolean);
}

/**
 * Slug mà frontmatter của `<slug>/<locale>.mdx` có đúng dòng `line` (vd. `translation: pending`); bài không có
 * bản `locale` bị bỏ qua.
 */
export function slugsWithFlag(locale: 'vi' | 'en', line: string, dir: URL = CONTENT): string[] {
  return writeupDirs(dir).filter(
    (name) =>
      hasLocale(name, locale, dir) &&
      frontOf(name, locale, dir)
        .split('\n')
        .some((l) => l.trim() === line),
  );
}

/**
 * Trường frontmatter phải giống nhau giữa `vi.mdx` và `en.mdx` của cùng một bài (hai dòng Notion soạn riêng
 * dễ lệch). Được khác: `title`, `description`, `draft`, `translation`, `readingTime`.
 */
export const PAIR_SCALAR_KEYS = [
  'date',
  'updated',
  'platform',
  'room',
  'roomUrl',
  'difficulty',
  'retired',
  'fixture',
] as const;
export const PAIR_LIST_KEYS = ['tags', 'vulnClasses'] as const;

/** Slug có đủ cả `vi.mdx` lẫn `en.mdx`. */
export function pairedSlugs(dir: URL = CONTENT): string[] {
  return writeupDirs(dir).filter(
    (name) => hasLocale(name, 'vi', dir) && hasLocale(name, 'en', dir),
  );
}

/** Các trường lệch giữa hai bản của `slug` (rỗng = khớp). So sau khi bỏ dấu nháy bao quanh. */
export function pairMismatches(slug: string, dir: URL = CONTENT): string[] {
  const unquote = (s: string | undefined) => s?.trim().replace(/^(['"])(.*)\1$/, '$2');
  const scalar = PAIR_SCALAR_KEYS.filter(
    (key) =>
      unquote(frontmatterValue(slug, 'vi', key, dir)) !==
      unquote(frontmatterValue(slug, 'en', key, dir)),
  );
  const lists = PAIR_LIST_KEYS.filter(
    (key) =>
      JSON.stringify(frontmatterList(slug, 'vi', key, dir)) !==
      JSON.stringify(frontmatterList(slug, 'en', key, dir)),
  );
  return [...scalar, ...lists];
}

/** Mọi bản ngôn ngữ có thật trong `dir`: `{ slug, locale }`, sắp theo slug rồi vi trước en. */
export function writeupSources(dir: URL = CONTENT): { slug: string; locale: 'vi' | 'en' }[] {
  return writeupDirs(dir).flatMap((slug) =>
    (['vi', 'en'] as const)
      .filter((l) => hasLocale(slug, l, dir))
      .map((locale) => ({ slug, locale })),
  );
}

/** Tag hợp lệ: kebab-case chữ thường ASCII (cùng dạng với slug). */
export const TAG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/**
 * Lỗi định dạng `tags`/`vulnClasses` của một bản (rỗng = đạt): phải là danh sách khối (`- a`, không `key: [a, b]`),
 * tag kebab-case chữ thường, vulnClass chữ thường đã trim. Giữ cho bảng phân loại (ADR 0019) so khớp được.
 */
export function frontmatterFormatProblems(
  slug: string,
  locale: 'vi' | 'en',
  dir: URL = CONTENT,
): string[] {
  const front = frontOf(slug, locale, dir);
  const problems: string[] = [];
  for (const key of PAIR_LIST_KEYS) {
    if (!new RegExp(`^${key}:\\s*\\n\\s+-`, 'm').test(front))
      problems.push(`${key}: không phải danh sách khối`);
  }
  for (const tag of frontmatterList(slug, locale, 'tags', dir)) {
    if (!TAG_RE.test(tag))
      problems.push(`tag không phải kebab-case chữ thường: ${JSON.stringify(tag)}`);
  }
  for (const v of frontmatterList(slug, locale, 'vulnClasses', dir)) {
    if (v !== v.trim().toLowerCase())
      problems.push(`vulnClass không phải chữ thường: ${JSON.stringify(v)}`);
  }
  return problems;
}

export interface TaxonomyProblems {
  /** `slug/locale: giá trị` cho vulnClass chưa có trong `VULN_CLASS_GROUP`. */
  vulnClasses: string[];
  /** `slug/locale: giá trị` cho tag chưa có trong `TAG_DOMAIN`. */
  tags: string[];
  /** `slug/locale: giá trị` cho vulnClass `privesc` ở bài không thuộc mảng linux lẫn windows. */
  privescWithoutOs: string[];
  /** `slug/locale` không có nhóm lỗ hổng nào. */
  noGroup: string[];
  /** `slug/locale` không có mảng mục tiêu nào. */
  noDomain: string[];
}

/**
 * Bài nào chưa phân loại được bằng bảng trong `packages/shared/src/taxonomy.ts` (ADR 0019). Duyệt mọi bản
 * vi/en kể cả draft, bỏ `fixture: true` (dữ liệu mẫu của khung, không lên danh sách).
 */
export function taxonomyProblems(dir: URL = CONTENT): TaxonomyProblems {
  const out: TaxonomyProblems = {
    vulnClasses: [],
    tags: [],
    privescWithoutOs: [],
    noGroup: [],
    noDomain: [],
  };
  for (const { slug, locale } of writeupSources(dir)) {
    if (frontmatterValue(slug, locale, 'fixture', dir) === 'true') continue;
    const id = `${slug}/${locale}`;
    const c = classifyWriteup({
      tags: frontmatterList(slug, locale, 'tags', dir),
      vulnClasses: frontmatterList(slug, locale, 'vulnClasses', dir),
    });
    out.vulnClasses.push(...c.unmappedVulnClasses.map((v) => `${id}: ${v}`));
    out.tags.push(...c.unmappedTags.map((v) => `${id}: ${v}`));
    out.privescWithoutOs.push(...c.privescWithoutOs.map((v) => `${id}: ${v}`));
    if (!c.groups.length) out.noGroup.push(id);
    if (!c.domains.length) out.noDomain.push(id);
  }
  return out;
}

/** Nguồn chung với bản quét của `pnpm notion:pull` (`packages/shared/src/redaction.ts`). */
export { isRedactedFlag } from '@mintshell/shared';
