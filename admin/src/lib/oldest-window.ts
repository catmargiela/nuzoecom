const MOST = 100;

/**
 * The page of a newest-first list to read so that it ends with the `wanted` oldest of
 * `total` rows: a fixed page size could leave only one row on the last page.
 */
export function oldestWindow(total: number, wanted: number): { readonly limit: number; readonly page: number } {
  const sizes = Array.from({ length: MOST - wanted + 1 }, (_, index) => MOST - index);
  const limit = sizes.find((size) => total <= size || total % size === 0 || total % size >= wanted) ?? MOST;
  return { limit, page: Math.max(1, Math.ceil(total / limit)) };
}
