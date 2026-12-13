import { describe, expect, test, vi } from "vitest";
import { DEFAULT_SETTINGS, type Piece, type Settings } from "../types";
import { NoContentError, type Engine } from "./engine";
import { makeDispatchSearch, makeDispatchSource } from "./dispatch";

function p(id: string, origin?: "ai"): Piece {
  return {
    id,
    genre: "History",
    lang: "en",
    title: id,
    text: "t",
    sourceName: "S",
    sourceUrl: "https://x/" + id,
    sourceExtract: "t",
    ...(origin ? { origin } : {}),
  } as Piece;
}

const on: Settings = {
  ...DEFAULT_SETTINGS,
  ai: { ...DEFAULT_SETTINGS.ai, enabled: true, connection: "cli" },
};
const off: Settings = { ...DEFAULT_SETTINGS, ai: { ...DEFAULT_SETTINGS.ai, enabled: false, connection: null } };

function fakes(cold = false) {
  const ai = {
    peekDaily: vi.fn(() => {
      if (cold) throw new NoContentError();
      return p("ai-d", "ai");
    }),
    peekAnother: vi.fn(() => {
      if (cold) throw new NoContentError();
      return p("ai-a", "ai");
    }),
    refill: vi.fn(() => new Promise<void>(() => {})),
    addInterest: vi.fn(),
  };
  const free = {
    daily: vi.fn(async () => p("free-d")),
    another: vi.fn(async () => p("free-a")),
    addInterest: vi.fn(),
  };
  return { ai, free };
}

function src(f: ReturnType<typeof fakes>, s: Settings) {
  return makeDispatchSource(f.free as unknown as Engine, f.ai as unknown as Engine, () => s);
}

describe("makeDispatchSource", () => {
  test("AI on, warm pool: serves peek without awaiting refill", async () => {
    const f = fakes();
    const piece = await src(f, on).daily(on);
    expect(piece.origin).toBe("ai");
    expect(f.ai.refill).toHaveBeenCalledWith("en");
    expect(f.free.daily).not.toHaveBeenCalled();
  });
  test("AI on, cold pool: falls back to free, still refills", async () => {
    const f = fakes(true);
    const piece = await src(f, on).daily(on);
    expect(piece.id).toBe("free-d");
    expect(f.ai.refill).toHaveBeenCalled();
  });
  test("refill rejection does not escape", async () => {
    const f = fakes();
    f.ai.refill.mockImplementation(() => Promise.reject(new Error("x")) as never);
    await src(f, on).daily(on);
    await new Promise((r) => setTimeout(r, 0));
  });
  test("AI off: free only, ai untouched", async () => {
    const f = fakes();
    const piece = await src(f, off).daily(off);
    expect(piece.id).toBe("free-d");
    expect(f.ai.peekDaily).not.toHaveBeenCalled();
    expect(f.ai.refill).not.toHaveBeenCalled();
  });
  test("another: warm, cold, off", async () => {
    const f = fakes();
    expect((await src(f, on).another(on)).origin).toBe("ai");
    expect(f.ai.refill).toHaveBeenCalled();
    const c = fakes(true);
    expect((await src(c, on).another(on)).id).toBe("free-a");
    expect(c.ai.refill).toHaveBeenCalled();
    const o = fakes();
    expect((await src(o, off).another(off)).id).toBe("free-a");
    expect(o.ai.peekAnother).not.toHaveBeenCalled();
  });
  test("addInterest delegates to free", () => {
    const f = fakes();
    src(f, on).addInterest("Art");
    expect(f.free.addInterest).toHaveBeenCalledWith("Art");
    expect(f.ai.addInterest).not.toHaveBeenCalled();
  });
  test("warm refills only when active", () => {
    const f = fakes();
    src(f, off).warm!(off);
    expect(f.ai.refill).not.toHaveBeenCalled();
    src(f, on).warm!(on);
    expect(f.ai.refill).toHaveBeenCalledWith("en");
  });
});

describe("makeDispatchSearch", () => {
  const ai = (r: Piece[] | Error) => vi.fn(async () => { if (r instanceof Error) throw r; return r; });
  const free = () => vi.fn(async () => [p("f")]);
  test("AI results when non-empty", async () => {
    const f = free();
    const r = await makeDispatchSearch(f, ai([p("a", "ai")]), () => on)("en", "x");
    expect(r[0].id).toBe("a");
    expect(f).not.toHaveBeenCalled();
  });
  test("falls back on empty and on throw", async () => {
    expect((await makeDispatchSearch(free(), ai([]), () => on)("en", "x"))[0].id).toBe("f");
    expect((await makeDispatchSearch(free(), ai(new Error("e")), () => on)("en", "x"))[0].id).toBe("f");
  });
  test("AI off uses free only", async () => {
    const a = ai([p("a")]);
    await makeDispatchSearch(free(), a, () => off)("en", "x");
    expect(a).not.toHaveBeenCalled();
  });
});
