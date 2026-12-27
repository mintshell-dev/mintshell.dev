import { describe, expect, it } from 'vitest';

import {
  type AxisValues,
  emptyState,
  facetCounts,
  isActive,
  matches,
  parseState,
  serializeState,
} from './writeup-filter';

const allowed: AxisValues = {
  group: ['credentials-auth', 'injection-rce', 'file-handling'],
  domain: ['web', 'linux', 'windows'],
  difficulty: ['easy', 'medium'],
  platform: ['tryhackme', 'hackthebox'],
};

const state = (over: Partial<AxisValues>): AxisValues => ({ ...emptyState(), ...over });

const item = (over: Partial<AxisValues>): AxisValues => ({
  group: [],
  domain: [],
  difficulty: ['medium'],
  platform: ['tryhackme'],
  ...over,
});

describe('parseState', () => {
  it('URL không tham số → không lọc', () => {
    expect(parseState('', allowed)).toEqual(emptyState());
    expect(isActive(parseState('?', allowed))).toBe(false);
  });

  it('danh sách phẩy và tham số lặp; thứ tự theo allowlist, không trùng', () => {
    expect(
      parseState('?group=file-handling,credentials-auth&group=file-handling&domain=web', allowed),
    ).toEqual(state({ group: ['credentials-auth', 'file-handling'], domain: ['web'] }));
  });

  it.each([
    '?group=__proto__',
    '?group=constructor',
    '?group=%3Cscript%3Ealert(1)%3C%2Fscript%3E',
    '?group=<img src=x onerror=alert(1)>',
    '?domain=WEB',
    '?difficulty=hard',
    '?platform=other',
    '?unknown=web',
    '?group=web',
    '?group= injection-rce',
  ])('bỏ giá trị ngoài allowlist: %s', (search) => {
    expect(parseState(search, allowed)).toEqual(emptyState());
  });

  it('giữ phần hợp lệ khi lẫn rác', () => {
    expect(parseState('?difficulty=easy,%22%3E,insane', allowed)).toEqual(
      state({ difficulty: ['easy'] }),
    );
  });
});

describe('serializeState', () => {
  it('không lọc → chuỗi rỗng', () => {
    expect(serializeState(emptyState())).toBe('');
  });

  it('thứ tự trục cố định, bỏ trục rỗng', () => {
    expect(
      serializeState(
        state({ platform: ['hackthebox'], group: ['injection-rce', 'file-handling'] }),
      ),
    ).toBe('?group=injection-rce,file-handling&platform=hackthebox');
  });

  it('khứ hồi parse → serialize → parse', () => {
    const s = state({
      group: ['credentials-auth'],
      domain: ['web', 'linux'],
      difficulty: ['easy'],
    });
    expect(parseState(serializeState(s), allowed)).toEqual(s);
  });
});

describe('matches', () => {
  const web = item({ group: ['injection-rce'], domain: ['web', 'linux'] });

  it('không lọc → mọi bài khớp', () => {
    expect(matches(web, emptyState())).toBe(true);
  });

  it('OR trong một trục', () => {
    expect(matches(web, state({ group: ['file-handling', 'injection-rce'] }))).toBe(true);
    expect(matches(web, state({ group: ['file-handling'] }))).toBe(false);
  });

  it('AND giữa các trục', () => {
    expect(matches(web, state({ group: ['injection-rce'], difficulty: ['medium'] }))).toBe(true);
    expect(matches(web, state({ group: ['injection-rce'], difficulty: ['easy'] }))).toBe(false);
    expect(matches(web, state({ domain: ['windows'], group: ['injection-rce'] }))).toBe(false);
  });
});

describe('facetCounts', () => {
  const items = [
    item({ group: ['injection-rce', 'file-handling'], domain: ['web'] }),
    item({ group: ['injection-rce'], domain: ['linux'], difficulty: ['easy'] }),
    item({ group: ['credentials-auth'], domain: ['windows'], platform: ['hackthebox'] }),
  ];

  it('không lọc → số bài theo từng giá trị', () => {
    const c = facetCounts(items, emptyState());
    expect(Object.fromEntries(c.group)).toEqual({
      'injection-rce': 2,
      'file-handling': 1,
      'credentials-auth': 1,
    });
    expect(Object.fromEntries(c.difficulty)).toEqual({ medium: 2, easy: 1 });
  });

  it('một trục đếm theo lựa chọn của các trục KHÁC, không theo chính nó', () => {
    const c = facetCounts(items, state({ group: ['injection-rce'] }));
    // trục group bỏ qua lựa chọn của chính nó: vẫn thấy mọi nhóm
    expect(c.group.get('credentials-auth')).toBe(1);
    // trục domain chỉ đếm trong bài injection-rce
    expect(Object.fromEntries(c.domain)).toEqual({ web: 1, linux: 1 });
    expect(c.platform.get('hackthebox')).toBeUndefined();
  });
});
