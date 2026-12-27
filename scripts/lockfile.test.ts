import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

import { emnapiProblems } from './lockfile.ts';

describe('pnpm-lock.yaml thật', () => {
  it('cặp @emnapi/core và @emnapi/runtime cùng bản, không prerelease (ADR 0018, mục Cập nhật)', () => {
    const lock = readFileSync(new URL('../pnpm-lock.yaml', import.meta.url), 'utf8');
    expect(lock).toMatch(/\nsnapshots:\n/);
    expect(emnapiProblems(lock)).toEqual([]);
  });
});

describe('emnapiProblems', () => {
  const lock = (body: string) =>
    [
      "lockfileVersion: '9.0'",
      'packages:',
      '',
      '  pnpm@12.10.1:',
      '    resolution: {integrity: sha512-p}',
      '',
      '---',
      "lockfileVersion: '9.0'",
      'overrides:',
      "  '@emnapi/runtime@2.0.0-beta.2': 1.11.3",
      'packages:',
      '',
      "  '@emnapi/runtime@1.11.3':",
      '    resolution: {integrity: sha512-x}',
      '',
      'snapshots:',
      '',
      body,
      '',
    ].join('\n');

  it('cặp khớp; khóa override nhắc tới beta không bị tính (cả khi override nằm sau packages: của tài liệu đầu)', () => {
    const body = [
      "  '@napi-rs/wasm-runtime@1.2.4(@emnapi/core@1.11.3)(@emnapi/runtime@1.11.3)':",
      '    dependencies:',
      "      '@emnapi/core': 1.11.3",
    ].join('\n');
    expect(emnapiProblems(lock(body))).toEqual([]);
  });

  it('lệch cặp (đúng ca của lockfile sau 3aa219a) → báo cả lệch lẫn prerelease', () => {
    const body = [
      "  '@astrojs/astro2tsx@0.1.2(@emnapi/runtime@2.0.0-beta.2)':",
      '    dependencies:',
      "      '@napi-rs/wasm-runtime': 1.2.4(@emnapi/core@1.11.3)(@emnapi/runtime@2.0.0-beta.2)",
      '',
      "  '@napi-rs/wasm-runtime@1.2.4(@emnapi/core@1.11.3)(@emnapi/runtime@2.0.0-beta.2)':",
      '    dependencies:',
      "      '@emnapi/runtime': 2.0.0-beta.2",
    ].join('\n');
    expect(emnapiProblems(lock(body))).toEqual([
      '@napi-rs/wasm-runtime@1.2.4: @emnapi/core@1.11.3 khác @emnapi/runtime@2.0.0-beta.2',
      'bản prerelease trong cây: @emnapi/runtime@2.0.0-beta.2',
    ]);
  });

  it('lệch hai bản ổn định cũng báo', () => {
    const body = "  '@napi-rs/wasm-runtime@1.2.4(@emnapi/core@1.11.1)(@emnapi/runtime@1.11.3)':";
    expect(emnapiProblems(lock(body))).toEqual([
      '@napi-rs/wasm-runtime@1.2.4: @emnapi/core@1.11.1 khác @emnapi/runtime@1.11.3',
    ]);
  });
});
