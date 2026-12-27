/**
 * Bộ lọc trang danh sách write-up (ADR 0019): lọc hoàn toàn phía client trên data-* của thẻ bài. Trong một
 * trục là OR, giữa các trục là AND. Trạng thái nằm trên URL query (`?group=a,b&difficulty=easy`) để chia sẻ được.
 * Chỉ nhận id có trong allowlist của chính trang (lấy từ checkbox), DOM chỉ đổi `hidden`, `checked`,
 * `textContent`, `open`, `data-zero` (không innerHTML, không style=).
 */

export const AXES = ['group', 'domain', 'difficulty', 'platform'] as const;

export type Axis = (typeof AXES)[number];

/** Giá trị theo từng trục: lựa chọn đang bật, giá trị của một bài, hoặc allowlist của trang. */
export type AxisValues = Record<Axis, readonly string[]>;

export const emptyState = (): AxisValues => ({
  group: [],
  domain: [],
  difficulty: [],
  platform: [],
});

/**
 * Đọc trạng thái từ query: mỗi trục là danh sách id ngăn bằng dấu phẩy (lặp tham số cũng được). Giá trị không
 * có trong `allowed` bị bỏ; kết quả không trùng, theo thứ tự của `allowed` (thứ tự hiển thị).
 */
export function parseState(search: string, allowed: AxisValues): AxisValues {
  const params = new URLSearchParams(search);
  const state = emptyState();
  for (const axis of AXES) {
    const wanted = new Set(params.getAll(axis).flatMap((v) => v.split(',')));
    state[axis] = allowed[axis].filter((id) => wanted.has(id));
  }
  return state;
}

/**
 * Query cho trạng thái (`''` nếu không lọc gì). Id đã qua allowlist `[a-z0-9-]` nên dấu phẩy để nguyên cho dễ
 * đọc; vẫn mã hóa từng giá trị cho chắc.
 */
export function serializeState(state: AxisValues): string {
  const parts = AXES.filter((axis) => state[axis].length > 0).map(
    (axis) => `${axis}=${state[axis].map(encodeURIComponent).join(',')}`,
  );
  return parts.length ? `?${parts.join('&')}` : '';
}

export const isActive = (state: AxisValues): boolean => AXES.some((axis) => state[axis].length > 0);

/** Bài khớp khi mọi trục có lựa chọn đều có ít nhất một giá trị trùng (trục rỗng không lọc). */
export function matches(item: AxisValues, state: AxisValues): boolean {
  return AXES.every(
    (axis) => state[axis].length === 0 || item[axis].some((v) => state[axis].includes(v)),
  );
}

/**
 * Số bài cạnh mỗi lựa chọn: số bài khớp mọi trục KHÁC (giữ lựa chọn hiện tại của chúng) và có giá trị đó ở
 * trục này. Nghĩa là "bật thêm lựa chọn này thì trục này có bao nhiêu bài".
 */
export function facetCounts(
  items: readonly AxisValues[],
  state: AxisValues,
): Record<Axis, Map<string, number>> {
  const counts = {} as Record<Axis, Map<string, number>>;
  for (const axis of AXES) {
    const others = { ...state, [axis]: [] };
    const map = new Map<string, number>();
    for (const item of items) {
      if (!matches(item, others)) continue;
      for (const v of new Set(item[axis])) map.set(v, (map.get(v) ?? 0) + 1);
    }
    counts[axis] = map;
  }
  return counts;
}

const isAxis = (value: string | undefined): value is Axis =>
  (AXES as readonly string[]).includes(value ?? '');

const words = (value: string | undefined): string[] => (value ?? '').split(' ').filter(Boolean);

export function initWriteupFilter(): void {
  const root = document.querySelector<HTMLElement>('[data-writeup-filter]');
  const rows = [...document.querySelectorAll<HTMLLIElement>('[data-writeup-list] > li')];
  if (!root || rows.length === 0) return;

  const panel = root.querySelector<HTMLDetailsElement>('details');
  const status = root.querySelector<HTMLElement>('[data-filter-status]');
  const empty = root.querySelector<HTMLElement>('[data-filter-empty]');
  const activeCount = root.querySelector<HTMLElement>('[data-filter-active]');
  const clears = [...root.querySelectorAll<HTMLButtonElement>('[data-filter-clear]')];
  const inputs = [...root.querySelectorAll<HTMLInputElement>('input[type="checkbox"]')].filter(
    (input) => isAxis(input.name),
  );

  const allowed = emptyState();
  for (const axis of AXES) {
    allowed[axis] = inputs.filter((i) => i.name === axis).map((i) => i.value);
  }

  const items: AxisValues[] = rows.map((li) => ({
    group: words(li.dataset.groups),
    domain: words(li.dataset.domains),
    difficulty: words(li.dataset.difficulty),
    platform: words(li.dataset.platform),
  }));

  const readInputs = (): AxisValues => {
    const state = emptyState();
    for (const axis of AXES) {
      state[axis] = inputs.filter((i) => i.name === axis && i.checked).map((i) => i.value);
    }
    return state;
  };

  const apply = (state: AxisValues): void => {
    let shown = 0;
    rows.forEach((li, i) => {
      const item = items[i];
      const visible = item !== undefined && matches(item, state);
      li.hidden = !visible;
      if (visible) shown += 1;
    });

    const counts = facetCounts(items, state);
    for (const input of inputs) {
      const n = isAxis(input.name) ? (counts[input.name].get(input.value) ?? 0) : 0;
      const label = input.closest('label');
      const count = label?.querySelector<HTMLElement>('[data-count]');
      if (count) count.textContent = String(n);
      label?.toggleAttribute('data-zero', n === 0);
    }

    const active = AXES.reduce((sum, axis) => sum + state[axis].length, 0);
    if (activeCount) activeCount.textContent = active ? `(${active})` : '';
    for (const button of clears) button.hidden = !isActive(state);
    if (empty) empty.hidden = shown > 0;
    if (status) {
      status.textContent = (status.dataset.template ?? '')
        .replace('{shown}', String(shown))
        .replace('{total}', String(rows.length));
    }
  };

  const writeUrl = (state: AxisValues): void => {
    // Dựng từ URL hiện tại (không ghép chuỗi pathname): đường dẫn kiểu `//x` không thành URL khác origin.
    const url = new URL(location.href);
    url.search = serializeState(state);
    history.replaceState(history.state, '', url);
  };

  const initial = parseState(location.search, allowed);
  for (const input of inputs) {
    input.checked = isAxis(input.name) && initial[input.name].includes(input.value);
  }
  apply(initial);

  root.addEventListener('change', (event) => {
    if (!(event.target instanceof HTMLInputElement) || !inputs.includes(event.target)) return;
    const state = readInputs();
    apply(state);
    writeUrl(state);
  });

  for (const button of clears) {
    button.addEventListener('click', () => {
      for (const input of inputs) input.checked = false;
      const state = emptyState();
      apply(state);
      writeUrl(state);
      inputs[0]?.focus();
    });
  }

  // Màn rộng: mở sẵn; màn hẹp: thu gọn (người dùng tự mở bằng summary).
  if (panel && window.matchMedia('(min-width: 48rem)').matches) panel.open = true;

  // Không có JS thì phần này giữ `hidden`: danh sách vẫn đủ, không có điều khiển hỏng.
  root.hidden = false;
}
