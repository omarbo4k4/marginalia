import { DEFAULT_SETTINGS, type Lang, type Piece, type Settings } from "../types";
import { K, type Storage } from "../store/storage";
import { dir, t } from "../i18n/strings";
import { buildCard, buildSettings } from "./card";

/** What the UI needs from the content layer (Engine implements this). */
export interface ContentSource {
  daily(settings: Settings): Promise<Piece>;
  another(settings: Settings): Promise<Piece>;
  addInterest(genre: string): void;
}

export interface AppDeps {
  engine: ContentSource;
  store: Storage;
  explore?: (topic: string, settings: Settings) => Promise<Piece[]>;
  now?: () => Date;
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

  const persist = () => deps.store.setJSON(K.settings, settings);

  function render(): void {
    const s = t(settings.lang);
    root.setAttribute("dir", dir(settings.lang));
    if (error || !current) {
      root.innerHTML = `<div class="page main" dir="${dir(settings.lang)}"><div class="body"><p class="greeting">${s.offline}</p><div class="actions"><button class="btn" data-action="another">${s.another}</button></div></div></div>`;
      return;
    }
    root.innerHTML =
      buildCard(current, settings, s, now()) +
      (showSettings ? buildSettings(settings, s) : "");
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
        if (current && !settings.interests.includes(current.genre)) {
          settings.interests = [...settings.interests, current.genre];
          deps.engine.addInterest(current.genre);
          persist();
          render();
        }
        break;
      case "explore-toggle":
        root.querySelector("[data-explore]")?.classList.toggle("open");
        (root.querySelector("#explore-input") as HTMLElement | null)?.focus();
        break;
      case "settings":
        showSettings = !showSettings;
        render();
        break;
      case "lang-en":
      case "lang-ar": {
        const lang: Lang = action === "lang-ar" ? "ar" : "en";
        if (lang !== settings.lang) {
          settings.lang = lang;
          persist();
          void load(() => deps.engine.daily(settings));
        }
        break;
      }
      case "learn-toggle":
        settings.learnInterests = !settings.learnInterests;
        persist();
        render();
        break;
      case "length-short":
      case "length-paragraph":
      case "length-full":
        settings.length = action.slice("length-".length) as Settings["length"];
        persist();
        void load(() => deps.engine.daily(settings));
        break;
    }
  });

  root.addEventListener("keydown", (e) => {
    const ke = e as KeyboardEvent;
    const target = ke.target as HTMLElement;
    if (target.id === "explore-input" && ke.key === "Enter" && deps.explore) {
      const topic = (target as HTMLInputElement).value;
      void (async () => {
        try {
          const results = await deps.explore!(topic, settings);
          if (results.length) {
            current = results[0];
            exploreQueue = results.slice(1);
            error = false;
          }
        } catch {
          error = true;
        }
        render();
      })();
    }
  });

  await load(() => deps.engine.daily(settings));
}
