/**
 * Kiểm `pnpm-lock.yaml` cho lỗi đã gặp ở ADR 0018 (mục Cập nhật): `@napi-rs/wasm-runtime` nhận `@emnapi/core` và
 * `@emnapi/runtime` qua peer. Khi trong cây có bản prerelease (2.0.0-beta.2 do `@rolldown/binding-wasm32-wasi` kéo
 * vào), pnpm có thể ghép core 1.x với runtime 2.x-beta. Hai bản này khác API bridge, nên `astro check` crash lúc nạp.
 * Chỉ đọc văn bản lockfile, không dùng parser YAML (0 dependency).
 */

/**
 * Lockfile bỏ mọi khối `overrides:` (khóa override như `'@emnapi/runtime@2.0.0-beta.2': 1.11.3` nhắc tới bản beta
 * nhưng không phải bản được cài). Lockfile pnpm 12 có nhiều tài liệu YAML (`packageManagerDependencies` ở tài liệu
 * đầu), nên không cắt theo vị trí `packages:`.
 */
function resolvedSection(lock: string): string {
  return lock.replace(/^overrides:\n(?:[ \t]+.*\n)*/gm, '');
}

/** Lỗi `@emnapi` trong lockfile (rỗng = đạt), mỗi dòng một vấn đề kèm khóa snapshot/gói. */
export function emnapiProblems(lock: string): string[] {
  const section = resolvedSection(lock);
  const problems: string[] = [];

  const pair =
    /^ {2}'?(@napi-rs\/wasm-runtime@[^(\s']+)\(@emnapi\/core@([^)]+)\)\(@emnapi\/runtime@([^)]+)\)'?:/gm;
  for (const [, pkg, core, runtime] of section.matchAll(pair)) {
    if (core !== runtime)
      problems.push(`${pkg}: @emnapi/core@${core} khác @emnapi/runtime@${runtime}`);
  }

  const prerelease = /@emnapi\/[a-z-]+@\d+\.\d+\.\d+-[0-9a-z.]+/gi;
  for (const match of new Set(section.match(prerelease) ?? [])) {
    problems.push(`bản prerelease trong cây: ${match}`);
  }
  return problems;
}
