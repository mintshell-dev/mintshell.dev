import { describe, expect, it } from 'vitest';

import {
  classifyWriteup,
  DOMAINS,
  domainLabel,
  groupLabel,
  normalizeKey,
  PRIVESC_BY_DOMAIN,
  TAG_DOMAIN,
  VULN_CLASS_GROUP,
  VULN_GROUPS,
} from './taxonomy.ts';

describe('danh mục nhóm và mảng', () => {
  it('12 nhóm lỗ hổng đúng id và thứ tự đã chốt (ADR 0019)', () => {
    expect(VULN_GROUPS.map((g) => g.id)).toEqual([
      'credentials-auth',
      'access-control',
      'injection-rce',
      'file-handling',
      'client-side',
      'exposed-services',
      'cryptography',
      'linux-privesc',
      'windows-ad',
      'container-cloud',
      'binary-exploitation',
      'other',
    ]);
  });

  it('7 mảng mục tiêu đúng id', () => {
    expect(DOMAINS.map((d) => d.id)).toEqual([
      'web',
      'linux',
      'windows',
      'container',
      'binary',
      'crypto',
      'other',
    ]);
  });

  it('nhãn vi/en đều có, không rỗng', () => {
    for (const item of [...VULN_GROUPS, ...DOMAINS]) {
      expect(item.label.vi.trim(), item.id).not.toBe('');
      expect(item.label.en.trim(), item.id).not.toBe('');
    }
    expect(groupLabel('file-handling', 'vi')).toBe('Đọc/ghi tệp');
    expect(domainLabel('binary', 'en')).toBe('Binary');
  });

  it('id chỉ gồm [a-z0-9-] (đi thẳng vào data-* và query URL)', () => {
    for (const { id } of [...VULN_GROUPS, ...DOMAINS])
      expect(id).toMatch(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
  });
});

describe('bảng ánh xạ', () => {
  const groupIds = new Set<string>([...VULN_GROUPS.map((g) => g.id), PRIVESC_BY_DOMAIN]);
  const domainIds = new Set<string>(DOMAINS.map((d) => d.id));

  it('khóa vulnClass đã chuẩn hóa, đích hợp lệ', () => {
    expect(VULN_CLASS_GROUP.size).toBeGreaterThan(0);
    for (const [key, group] of VULN_CLASS_GROUP) {
      expect(normalizeKey(key), key).toBe(key);
      expect(groupIds.has(group), `${key} → ${group}`).toBe(true);
    }
  });

  it('khóa tag kebab-case, đích hợp lệ hoặc null', () => {
    for (const [key, domain] of TAG_DOMAIN) {
      expect(key).toMatch(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
      if (domain !== null) expect(domainIds.has(domain), `${key} → ${domain}`).toBe(true);
    }
  });

  it('các tag mảng đã chốt trong yêu cầu', () => {
    expect(TAG_DOMAIN.get('active-directory')).toBe('windows');
    for (const t of ['docker', 'kubernetes', 'container-escape'])
      expect(TAG_DOMAIN.get(t)).toBe('container');
    for (const t of ['pwn', 'buffer-overflow', 'ret2libc', 'shellcode'])
      expect(TAG_DOMAIN.get(t)).toBe('binary');
  });

  it.each(['__proto__', 'constructor', 'toString', 'hasOwnProperty', ''])(
    '%j không khớp dòng nào',
    (key) => {
      expect(VULN_CLASS_GROUP.has(key)).toBe(false);
      expect(TAG_DOMAIN.has(key)).toBe(false);
    },
  );
});

describe('classifyWriteup', () => {
  it('so khớp không phân biệt hoa thường, có trim', () => {
    const c = classifyWriteup({ tags: [' Web '], vulnClasses: ['  SQL Injection ', 'XSS?'] });
    expect(c.groups).toEqual(['injection-rce']);
    expect(c.domains).toEqual(['web']);
    expect(c.unmappedVulnClasses).toEqual(['XSS?']);
  });

  it('nhóm/mảng theo thứ tự khai báo, không trùng; tag null không thêm mảng', () => {
    const c = classifyWriteup({
      tags: ['linux', 'smb', 'web', 'php', 'linux'],
      vulnClasses: ['insecure sudo configuration', 'weak credentials', 'password reuse'],
    });
    expect(c.groups).toEqual(['credentials-auth', 'linux-privesc']);
    expect(c.domains).toEqual(['web', 'linux']);
    expect(c.unmappedTags).toEqual([]);
  });

  it('tag chưa có trong bảng → unmappedTags (giá trị gốc)', () => {
    expect(classifyWriteup({ tags: ['web', 'Brand-New'], vulnClasses: [] }).unmappedTags).toEqual([
      'Brand-New',
    ]);
  });

  describe('đích privesc theo mảng', () => {
    const vulnClasses = ['writable scheduled task'];
    it('linux → linux-privesc', () => {
      expect(classifyWriteup({ tags: ['linux'], vulnClasses }).groups).toEqual(['linux-privesc']);
    });
    it('windows (kể cả chỉ có active-directory) → windows-ad', () => {
      expect(classifyWriteup({ tags: ['active-directory'], vulnClasses }).groups).toEqual([
        'windows-ad',
      ]);
    });
    it('cả hai → cả hai nhóm', () => {
      expect(classifyWriteup({ tags: ['windows', 'sudo'], vulnClasses }).groups).toEqual([
        'linux-privesc',
        'windows-ad',
      ]);
    });
    it('không có OS → không đoán, báo privescWithoutOs', () => {
      const c = classifyWriteup({ tags: ['web', 'smb'], vulnClasses });
      expect(c.groups).toEqual([]);
      expect(c.privescWithoutOs).toEqual(['writable scheduled task']);
    });
  });
});
