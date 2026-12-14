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

describe("buildCard explore suggestions", () => {
  test("renders a chip per suggestion", () => {
    const d = dom(buildCard(base, DEFAULT_SETTINGS, s, now, ["rome", "jazz"]));
    const chips = d.querySelectorAll('[data-explore] [data-action="explore-topic"]');
    expect(chips.length).toBe(2);
    expect(chips[0].getAttribute("data-topic")).toBe("rome");
    expect(d.textContent).toContain(s.exploreSuggestionsLabel);
  });
  test("renders nothing when empty", () => {
    const d = dom(buildCard(base, DEFAULT_SETTINGS, s, now, []));
    expect(d.querySelector('[data-action="explore-topic"]')).toBeNull();
    expect(d.textContent).not.toContain(s.exploreSuggestionsLabel);
  });
});

describe("buildCard proof + free pick", () => {
  test("renders escaped quote in .proof", () => {
    const d = dom(buildCard({ ...base, quote: 'He said <b>"hi"</b>' }, DEFAULT_SETTINGS, s, now));
    expect(d.querySelector(".proof")?.textContent).toContain('He said <b>"hi"</b>');
    expect(d.querySelector(".proof b")).toBeNull();
  });
  test("no .proof without quote", () => {
    expect(dom(buildCard(base, DEFAULT_SETTINGS, s, now)).querySelector(".proof")).toBeNull();
  });
  test("free-pick when ai enabled, connected and not ai origin", () => {
    const d = dom(buildCard(base, withAi({ enabled: true, connection: "cli" }), s, now));
    expect(d.querySelector(".free-pick")?.textContent).toContain(s.aiFreePickNote);
  });
  test("no free-pick for ai origin or ai disabled", () => {
    expect(dom(buildCard({ ...base, origin: "ai" }, withAi({ enabled: true, connection: "cli" }), s, now)).querySelector(".free-pick")).toBeNull();
    expect(dom(buildCard(base, DEFAULT_SETTINGS, s, now)).querySelector(".free-pick")).toBeNull();
  });
  test("no free-pick when AI is enabled but never connected (M3)", () => {
    expect(dom(buildCard(base, withAi({ enabled: true, connection: null }), s, now)).querySelector(".free-pick")).toBeNull();
  });
});

describe("buildCard ai origin badge", () => {
  test("ai origin shows one .ai-pick and no .free-pick", () => {
    const d = dom(buildCard({ ...base, origin: "ai" }, withAi({ enabled: true, connection: "cli" }), s, now));
    expect(d.querySelectorAll(".ai-pick").length).toBe(1);
    expect(d.querySelector(".ai-pick")?.textContent).toContain(s.aiSourceClaude);
    expect(d.querySelector(".free-pick")).toBeNull();
  });
  test("free card under AI mode shows .free-pick and no .ai-pick", () => {
    const d = dom(buildCard(base, withAi({ enabled: true, connection: "cli" }), s, now));
    expect(d.querySelector(".free-pick")).not.toBeNull();
    expect(d.querySelector(".ai-pick")).toBeNull();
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
    for (const l of [s.aiUsageLabel, s.aiSearchesLabel, s.aiCapLabel]) expect(txt).toContain(l);
    expect(txt).toContain("7");
    expect(d.querySelector('[data-action="ai-connect-cli"]')).toBeNull();
  });
  test("cli connection shows cli disclaimer", () => {
    const txt = dom(buildSettings(withAi({ connection: "cli" }), s)).textContent!;
    expect(txt).toContain(s.aiDisclaimerCli);
    expect(txt).not.toContain(s.aiDisclaimerApi);
  });
  test("api connection with no stored key shows the key input, not the pill (I2)", () => {
    const d = dom(buildSettings(withAi({ connection: "api" }), s, undefined, false));
    expect(d.querySelector("#ai-key-input")).not.toBeNull();
    expect(d.querySelector('[data-action="ai-connect-api"]')).not.toBeNull();
    expect(d.querySelector(".pill")).toBeNull();
  });
  test("api connection with a stored key shows the pill, not the input (I2)", () => {
    const d = dom(buildSettings(withAi({ connection: "api" }), s, undefined, true));
    expect(d.querySelector(".pill")).not.toBeNull();
    expect(d.querySelector("#ai-key-input")).toBeNull();
  });
  test("connected state offers a disconnect control (I5)", () => {
    const d = dom(buildSettings(withAi({ connection: "cli" }), s));
    expect(d.querySelector('[data-action="ai-disconnect"]')).not.toBeNull();
  });
});

describe("buildSettings usage + CLI status", () => {
  test("usage shows searches only, no tokens/cost", () => {
    const d = dom(buildSettings(DEFAULT_SETTINGS, s, { searches: 7, tokens: 1234, costUSD: 0.5 }));
    const u = d.querySelector(".ai-usage")?.textContent ?? "";
    expect(u).toContain(s.aiSearchesLabel);
    expect(u).toContain("7");
    expect(u).not.toContain(s.aiTokensLabel);
    expect(u).not.toContain(s.aiEstCostLabel);
    expect(u).not.toContain("1234");
  });
  test("cli + detected shows .ai-status.ok", () => {
    const d = dom(buildSettings(withAi({ connection: "cli" }), s, undefined, undefined, true));
    expect(d.querySelector(".ai-status.ok")?.textContent).toContain(s.aiConnected);
    expect(d.querySelector(".ai-status.warn")).toBeNull();
    expect(d.querySelector(".ai-guide")).toBeNull();
  });
  test("cli + not detected shows warn, guide, path field and buttons", () => {
    const d = dom(buildSettings(withAi({ connection: "cli", cliPath: "/opt/claude" }), s, undefined, undefined, false));
    expect(d.querySelector(".ai-status.warn")?.textContent).toContain(s.aiCliNotFound);
    expect(d.querySelector(".ai-guide")).not.toBeNull();
    expect((d.querySelector("#ai-cli-path") as HTMLInputElement).value).toBe("/opt/claude");
    expect(d.querySelector('[data-action="ai-test-cli"]')).not.toBeNull();
    expect(d.querySelector('[data-action="ai-set-cli-path"]')).not.toBeNull();
    expect(d.querySelector('.ai-guide a[href="https://claude.com/claude-code"]')).not.toBeNull();
  });
});

describe("buildCard art image", () => {
  test("renders one img.art when imageUrl set", () => {
    const d = dom(buildCard({ ...base, imageUrl: "https://i.org/a.jpg" }, DEFAULT_SETTINGS, s, now));
    expect(d.querySelectorAll("img.art")).toHaveLength(1);
    expect(d.querySelector("img.art")?.getAttribute("src")).toBe("https://i.org/a.jpg");
  });
  test("no img.art without imageUrl or with empty", () => {
    expect(dom(buildCard(base, DEFAULT_SETTINGS, s, now)).querySelector("img.art")).toBeNull();
    expect(dom(buildCard({ ...base, imageUrl: "" }, DEFAULT_SETTINGS, s, now)).querySelector("img.art")).toBeNull();
  });
});

describe("buildSettings interests editor", () => {
  test("renders removable chips and an add input/button", () => {
    const d = dom(buildSettings({ ...DEFAULT_SETTINGS, interests: ["rome", "ocean"] }, s));
    const rm = [...d.querySelectorAll('[data-action="interest-remove"]')];
    expect(rm.map((e) => e.getAttribute("data-interest"))).toEqual(["rome", "ocean"]);
    expect(d.querySelector("#interest-input")).not.toBeNull();
    expect(d.querySelector('[data-action="interest-add"]')).not.toBeNull();
  });
  test("escapes interest terms", () => {
    const d = dom(buildSettings({ ...DEFAULT_SETTINGS, interests: ['"><b>x</b>'] }, s));
    expect(d.querySelector(".interest-chip b")).toBeNull();
  });
});
