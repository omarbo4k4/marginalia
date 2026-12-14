import { describe, it, expect } from "vitest";
import { tauriBridge } from "./bridge";

function setup(ret: unknown = "ok") {
  const calls: Array<[string, unknown]> = [];
  const fake = async (cmd: string, args?: Record<string, unknown>) => {
    calls.push([cmd, args]);
    return ret as never;
  };
  return { calls, bridge: tauriBridge(fake) };
}

describe("tauriBridge", () => {
  it("detect -> ai_detect", async () => {
    const { calls, bridge } = setup(true);
    expect(await bridge.detect()).toBe(true);
    expect(calls).toEqual([["ai_detect", { cli_path: undefined }]]);
  });
  it("detect forwards cliPath", async () => {
    const { calls, bridge } = setup(true);
    await bridge.detect("/x");
    expect(calls).toEqual([["ai_detect", { cli_path: "/x" }]]);
  });
  it("askCli forwards cliPath", async () => {
    const { calls, bridge } = setup("out");
    await bridge.askCli("P", "sonnet", "/x");
    expect(calls).toEqual([
      ["ai_ask_cli", { prompt: "P", model: "sonnet", cli_path: "/x" }],
    ]);
  });
  it("askCli -> ai_ask_cli", async () => {
    const { calls, bridge } = setup("out");
    expect(await bridge.askCli("P", "sonnet")).toBe("out");
    expect(calls).toEqual([
      ["ai_ask_cli", { prompt: "P", model: "sonnet", cli_path: undefined }],
    ]);
  });
  it("askApi -> ai_ask_api", async () => {
    const { calls, bridge } = setup("{json}");
    expect(await bridge.askApi("P", "haiku")).toBe("{json}");
    expect(calls).toEqual([["ai_ask_api", { prompt: "P", model: "haiku" }]]);
  });
  it("fetchUrlText -> fetch_url_text", async () => {
    const { calls, bridge } = setup("text");
    expect(await bridge.fetchUrlText("http://x")).toBe("text");
    expect(calls).toEqual([["fetch_url_text", { url: "http://x" }]]);
  });
  it("fetchUrlRaw -> fetch_url_raw", async () => {
    const { calls, bridge } = setup("<feed/>");
    expect(await bridge.fetchUrlRaw("https://x")).toBe("<feed/>");
    expect(calls).toEqual([["fetch_url_raw", { url: "https://x" }]]);
  });
  it("keychain commands", async () => {
    const { calls, bridge } = setup(true);
    await bridge.keychainSet("k");
    expect(await bridge.keychainHas()).toBe(true);
    await bridge.keychainClear();
    expect(calls).toEqual([
      ["keychain_set", { key: "k" }],
      ["keychain_has", undefined],
      ["keychain_clear", undefined],
    ]);
  });
});
