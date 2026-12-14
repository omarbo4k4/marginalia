import { describe, expect, test } from "vitest";
import { dir, t, wikiHost } from "./strings";

describe("i18n", () => {
  test("interest editor strings exist in EN and AR", () => {
    for (const l of ["en", "ar"] as const)
      for (const k of ["interestsLabel", "interestAddPlaceholder", "interestAdd", "interestRemove", "exploreSuggestionsLabel"] as const)
        expect(t(l)[k]).toBeTruthy();
  });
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

  const aiKeys = [
    "aiOn","aiOff","aiConnectCli","aiConnectApi","aiApiKeyPlaceholder",
    "aiDisclaimerApi","aiDisclaimerCli","aiUsageLabel","aiSearchesLabel",
    "aiTokensLabel","aiEstCostLabel","aiCapLabel","aiFreePickNote",
    "aiConnected","aiCliNotFound","aiGuideInstall","aiGuidePath",
    "aiTestCli","aiCliPathPlaceholder","aiSetCliPath","aiSourceClaude",
  ] as const;

  test.each(aiKeys)("AI key %s is non-empty in both languages", (k) => {
    expect(t("en")[k].length).toBeGreaterThan(0);
    expect(t("ar")[k].length).toBeGreaterThan(0);
  });

  test("aiModeDesc no longer says coming soon", () => {
    expect(t("en").aiModeDesc).not.toMatch(/coming soon/i);
    expect(t("ar").aiModeDesc).not.toContain("قريبًا");
  });
});
