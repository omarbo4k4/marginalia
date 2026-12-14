import { describe, expect, test } from "vitest";
import { DEFAULT_SETTINGS, type AiSettings } from "./types";

describe("DEFAULT_SETTINGS", () => {
  test("defaults to English, interest-learning on, paragraph length, no interests", () => {
    expect(DEFAULT_SETTINGS.lang).toBe("en");
    expect(DEFAULT_SETTINGS.learnInterests).toBe(true);
    expect(DEFAULT_SETTINGS.length).toBe("paragraph");
    expect(DEFAULT_SETTINGS.interests).toEqual([]);
    expect(DEFAULT_SETTINGS.theme).toBe("light");
  });

  test("AI mode is off and unconnected by default", () => {
    expect(DEFAULT_SETTINGS.ai).toEqual({ enabled: false, connection: null, model: "sonnet", dailyCap: 50 });
  });

  test("AI settings accept an optional cliPath; default has none", () => {
    const ai: AiSettings = {
      enabled: true,
      connection: "cli",
      model: "sonnet",
      dailyCap: 10,
      cliPath: "/usr/local/bin/claude",
    };
    expect(ai.cliPath).toBe("/usr/local/bin/claude");
    expect(DEFAULT_SETTINGS.ai.cliPath).toBeUndefined();
  });
});
