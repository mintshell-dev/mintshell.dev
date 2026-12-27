import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

import { afterEach, describe, expect, it } from 'vitest';

import { frontmatterFormatProblems, writeupSources } from './dist-files';

/**
 * Định dạng `tags`/`vulnClasses` thống nhất để bảng phân loại (ADR 0019) so khớp được. Đọc thẳng nguồn,
 * chạy trong `pnpm test`; áp cho mọi bài, cả draft và fixture. Bài kéo từ Notion còn Title Case thì đỏ ở đây.
 */

describe('frontmatter tags/vulnClasses đúng định dạng (content/writeups thật)', () => {
  it.each(writeupSources().map(({ slug, locale }) => `${slug}/${locale}`))('%s', (id) => {
    const [slug, locale] = id.split('/') as [string, 'vi' | 'en'];
    expect(frontmatterFormatProblems(slug, locale)).toEqual([]);
  });
});

describe('frontmatterFormatProblems', () => {
  const cleanups: (() => void)[] = [];
  afterEach(() => {
    while (cleanups.length) cleanups.pop()?.();
  });

  function fixture(front: string): URL {
    const root = mkdtempSync(join(tmpdir(), 'front-'));
    cleanups.push(() => rmSync(root, { recursive: true, force: true }));
    mkdirSync(join(root, 'bai'));
    writeFileSync(
      join(root, 'bai', 'vi.mdx'),
      `---\ntitle: 'x'\n${front}\ndraft: false\n---\n\nnội dung\n`,
    );
    return pathToFileURL(`${root}/`);
  }

  it('danh sách khối, tag kebab-case, vulnClass chữ thường → đạt', () => {
    const dir = fixture(
      "tags:\n  - 'web'\n  - sql-injection\nvulnClasses:\n  - 'path traversal / lfi'",
    );
    expect(frontmatterFormatProblems('bai', 'vi', dir)).toEqual([]);
  });

  it('dạng flow → báo cả hai khóa', () => {
    const dir = fixture('tags: [web, sqli]\nvulnClasses: [sql injection]');
    expect(frontmatterFormatProblems('bai', 'vi', dir)).toEqual([
      'tags: không phải danh sách khối',
      'vulnClasses: không phải danh sách khối',
    ]);
  });

  it('flow xuống dòng (prettier gói dòng) vẫn bị báo', () => {
    const dir = fixture("tags:\n  - 'web'\nvulnClasses:\n  [SQL Injection, XSS]");
    expect(frontmatterFormatProblems('bai', 'vi', dir)).toContain(
      'vulnClasses: không phải danh sách khối',
    );
  });

  it('tag có khoảng trắng, chữ hoa, dấu chấm; vulnClass Title Case → báo từng giá trị', () => {
    const dir = fixture(
      "tags:\n  - 'log poisoning'\n  - 'Docker'\n  - 'robots.txt'\nvulnClasses:\n  - 'SQL Injection'",
    );
    expect(frontmatterFormatProblems('bai', 'vi', dir)).toEqual([
      'tag không phải kebab-case chữ thường: "log poisoning"',
      'tag không phải kebab-case chữ thường: "Docker"',
      'tag không phải kebab-case chữ thường: "robots.txt"',
      'vulnClass không phải chữ thường: "SQL Injection"',
    ]);
  });
});
