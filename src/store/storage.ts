/** Persistence abstraction. Backed by localStorage in v1; a Tauri filesystem
 *  backend can replace `localStorageStore` later with no change to callers. */
export interface Storage {
  getJSON<T>(key: string, fallback: T): T;
  setJSON<T>(key: string, value: T): void;
}

export const K = {
  settings: "marginalia.settings",
  seen: "marginalia.seen",
  pool: "marginalia.pool",
  aiPool: "marginalia.ai.pool",
  aiUsage: "marginalia.ai.usage",
} as const;

export function localStorageStore(): Storage {
  return {
    getJSON<T>(key: string, fallback: T): T {
      const raw = localStorage.getItem(key);
      if (raw === null) return fallback;
      try {
        return JSON.parse(raw) as T;
      } catch {
        return fallback;
      }
    },
    setJSON<T>(key: string, value: T): void {
      localStorage.setItem(key, JSON.stringify(value));
    },
  };
}
