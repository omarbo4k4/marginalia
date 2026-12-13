import type { Lang, Piece, Settings } from "../types";
import type { ContentSource } from "../ui/app";
import type { Engine } from "./engine";

export type Search = (lang: Lang, topic: string) => Promise<Piece[]>;

const aiActive = (s: Settings): boolean => s.ai.enabled && s.ai.connection != null;

function fireRefill(ai: Engine, lang: Lang): void {
  void ai.refill(lang).catch(() => {});
}

export function makeDispatchSource(free: Engine, ai: Engine, getSettings: () => Settings): ContentSource {
  void getSettings;
  const route = async (
    s: Settings,
    peek: () => Piece,
    fallback: () => Promise<Piece>,
  ): Promise<Piece> => {
    if (!aiActive(s)) return fallback();
    try {
      const p = peek();
      fireRefill(ai, s.lang);
      return p;
    } catch {
      fireRefill(ai, s.lang);
      return await fallback();
    }
  };
  return {
    daily: (s) => route(s, () => ai.peekDaily(s), () => free.daily(s)),
    another: (s) => route(s, () => ai.peekAnother(s), () => free.another(s)),
    addInterest: (genre) => free.addInterest(genre),
    warm: (s) => {
      if (aiActive(s)) fireRefill(ai, s.lang);
    },
  };
}

export function makeDispatchSearch(freeSearch: Search, aiSearch: Search, getSettings: () => Settings): Search {
  return async (lang, topic) => {
    if (!aiActive(getSettings())) return freeSearch(lang, topic);
    try {
      const r = await aiSearch(lang, topic);
      return r.length ? r : await freeSearch(lang, topic);
    } catch {
      return await freeSearch(lang, topic);
    }
  };
}
