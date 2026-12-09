import { localStorageStore } from "./store/storage";
import { Engine } from "./content/engine";
import { explore } from "./content/explore";
import { fetchPieces, featuredUrl, mapFeatured } from "./sources/wikipedia";
import { mountApp } from "./ui/app";
import type { Lang } from "./types";

const store = localStorageStore();
const engine = new Engine({
  store,
  fetchFeatured: (lang: Lang, date: Date) =>
    fetchPieces(featuredUrl(lang, date), mapFeatured, lang),
  now: () => new Date(),
  rng: Math.random,
});

const root = document.getElementById("app");
if (root) {
  void mountApp(root, { engine, store, explore, now: () => new Date() });
}
