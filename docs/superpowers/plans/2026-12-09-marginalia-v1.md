# Marginalia v1 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A runnable Marginalia app — one interesting, real, cited piece a day plus on-demand — that the owner can play with immediately in a browser, built so the same code wraps into a Tauri desktop widget later.

**Architecture:** Vanilla **TypeScript + Vite** front end (no framework — matches the approved mockup and ports cleanly into a Tauri webview). Pure logic modules (sources, selection, length, grounding, i18n, storage) are framework-free and unit-tested with **Vitest**; the UI layer renders the approved design and wires actions. Content in v1 comes from **Wikipedia REST + action APIs** (CORS-enabled, keyless). Persistence goes through a small `Storage` interface backed by `localStorage` now, so a Tauri filesystem backend can replace it with no caller changes. **Build order note (sequencing only, not a design change — Tauri is still the shipping target per the spec):** v1 runs as a local web app first so the owner can play with it without the one-time Rust/webkit toolchain install; Tauri packaging, autostart/tray, and AI mode are separate follow-up plans.

**Tech Stack:** TypeScript, Vite, Vitest, jsdom (DOM tests), native `fetch`. No runtime dependencies beyond dev tooling.

**Spec:** `docs/2026-12-09-marginalia-design.md`

## Global Constraints

- **Never invent, alter, or add a fact.** The text shown on a card is only ever the real source extract or a shortening of it — never generated. Copied verbatim from spec §4 anti-goals and §5.
- **Grounded check before display:** a card is shown only if its displayed text is contained in the source extract it cites (`grounding.isGrounded`). A piece that fails is discarded, not shown. (spec §5)
- **Free, no account, no API key** in v1. Keyless Wikipedia endpoints only. (spec §5)
- **Bilingual AR/EN, plain words, full RTL for Arabic**; each piece is **sourced in the chosen language** (e.g. `ar.wikipedia.org` for Arabic) — no machine translation. (spec §2, §7)
- **Every card carries a clickable source** (name + URL) and a genre. (spec §2)
- Personal project — when a repo is later created it is **public on GitHub `omarbo4k4` only, never work accounts** (not done in this plan). (memory: github-accounts)
- Node ≥ 20, npm. No pnpm/yarn.

## Review Focus

- **Offline / failed fetch at startup:** network down when the daily card is requested — the app should show a cached piece from the pool, or a calm "couldn't reach the shelves, try again" state, never a blank card or a thrown error. → Task 6 tests.
- **A source returns a stub / empty extract:** Wikipedia item with no or near-empty `extract` must be filtered out by the interestingness gate, not shown as an empty fact. → Task 4 tests.
- **Length preference longer than the source text:** "Full" when the extract is only two sentences must show what exists without padding, and "A few lines" must never cut mid-word into nonsense. → Task 5 tests.
- **Arabic text direction & digits:** Arabic selected must set `dir="rtl"` on the card and pull from the Arabic source host; Latin/Arabic mixed runs must not break layout. → Task 7 tests.
- **Seen-history exhaustion:** when every pooled candidate has been seen, selection must fall back (allow re-show oldest) rather than return `undefined` and crash "Another". → Task 6 tests.

---

### Task 1: Project scaffold & core types

**Files:**
- Create: `package.json`, `tsconfig.json`, `vite.config.ts`, `index.html`, `src/main.ts`, `src/types.ts`
- Test: `src/types.test.ts`

**Interfaces:**
- Produces: `Piece` = `{ id: string; genre: string; lang: 'en'|'ar'; title: string; text: string; sourceName: string; sourceUrl: string; sourceExtract: string }`; `LengthPref = 'short'|'paragraph'|'full'`; `Settings = { lang: 'en'|'ar'; learnInterests: boolean; length: LengthPref; interests: string[] }`; `DEFAULT_SETTINGS: Settings`.

- [ ] **Step 1:** Init `package.json` (type: module) with scripts `dev` (vite), `build` (tsc && vite build), `test` (vitest run), `test:watch` (vitest). Add devDeps: typescript, vite, vitest, jsdom, @types/node.
- [ ] **Step 2:** Add `tsconfig.json` (strict, moduleResolution bundler, lib DOM+ES2022) and `vite.config.ts` with vitest `test.environment: 'jsdom'`.
- [ ] **Step 3: Write the failing test** `src/types.test.ts`: `test('DEFAULT_SETTINGS has en, learnInterests true, paragraph length, empty interests')`.
- [ ] **Step 4:** Run `npx vitest run src/types.test.ts` — expect FAIL (module not found).
- [ ] **Step 5:** Implement `src/types.ts` with the types above and `DEFAULT_SETTINGS`. Minimal `index.html` + `src/main.ts` rendering nothing yet.
- [ ] **Step 6:** Run `npm install`, then `npx vitest run` — expect PASS. Run `npm run dev` once to confirm it serves.
- [ ] **Step 7: Commit** `chore: scaffold Marginalia v1 (vite + vitest) and core types`.

---

### Task 2: Storage layer

**Files:**
- Create: `src/store/storage.ts`
- Test: `src/store/storage.test.ts`

**Interfaces:**
- Produces: `interface Storage { getJSON<T>(key: string, fallback: T): T; setJSON<T>(key: string, value: T): void }`; `localStorageStore(): Storage`; keys constants `K.settings`, `K.seen`, `K.pool`.

- [ ] **Step 1: Write failing tests:** round-trips an object; returns `fallback` for a missing key; returns `fallback` (not throw) on corrupt JSON.
- [ ] **Step 2:** Run the test — expect FAIL.
- [ ] **Step 3:** Implement `localStorageStore()` over `globalThis.localStorage` with try/catch → fallback. Export `K` key constants.
- [ ] **Step 4:** Run tests — expect PASS.
- [ ] **Step 5: Commit** `feat: typed localStorage-backed Storage with safe fallbacks`.

---

### Task 3: Wikipedia source adapter

**Files:**
- Create: `src/sources/wikipedia.ts`, `src/sources/fixtures/featured-en.json` (trimmed real sample), `src/sources/fixtures/search-en.json`
- Test: `src/sources/wikipedia.test.ts`

**Interfaces:**
- Consumes: `Piece`, lang from Task 1.
- Produces: `mapFeatured(json: unknown, lang: 'en'|'ar'): Piece[]` (maps `tfa`→genre "Featured", each `onthisday`→"History", `mostread.articles`→"Popular"); `featuredUrl(lang, date: Date): string`; `searchUrl(lang, topic: string): string`; `mapSearch(json: unknown, lang): Piece[]`; `fetchPieces(url: string, map): Promise<Piece[]>`. Each Piece sets `sourceName` = "Wikipedia" (localized in Task 7), `sourceUrl` = the article URL, `text`/`sourceExtract` = the article `extract`.

- [ ] **Step 1: Write failing tests** against the fixtures: `mapFeatured` yields pieces with non-empty `text`, correct `genre` per section, `sourceUrl` populated, `lang` set; items lacking `extract` are still mapped (filtering happens in Task 4, assert `text===''` passes through); `featuredUrl('ar', date)` contains `ar.wikipedia.org` and the zero-padded date; `mapSearch` maps titles+snippets to pieces with genre "Topic".
- [ ] **Step 2:** Run — expect FAIL.
- [ ] **Step 3:** Implement the pure mappers and URL builders; `fetchPieces` wraps `fetch(url)` → `res.json()` → `map`. Keep `fetch` injectable (default `globalThis.fetch`) for testability.
- [ ] **Step 4:** Run — expect PASS.
- [ ] **Step 5: Commit** `feat: Wikipedia featured/on-this-day/search adapter`.

---

### Task 4: Interestingness gate & weighted selection

**Files:**
- Create: `src/content/interestingness.ts`
- Test: `src/content/interestingness.test.ts`

**Interfaces:**
- Consumes: `Piece`, `Settings`.
- Produces: `isInteresting(p: Piece): boolean` (reject empty/`<`120-char extract, reject disambiguation/list titles); `score(p: Piece, interests: string[]): number` (base by genre: History/Featured high; +weight when title/genre matches an interest); `pickBest(pieces: Piece[], opts: { seen: string[]; interests: string[]; weight: boolean }): Piece | undefined` (filter `isInteresting`, drop `seen`, then highest `score` with small random tie-break; `weight:false` ignores interests).

- [ ] **Step 1: Write failing tests:** stub extract rejected; healthy piece accepted; with `weight:true` a piece whose genre is in interests outranks one that isn't; with `weight:false` interests are ignored; all-seen input → `undefined` (the exhaustion case is handled by the caller in Task 6).
- [ ] **Step 2:** Run — expect FAIL.
- [ ] **Step 3:** Implement the three functions.
- [ ] **Step 4:** Run — expect PASS.
- [ ] **Step 5: Commit** `feat: interestingness filter and interest-weighted selection`.

---

### Task 5: Length shaping & grounded check

**Files:**
- Create: `src/content/length.ts`, `src/content/grounding.ts`
- Test: `src/content/length.test.ts`, `src/content/grounding.test.ts`

**Interfaces:**
- Produces: `shape(extract: string, pref: LengthPref): string` (`short`=first ~2 sentences, `paragraph`=first ~5, `full`=whole extract; always whole words, never pads beyond `extract`); `isGrounded(shown: string, sourceExtract: string): boolean` (true iff `shown` is a prefix/substring of the normalized `sourceExtract`).

- [ ] **Step 1: Write failing tests (length):** `short` of a 6-sentence extract returns ≤2 sentences; `full` of a 2-sentence extract returns exactly those 2 (no padding); no output exceeds the source length; never cuts mid-word.
- [ ] **Step 2: Write failing tests (grounding):** `isGrounded(shape(e,'short'), e)` is true for any `e`; an altered string with an added clause is false; whitespace/`…` differences normalize to true.
- [ ] **Step 3:** Run both — expect FAIL.
- [ ] **Step 4:** Implement `shape` (sentence split on `.!?؟`, rejoin) and `isGrounded` (normalize whitespace/ellipsis, substring test).
- [ ] **Step 5:** Run — expect PASS.
- [ ] **Step 6: Commit** `feat: length shaping bounded by source + grounded containment check`.

---

### Task 6: Content engine (pool, daily pick, another, seen-history)

**Files:**
- Create: `src/content/engine.ts`
- Test: `src/content/engine.test.ts`

**Interfaces:**
- Consumes: Tasks 2–5, `fetchPieces`/url builders (Task 3).
- Produces: class/factory `Engine(deps: { store: Storage; fetchFeatured: (lang,date)=>Promise<Piece[]>; now: ()=>Date; rng: ()=>number })` with: `daily(settings): Promise<Piece>` (deterministic per calendar day via date seed; refills pool when low; applies `pickBest`; records seen; **on fetch error returns a pooled piece, else throws `NoContentError`**); `another(settings): Promise<Piece>`; `markSeen(id)`; `addInterest(genre)`. Exhaustion: when every candidate is seen, re-show the oldest-seen rather than fail.

- [ ] **Step 1: Write failing tests** with a fake `fetchFeatured` and injected `now`/`rng`: `daily` twice on the same day returns the same piece; next day differs; `another` returns a not-recently-seen piece and records it; **all-seen → returns oldest-seen (no throw)**; **fetch rejects but pool has items → returns a pooled piece**; fetch rejects and pool empty → throws `NoContentError`.
- [ ] **Step 2:** Run — expect FAIL.
- [ ] **Step 3:** Implement `Engine` using `pickBest`, `shape`, `isGrounded` (skip ungrounded candidates), and the pool/seen in `Storage`.
- [ ] **Step 4:** Run — expect PASS.
- [ ] **Step 5: Commit** `feat: content engine with daily pick, pool, seen-history and offline fallback`.

---

### Task 7: i18n & localization

**Files:**
- Create: `src/i18n/strings.ts`
- Test: `src/i18n/strings.test.ts`

**Interfaces:**
- Produces: `t(lang: 'en'|'ar'): Dict` (UI strings: greeting, another, explore, addInterest, settings, length labels, verified, sourceName "Wikipedia"/"ويكيبيديا"); `dir(lang): 'ltr'|'rtl'`; `wikiHost(lang): string` (`en.wikipedia.org` / `ar.wikipedia.org`); `formatDate(d, lang): string`.

- [ ] **Step 1: Write failing tests:** every key present in both `en` and `ar` dicts (same key set); `dir('ar')==='rtl'`; `wikiHost('ar')` contains `ar.wikipedia.org`.
- [ ] **Step 2:** Run — expect FAIL.
- [ ] **Step 3:** Implement dicts + helpers. Wire `wikiHost` into Task 3's url builders if not already.
- [ ] **Step 4:** Run — expect PASS.
- [ ] **Step 5: Commit** `feat: EN/AR strings, direction, Arabic Wikipedia host`.

---

### Task 8: Explore-a-topic

**Files:**
- Create: `src/content/explore.ts`
- Test: `src/content/explore.test.ts`

**Interfaces:**
- Consumes: Task 3 search adapter, Tasks 4–5.
- Produces: `explore(topic: string, settings, deps): Promise<Piece[]>` — queries search in the chosen language, maps to pieces, applies `isInteresting`, shapes to the length pref, keeps only grounded ones, returns up to 5.

- [ ] **Step 1: Write failing test** with a fake search fetch: returns ≤5 grounded, interesting pieces for a topic; empty topic → empty array.
- [ ] **Step 2:** Run — expect FAIL.
- [ ] **Step 3:** Implement `explore`.
- [ ] **Step 4:** Run — expect PASS.
- [ ] **Step 5: Commit** `feat: explore-a-topic search over Wikipedia in chosen language`.

---

### Task 9: UI — the card, settings, and wiring (the playable app)

**Files:**
- Create: `src/ui/card.ts`, `src/ui/settings.ts`, `src/ui/app.ts`, `src/styles.css`
- Modify: `src/main.ts`, `index.html`
- Test: `src/ui/app.test.ts` (jsdom)

**Interfaces:**
- Consumes: `Engine` (Task 6), `explore` (Task 8), `t`/`dir` (Task 7), `Settings`/`Storage` (Tasks 1–2).
- Produces: `renderCard(root, piece, settings): void`; `mountApp(root, deps): Promise<void>` wiring Another, star→addInterest (persist), Explore (reveal input → run `explore`), language toggle (swap `dir`+strings+re-pick), length control, settings panel. Styles port the approved mockup (`docs/mockups/marginalia-mockup.html`): dark desk, aged-paper card, red-pencil asterisk + hand-drawn underline on the key phrase, vertical margin genre, ink-blue footnote source with verified tick. **Long text: the card body scrolls while source row + actions stay pinned.**

- [ ] **Step 1: Write failing jsdom tests:** after `mountApp` a card renders with text, a genre, and a source `<a>` with `href`; clicking Another calls the engine and swaps text; clicking the star adds the genre to `settings.interests` and persists via Storage; switching to Arabic sets `dir="rtl"` on the card root.
- [ ] **Step 2:** Run — expect FAIL.
- [ ] **Step 3:** Implement `card.ts`, `settings.ts`, `app.ts`, port `styles.css` from the mockup, wire `main.ts`. Render the underline as the one load animation; respect `prefers-reduced-motion`.
- [ ] **Step 4:** Run — expect PASS.
- [ ] **Step 5:** Manual check: `npm run dev`, confirm daily card, Another, star, Explore, EN/AR toggle, length setting, and scrolling of a long piece all work against live Wikipedia.
- [ ] **Step 6: Commit** `feat: Marginalia card + settings UI; playable v1`.

---

### Task 10: README & run notes

**Files:**
- Create: `README.md`, `.gitignore`
- Test: none (docs).

- [ ] **Step 1:** Write `README.md`: what Marginalia is (the spec's story in brief), `npm install` / `npm run dev` to play, `npm test`, the no-invention guarantee, and a "Next: Tauri desktop packaging and optional AI mode" section. `.gitignore` for `node_modules`, `dist`.
- [ ] **Step 2:** Fold this task into the final commit: `docs: README and run instructions`.

---

## Out of scope for this plan (separate follow-up plans)

- **Tauri packaging** — Rust + webkit toolchain (needs the owner's `sudo apt` once), window/tray, **login autostart + wake/day-rollover refresh**, cross-platform installers. (Rust/cargo/webkit not yet installed on the laptop.)
- **AI mode** — connect the user's own Claude (local `claude` CLI or pasted API key), whole-web search, grounded verification of AI output, settings connect-flow.
- **Later features** — chat / "dig deeper", selectable themes, brand kit + social posts.
