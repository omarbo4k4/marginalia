import { beforeEach, describe, expect, test } from "vitest";
import { DEFAULT_SETTINGS, type Piece } from "../types";
import { K, localStorageStore } from "../store/storage";
import { Engine, NoContentError } from "./engine";

const long =
  "A comfortably long and genuinely substantive extract that clears the interestingness length bar with several clauses and concrete detail to spare.";

function p(id: string): Piece {
  return {
    id,
    genre: "History",
    lang: "en",
    title: id,
    text: long,
    sourceName: "Wikipedia",
    sourceUrl: "https://en.wikipedia.org/wiki/" + id,
    sourceExtract: long,
  };
}

const settings = { ...DEFAULT_SETTINGS };

function engineWith(opts: {
  fetchFeatured?: () => Promise<Piece[]>;
  day?: string;
}) {
  let day = opts.day ?? "2026-12-09";
  const now = () => new Date(day + "T08:00:00Z");
  const fetchFeatured = opts.fetchFeatured ?? (async () => [p("A"), p("B"), p("C")]);
  const engine = new Engine({ store: localStorageStore(), fetchFeatured, now, rng: () => 0 });
  return {
    engine,
    setDay: (d: string) => {
      day = d;
    },
  };
}

describe("Engine", () => {
  beforeEach(() => localStorage.clear());

  test("daily returns the same piece twice on the same day", async () => {
    const { engine } = engineWith({});
    const a = await engine.daily(settings);
    const b = await engine.daily(settings);
    expect(b.id).toBe(a.id);
  });

  test("daily returns a different piece on the next day", async () => {
    const { engine, setDay } = engineWith({});
    const d1 = await engine.daily(settings);
    setDay("2026-12-10");
    const d2 = await engine.daily(settings);
    expect(d2.id).not.toBe(d1.id);
  });

  test("another returns an unseen piece and records it as seen", async () => {
    const { engine } = engineWith({});
    const d = await engine.daily(settings);
    const a = await engine.another(settings);
    expect(a.id).not.toBe(d.id);
    expect(localStorageStore().getJSON<string[]>(K.seen, [])).toContain(a.id);
  });

  test("when everything is seen, another re-shows an old piece without throwing", async () => {
    const { engine } = engineWith({});
    await engine.daily(settings);
    await engine.another(settings);
    await engine.another(settings);
    const again = await engine.another(settings);
    expect(again).toBeDefined();
    expect(again.text.length).toBeGreaterThan(0);
  });

  test("falls back to the pool when the fetch fails", async () => {
    const store = localStorageStore();
    store.setJSON(K.pool, [p("Z")]);
    const { engine } = (() => {
      const now = () => new Date("2026-12-09T08:00:00Z");
      const e = new Engine({
        store,
        fetchFeatured: async () => {
          throw new Error("offline");
        },
        now,
        rng: () => 0,
      });
      return { engine: e };
    })();
    const d = await engine.daily(settings);
    expect(d.id).toBe("Z");
  });

  test("daily is language-aware on the same day (does not reuse the other language)", async () => {
    const now = () => new Date("2026-12-09T08:00:00Z");
    const fetchFeatured = async (lang: "en" | "ar") => [
      { ...p(lang + ":A"), lang },
      { ...p(lang + ":B"), lang },
    ];
    const engine = new Engine({ store: localStorageStore(), fetchFeatured, now, rng: () => 0 });
    const en = await engine.daily({ ...settings, lang: "en" });
    expect(en.lang).toBe("en");
    const ar = await engine.daily({ ...settings, lang: "ar" });
    expect(ar.lang).toBe("ar");
  });

  test("throws NoContentError when the fetch fails and the pool is empty", async () => {
    const { engine } = engineWith({
      fetchFeatured: async () => {
        throw new Error("offline");
      },
    });
    await expect(engine.daily(settings)).rejects.toBeInstanceOf(NoContentError);
  });

  test("poolKey routes pool storage to a separate key", async () => {
    const engine = new Engine({
      store: localStorageStore(),
      fetchFeatured: async () => [p("A"), p("B")],
      now: () => new Date("2026-12-09T08:00:00Z"),
      rng: () => 0,
      poolKey: K.aiPool,
    });
    await engine.refill("en");
    expect(localStorage.getItem("marginalia.ai.pool")).not.toBeNull();
    expect(localStorage.getItem(K.pool)).toBeNull();
  });

  test("peekDaily serves from the pool without fetching and marks seen", () => {
    localStorage.setItem(K.pool, JSON.stringify([p("A")]));
    let calls = 0;
    const engine = new Engine({
      store: localStorageStore(),
      fetchFeatured: async () => {
        calls++;
        return [];
      },
      now: () => new Date("2026-12-09T08:00:00Z"),
      rng: () => 0,
    });
    const piece = engine.peekDaily(settings);
    expect(piece.id).toBe("A");
    expect(calls).toBe(0);
    expect(JSON.parse(localStorage.getItem(K.seen)!)).toContain("A");
  });

  test("peekDaily on an empty pool throws NoContentError", () => {
    const { engine } = engineWith({});
    expect(() => engine.peekDaily(settings)).toThrow(NoContentError);
  });

  test("concurrent refills coalesce onto a single fetch; a later refill fetches again", async () => {
    let calls = 0;
    let resolve!: (v: Piece[]) => void;
    let gate = new Promise<Piece[]>((r) => (resolve = r));
    const engine = new Engine({
      store: localStorageStore(),
      fetchFeatured: () => {
        calls++;
        return gate;
      },
      now: () => new Date("2026-12-09T08:00:00Z"),
      rng: () => 0,
    });
    const a = engine.refill("en");
    const b = engine.refill("en");
    resolve([p("A"), p("B"), p("C")]);
    await Promise.all([a, b]);
    expect(calls).toBe(1);
    // After the first settles, the guard is cleared and a later refill fetches.
    gate = Promise.resolve([p("A"), p("B"), p("C")]);
    await engine.refill("en");
    expect(calls).toBe(2);
  });

  test("peekDaily surfaces a short Met museum-label Art piece and a short Quote", () => {
    const art: Piece = {
      ...p("met1"),
      genre: "Art",
      title: "Wheat Field with Cypresses",
      sourceName: "The Met",
      sourceExtract: "Wheat Field with Cypresses. Vincent van Gogh. 1889. Oil on canvas.",
      text: "Wheat Field with Cypresses. Vincent van Gogh. 1889. Oil on canvas.",
      imageUrl: "https://images.metmuseum.org/x.jpg",
    };
    localStorage.setItem(K.pool, JSON.stringify([art]));
    const { engine } = engineWith({});
    const shown = engine.peekDaily(settings);
    expect(shown.id).toBe("met1");
    expect(shown.imageUrl).toBe("https://images.metmuseum.org/x.jpg");
    const quote: Piece = {
      ...p("q1"),
      genre: "Quote",
      sourceExtract: "Wikiquote intro: a short, real-length introduction to the author here.",
    };
    localStorage.setItem(K.pool, JSON.stringify([quote]));
    expect(engine.peekAnother(settings).id).toBe("q1");
  });

  test("peekAnother asserts grounding like peekDaily (still serves grounded pieces)", () => {
    localStorage.setItem(K.pool, JSON.stringify([p("A"), p("B")]));
    const { engine } = engineWith({});
    const piece = engine.peekAnother(settings);
    expect(piece.text.length).toBeGreaterThan(0);
  });

  test("daily still refills then returns", async () => {
    let calls = 0;
    const { engine } = engineWith({
      fetchFeatured: async () => {
        calls++;
        return [p("A")];
      },
    });
    const a = await engine.daily(settings);
    expect(a.id).toBe("A");
    expect(calls).toBe(1);
  });
});
