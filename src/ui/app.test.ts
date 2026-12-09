import { beforeEach, describe, expect, test } from "vitest";
import { DEFAULT_SETTINGS, type Lang, type Piece, type Settings } from "../types";
import { K, localStorageStore } from "../store/storage";
import { mountApp } from "./app";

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

  test("the star adds the piece's genre to interests and persists it", async () => {
    const root = document.createElement("div");
    await mountApp(root, { engine: fakeEngine(), store: localStorageStore() });
    (root.querySelector('[data-action="star"]') as HTMLElement).click();
    const saved = localStorageStore().getJSON<Settings>(K.settings, DEFAULT_SETTINGS);
    expect(saved.interests).toContain("History");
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
});
