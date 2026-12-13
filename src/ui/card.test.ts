import { describe, expect, test } from "vitest";
import { buildCard, buildSettings } from "./card";
import { t } from "../i18n/strings";
import { DEFAULT_SETTINGS, type Piece, type Settings } from "../types";

const s = t("en");
const base = {
  id: "1", genre: "science", text: "A fact. More here.",
  sourceName: "Src", sourceUrl: "https://x.org",
} as unknown as Piece;
const withAi = (ai: Partial<Settings["ai"]>): Settings => ({
  ...DEFAULT_SETTINGS, ai: { ...DEFAULT_SETTINGS.ai, ...ai },
});
const dom = (html: string) => {
  const d = document.createElement("div");
  d.innerHTML = html;
  return d;
};
const now = new Date("2026-12-13");

describe("buildCard proof + free pick", () => {
  test("renders escaped quote in .proof", () => {
    const d = dom(buildCard({ ...base, quote: 'He said <b>"hi"</b>' }, DEFAULT_SETTINGS, s, now));
    expect(d.querySelector(".proof")?.textContent).toContain('He said <b>"hi"</b>');
    expect(d.querySelector(".proof b")).toBeNull();
  });
  test("no .proof without quote", () => {
    expect(dom(buildCard(base, DEFAULT_SETTINGS, s, now)).querySelector(".proof")).toBeNull();
  });
  test("free-pick when ai enabled and not ai origin", () => {
    const d = dom(buildCard(base, withAi({ enabled: true }), s, now));
    expect(d.querySelector(".free-pick")?.textContent).toContain(s.aiFreePickNote);
  });
  test("no free-pick for ai origin or ai disabled", () => {
    expect(dom(buildCard({ ...base, origin: "ai" }, withAi({ enabled: true }), s, now)).querySelector(".free-pick")).toBeNull();
    expect(dom(buildCard(base, DEFAULT_SETTINGS, s, now)).querySelector(".free-pick")).toBeNull();
  });
});

describe("buildSettings AI section", () => {
  test("unconnected shows toggle, cli + api controls, key input, api disclaimer", () => {
    const d = dom(buildSettings(DEFAULT_SETTINGS, s));
    for (const a of ["ai-toggle", "ai-connect-cli", "ai-connect-api", "ai-cap-dec", "ai-cap-inc"])
      expect(d.querySelector(`[data-action="${a}"]`)).not.toBeNull();
    expect(d.querySelector("#ai-key-input")?.getAttribute("type")).toBe("password");
    expect(d.textContent).toContain(s.aiDisclaimerApi);
  });
  test("toggle reflects enabled", () => {
    expect(dom(buildSettings(withAi({ enabled: true }), s)).querySelector('[data-action="ai-toggle"]')?.classList.contains("on")).toBe(true);
    expect(dom(buildSettings(DEFAULT_SETTINGS, s)).querySelector('[data-action="ai-toggle"]')?.classList.contains("on")).toBe(false);
  });
  test("api connection: disclaimer, usage labels, values, no connect controls", () => {
    const d = dom(buildSettings(withAi({ connection: "api", dailyCap: 7 }), s, { searches: 3, tokens: 1200, costUSD: 0.05 }));
    const txt = d.textContent!;
    expect(txt).toContain(s.aiDisclaimerApi);
    for (const l of [s.aiUsageLabel, s.aiSearchesLabel, s.aiTokensLabel, s.aiEstCostLabel, s.aiCapLabel]) expect(txt).toContain(l);
    expect(txt).toContain("1200");
    expect(txt).toContain("0.05");
    expect(txt).toContain("7");
    expect(d.querySelector('[data-action="ai-connect-cli"]')).toBeNull();
  });
  test("cli connection shows cli disclaimer", () => {
    const txt = dom(buildSettings(withAi({ connection: "cli" }), s)).textContent!;
    expect(txt).toContain(s.aiDisclaimerCli);
    expect(txt).not.toContain(s.aiDisclaimerApi);
  });
});
