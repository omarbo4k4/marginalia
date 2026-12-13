import { describe, it, expect, vi } from "vitest";
import type { Storage } from "../store/storage";
import type { Piece, Settings } from "../types";
import type { AiBridge } from "./bridge";
import { makeAiFetch, makeAiSearch } from "./source";
import { recordUsage, usageToday } from "./usage";

const now = new Date("2026-12-13T10:00:00Z");
function memStore(): Storage {
  const m = new Map<string, unknown>();
  return {
    getJSON<T>(k: string, f: T): T { return m.has(k) ? (m.get(k) as T) : f; },
    setJSON<T>(k: string, v: T): void { m.set(k, v); },
  };
}
const settings = (over: Partial<Settings["ai"]> = {}): Settings =>
  ({ lang: "en", learnInterests: true, interests: ["science"],
    ai: { enabled: true, connection: "api", model: "haiku", dailyCap: 5, ...over } }) as unknown as Settings;

const cands = [1, 2].map((i) => ({ title: `T${i}`, genre: "science", fact: `F${i}`, sourceUrl: `https://en.wikipedia.org/wiki/${i}`, quote: `Q${i}` }));
const apiRaw = JSON.stringify({
  content: [{ type: "text", text: JSON.stringify(cands) }],
  usage: { input_tokens: 10, output_tokens: 5, server_tool_use: { web_search_requests: 2 } },
});
const cliRaw = JSON.stringify({ result: JSON.stringify(cands), usage: { input_tokens: 3, output_tokens: 1 } });

function fakeBridge(over: Partial<AiBridge> = {}) {
  return {
    detect: vi.fn(), askCli: vi.fn(async () => cliRaw), askApi: vi.fn(async () => apiRaw),
    fetchUrlText: vi.fn(), keychainSet: vi.fn(), keychainHas: vi.fn(), keychainClear: vi.fn(), ...over,
  } as unknown as AiBridge & { askCli: ReturnType<typeof vi.fn>; askApi: ReturnType<typeof vi.fn> };
}
const okVerify = async (c: any, lang: any): Promise<Piece> =>
  ({ id: `${lang}:${c.sourceUrl}`, text: c.fact, origin: "ai" }) as unknown as Piece;

describe("AI source", () => {
  it("returns verified ai pieces and records usage", async () => {
    const store = memStore(); const bridge = fakeBridge();
    const out = await makeAiFetch({ bridge, store, getSettings: () => settings(), verify: okVerify, now: () => now })("en", now);
    expect(out).toHaveLength(2);
    expect(out.every((p) => p.origin === "ai")).toBe(true);
    expect(usageToday(store, now)).toEqual({ inputTokens: 10, outputTokens: 5, searches: 2 });
  });
  it("cli connection routes via askCli", async () => {
    const bridge = fakeBridge();
    const out = await makeAiFetch({ bridge, store: memStore(), getSettings: () => settings({ connection: "cli" }), verify: okVerify, now: () => now })("en", now);
    expect(bridge.askCli).toHaveBeenCalledTimes(1);
    expect(bridge.askApi).not.toHaveBeenCalled();
    expect(out).toHaveLength(2);
  });
  it("search passes the topic into the prompt", async () => {
    const bridge = fakeBridge();
    await makeAiSearch({ bridge, store: memStore(), getSettings: () => settings(), verify: okVerify, now: () => now })("en", "octopus");
    expect(bridge.askApi.mock.calls[0][0]).toContain("octopus");
    expect(bridge.askApi.mock.calls[0][1]).toBe("haiku");
  });
  it("cap reached returns [] without calling the bridge", async () => {
    const store = memStore(); recordUsage(store, { inputTokens: 0, outputTokens: 0, searches: 5 }, now);
    const bridge = fakeBridge();
    const out = await makeAiFetch({ bridge, store, getSettings: () => settings(), verify: okVerify, now: () => now })("en", now);
    expect(out).toEqual([]);
    expect(bridge.askApi).not.toHaveBeenCalled();
    expect(bridge.askCli).not.toHaveBeenCalled();
  });
  it("omits candidates failing verification but still records usage", async () => {
    const store = memStore();
    const verify = async (c: any, l: any) => (c.title === "T1" ? okVerify(c, l) : null);
    const out = await makeAiFetch({ bridge: fakeBridge(), store, getSettings: () => settings(), verify, now: () => now })("en", now);
    expect(out).toHaveLength(1);
    expect(usageToday(store, now).searches).toBe(2);
  });
  it("returns [] when the model call rejects", async () => {
    const bridge = fakeBridge({ askApi: vi.fn(async () => { throw new Error("boom"); }) } as any);
    const out = await makeAiFetch({ bridge, store: memStore(), getSettings: () => settings(), verify: okVerify, now: () => now })("en", now);
    expect(out).toEqual([]);
  });
  it("returns [] when no connection", async () => {
    const bridge = fakeBridge();
    const out = await makeAiFetch({ bridge, store: memStore(), getSettings: () => settings({ connection: null }), verify: okVerify, now: () => now })("en", now);
    expect(out).toEqual([]);
    expect(bridge.askApi).not.toHaveBeenCalled();
  });
});
