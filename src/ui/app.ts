import { DEFAULT_SETTINGS, type Lang, type Piece, type Settings } from "../types";
import { K, type Storage } from "../store/storage";
import { dir, t } from "../i18n/strings";
import { buildCard, buildSettings } from "./card";
import { SEED_TOPICS } from "../content/freeSource";
import { tauriBridge, type AiBridge } from "../ai/bridge";
import { estimateCostUSD, usageToday } from "../ai/usage";

/** What the UI needs from the content layer (Engine implements this). */
export interface ContentSource {
  daily(settings: Settings): Promise<Piece>;
  another(settings: Settings): Promise<Piece>;
  addInterest(genre: string): void;
  warm?(settings: Settings): void;
}

export interface AppDeps {
  engine: ContentSource;
  store: Storage;
  explore?: (topic: string, settings: Settings) => Promise<Piece[]>;
  now?: () => Date;
  bridge?: AiBridge;
}

export async function mountApp(root: HTMLElement, deps: AppDeps): Promise<void> {
  const now = deps.now ?? (() => new Date());
  const settings: Settings = {
    ...DEFAULT_SETTINGS,
    ...deps.store.getJSON<Partial<Settings>>(K.settings, {}),
  };
  let current: Piece | null = null;
  let exploreQueue: Piece[] = [];
  let showSettings = false;
  let error = false;
  let lastDailyDay = "";
  let cliDetected = false;
  let apiKeyPresent = false;
  let searching = false;

  const bridge = deps.bridge ?? tauriBridge();
  const CAP_STEP = 10;
  const persist = () => deps.store.setJSON(K.settings, settings);
  const dayKey = () => now().toISOString().slice(0, 10);
  const inTauri = typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
  if (inTauri) root.classList.add("tauri");

  function usageSummary() {
    const u = usageToday(deps.store, now());
    return {
      searches: u.searches,
      tokens: u.inputTokens + u.outputTokens,
      costUSD: Math.round(estimateCostUSD(u, settings.ai.model) * 100) / 100,
    };
  }

  const suggestions = (): string[] =>
    [...new Set([...settings.interests, ...SEED_TOPICS[settings.lang]])].slice(0, 8);

  async function runExplore(topic: string): Promise<void> {
    searching = true;
    render();
    try {
      const results = await deps.explore!(topic, settings);
      if (results.length) {
        current = results[0];
        exploreQueue = results.slice(1);
        error = false;
      }
    } catch {
      error = true;
    } finally {
      searching = false;
    }
    render();
  }

  function render(): void {
    const s = t(settings.lang);
    root.setAttribute("dir", dir(settings.lang));
    root.setAttribute("data-theme", settings.theme);
    if (error || !current) {
      root.innerHTML = `<div class="page main" dir="${dir(settings.lang)}"><div class="body"><p class="greeting">${s.offline}</p><div class="actions"><button class="btn" data-action="another">${s.another}</button></div></div></div>`;
      return;
    }
    root.innerHTML =
      buildCard(current, settings, s, now(), suggestions()) +
      (showSettings ? buildSettings(settings, s, usageSummary(), apiKeyPresent, cliDetected) : "");
    // Only offer the CLI connection when a `claude` CLI was actually detected.
    if (showSettings && !cliDetected) {
      root.querySelector('[data-action="ai-connect-cli"]')?.remove();
    }
    // While an Explore search is in flight, surface a lightweight "searching…"
    // state so the (now timeout-bounded) wait has visible feedback.
    if (searching) {
      const box = root.querySelector("[data-explore]");
      box?.classList.add("open", "searching");
      const hint = box?.querySelector(".hint");
      if (hint) hint.textContent = s.exploreSearching;
    }
  }

  // Refresh connection state shown in settings: whether a `claude` CLI is
  // present and whether an API key is actually stored (I2/I4).
  function refreshConnectState(): void {
    void bridge.detect(settings.ai.cliPath).then(
      (found) => {
        cliDetected = found;
        if (showSettings) render();
      },
      () => {},
    );
    void bridge.keychainHas().then(
      (has) => {
        apiKeyPresent = has;
        if (showSettings) render();
      },
      () => {},
    );
  }

  async function load(fn: () => Promise<Piece>): Promise<void> {
    exploreQueue = [];
    try {
      current = await fn();
      error = false;
    } catch {
      error = true;
    }
    render();
  }

  /** Load today's daily piece and remember which day it was for. */
  async function loadDaily(): Promise<void> {
    lastDailyDay = dayKey();
    await load(() => deps.engine.daily(settings));
  }

  // Reopening the laptop on a new day should greet you with a fresh card —
  // a login-only autostart would miss it on a machine that only sleeps.
  const onWake = () => {
    if (document.visibilityState === "hidden") return;
    if (dayKey() !== lastDailyDay) void loadDaily();
  };
  window.addEventListener("focus", onWake);
  document.addEventListener("visibilitychange", onWake);

  // Drag the frameless window by grabbing any non-interactive part of the card
  // (manual dragging is more reliable than data-tauri-drag-region, which only
  // fires when the pointer lands exactly on the attributed element).
  root.addEventListener("mousedown", (e) => {
    const me = e as MouseEvent;
    if (!inTauri || me.button !== 0) return;
    if ((e.target as HTMLElement).closest("a, input, button, [data-action]")) return;
    void (async () => {
      const { getCurrentWindow } = await import("@tauri-apps/api/window");
      await getCurrentWindow().startDragging();
    })();
  });

  root.addEventListener("click", (e) => {
    const el = (e.target as HTMLElement).closest("[data-action]");
    const action = el?.getAttribute("data-action");
    if (!action) return;
    switch (action) {
      case "another":
        if (exploreQueue.length) {
          current = exploreQueue.shift()!;
          error = false;
          render();
        } else {
          void load(() => deps.engine.another(settings));
        }
        break;
      case "star":
        if (current && current.title.trim() && !settings.interests.includes(current.title.trim())) {
          const term = current.title.trim();
          settings.interests = [...settings.interests, term];
          deps.engine.addInterest(term);
          persist();
          render();
        }
        break;
      case "interest-add": {
        const input = root.querySelector("#interest-input") as HTMLInputElement | null;
        const v = input?.value.trim() ?? "";
        if (v && !settings.interests.includes(v)) {
          settings.interests = [...settings.interests, v];
          persist();
          render();
        }
        break;
      }
      case "interest-remove": {
        const term = el?.getAttribute("data-interest");
        if (term != null) {
          settings.interests = settings.interests.filter((i) => i !== term);
          persist();
          render();
        }
        break;
      }
      case "explore-topic": {
        const topic = el?.getAttribute("data-topic");
        if (topic && deps.explore) void runExplore(topic);
        break;
      }
      case "explore-toggle":
        root.querySelector("[data-explore]")?.classList.toggle("open");
        (root.querySelector("#explore-input") as HTMLElement | null)?.focus();
        break;
      case "settings":
        showSettings = !showSettings;
        render();
        if (showSettings) refreshConnectState();
        break;
      case "ai-toggle":
        settings.ai = { ...settings.ai, enabled: !settings.ai.enabled };
        persist();
        if (settings.ai.enabled) {
          deps.engine.warm?.(settings);
          // Enabling with no connection must prompt to connect, never silently
          // serve free (spec §7.5) — open settings and surface the controls.
          if (settings.ai.connection === null) {
            showSettings = true;
            render();
            refreshConnectState();
            void loadDaily();
            break;
          }
        }
        render();
        void loadDaily();
        break;
      case "ai-test-cli":
        void bridge.detect(settings.ai.cliPath).then((f) => { cliDetected = f; render(); }, () => {});
        break;
      case "ai-set-cli-path": {
        const input = root.querySelector("#ai-cli-path") as HTMLInputElement | null;
        const v = (input?.value ?? "").trim();
        settings.ai = { ...settings.ai, cliPath: v || undefined };
        persist();
        void bridge.detect(settings.ai.cliPath).then((f) => { cliDetected = f; render(); }, () => {});
        break;
      }
      case "ai-connect-cli":
        settings.ai = { ...settings.ai, connection: "cli" };
        persist();
        render();
        break;
      case "ai-connect-api": {
        const value = (root.querySelector("#ai-key-input") as HTMLInputElement | null)?.value ?? "";
        if (!value) break;
        void (async () => {
          try {
            await bridge.keychainSet(value);
          } catch {
            return;
          }
          settings.ai = { ...settings.ai, connection: "api" };
          apiKeyPresent = true;
          persist();
          render();
        })();
        break;
      }
      case "ai-disconnect": {
        const was = settings.ai.connection;
        settings.ai = { ...settings.ai, connection: null };
        apiKeyPresent = false;
        persist();
        // A stored key is only cleared for the API path; the CLI path stores none.
        if (was === "api") void bridge.keychainClear().catch(() => {});
        render();
        break;
      }
      case "ai-cap-dec":
      case "ai-cap-inc": {
        const delta = action === "ai-cap-inc" ? CAP_STEP : -CAP_STEP;
        settings.ai = { ...settings.ai, dailyCap: Math.max(0, settings.ai.dailyCap + delta) };
        persist();
        render();
        break;
      }
      case "close":
        if (inTauri) {
          void (async () => {
            const { getCurrentWindow } = await import("@tauri-apps/api/window");
            await getCurrentWindow().close();
          })();
        }
        break;
      case "lang-en":
      case "lang-ar": {
        const lang: Lang = action === "lang-ar" ? "ar" : "en";
        if (lang !== settings.lang) {
          settings.lang = lang;
          persist();
          void loadDaily();
        }
        break;
      }
      case "learn-toggle":
        settings.learnInterests = !settings.learnInterests;
        persist();
        render();
        break;
      case "theme-light":
      case "theme-dark":
        settings.theme = action === "theme-dark" ? "dark" : "light";
        persist();
        render();
        break;
      case "length-short":
      case "length-paragraph":
      case "length-full":
        settings.length = action.slice("length-".length) as Settings["length"];
        persist();
        void loadDaily();
        break;
    }
  });

  root.addEventListener("keydown", (e) => {
    const ke = e as KeyboardEvent;
    const target = ke.target as HTMLElement;
    if (target.id === "explore-input" && ke.key === "Enter" && deps.explore) {
      void runExplore((target as HTMLInputElement).value);
    }
  });

  await loadDaily();
  deps.engine.warm?.(settings);
}
