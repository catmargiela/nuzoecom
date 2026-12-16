/**
 * A tiny external store persisted in localStorage, meant for useSyncExternalStore.
 * The server snapshot is always `initial`, so the first client render matches the
 * prerendered HTML; the stored value takes over right after hydration.
 */
export interface PersistentStore<T> {
  subscribe(listener: () => void): () => void;
  getSnapshot(): T;
  getServerSnapshot(): T;
  update(updater: (current: T) => T): void;
}

export function createPersistentStore<T>(
  key: string,
  initial: T,
  parse: (raw: unknown) => T,
): PersistentStore<T> {
  let state = initial;
  let loaded = false;
  const listeners = new Set<() => void>();

  const load = (): void => {
    if (loaded || typeof window === "undefined") return;
    loaded = true;
    state = readStorage(key, initial, parse);
  };

  const emit = (): void => listeners.forEach((listener) => listener());

  // Keeps several open tabs in sync; a null key means localStorage.clear().
  const onStorage = (event: StorageEvent): void => {
    if (event.key !== null && event.key !== key) return;
    state = readStorage(key, initial, parse);
    emit();
  };

  return {
    subscribe(listener) {
      listeners.add(listener);
      if (listeners.size === 1) window.addEventListener("storage", onStorage);
      return () => {
        listeners.delete(listener);
        if (listeners.size === 0) window.removeEventListener("storage", onStorage);
      };
    },
    getSnapshot() {
      load();
      return state;
    },
    getServerSnapshot() {
      return initial;
    },
    update(updater) {
      load();
      state = updater(state);
      writeStorage(key, state);
      emit();
    },
  };
}

function readStorage<T>(key: string, fallback: T, parse: (raw: unknown) => T): T {
  try {
    const raw = window.localStorage.getItem(key);
    return raw === null ? fallback : parse(JSON.parse(raw));
  } catch (error: unknown) {
    // Corrupted JSON or storage blocked (private mode): start from an empty state.
    console.warn(`Ignoring unreadable "${key}" in localStorage`, error);
    return fallback;
  }
}

function writeStorage<T>(key: string, value: T): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch (error: unknown) {
    // Quota exceeded or storage blocked: the state still lives in memory for this visit.
    console.warn(`Could not persist "${key}" to localStorage`, error);
  }
}
