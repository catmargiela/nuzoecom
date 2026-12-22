import { useSyncExternalStore } from "react";
import { getProduct } from "../catalog/queries";
import { createPersistentStore } from "../store/persistent-store";

/** Products remembered, most recent first. */
const MAX_ITEMS = 12;
const EMPTY: readonly string[] = [];

/** Keeps only slugs that still exist in the catalog, without duplicates. */
function parseHistory(raw: unknown): readonly string[] {
  if (!Array.isArray(raw)) return EMPTY;
  const slugs = raw.filter((value: unknown): value is string => typeof value === "string" && !!getProduct(value));
  return [...new Set(slugs)].slice(0, MAX_ITEMS);
}

const historyStore = createPersistentStore("nuzo:recently-viewed:v1", EMPTY, parseHistory);

/** Moves the product to the front of the history. */
export function recordView(slug: string): void {
  historyStore.update((slugs) => (slugs[0] === slug ? slugs : [slug, ...slugs.filter((s) => s !== slug)].slice(0, MAX_ITEMS)));
}

/** Current history, outside React. */
export function readHistory(): readonly string[] {
  return historyStore.getSnapshot();
}

/** Replaces the history (account sync); unknown products are dropped. */
export function replaceHistory(slugs: unknown): void {
  historyStore.update(() => parseHistory(slugs));
}

export function clearHistory(): void {
  historyStore.update(() => EMPTY);
}

/** Client-only hook: slugs of the recently viewed products, most recent first. */
export function useRecentlyViewed(): readonly string[] {
  return useSyncExternalStore(historyStore.subscribe, historyStore.getSnapshot, historyStore.getServerSnapshot);
}
