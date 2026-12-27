import type { Locale } from './i18n/locales.ts';

/**
 * Phân loại write-up cho bộ lọc trang danh sách (ADR 0019): 12 nhóm lỗ hổng và 7 mảng mục tiêu cố định,
 * suy ra từ `vulnClasses` và `tags` bằng bảng ánh xạ viết tay trong repo (không thêm trường vào frontmatter,
 * không để agent tự chọn nhóm). Gặp vulnClass/tag mới: thêm một dòng vào bảng dưới; `pnpm test` báo đúng
 * giá trị còn thiếu.
 */

type Labels = Readonly<Record<Locale, string>>;

export const VULN_GROUPS = [
  {
    id: 'credentials-auth',
    label: { vi: 'Xác thực & thông tin đăng nhập', en: 'Credentials & auth' },
  },
  { id: 'access-control', label: { vi: 'Kiểm soát truy cập', en: 'Access control' } },
  { id: 'injection-rce', label: { vi: 'Injection & RCE', en: 'Injection & RCE' } },
  { id: 'file-handling', label: { vi: 'Đọc/ghi tệp', en: 'File read/write' } },
  { id: 'client-side', label: { vi: 'Phía client', en: 'Client-side' } },
  { id: 'exposed-services', label: { vi: 'Cấu hình dịch vụ lộ', en: 'Exposed services' } },
  { id: 'cryptography', label: { vi: 'Mật mã', en: 'Cryptography' } },
  { id: 'linux-privesc', label: { vi: 'Leo thang Linux', en: 'Linux privesc' } },
  { id: 'windows-ad', label: { vi: 'Windows & AD', en: 'Windows & AD' } },
  { id: 'container-cloud', label: { vi: 'Container & Cloud', en: 'Container & cloud' } },
  { id: 'binary-exploitation', label: { vi: 'Khai thác nhị phân', en: 'Binary exploitation' } },
  { id: 'other', label: { vi: 'Khác', en: 'Other' } },
] as const satisfies readonly { id: string; label: Labels }[];

export type VulnGroupId = (typeof VULN_GROUPS)[number]['id'];

export const DOMAINS = [
  { id: 'web', label: { vi: 'Web', en: 'Web' } },
  { id: 'linux', label: { vi: 'Linux', en: 'Linux' } },
  { id: 'windows', label: { vi: 'Windows', en: 'Windows' } },
  { id: 'container', label: { vi: 'Container', en: 'Container' } },
  { id: 'binary', label: { vi: 'Nhị phân', en: 'Binary' } },
  { id: 'crypto', label: { vi: 'Mật mã', en: 'Crypto' } },
  { id: 'other', label: { vi: 'Khác', en: 'Other' } },
] as const satisfies readonly { id: string; label: Labels }[];

export type DomainId = (typeof DOMAINS)[number]['id'];

/**
 * Đích đặc biệt cho kỹ thuật leo thang dùng chung cho cả hai hệ điều hành: bài thuộc mảng `linux` →
 * `linux-privesc`, mảng `windows` → `windows-ad` (cả hai mảng → cả hai nhóm). Không thuộc mảng nào trong hai
 * mảng đó thì KHÔNG đoán: `classifyWriteup` báo ở `privescWithoutOs`.
 */
export const PRIVESC_BY_DOMAIN = 'privesc';

type GroupTarget = VulnGroupId | typeof PRIVESC_BY_DOMAIN;

/** So khớp không phân biệt hoa thường, bỏ khoảng trắng hai đầu. */
export const normalizeKey = (value: string): string => value.trim().toLowerCase();

const GROUP_ROWS: Record<GroupTarget, readonly string[]> = {
  'credentials-auth': [
    'weak credentials',
    'password reuse',
    'hardcoded credentials',
    'hardcoded secret',
    'cleartext database credentials',
    'cleartext wireless credentials',
    'cleartext credentials in registry',
    'plaintext password storage',
    'reversible secret storage',
    'exposed credentials in version control',
    'authentication bypass',
    'missing authentication',
    'missing transport authentication',
    'keyless challenge-response',
    'insecure 2fa implementation',
    'username enumeration',
    'weak jwt secret',
    'jwt token forgery',
    'flask secret key cracking',
  ],
  'access-control': [
    'broken access control',
    'insecure direct object reference',
    'mass assignment',
    'security through obscurity',
    'disableable fraud controls',
  ],
  'injection-rce': [
    'sql injection',
    'blind sql injection',
    'command injection',
    'insecure command execution',
    'remote code execution',
    'authenticated remote code execution',
    'known vulnerability exploitation',
    'server-side template injection',
    'server-side request forgery',
    'insecure deserialization',
    'jndi injection',
    'prototype pollution',
    'supply chain backdoor',
  ],
  'file-handling': [
    'arbitrary file read',
    'local file inclusion',
    'path traversal / lfi',
    'unrestricted file upload',
    'anonymous ftp write access',
    'world-readable secret file',
  ],
  'client-side': ['stored cross-site scripting', 'missing output encoding', 'session cookie theft'],
  'exposed-services': [
    'exposed debug interface',
    'firewall misconfiguration',
    'insecure nfs export',
    'information disclosure',
    'sensitive data exposure',
    'ssl certificate information disclosure',
    'tls private key exposure',
  ],
  cryptography: [
    'weak cryptography',
    'weak cryptographic hash',
    'custom password hashing',
    'md5 hash collision',
    'non-cryptographic hash misuse',
    'insecure integrity check',
    'padding oracle attack',
    'predictable key generation',
    'predictable prng seed',
    'stream cipher key reuse',
  ],
  'linux-privesc': [
    'insecure sudo configuration',
    'suid / sudo misconfiguration',
    'suid privilege escalation',
    'linux capability privilege escalation',
    'kernel privilege escalation',
    'path hijacking',
    'executable path hijacking',
    'python path injection',
    'cronjob command injection',
    'wildcard injection',
    'race condition',
    'time-of-check to time-of-use',
  ],
  [PRIVESC_BY_DOMAIN]: [
    'insecure privileged service',
    'writable scheduled task',
    'weak service executable permissions',
  ],
  'windows-ad': [
    'as-rep roasting',
    'kerberoasting',
    'resource-based constrained delegation',
    'excessive backup privilege',
    'uac bypass',
    'dll search-order hijacking',
  ],
  'container-cloud': [
    'privileged container escape',
    'cgroup container escape',
    'container escape',
    'docker group privilege escalation',
    'insecure kubernetes rbac',
  ],
  'binary-exploitation': [
    'buffer overflow',
    'stack-based buffer overflow',
    'stack-based code execution',
    'insecure memory protection',
  ],
  other: ['can bus injection', 'insecure design', 'security patch bypass'],
};

/**
 * Tag → mảng. Bảng ĐẦY ĐỦ: `null` = tag có thật nhưng không quyết định mảng (vd. dùng chung cho nhiều hệ điều
 * hành, hoặc mơ hồ như `file-upload`). Tag chưa có dòng nào → `pnpm test` đỏ.
 */
const DOMAIN_ROWS: Record<DomainId | 'none', readonly string[]> = {
  web: [
    'web',
    'wordpress',
    'php',
    'flask',
    'nextjs',
    'nodejs',
    'api',
    'craft-cms',
    'sql-injection',
    'xss',
    'stored-xss',
    'ssti',
    'ssrf',
    'lfi',
    'idor',
    'jwt',
    'mass-assignment',
    'path-traversal',
    'robots-txt',
    'content-discovery',
    'cookie-theft',
    'session-hijacking',
    'account-takeover',
    'log-poisoning',
  ],
  linux: ['linux', 'sudo', 'suid', 'gtfobins'],
  windows: [
    'windows',
    'active-directory',
    'kerberos',
    'kerberoasting',
    'asrep-roasting',
    'ntds',
    'pass-the-hash',
    'rbcd',
    'uac-bypass',
    'dll-hijacking',
    'autologon',
  ],
  container: ['docker', 'kubernetes', 'container-escape'],
  binary: ['pwn', 'buffer-overflow', 'ret2libc', 'shellcode'],
  crypto: ['crypto', 'rsa', 'padding-oracle', 'prng', 'hash-collision', 'signature-forgery'],
  other: ['hardware', 'automotive', 'can-bus', 'car-hacking', 'atm'],
  none: [
    'authentication',
    'bcrypt',
    'brute-force',
    'command-injection',
    'cups',
    'cve',
    'cve-2019-15949',
    'cve-2025-55182',
    'deserialization',
    'enumeration',
    'esoteric-language',
    'exif',
    'file-upload',
    'ftp',
    'git-leak',
    'imagemagick',
    'information-disclosure',
    'javascript',
    'jndi',
    'kernel-exploit',
    'log4shell',
    'md5',
    'memcached',
    'mysql',
    'nagios-xi',
    'network-protocol',
    'nfs',
    'osint',
    'password-cracking',
    'patch-bypass',
    'path-injection',
    'pcap',
    'port-forwarding',
    'privesc',
    'python',
    'rabbitmq',
    'rce',
    'rdp',
    'reverse-engineering',
    'scheduled-tasks',
    'smb',
    'ssh',
    'ssl',
    'steganography',
    'token-forgery',
    'weak-service-permissions',
    'wifi-sniffing',
    'xfs',
  ],
};

/** Dựng Map từ bảng hàng; khóa trùng (ở hai nhóm) là lỗi viết bảng → ném ngay khi nạp module. */
function toMap<T>(
  rows: Record<string, readonly string[]>,
  target: (key: string) => T,
): Map<string, T> {
  const map = new Map<string, T>();
  for (const [group, values] of Object.entries(rows)) {
    for (const value of values) {
      if (map.has(value)) throw new Error(`taxonomy: "${value}" có ở hai dòng ánh xạ`);
      map.set(value, target(group));
    }
  }
  return map;
}

/** vulnClass (đã `normalizeKey`) → nhóm. Map, không dùng object: `__proto__`, `constructor` không bao giờ khớp. */
export const VULN_CLASS_GROUP: ReadonlyMap<string, GroupTarget> = toMap(
  GROUP_ROWS,
  (g) => g as GroupTarget,
);

/** tag (đã `normalizeKey`) → mảng, hoặc `null` nếu tag không quyết định mảng. */
export const TAG_DOMAIN: ReadonlyMap<string, DomainId | null> = toMap(DOMAIN_ROWS, (d) =>
  d === 'none' ? null : (d as DomainId),
);

export interface Classification {
  groups: VulnGroupId[];
  domains: DomainId[];
  /** vulnClass chưa có trong `VULN_CLASS_GROUP` (giá trị gốc). */
  unmappedVulnClasses: string[];
  /** tag chưa có trong `TAG_DOMAIN` (giá trị gốc). */
  unmappedTags: string[];
  /** vulnClass ánh xạ `privesc` nhưng bài không thuộc mảng linux lẫn windows. */
  privescWithoutOs: string[];
}

/** Nhóm và mảng của một bài, theo thứ tự khai báo ở `VULN_GROUPS`/`DOMAINS`, không trùng. */
export function classifyWriteup(data: {
  tags: readonly string[];
  vulnClasses: readonly string[];
}): Classification {
  const unmappedTags: string[] = [];
  const domainSet = new Set<DomainId>();
  for (const tag of data.tags) {
    const key = normalizeKey(tag);
    if (!TAG_DOMAIN.has(key)) unmappedTags.push(tag);
    const domain = TAG_DOMAIN.get(key);
    if (domain) domainSet.add(domain);
  }

  const unmappedVulnClasses: string[] = [];
  const privescWithoutOs: string[] = [];
  const groupSet = new Set<VulnGroupId>();
  for (const vulnClass of data.vulnClasses) {
    const target = VULN_CLASS_GROUP.get(normalizeKey(vulnClass));
    if (target === undefined) unmappedVulnClasses.push(vulnClass);
    else if (target !== PRIVESC_BY_DOMAIN) groupSet.add(target);
    else {
      if (domainSet.has('linux')) groupSet.add('linux-privesc');
      if (domainSet.has('windows')) groupSet.add('windows-ad');
      if (!domainSet.has('linux') && !domainSet.has('windows')) privescWithoutOs.push(vulnClass);
    }
  }

  return {
    groups: VULN_GROUPS.map((g) => g.id).filter((id) => groupSet.has(id)),
    domains: DOMAINS.map((d) => d.id).filter((id) => domainSet.has(id)),
    unmappedVulnClasses,
    unmappedTags,
    privescWithoutOs,
  };
}

/** Nhãn hiển thị của một nhóm/mảng theo ngôn ngữ. */
export const groupLabel = (id: VulnGroupId, locale: Locale): string =>
  VULN_GROUPS.find((g) => g.id === id)?.label[locale] ?? id;

export const domainLabel = (id: DomainId, locale: Locale): string =>
  DOMAINS.find((d) => d.id === id)?.label[locale] ?? id;
