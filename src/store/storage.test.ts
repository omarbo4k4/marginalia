import { beforeEach, describe, expect, test } from "vitest";
import { K, localStorageStore } from "./storage";

describe("localStorageStore", () => {
  beforeEach(() => localStorage.clear());

  test("round-trips a JSON value", () => {
    const store = localStorageStore();
    store.setJSON(K.settings, { lang: "ar" });
    expect(store.getJSON(K.settings, { lang: "en" })).toEqual({ lang: "ar" });
  });

  test("returns the fallback for a missing key", () => {
    const store = localStorageStore();
    expect(store.getJSON(K.seen, ["nothing"])).toEqual(["nothing"]);
  });

  test("returns the fallback (does not throw) on corrupt JSON", () => {
    localStorage.setItem(K.pool, "{not valid json");
    const store = localStorageStore();
    expect(store.getJSON(K.pool, [])).toEqual([]);
  });
});
