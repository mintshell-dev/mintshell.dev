import { existsSync, readFileSync } from 'node:fs';

import { classifyWriteup, DOMAINS, VULN_GROUPS } from '@mintshell/shared';
import { describe, expect, it } from 'vitest';

import {
  attr,
  DIST,
  frontmatterList,
  frontmatterValue,
  publicSlugs,
  readDist,
  tags,
} from './dist-files';

/**
 * Bộ lọc trang danh sách (ADR 0019): thẻ bài mang data-* đúng phân loại (tính lại độc lập từ frontmatter
 * nguồn + bảng trong `packages/shared`), điều khiển ẩn khi không có JS, script là file ngoài.
 */

const ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const GROUP_IDS = new Set<string>(VULN_GROUPS.map((g) => g.id));
const DOMAIN_IDS = new Set<string>(DOMAINS.map((d) => d.id));
const unquote = (s: string | undefined) => s?.trim().replace(/^(['"])(.*)\1$/, '$2');

describe.each([
  ['writeups.html', 'vi'],
  ['en/writeups.html', 'en'],
] as const)('trang %s', (path, locale) => {
  const page = readDist(path);
  const items = tags(page, 'li').filter((li) => attr(li, 'data-slug') !== undefined);
  const slugs = publicSlugs(locale);

  it('mọi bài được liệt kê đều có data-slug (đúng tập publicSlugs)', () => {
    expect(items.length).toBeGreaterThan(0);
    expect(items.map((li) => attr(li, 'data-slug')).sort()).toEqual([...slugs].sort());
  });

  it('data-groups/domains/difficulty/platform khớp phân loại tính từ frontmatter', () => {
    for (const li of items) {
      const slug = attr(li, 'data-slug') ?? '';
      const c = classifyWriteup({
        tags: frontmatterList(slug, locale, 'tags'),
        vulnClasses: frontmatterList(slug, locale, 'vulnClasses'),
      });
      const groups = (attr(li, 'data-groups') ?? '').split(' ').filter(Boolean);
      const domains = (attr(li, 'data-domains') ?? '').split(' ').filter(Boolean);
      expect(groups.length, `${slug}: data-groups rỗng`).toBeGreaterThan(0);
      expect(domains.length, `${slug}: data-domains rỗng`).toBeGreaterThan(0);
      expect(groups, slug).toEqual(c.groups);
      expect(domains, slug).toEqual(c.domains);
      for (const g of groups) expect(GROUP_IDS.has(g), `${slug}: nhóm lạ ${g}`).toBe(true);
      for (const d of domains) expect(DOMAIN_IDS.has(d), `${slug}: mảng lạ ${d}`).toBe(true);
      expect(attr(li, 'data-difficulty'), slug).toBe(
        unquote(frontmatterValue(slug, locale, 'difficulty')),
      );
      expect(attr(li, 'data-platform'), slug).toBe(
        unquote(frontmatterValue(slug, locale, 'platform')),
      );
      for (const name of ['data-slug', 'data-difficulty', 'data-platform']) {
        expect(attr(li, name), `${slug}: ${name}`).toMatch(ID);
      }
    }
  });

  it('không có JS: khối bộ lọc mang sẵn hidden (danh sách vẫn đủ, không có điều khiển hỏng)', () => {
    const roots = tags(page, 'section').filter((s) => /\sdata-writeup-filter[\s>=]/.test(s));
    expect(roots).toHaveLength(1);
    expect(roots[0]).toMatch(/\shidden[\s>=]/);
  });

  it('mỗi trục là fieldset có legend; checkbox nằm trong label; có vùng aria-live', () => {
    const fieldsets = [...page.matchAll(/<fieldset\b[^>]*>([\s\S]*?)<\/fieldset>/g)];
    expect(fieldsets.length).toBeGreaterThanOrEqual(3);
    for (const [, inner] of fieldsets) expect(inner).toMatch(/^\s*<legend\b[^>]*>[^<]+<\/legend>/);
    const axes = fieldsets.map((f) => attr(tags(f[0], 'fieldset')[0] ?? '', 'data-axis'));
    expect(axes.slice(0, 3)).toEqual(['group', 'domain', 'difficulty']);

    const checkboxes = tags(page, 'input').filter((i) => attr(i, 'type') === 'checkbox');
    const labelled = [...page.matchAll(/<label\b[^>]*>([\s\S]*?)<\/label>/g)].flatMap(([, inner]) =>
      tags(inner ?? '', 'input'),
    );
    expect(checkboxes.length).toBeGreaterThan(0);
    expect(labelled).toEqual(checkboxes);
    for (const input of checkboxes) expect(attr(input, 'value')).toMatch(ID);

    const live = tags(page, 'p').filter((p) => attr(p, 'aria-live') === 'polite');
    expect(live).toHaveLength(1);
  });

  it('trục nền tảng có mặt khi và chỉ khi ≥2 nền tảng (mỗi nền tảng ≥1 bài)', () => {
    const platforms = new Set(slugs.map((s) => unquote(frontmatterValue(s, locale, 'platform'))));
    expect(/<fieldset\b[^>]*data-axis="platform"/.test(page)).toBe(platforms.size >= 2);
  });

  it('script lọc là file ngoài cùng origin, có trong dist', () => {
    const scripts = tags(page, 'script');
    for (const s of scripts) expect(attr(s, 'src'), s).toMatch(/^\/(?![/\\])/);
    const filter = scripts
      .map((s) => attr(s, 'src') ?? '')
      .filter((src) => /^\/_astro\/WriteupFilter\b[^/]*\.js$/.test(src));
    expect(filter).toHaveLength(1);
    const file = new URL(`.${filter[0]}`, DIST);
    expect(existsSync(file)).toBe(true);
    // Script chỉ được đổi hidden/checked/textContent/open/data-zero (ADR 0019): không sink HTML/URL/code.
    expect(readFileSync(file, 'utf8')).not.toMatch(
      /innerHTML|outerHTML|insertAdjacentHTML|document\.write|srcdoc|\beval\(|\bFunction\(|setAttribute\(|location(?:\.href)?\s*=(?!=)|location\.(?:assign|replace)\(|\.(?:src|href)\s*=(?!=)/,
    );
  });
});

describe('trang chủ', () => {
  it('không có bộ lọc', () => {
    const home = readDist('index.html');
    expect(home).not.toMatch(/data-writeup-filter/);
  });
});
