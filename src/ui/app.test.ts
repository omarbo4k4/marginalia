import { beforeEach, describe, expect, test } from "vitest";
import { DEFAULT_SETTINGS, type Lang, type Piece, type Settings } from "../types";
import { K, localStorageStore } from "../store/storage";
import { mountApp } from "./app";
import type { AiBridge } from "../ai/bridge";

function fakeBridge(over: Partial<AiBridge> = {}): AiBridge & { keys: string[] } {
  const keys: string[] = [];
  return {
    keys,
    detect: async () => true,
    askCli: async () => "",
    askApi: async () => "",
    fetchUrlText: async () => "",
    fetchUrlRaw: async () => "",
    keychainSet: async (k: string) => void keys.push(k),
    keychainHas: async () => false,
    keychainClear: async () => {},
    ...over,
  };
}


function piece(id: string, genre: string, lang: Lang): Piece {
  return {
    id,
    genre,
    lang,
    title: id,
    text: `The displayed text for ${id}, long enough to read comfortably.`,
    sourceName: "Wikipedia",
    sourceUrl: "https://en.wikipedia.org/wiki/" + id,
    sourceExtract: "source",
  };
}

function fakeEngine() {
  let n = 0;
  return {
    daily: async (s: Settings) => piece("daily-" + s.lang, "History", s.lang),
    another: async (s: Settings) => piece("another-" + ++n, "Animals", s.lang),
    addInterest: () => {},
  };
}

const settle = () => new Promise((r) => setTimeout(r, 0));

describe("mountApp", () => {
  beforeEach(() => localStorage.clear());

  test("renders a card with text, a genre and a source link", async () => {
    const root = document.createElement("div");
    await mountApp(root, { engine: fakeEngine(), store: localStorageStore() });
    expect(root.querySelector(".fact")!.textContent!.length).toBeGreaterThan(0);
    expect(root.querySelector(".genre")!.textContent!.length).toBeGreaterThan(0);
    const a = root.querySelector(".source a") as HTMLAnchorElement;
    expect(a.getAttribute("href")).toContain("wikipedia.org");
  });

  test("Another swaps the displayed fact", async () => {
    const root = document.createElement("div");
    await mountApp(root, { engine: fakeEngine(), store: localStorageStore() });
    const before = root.querySelector(".fact")!.textContent;
    (root.querySelector('[data-action="another"]') as HTMLElement).click();
    await settle();
    expect(root.querySelector(".fact")!.textContent).not.toBe(before);
  });

  test("the star adds the piece's title (not genre) to interests and persists it", async () => {
    const root = document.createElement("div");
    await mountApp(root, { engine: fakeEngine(), store: localStorageStore() });
    (root.querySelector('[data-action="star"]') as HTMLElement).click();
    const saved = localStorageStore().getJSON<Settings>(K.settings, DEFAULT_SETTINGS);
    expect(saved.interests).toContain("daily-en");
    expect(saved.interests).not.toContain("History");
  });

  test("interest-add adds the typed term and persists; remove deletes it", async () => {
    const root = document.createElement("div");
    await mountApp(root, { engine: fakeEngine(), store: localStorageStore() });
    (root.querySelector('[data-action="settings"]') as HTMLElement).click();
    const input = root.querySelector("#interest-input") as HTMLInputElement;
    input.value = "  rome ";
    (root.querySelector('[data-action="interest-add"]') as HTMLElement).click();
    let saved = localStorageStore().getJSON<Settings>(K.settings, DEFAULT_SETTINGS);
    expect(saved.interests).toContain("rome");
    const chip = root.querySelector('[data-action="interest-remove"][data-interest="rome"]') as HTMLElement;
    expect(chip).not.toBeNull();
    chip.click();
    saved = localStorageStore().getJSON<Settings>(K.settings, DEFAULT_SETTINGS);
    expect(saved.interests).not.toContain("rome");
  });

  test("Explore results are shown one after another before returning to the feed", async () => {
    const root = document.createElement("div");
    const results = [piece("topic-1", "Topic", "en"), piece("topic-2", "Topic", "en")];
    const exploreFn = async () => results;
    await mountApp(root, { engine: fakeEngine(), store: localStorageStore(), explore: exploreFn });
    (root.querySelector('[data-action="explore-toggle"]') as HTMLElement).click();
    const input = root.querySelector("#explore-input") as HTMLInputElement;
    input.value = "octopus";
    input.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
    await settle();
    expect(root.querySelector(".fact")!.textContent).toContain("topic-1");
    (root.querySelector('[data-action="another"]') as HTMLElement).click();
    await settle();
    expect(root.querySelector(".fact")!.textContent).toContain("topic-2");
  });

  test("clicking a suggested-topic chip runs explore with that topic", async () => {
    const root = document.createElement("div");
    const calls: string[] = [];
    const results = [piece("topic-1", "Topic", "en"), piece("topic-2", "Topic", "en")];
    const exploreFn = async (topic: string) => (calls.push(topic), results);
    await mountApp(root, { engine: fakeEngine(), store: localStorageStore(), explore: exploreFn });
    const chip = root.querySelector('[data-action="explore-topic"]') as HTMLElement;
    expect(chip).not.toBeNull();
    const topic = chip.getAttribute("data-topic")!;
    chip.click();
    await settle();
    expect(calls).toEqual([topic]);
    expect(root.querySelector(".fact")!.textContent).toContain("topic-1");
  });

  test("regaining focus on a new day refreshes the daily piece", async () => {
    const root = document.createElement("div");
    let day = "2026-12-09";
    const engine = {
      daily: async (_s: Settings) => piece("daily-" + day, "History", "en"),
      another: async (_s: Settings) => piece("another", "Animals", "en"),
      addInterest: () => {},
    };
    await mountApp(root, { engine, store: localStorageStore(), now: () => new Date(day + "T08:00:00Z") });
    const before = root.querySelector(".fact")!.textContent;
    day = "2026-12-10";
    window.dispatchEvent(new Event("focus"));
    await settle();
    expect(root.querySelector(".fact")!.textContent).not.toBe(before);
  });

  test("regaining focus on the same day does not clobber the current card", async () => {
    const root = document.createElement("div");
    const engine = fakeEngine();
    await mountApp(root, { engine, store: localStorageStore(), now: () => new Date("2026-12-09T08:00:00Z") });
    // move off the daily piece first
    (root.querySelector('[data-action="another"]') as HTMLElement).click();
    await settle();
    const before = root.querySelector(".fact")!.textContent;
    window.dispatchEvent(new Event("focus"));
    await settle();
    expect(root.querySelector(".fact")!.textContent).toBe(before);
  });

  test("choosing the dark theme applies data-theme=dark and persists it", async () => {
    const root = document.createElement("div");
    await mountApp(root, { engine: fakeEngine(), store: localStorageStore() });
    (root.querySelector('[data-action="settings"]') as HTMLElement).click();
    (root.querySelector('[data-action="theme-dark"]') as HTMLElement).click();
    await settle();
    expect(root.getAttribute("data-theme")).toBe("dark");
    const saved = localStorageStore().getJSON<Settings>(K.settings, DEFAULT_SETTINGS);
    expect(saved.theme).toBe("dark");
  });

  test("switching to Arabic sets dir=rtl on the card root", async () => {
    const root = document.createElement("div");
    await mountApp(root, { engine: fakeEngine(), store: localStorageStore() });
    (root.querySelector('[data-action="lang-ar"]') as HTMLElement).click();
    await settle();
    expect((root.querySelector(".page") as HTMLElement).getAttribute("dir")).toBe("rtl");
  });

  test("ai-toggle enables AI mode, persists it and warms the engine", async () => {
    const root = document.createElement("div");
    let warmed = 0;
    const engine = { ...fakeEngine(), warm: () => void warmed++ };
    await mountApp(root, { engine, store: localStorageStore(), bridge: fakeBridge() });
    (root.querySelector('[data-action="settings"]') as HTMLElement).click();
    await settle();
    const before = warmed;
    (root.querySelector('[data-action="ai-toggle"]') as HTMLElement).click();
    await settle();
    const saved = localStorageStore().getJSON<Settings>(K.settings, DEFAULT_SETTINGS);
    expect(saved.ai.enabled).toBe(true);
    expect(warmed).toBe(before + 1);
  });

  test("ai-connect-api stores the key in the keychain only, never in settings", async () => {
    const root = document.createElement("div");
    const bridge = fakeBridge();
    await mountApp(root, { engine: fakeEngine(), store: localStorageStore(), bridge });
    (root.querySelector('[data-action="settings"]') as HTMLElement).click();
    await settle();
    (root.querySelector("#ai-key-input") as HTMLInputElement).value = "sk-secret-123";
    (root.querySelector('[data-action="ai-connect-api"]') as HTMLElement).click();
    await settle();
    expect(bridge.keys).toEqual(["sk-secret-123"]);
    const saved = localStorageStore().getJSON<Settings>(K.settings, DEFAULT_SETTINGS);
    expect(saved.ai.connection).toBe("api");
    expect(JSON.stringify(localStorage)).not.toContain("sk-secret-123");
  });

  test("Explore shows a searching state while the search is in flight (I3)", async () => {
    const root = document.createElement("div");
    let resolve!: (v: Piece[]) => void;
    const exploreFn = () => new Promise<Piece[]>((r) => (resolve = r));
    await mountApp(root, { engine: fakeEngine(), store: localStorageStore(), explore: exploreFn });
    (root.querySelector('[data-action="explore-toggle"]') as HTMLElement).click();
    const input = root.querySelector("#explore-input") as HTMLInputElement;
    input.value = "octopus";
    input.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
    await settle();
    expect(root.querySelector("[data-explore].searching")).not.toBeNull();
    resolve([piece("topic-1", "Topic", "en")]);
    await settle();
    expect(root.querySelector("[data-explore].searching")).toBeNull();
  });

  test("ai-disconnect resets connection to null and clears the stored key (I5)", async () => {
    const root = document.createElement("div");
    const store = localStorageStore();
    store.setJSON(K.settings, {
      ...DEFAULT_SETTINGS,
      ai: { ...DEFAULT_SETTINGS.ai, enabled: true, connection: "api" },
    });
    let cleared = 0;
    const bridge = fakeBridge({ keychainHas: async () => true, keychainClear: async () => void cleared++ });
    await mountApp(root, { engine: fakeEngine(), store, bridge });
    (root.querySelector('[data-action="settings"]') as HTMLElement).click();
    await settle();
    (root.querySelector('[data-action="ai-disconnect"]') as HTMLElement).click();
    await settle();
    const saved = localStorageStore().getJSON<Settings>(K.settings, DEFAULT_SETTINGS);
    expect(saved.ai.connection).toBeNull();
    expect(cleared).toBe(1);
  });

  test("an API connection with no stored key re-prompts to connect (I2)", async () => {
    const root = document.createElement("div");
    const store = localStorageStore();
    store.setJSON(K.settings, {
      ...DEFAULT_SETTINGS,
      ai: { ...DEFAULT_SETTINGS.ai, enabled: true, connection: "api" },
    });
    const bridge = fakeBridge({ keychainHas: async () => false });
    await mountApp(root, { engine: fakeEngine(), store, bridge });
    (root.querySelector('[data-action="settings"]') as HTMLElement).click();
    await settle();
    expect(root.querySelector("#ai-key-input")).not.toBeNull();
  });

  test("ai-cap-inc/dec adjust the daily cap and clamp at zero", async () => {
    const root = document.createElement("div");
    await mountApp(root, { engine: fakeEngine(), store: localStorageStore(), bridge: fakeBridge() });
    (root.querySelector('[data-action="settings"]') as HTMLElement).click();
    await settle();
    (root.querySelector('[data-action="ai-cap-inc"]') as HTMLElement).click();
    expect(localStorageStore().getJSON<Settings>(K.settings, DEFAULT_SETTINGS).ai.dailyCap).toBe(60);
    for (let i = 0; i < 10; i++) (root.querySelector('[data-action="ai-cap-dec"]') as HTMLElement).click();
    expect(localStorageStore().getJSON<Settings>(K.settings, DEFAULT_SETTINGS).ai.dailyCap).toBe(0);
  });
  test("ai-set-cli-path persists cliPath and re-detects with it", async () => {
    const root = document.createElement("div");
    const store = localStorageStore();
    store.setJSON(K.settings, { ...DEFAULT_SETTINGS, ai: { ...DEFAULT_SETTINGS.ai, enabled: true, connection: "cli" } });
    const calls: (string | undefined)[] = [];
    let found = false;
    const bridge = fakeBridge({ detect: async (p?: string) => (calls.push(p), found) });
    await mountApp(root, { engine: fakeEngine(), store, bridge });
    (root.querySelector('[data-action="settings"]') as HTMLElement).click();
    await settle();
    expect(root.querySelector(".ai-status.warn")).not.toBeNull();
    found = true;
    (root.querySelector("#ai-cli-path") as HTMLInputElement).value = "  /opt/claude  ";
    (root.querySelector('[data-action="ai-set-cli-path"]') as HTMLElement).click();
    await settle();
    expect(localStorageStore().getJSON<Settings>(K.settings, DEFAULT_SETTINGS).ai.cliPath).toBe("/opt/claude");
    expect(calls[calls.length - 1]).toBe("/opt/claude");
    expect(root.querySelector(".ai-status.ok")).not.toBeNull();
  });

  test("ai-test-cli re-detects with the stored cliPath and updates status", async () => {
    const root = document.createElement("div");
    const store = localStorageStore();
    store.setJSON(K.settings, { ...DEFAULT_SETTINGS, ai: { ...DEFAULT_SETTINGS.ai, enabled: true, connection: "cli", cliPath: "/stored/claude" } });
    const calls: (string | undefined)[] = [];
    let found = false;
    const bridge = fakeBridge({ detect: async (p?: string) => (calls.push(p), found) });
    await mountApp(root, { engine: fakeEngine(), store, bridge });
    (root.querySelector('[data-action="settings"]') as HTMLElement).click();
    await settle();
    expect(root.querySelector(".ai-status.warn")).not.toBeNull();
    found = true;
    (root.querySelector('[data-action="ai-test-cli"]') as HTMLElement).click();
    await settle();
    expect(calls.length).toBeGreaterThanOrEqual(2);
    expect(calls.every((c) => c === "/stored/claude")).toBe(true);
    expect(root.querySelector(".ai-status.ok")).not.toBeNull();
  });
});
