import { K, type Storage } from "../store/storage";
import type { AiModel, Settings } from "../types";
import type { AiUsage } from "./parse";

/** USD list rates; update here when pricing changes. */
export const RATES = {
  haiku: { inPerMTok: 0.1, outPerMTok: 0.5 },
  sonnet: { inPerMTok: 2, outPerMTok: 10 },
  searchUSD: 0.01,
} as const;

interface Stored extends AiUsage { day: string }

const dayKey = (now: Date) => now.toISOString().slice(0, 10);
const zero = (): AiUsage => ({ inputTokens: 0, outputTokens: 0, searches: 0 });

export function usageToday(store: Storage, now: Date): AiUsage {
  const s = store.getJSON<Stored | null>(K.aiUsage, null);
  if (!s || s.day !== dayKey(now)) return zero();
  return { inputTokens: s.inputTokens, outputTokens: s.outputTokens, searches: s.searches };
}

export function recordUsage(store: Storage, u: AiUsage, now: Date): void {
  const t = usageToday(store, now);
  store.setJSON<Stored>(K.aiUsage, {
    day: dayKey(now),
    inputTokens: t.inputTokens + u.inputTokens,
    outputTokens: t.outputTokens + u.outputTokens,
    searches: t.searches + u.searches,
  });
}

export function capReached(store: Storage, settings: Settings, now: Date): boolean {
  const cap = settings.ai.dailyCap;
  return cap > 0 && usageToday(store, now).searches >= cap;
}

export function estimateCostUSD(u: AiUsage, model: AiModel): number {
  const r = RATES[model];
  return (u.inputTokens / 1e6) * r.inPerMTok + (u.outputTokens / 1e6) * r.outPerMTok + u.searches * RATES.searchUSD;
}
