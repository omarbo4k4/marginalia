import { K, localStorageStore } from "./store/storage";
import { Engine } from "./content/engine";
import { explore } from "./content/explore";
import { makeDispatchSearch, makeDispatchSource } from "./content/dispatch";
import { makeFreeSource } from "./content/freeSource";
import { fetchPieces, mapSearch, searchUrl } from "./sources/wikipedia";
import { tauriBridge } from "./ai/bridge";
import { makeAiFetch, makeAiSearch } from "./ai/source";
import { mountApp } from "./ui/app";
import { DEFAULT_SETTINGS, type Lang, type Settings } from "./types";

const store = localStorageStore();
const bridge = tauriBridge();
const now = () => new Date();
const rng = Math.random;
const getSettings = (): Settings => ({
  ...DEFAULT_SETTINGS,
  ...store.getJSON<Partial<Settings>>(K.settings, {}),
});

const freeEngine = new Engine({
  store,
  fetchFeatured: makeFreeSource({ rawFetch: (u) => bridge.fetchUrlRaw(u) }),
  now,
  rng,
});
const aiEngine = new Engine({
  store,
  fetchFeatured: makeAiFetch({ bridge, store, getSettings }),
  now,
  rng,
  poolKey: K.aiPool,
  dailyKey: "marginalia.daily.ai",
});
const engine = makeDispatchSource(freeEngine, aiEngine, getSettings);

const defaultWikiSearch = (lang: Lang, topic: string) =>
  fetchPieces(searchUrl(lang, topic), mapSearch, lang);
const search = makeDispatchSearch(
  defaultWikiSearch,
  makeAiSearch({ bridge, store, getSettings }),
  getSettings,
);

const root = document.getElementById("app");
if (root) {
  void mountApp(root, {
    engine,
    store,
    bridge,
    explore: (topic, settings) => explore(topic, settings, { search }),
    now,
  });
}
