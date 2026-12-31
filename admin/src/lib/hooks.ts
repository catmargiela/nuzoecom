import { useCallback, useEffect, useState } from "react";
import { api, SIGNED_IN_AGAIN, toApiError, type ApiError } from "./api";

interface Loaded<T> {
  readonly path: string;
  readonly round: number;
  readonly data?: T;
  readonly error?: ApiError;
}

export interface Load<T> {
  /** While another address loads, the former answer stays: tables do not flash. It also stays when reading it again fails, next to `error`: forms keep what was typed. */
  readonly data: T | undefined;
  readonly error: ApiError | undefined;
  readonly loading: boolean;
  readonly reload: () => void;
  readonly replace: (data: T) => void;
}

export function useLoad<T>(path: string): Load<T> {
  const [state, setState] = useState<Loaded<T>>({ path: "", round: 0 });
  const [round, setRound] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    api<T>(path, { signal: controller.signal }).then(
      (data) => setState({ path, round, data }),
      (cause: unknown) => {
        if (!controller.signal.aborted) setState((last) => ({ path, round, error: toApiError(cause), ...(last.path === path && last.data !== undefined && { data: last.data }) }));
      },
    );
    return () => controller.abort();
  }, [path, round]);
  const reload = useCallback(() => setRound((value) => value + 1), []);
  const replace = useCallback((data: T) => setState({ path, round, data }), [path, round]);
  const refused = state.error?.status === 401;
  useEffect(() => {
    if (!refused) return undefined;
    window.addEventListener(SIGNED_IN_AGAIN, reload);
    return () => window.removeEventListener(SIGNED_IN_AGAIN, reload);
  }, [refused, reload]);
  return { data: state.data, error: state.path === path ? state.error : undefined, loading: state.path !== path || state.round !== round, reload, replace };
}

export interface Action {
  readonly pending: boolean;
  readonly error: ApiError | undefined;
  /** Runs one task at a time; says whether it succeeded. */
  readonly run: (task: () => Promise<void>) => Promise<boolean>;
  readonly clear: () => void;
}

export function useAction(): Action {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<ApiError>();
  const run = useCallback(async (task: () => Promise<void>) => {
    setPending(true);
    setError(undefined);
    try {
      await task();
      return true;
    } catch (cause: unknown) {
      setError(toApiError(cause));
      return false;
    } finally {
      setPending(false);
    }
  }, []);
  const clear = useCallback(() => setError(undefined), []);
  return { pending, error, run, clear };
}

/** The value once it has stopped changing, so that typing does not send a request per letter. */
export function useSettled<T>(value: T, delayMs = 250): T {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), delayMs);
    return () => clearTimeout(timer);
  }, [value, delayMs]);
  return settled;
}
