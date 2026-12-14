import type { Lang, Piece, Settings } from "../types";
import { DEFAULT_SETTINGS } from "../types";
import { K, type Storage } from "../store/storage";
import { isInteresting, pickBest } from "./interestingness";
import { shape } from "./length";
import { isGrounded } from "./grounding";

export class NoContentError extends Error {
  constructor() {
    super("No content available (offline and nothing cached).");
    this.name = "NoContentError";
  }
}

export interface EngineDeps {
  store: Storage;
  fetchFeatured: (lang: Lang, date: Date) => Promise<Piece[]>;
  now: () => Date;
  rng: () => number;
  /** Storage key for the piece pool (default K.pool). */
  poolKey?: string;
  /** Storage key for the daily record (default "marginalia.daily"). */
  dailyKey?: string;
}

interface DailyRecord {
  day: string;
  ids: Partial<Record<Lang, string>>;
}

const POOL_MIN = 4;

export class Engine {
  private poolKey: string;
  private dailyKey: string;
  /** Per-lang in-flight refill, so concurrent calls coalesce onto one fetch. */
  private inflight = new Map<Lang, Promise<void>>();
  constructor(private deps: EngineDeps) {
    this.poolKey = deps.poolKey ?? K.pool;
    this.dailyKey = deps.dailyKey ?? "marginalia.daily";
  }

  private pool(): Piece[] {
    return this.deps.store.getJSON<Piece[]>(this.poolKey, []);
  }
  private setPool(pool: Piece[]): void {
    this.deps.store.setJSON(this.poolKey, pool);
  }
  private seen(): string[] {
    return this.deps.store.getJSON<string[]>(K.seen, []);
  }

  markSeen(id: string): void {
    const seen = this.seen().filter((s) => s !== id);
    seen.push(id);
    this.deps.store.setJSON(K.seen, seen);
  }

  /** Persist a chosen interest genre to settings (deduped). */
  addInterest(genre: string): void {
    const s = this.deps.store.getJSON<Settings>(K.settings, DEFAULT_SETTINGS);
    if (!s.interests.includes(genre)) {
      s.interests = [...s.interests, genre];
      this.deps.store.setJSON(K.settings, s);
    }
  }

  private dayKey(): string {
    return this.deps.now().toISOString().slice(0, 10);
  }

  /** Ensure the pool holds enough interesting pieces; refill from the source.
   *  On fetch failure, keep whatever the pool already has.
   *  A refill already running for this lang is shared, not duplicated — a cold
   *  launch (peek-miss + warm) or rapid taps must never fire several billed
   *  searches at once. The guard clears in `finally`, so a later refill can
   *  fetch again. */
  async refill(lang: Lang): Promise<void> {
    const pending = this.inflight.get(lang);
    if (pending) return pending;
    const task = this.doRefill(lang).finally(() => {
      this.inflight.delete(lang);
    });
    this.inflight.set(lang, task);
    return task;
  }

  private async doRefill(lang: Lang): Promise<void> {
    const unseen = this.pool().filter(
      (p) => p.lang === lang && isInteresting(p) && !this.seen().includes(p.id),
    );
    if (unseen.length >= POOL_MIN) return;
    try {
      const fetched = await this.deps.fetchFeatured(lang, this.deps.now());
      const byId = new Map(this.pool().map((p) => [p.id, p]));
      for (const p of fetched) byId.set(p.id, p);
      this.setPool([...byId.values()]);
    } catch {
      /* offline: fall back to existing pool */
    }
  }

  private shaped(p: Piece, settings: Settings): Piece {
    const text = shape(p.sourceExtract, settings.length);
    return { ...p, text };
  }

  /** Pick the best unseen interesting piece in the chosen language; if all are
   *  seen, re-show the oldest-seen one. Returns undefined only when the pool
   *  holds nothing in that language. */
  private select(settings: Settings): Piece | undefined {
    const pool = this.pool().filter((p) => p.lang === settings.lang);
    const best = pickBest(pool, {
      seen: this.seen(),
      interests: settings.interests,
      weight: settings.learnInterests,
      rng: this.deps.rng,
    });
    if (best) return best;
    // exhaustion: re-show the oldest-seen piece still in the pool
    const interesting = pool.filter(isInteresting);
    for (const id of this.seen()) {
      const hit = interesting.find((p) => p.id === id);
      if (hit) return hit;
    }
    return interesting[0];
  }

  private existingDaily(settings: Settings): Piece | undefined {
    const lang = settings.lang;
    const rec = this.deps.store.getJSON<DailyRecord | null>(this.dailyKey, null);
    if (rec && rec.day === this.dayKey() && rec.ids[lang]) {
      return this.pool().find((p) => p.id === rec.ids[lang] && p.lang === lang);
    }
    return undefined;
  }

  /** Today's piece from the current pool only (no fetching). */
  peekDaily(settings: Settings): Piece {
    const existing = this.existingDaily(settings);
    if (existing) return this.shaped(existing, settings);
    const today = this.dayKey();
    const lang = settings.lang;
    const rec = this.deps.store.getJSON<DailyRecord | null>(this.dailyKey, null);
    const piece = this.select(settings);
    if (!piece) throw new NoContentError();
    // Grounding is guaranteed for free mode (shown text is a prefix of the
    // source extract); assert it defensively so a future non-prefix source
    // can never slip an ungrounded fact onto a card.
    if (!isGrounded(shape(piece.sourceExtract, settings.length), piece.sourceExtract)) {
      throw new NoContentError();
    }
    const ids = rec && rec.day === today ? rec.ids : {};
    ids[lang] = piece.id;
    this.deps.store.setJSON(this.dailyKey, { day: today, ids });
    this.markSeen(piece.id);
    return this.shaped(piece, settings);
  }

  /** Another piece from the current pool only (no fetching). */
  peekAnother(settings: Settings): Piece {
    const chosen = this.select(settings);
    if (!chosen) throw new NoContentError();
    if (!isGrounded(shape(chosen.sourceExtract, settings.length), chosen.sourceExtract)) {
      throw new NoContentError();
    }
    this.markSeen(chosen.id);
    return this.shaped(chosen, settings);
  }

  async daily(settings: Settings): Promise<Piece> {
    // Today's recorded piece is served without any refill, as before.
    const existing = this.existingDaily(settings);
    if (existing) return this.shaped(existing, settings);
    await this.refill(settings.lang);
    return this.peekDaily(settings);
  }

  async another(settings: Settings): Promise<Piece> {
    await this.refill(settings.lang);
    return this.peekAnother(settings);
  }
}
