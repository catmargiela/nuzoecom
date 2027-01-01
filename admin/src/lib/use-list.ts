import { useEffect } from "react";
import { useSearchParams } from "react-router";
import { useLoad, useSettled, type Load } from "./hooks";
import type { List } from "./types";

export const PAGE_SIZE = 50;

export interface ListState<T> extends Load<List<T>> {
  readonly get: (name: string) => string;
  /** Changes one filter and goes back to the first page. */
  readonly set: (name: string, value: string) => void;
  readonly page: number;
  readonly setPage: (page: number) => void;
}

/** A list whose filters live in the address: links, reloads and the back button keep them. */
export function useList<T>(path: string, apiNames: Readonly<Record<string, string>> = {}): ListState<T> {
  const [params, setParams] = useSearchParams();
  const page = Math.max(1, Number.parseInt(params.get("page") ?? "1", 10) || 1);
  const query = new URLSearchParams(Object.entries(apiNames).flatMap(([name, apiName]) => {
    const value = params.get(name);
    return value ? [[apiName, value]] : [];
  }));
  query.set("page", String(page));
  query.set("limit", String(PAGE_SIZE));
  const load = useLoad<List<T>>(useSettled(`${path}?${query}`));
  const change = (name: string, value: string) =>
    setParams((current) => {
      const next = new URLSearchParams(current);
      if (name !== "page") next.delete("page");
      if (value) next.set(name, value);
      else next.delete(name);
      return next;
    }, { replace: name === "q" });
  // The page can end up past the last one, once its rows have changed or left the filter.
  const last = load.data && !load.loading && load.data.items.length === 0 ? Math.max(1, Math.ceil(load.data.total / PAGE_SIZE)) : page;
  useEffect(() => {
    if (last < page) setParams((current) => { const next = new URLSearchParams(current); next.set("page", String(last)); return next; }, { replace: true });
  }, [last, page, setParams]);
  return { ...load, get: (name) => params.get(name) ?? "", set: change, page, setPage: (value) => change("page", String(value)) };
}
