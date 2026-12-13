import type { AiModel } from "../types";

export type InvokeFn = <T = unknown>(
  cmd: string,
  args?: Record<string, unknown>,
) => Promise<T>;

export interface AiBridge {
  detect(): Promise<boolean>;
  /** Raw CLI stdout (JSON envelope). */
  askCli(prompt: string, model: AiModel): Promise<string>;
  /** Raw Messages API response JSON. */
  askApi(prompt: string, model: AiModel): Promise<string>;
  fetchUrlText(url: string): Promise<string>;
  keychainSet(key: string): Promise<void>;
  keychainHas(): Promise<boolean>;
  keychainClear(): Promise<void>;
}

// Imported lazily so the module loads where Tauri is absent (jsdom, plain browser).
const realInvoke: InvokeFn = async (cmd, args) => {
  const { invoke } = await import("@tauri-apps/api/core");
  return invoke(cmd, args);
};

export function tauriBridge(invokeFn: InvokeFn = realInvoke): AiBridge {
  return {
    detect: () => invokeFn<boolean>("ai_detect"),
    askCli: (prompt, model) => invokeFn<string>("ai_ask_cli", { prompt, model }),
    askApi: (prompt, model) => invokeFn<string>("ai_ask_api", { prompt, model }),
    fetchUrlText: (url) => invokeFn<string>("fetch_url_text", { url }),
    keychainSet: (key) => invokeFn<void>("keychain_set", { key }),
    keychainHas: () => invokeFn<boolean>("keychain_has"),
    keychainClear: () => invokeFn<void>("keychain_clear"),
  };
}
