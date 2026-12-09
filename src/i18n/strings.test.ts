import { describe, expect, test } from "vitest";
import { dir, t, wikiHost } from "./strings";

describe("i18n", () => {
  test("English and Arabic dictionaries share the exact same keys", () => {
    expect(Object.keys(t("en")).sort()).toEqual(Object.keys(t("ar")).sort());
  });

  test("direction is rtl for Arabic, ltr for English", () => {
    expect(dir("ar")).toBe("rtl");
    expect(dir("en")).toBe("ltr");
  });

  test("Arabic pulls from the Arabic Wikipedia host", () => {
    expect(wikiHost("ar")).toContain("ar.wikipedia.org");
  });
});
