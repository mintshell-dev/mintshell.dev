import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

import { afterEach, describe, expect, it } from 'vitest';

import { taxonomyProblems } from './dist-files';

/**
 * Mọi bài (kể cả draft, trừ fixture) phải phân loại được bằng bảng trong `packages/shared/src/taxonomy.ts`
 * (ADR 0019). Đỏ thì thêm dòng ánh xạ cho đúng giá trị được in ra; không sửa nội dung bài để né.
 */

describe('phân loại write-up (content/writeups thật)', () => {
  const problems = taxonomyProblems();

  it('mọi vulnClass có trong VULN_CLASS_GROUP', () => {
    expect(problems.vulnClasses, 'vulnClass chưa có trong VULN_CLASS_GROUP').toEqual([]);
  });

  it('mọi tag có trong TAG_DOMAIN (null nếu không quyết định mảng)', () => {
    expect(problems.tags, 'tag chưa có trong TAG_DOMAIN').toEqual([]);
  });

  it('vulnClass privesc chỉ ở bài thuộc mảng linux hoặc windows', () => {
    expect(problems.privescWithoutOs, 'bài có privesc nhưng không thuộc linux/windows').toEqual([]);
  });

  it('mọi bài có ≥1 nhóm lỗ hổng và ≥1 mảng mục tiêu', () => {
    expect(problems.noGroup, 'bài không có nhóm').toEqual([]);
    expect(problems.noDomain, 'bài không có mảng').toEqual([]);
  });
});

describe('taxonomyProblems', () => {
  const cleanups: (() => void)[] = [];
  afterEach(() => {
    while (cleanups.length) cleanups.pop()?.();
  });

  function content(posts: Record<string, string>): URL {
    const root = mkdtempSync(join(tmpdir(), 'taxonomy-'));
    cleanups.push(() => rmSync(root, { recursive: true, force: true }));
    for (const [slug, front] of Object.entries(posts)) {
      mkdirSync(join(root, slug));
      writeFileSync(join(root, slug, 'vi.mdx'), `---\ntitle: 'x'\n${front}\n---\n\nnội dung\n`);
    }
    return pathToFileURL(`${root}/`);
  }

  it('bài hợp lệ → không báo gì', () => {
    const dir = content({
      ok: "tags:\n  - 'web'\nvulnClasses:\n  - 'sql injection'\ndraft: false",
    });
    expect(taxonomyProblems(dir)).toEqual({
      vulnClasses: [],
      tags: [],
      privescWithoutOs: [],
      noGroup: [],
      noDomain: [],
    });
  });

  it('vulnClass và tag lạ → in đúng bài và giá trị, kể cả bài draft', () => {
    const dir = content({
      nhap: "tags:\n  - 'web'\n  - 'tag-moi'\nvulnClasses:\n  - 'lỗi mới'\ndraft: true",
    });
    const p = taxonomyProblems(dir);
    expect(p.vulnClasses).toEqual(['nhap/vi: lỗi mới']);
    expect(p.tags).toEqual(['nhap/vi: tag-moi']);
    expect(p.noGroup).toEqual(['nhap/vi']);
  });

  it('chỉ có tag null → không có mảng', () => {
    const dir = content({
      b: "tags:\n  - 'smb'\nvulnClasses:\n  - 'weak credentials'\ndraft: false",
    });
    expect(taxonomyProblems(dir).noDomain).toEqual(['b/vi']);
  });

  it('privesc ở bài không thuộc linux/windows → báo, không đoán nhóm', () => {
    const dir = content({
      c: "tags:\n  - 'web'\nvulnClasses:\n  - 'writable scheduled task'\ndraft: false",
    });
    const p = taxonomyProblems(dir);
    expect(p.privescWithoutOs).toEqual(['c/vi: writable scheduled task']);
    expect(p.noGroup).toEqual(['c/vi']);
  });

  it('fixture bị bỏ qua', () => {
    const dir = content({
      mau: "tags:\n  - 'sample'\nvulnClasses:\n  - 'sample'\ndraft: false\nfixture: true",
    });
    expect(taxonomyProblems(dir).vulnClasses).toEqual([]);
  });
});
