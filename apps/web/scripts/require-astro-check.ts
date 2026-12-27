/**
 * Chạy trước `astro check` (script `typecheck`): nạp thử `@astrojs/check`, lỗi thì thoát 1.
 *
 * `astro check` không nạp được gói này (vd. cặp `@emnapi/core`/`@emnapi/runtime` lệch bản, ADR 0018 mục Cập nhật)
 * sẽ coi như chưa cài: ở máy dev thì hỏi cài, còn khi `CI=true` thì in `[ERROR]` nhưng THOÁT 0. Pipeline vì thế
 * xanh mà không kiểm kiểu gì. Bước này biến trường hợp đó thành lỗi thật.
 */
try {
  await import('@astrojs/check');
} catch (error) {
  console.error(
    'typecheck: không nạp được @astrojs/check, astro check sẽ bỏ qua mà không kiểm kiểu.',
  );
  console.error(error);
  process.exit(1);
}
