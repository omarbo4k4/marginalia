# Marginalia AI Mode Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add an opt-in AI mode that powers the daily card, "Another", and "Explore" from the user's own Claude searching the web, with every shown fact independently re-verified against its live source before display.

**Architecture:** Nearly all logic lives in pure, injectable TypeScript (parsers, reputable-domain check, verification, usage/cap/cost, prompt, AI source) tested under vitest, mirroring the existing DI seams (`fetchFeatured`, `deps.search`, `EngineDeps`). A thin Rust command layer does only what the webview cannot: run the local `claude`, call the Anthropic API, and fetch arbitrary pages for verification. AI runs as a *second* `Engine` instance (its own pool, shared seen-set) selected by a `DispatchSource` that falls back to the free Engine. The UI never blocks on a live call — it always reads from the pool.

**Tech Stack:** TypeScript + Vite + Vitest (jsdom); Tauri v2 (Rust); new crates `reqwest` + `keyring`; `invoke` from `@tauri-apps/api/core`.

**Spec:** `docs/2026-12-13-marginalia-ai-mode-design.md`

## Global Constraints

- Nothing reaches a card unless, in this session, the quoted sentence was re-fetched and found on the live page (`isGrounded(quote, pageText)`); a failed candidate is discarded, never shown.
- Every AI-cited page must be **https** and on the **reputable-domain allowlist** — enforced in the app, not just the prompt.
- The API key lives in the **OS keychain only** — never localStorage, never a file, never logged, never sent anywhere but `api.anthropic.com`.
- AI mode is **off by default**; when off, free mode behaves exactly as today (all existing tests stay green).
- The UI **never blocks on a live AI call**; AI pieces are served from a pre-filled pool, refilled in the background.
- The driving model is a **lean tier**, pinned and configurable (`"sonnet"` default, `"haiku"` for cost) — never the user's heavy default.
- No Claude Agent SDK, no agent frameworks, no copied assistant-repo code — plain libraries only.
- Personal repo `omarbo4k4` only; the exact AI prompt wording is reviewed with the owner before ship.

## Review Focus

- **Claude returns non-JSON / malformed output** → `parseCandidates` must return `[]` (never throw), so the source falls back rather than crashing — pinned in Task 4.
- **Quote differs from the page by whitespace / HTML entities / Arabic diacritics** → `isGrounded` normalization must still match true quotes, or every card silently becomes a free pick — pinned in Task 5.
- **A reputable page returns little/no text (JS-rendered) or the fetch errors** → candidate dropped gracefully, fallback still yields a card, no dead UI — pinned in Tasks 5 and 11.
- **Daily search cap reached mid-session** → no search is attempted and the user still gets a card (pool or free fallback), never an error — pinned in Tasks 6, 8, 11.
- **connection is `"api"` but no key in the keychain** (user cleared it) → `askApi` fails gracefully → fallback, and the connect UI shows not-connected — pinned in Tasks 8 and 15.

---

### Task 1: Types & settings scaffolding

**Files:**
- Modify: `src/types.ts`
- Test: `src/types.test.ts`

**Interfaces:**
- Produces: `Piece` gains optional `origin?: "ai" | "free"` and `quote?: string`. New `AiModel = "sonnet" | "haiku"`. New `AiSettings { enabled: boolean; connection: "cli" | "api" | null; model: AiModel; dailyCap: number }`. `Settings` gains `ai: AiSettings`. `DEFAULT_SETTINGS.ai = { enabled: false, connection: null, model: "sonnet", dailyCap: 50 }`.

- [ ] **Step 1: Write the failing test** — in `src/types.test.ts`:
```ts
test("AI mode is off and unconnected by default", () => {
  expect(DEFAULT_SETTINGS.ai).toEqual({ enabled: false, connection: null, model: "sonnet", dailyCap: 50 });
});
```
- [ ] **Step 2: Run `npx vitest run src/types.test.ts` — expect FAIL (ai undefined).**
- [ ] **Step 3: Add the optional `Piece` fields, `AiModel`, `AiSettings`, the `Settings.ai` field, and the default.** Keep `origin`/`quote` optional so free-mode code is untouched.
- [ ] **Step 4: Run the test — expect PASS.**
- [ ] **Step 5: Commit** `feat(types): AI mode settings and Piece origin/quote fields`.

---

### Task 2: AI bridge (TS wrapper over Tauri commands)

**Files:**
- Create: `src/ai/bridge.ts`
- Test: `src/ai/bridge.test.ts`

**Interfaces:**
- Produces:
```ts
export interface AiBridge {
  detect(): Promise<boolean>;
  askCli(prompt: string, model: AiModel): Promise<string>;   // raw CLI stdout (JSON envelope)
  askApi(prompt: string, model: AiModel): Promise<string>;   // raw Messages API response JSON
  fetchUrlText(url: string): Promise<string>;
  keychainSet(key: string): Promise<void>;
  keychainHas(): Promise<boolean>;
  keychainClear(): Promise<void>;
}
export function tauriBridge(invokeFn?: InvokeFn): AiBridge; // defaults to invoke from @tauri-apps/api/core
```
Each method calls `invokeFn("<command>", args)` with the command names from Task 12 (`ai_detect`, `ai_ask_cli`, `ai_ask_api`, `fetch_url_text`, `keychain_set`, `keychain_has`, `keychain_clear`).

- [ ] **Step 1: Write the failing test** — inject a fake `invokeFn` recording `(cmd, args)`; assert `askApi("P","haiku")` calls `invoke("ai_ask_api", { prompt: "P", model: "haiku" })` and returns its resolved value; assert `detect()` maps to `ai_detect`.
- [ ] **Step 2: Run `npx vitest run src/ai/bridge.test.ts` — expect FAIL (module missing).**
- [ ] **Step 3: Implement `tauriBridge`**, importing `invoke` lazily so the module loads under jsdom; `invokeFn` param overrides it in tests.
- [ ] **Step 4: Run the test — expect PASS.**
- [ ] **Step 5: Commit** `feat(ai): typed bridge over Tauri commands`.

---

### Task 3: Reputable-domain allowlist

**Files:**
- Create: `src/ai/reputable.ts`
- Test: `src/ai/reputable.test.ts`

**Interfaces:**
- Produces: `export function isReputable(url: string): boolean` — true only when the URL is https and its host equals or is a subdomain of an allowlisted domain. `export const REPUTABLE_DOMAINS: string[]` — starter set (e.g. `wikipedia.org`, `britannica.com`, `nature.com`, `science.org`, `si.edu`, `nasa.gov`, `bbc.com`, `nationalgeographic.com`, `*.edu`, `*.gov`, `*.ac.uk`). *(Builder proposes the full starter list; owner may tweak — see design §8.)*

- [ ] **Step 1: Write the failing test** — `isReputable("https://en.wikipedia.org/wiki/X")` → true; `https://cs.stanford.edu/...` → true; `https://random-blog.example.com/x` → false; `http://en.wikipedia.org/...` (not https) → false; a malformed URL → false.
- [ ] **Step 2: Run `npx vitest run src/ai/reputable.test.ts` — expect FAIL.**
- [ ] **Step 3: Implement** with `new URL()` host parsing and suffix matching; `.edu`/`.gov`/`.ac.uk` handled as TLD-suffix rules.
- [ ] **Step 4: Run the test — expect PASS.**
- [ ] **Step 5: Commit** `feat(ai): reputable-domain allowlist`.

---

### Task 4: Candidate & response parsers

**Files:**
- Create: `src/ai/parse.ts`
- Create: `src/ai/fixtures/cli-result.json`, `src/ai/fixtures/api-result.json` (trimmed real shapes)
- Test: `src/ai/parse.test.ts`

**Interfaces:**
- Produces:
```ts
export interface Candidate { title: string; genre: string; fact: string; sourceUrl: string; quote: string; }
export interface AiUsage { inputTokens: number; outputTokens: number; searches: number; }
export function parseCandidates(modelText: string): Candidate[];       // [] on malformed or missing fields
export function parseCliResult(raw: string): { text: string; usage: AiUsage };  // CLI envelope: .result + usage/modelUsage + web_search_requests
export function parseApiResult(raw: string): { text: string; usage: AiUsage };  // Messages API: concatenated text blocks + usage.*
```

- [ ] **Step 1: Write the failing tests** — `parseCandidates` on a valid JSON array returns typed candidates; on `"not json"` returns `[]`; on an array with a missing `quote` field skips that item. `parseCliResult(cliFixture)` returns the inner `result` text and `{inputTokens, outputTokens, searches}` summed across models. `parseApiResult(apiFixture)` returns joined text and usage with `searches` from `server_tool_use.web_search_requests`.
- [ ] **Step 2: Run `npx vitest run src/ai/parse.test.ts` — expect FAIL.**
- [ ] **Step 3: Implement the three parsers.** `parseCandidates` tolerates fenced ```json blocks by extracting the first JSON array; wrap all JSON.parse in try/catch returning `[]`/zero-usage.
- [ ] **Step 4: Run the tests — expect PASS.**
- [ ] **Step 5: Commit** `feat(ai): parse Claude CLI/API responses and candidates`.

---

### Task 5: Candidate verification

**Files:**
- Create: `src/ai/verify.ts`
- Test: `src/ai/verify.test.ts`

**Interfaces:**
- Consumes: `Candidate` (Task 4), `AiBridge` (Task 2), `isReputable` (Task 3), `isGrounded` (`src/content/grounding.ts`).
- Produces: `export function verifyCandidate(c: Candidate, lang: Lang, bridge: Pick<AiBridge,"fetchUrlText">): Promise<Piece | null>`. On success returns a Piece `{ id: lang+":"+sourceUrl, genre, lang, title, text: fact, sourceName: host, sourceUrl, sourceExtract: fact, quote, origin: "ai" }`.

- [ ] **Step 1: Write the failing tests** — reputable+grounded (fake `fetchUrlText` returns page text containing the quote) → a Piece with `origin:"ai"`, `quote` set, `text === fact`; non-reputable url → `null`; page text that does **not** contain the quote → `null`; a quote that matches only after whitespace/entity normalization still grounds (relies on `isGrounded`'s normalize) → Piece; `fetchUrlText` rejects → `null` (no throw).
- [ ] **Step 2: Run `npx vitest run src/ai/verify.test.ts` — expect FAIL.**
- [ ] **Step 3: Implement**: https+reputable gate → `fetchUrlText` (try/catch → null) → `isGrounded(quote, pageText)` → build Piece.
- [ ] **Step 4: Run the tests — expect PASS.**
- [ ] **Step 5: Commit** `feat(ai): re-fetch-and-verify candidate grounding`.

---

### Task 6: Usage, cap & cost

**Files:**
- Create: `src/ai/usage.ts`
- Modify: `src/store/storage.ts` (add `aiUsage: "marginalia.ai.usage"` to `K`)
- Test: `src/ai/usage.test.ts`

**Interfaces:**
- Consumes: `Storage`, `AiUsage` (Task 4), `AiSettings`/`AiModel` (Task 1).
- Produces: `usageToday(store, now): AiUsage` (zeroed when the stored day ≠ today); `recordUsage(store, u: AiUsage, now): void` (adds to today, resetting on new day); `capReached(store, settings, now): boolean` (true when `dailyCap > 0` and today's searches ≥ cap); `estimateCostUSD(u: AiUsage, model: AiModel): number`.

- [ ] **Step 1: Write the failing tests** — two `recordUsage` calls accumulate; a record with `now` on a new day resets to that call's values; `capReached` true at the cap and false when `dailyCap === 0`; `estimateCostUSD` for `{inputTokens:20000, outputTokens:1000, searches:1}` on `"haiku"` is within a cent of the hand-computed value (search $0.01 + tokens), and higher on `"sonnet"`.
- [ ] **Step 2: Run `npx vitest run src/ai/usage.test.ts` — expect FAIL.**
- [ ] **Step 3: Implement**, with a small per-model rate table (input/output $/MTok + $0.01/search) as a module constant. *(Rates are my call; builder keeps them in one named constant for easy update — design §8.)*
- [ ] **Step 4: Run the tests — expect PASS.**
- [ ] **Step 5: Commit** `feat(ai): usage tracking, daily cap, cost estimate`.

---

### Task 7: AI prompt builder

**Files:**
- Create: `src/ai/prompt.ts`
- Test: `src/ai/prompt.test.ts`

**Interfaces:**
- Produces: `export function buildPrompt(lang: Lang, opts: { interests?: string[]; topic?: string }, reputable: string[]): string`.

- [ ] **Step 1: Write the failing tests** — the prompt contains the language name for `"ar"`; demands **strict JSON** output and the exact field names (`fact`, `sourceUrl`, `quote`); instructs an **exact verbatim quote** and **reputable sources**; includes the interest genres when `interests` is non-empty and omits that clause when empty; includes the topic when `topic` is given (Explore) and asks for a *surprising* pick when it is not (daily).
- [ ] **Step 2: Run `npx vitest run src/ai/prompt.test.ts` — expect FAIL.**
- [ ] **Step 3: Implement** the guarded prompt from design §7.1. *(Exact wording is reviewed with the owner before ship — Global Constraints.)*
- [ ] **Step 4: Run the tests — expect PASS.**
- [ ] **Step 5: Commit** `feat(ai): guarded prompt builder`.

---

### Task 8: AI source (fetch + search)

**Files:**
- Create: `src/ai/source.ts`
- Test: `src/ai/source.test.ts`

**Interfaces:**
- Consumes: `AiBridge`, `Storage`, `Settings`; `buildPrompt` (7); `parseCliResult`/`parseApiResult`/`parseCandidates` (4); `verifyCandidate` (5); `recordUsage`/`capReached` (6).
- Produces:
```ts
export interface AiDeps { bridge: AiBridge; store: Storage; getSettings: () => Settings; verify?: typeof verifyCandidate; }
export function makeAiFetch(deps: AiDeps): (lang: Lang, date: Date) => Promise<Piece[]>;   // daily/another source
export function makeAiSearch(deps: AiDeps): (lang: Lang, topic: string) => Promise<Piece[]>; // explore source
```
Each: if `capReached` → return `[]`. Else build prompt (passing `settings.learnInterests ? settings.interests : []` as `interests`, and the `topic` for `makeAiSearch`) → `askCli`/`askApi` per `settings.ai.connection` and `model` → parse envelope → `parseCandidates` → `verify` each → `recordUsage(parsed.usage)` → return verified pieces.

- [ ] **Step 1: Write the failing tests** (fake bridge + in-memory store) — happy path: `askApi` returns an envelope with two candidates both grounded by `fetchUrlText` → two `origin:"ai"` pieces, and usage recorded; `connection:"cli"` routes through `askCli`; `capReached` (store pre-seeded at cap) → returns `[]` and bridge is **not** called; candidates that fail verification are omitted; `askApi` rejects → returns `[]` (no throw).
- [ ] **Step 2: Run `npx vitest run src/ai/source.test.ts` — expect FAIL.**
- [ ] **Step 3: Implement** `makeAiFetch`/`makeAiSearch` (share an internal helper differing only in the prompt `opts`). Record usage even when nothing verifies (the search still happened).
- [ ] **Step 4: Run the tests — expect PASS.**
- [ ] **Step 5: Commit** `feat(ai): AI content source for daily and explore`.

---

### Task 9: Engine pool/daily key parameterization

**Files:**
- Modify: `src/content/engine.ts`
- Modify: `src/store/storage.ts` (add `aiPool: "marginalia.ai.pool"` to `K`)
- Test: `src/content/engine.test.ts`

**Interfaces:**
- Produces: `EngineDeps` gains optional `poolKey?: string` (default `K.pool`) and `dailyKey?: string` (default `"marginalia.daily"`). New public methods: `refill(lang): Promise<void>` (the current `ensurePool`, made public) and `peekDaily(settings): Piece` / `peekAnother(settings): Piece` — select from the **current pool without fetching**, applying the same grounding assert, daily-record, and `markSeen` as today, and throwing `NoContentError` when the pool holds nothing. `daily`/`another` are refactored to `await this.refill(lang)` then the matching `peek*`, preserving today's behavior exactly.

- [ ] **Step 1: Write the failing tests** — an Engine built with `poolKey: K.aiPool` writes its pool under `marginalia.ai.pool` and leaves `marginalia.pool` untouched; `peekDaily` with a non-empty pool returns a piece **without** calling `fetchFeatured` (spy asserts zero calls) and marks it seen; `peekDaily` on an empty pool throws `NoContentError`; `daily` still refills then returns (existing behavior).
- [ ] **Step 2: Run `npx vitest run src/content/engine.test.ts` — expect FAIL.**
- [ ] **Step 3: Add the (defaulted) key options; extract `refill`/`peekDaily`/`peekAnother` and re-express `daily`/`another` in terms of them.** No behavior change at defaults.
- [ ] **Step 4: Run the test — expect PASS (all existing engine tests included).**
- [ ] **Step 5: Commit** `refactor(engine): configurable keys + non-blocking peek/refill split`.

---

### Task 10: AI pieces clear the interestingness bar

**Files:**
- Modify: `src/content/interestingness.ts`
- Test: `src/content/interestingness.test.ts`

**Interfaces:**
- Produces: `isInteresting` returns `true` immediately for `p.origin === "ai"` (AI pieces are pre-vetted and may be short).

- [ ] **Step 1: Write the failing test** — a 40-char `origin:"ai"` piece is interesting; a 40-char piece without origin is still not; a `"list of…"` AI piece is still interesting (origin wins).
- [ ] **Step 2: Run `npx vitest run src/content/interestingness.test.ts` — expect FAIL.**
- [ ] **Step 3: Add the `origin === "ai"` early-return at the top of `isInteresting`.**
- [ ] **Step 4: Run the test — expect PASS.**
- [ ] **Step 5: Commit** `feat(content): AI pieces bypass the free-mode interest bar`.

---

### Task 11: Dispatch source & explore (fallback to free)

**Files:**
- Create: `src/content/dispatch.ts`
- Test: `src/content/dispatch.test.ts`

**Interfaces:**
- Consumes: `Engine` (9), `ContentSource` (`src/ui/app.ts`), `makeAiSearch` (8), `explore` (`src/content/explore.ts`), `Settings`.
- Produces:
```ts
export function makeDispatchSource(free: Engine, ai: Engine, getSettings: () => Settings): ContentSource;
export function makeDispatchSearch(freeSearch: Search, aiSearch: Search, getSettings: () => Settings): Search;
// Search = (lang: Lang, topic: string) => Promise<Piece[]>
```
`ContentSource` (in `src/ui/app.ts`) gains an optional `warm?(settings): void`.
`daily`/`another`: when `settings.ai.enabled && settings.ai.connection`, serve **instantly** from the AI pool via `ai.peekDaily`/`ai.peekAnother` and fire `void ai.refill(lang)` in the background (never awaited — this is what keeps the UI from blocking on a ~2-min search). On `NoContentError` (cold/empty AI pool) → still fire `void ai.refill(lang)`, then return `await free.daily(settings)` (its absent `origin:"ai"` is what the card reads as the fallback free pick). AI off → the free engine. `addInterest` delegates to the free engine (shared store). `warm(settings)` fires `void ai.refill(lang)` when AI is active. `makeDispatchSearch` mirrors the route+fallback for Explore (Explore may await the AI search directly, since it is an explicit on-demand action, not the passive daily card).

- [ ] **Step 1: Write the failing tests** (fake engines/searches) — AI on + warm AI pool → `peekDaily` piece with `origin:"ai"`, and `ai.refill` was called but **not** awaited (dispatch resolves before refill settles); AI on + `peekDaily` throws (cold pool) → `free.daily` piece (fallback), `ai.refill` still fired, no throw escapes; AI off → `free.daily` used and `ai` untouched; `another` behaves the same; `warm` triggers `ai.refill` only when AI active; `makeDispatchSearch` routes and falls back likewise.
- [ ] **Step 2: Run `npx vitest run src/content/dispatch.test.ts` — expect FAIL.**
- [ ] **Step 3: Implement** both factories and add `warm?` to the `ContentSource` interface.
- [ ] **Step 4: Run the tests — expect PASS.**
- [ ] **Step 5: Commit** `feat(content): non-blocking AI/free dispatch with background refill and fallback`.

---

### Task 12: Rust commands (integration glue)

> **TDD exception (owner-approved):** these commands shell out to a subprocess, call the network, and touch the OS keychain — not unit-testable in the vitest harness. All parseable logic already lives in tested TS (Tasks 4–8). These are verified by `cargo check` and a manual dev-run smoke test. Keep each command a thin wrapper with no business logic.

**Files:**
- Modify: `src-tauri/src/lib.rs` (add commands + `invoke_handler`)
- Modify: `src-tauri/Cargo.toml` (add `reqwest = { version = "0.12", features = ["rustls-tls"] }`, `keyring = "3"`; enable tokio if needed for async commands)

**Interfaces (Tauri commands, names must match Task 2):**
- `ai_detect() -> bool` — a usable `claude` resolves on `PATH` (resolve full path; macOS GUI apps get a minimal login PATH — see design §8).
- `ai_ask_cli(prompt: String, model: String) -> Result<String, String>` — run `claude -p <prompt> --output-format json --allowedTools WebSearch WebFetch --model <alias>`; return stdout.
- `ai_ask_api(prompt: String, model: String) -> Result<String, String>` — read the key from the keychain, POST to the Messages API with the web-search tool + mapped model id; return the response body. Errors (incl. missing key) return `Err`.
- `fetch_url_text(url: String) -> Result<String, String>` — https-only GET with timeout, max redirects, and a response-size cap; strip HTML to text; return text. *(Caps are my call; builder picks sane numbers — design §8.)*
- `keychain_set(key: String)` / `keychain_has() -> bool` / `keychain_clear()` — `keyring` entry under a fixed service/account name. No getter exposes the key to the webview.

- [ ] **Step 1: Add the crates** to `Cargo.toml`.
- [ ] **Step 2: Implement the commands** in `lib.rs` and register them with `.invoke_handler(tauri::generate_handler![...])`; keep the key Rust-side (used only inside `ai_ask_api`), never logged.
- [ ] **Step 3: `cd src-tauri && cargo check`** — expect exit 0.
- [ ] **Step 4: Smoke test** — `npm run tauri dev`, open the app, and from the devtools console `window.__TAURI_INTERNALS__.invoke("ai_detect")` returns a boolean; `fetch_url_text` on a known https page returns text. Record the result.
- [ ] **Step 5: Commit** `feat(tauri): AI bridge commands (claude, API, fetch, keychain)`.

---

### Task 13: i18n strings for AI mode

**Files:**
- Modify: `src/i18n/strings.ts`
- Test: `src/i18n/strings.test.ts`

**Interfaces:**
- Produces: `Dict` gains keys for the AI section — `aiOn`, `aiOff`, `aiConnectCli`, `aiConnectApi`, `aiApiKeyPlaceholder`, `aiDisclaimerApi`, `aiDisclaimerCli`, `aiUsageLabel`, `aiSearchesLabel`, `aiTokensLabel`, `aiEstCostLabel`, `aiCapLabel`, `aiFreePickNote` — with EN and AR values. `aiMode`/`aiModeDesc` updated (drop "coming soon").

- [ ] **Step 1: Write the failing test** — for each new key, both `t("en")` and `t("ar")` return a non-empty string, and `aiModeDesc` no longer contains "Coming soon".
- [ ] **Step 2: Run `npx vitest run src/i18n/strings.test.ts` — expect FAIL.**
- [ ] **Step 3: Add the keys to `Dict`, `EN`, `AR`.**
- [ ] **Step 4: Run the test — expect PASS.**
- [ ] **Step 5: Commit** `feat(i18n): AI-mode strings (EN/AR)`.

---

### Task 14: Card — AI settings section, quote proof line, free-pick note

**Files:**
- Modify: `src/ui/card.ts`
- Test: `src/ui/card.test.ts` (new)

**Interfaces:**
- Consumes: `Piece.quote`/`Piece.origin` (1), the new strings (13), `AiSettings`.
- Produces: `buildCard` renders a **proof line** (`.proof`) showing `piece.quote` when present, and a **free-pick note** (`.free-pick`) when `settings.ai.enabled && piece.origin !== "ai"`. `buildSettings` replaces the single AI row with an AI section: an on/off toggle (`data-action="ai-toggle"`), a connect control (`data-action="ai-connect-cli"` or an `#ai-key-input` + `data-action="ai-connect-api"`), the matching disclaimer line, a usage readout (searches, tokens, and est. cost on the API path), and a cap control (`data-action="ai-cap-dec"`/`"ai-cap-inc"` or similar).

- [ ] **Step 1: Write the failing tests** — `buildCard` output contains the quote text inside a `.proof` element when `piece.quote` is set, and none when it isn't; contains `.free-pick` when `ai.enabled` and `origin` is not `"ai"`, and not when `origin === "ai"`; `buildSettings` contains `data-action="ai-toggle"` and, given `connection: "api"`, the API disclaimer string and a usage readout. (Assert on substrings / a parsed DOM fragment.)
- [ ] **Step 2: Run `npx vitest run src/ui/card.test.ts` — expect FAIL.**
- [ ] **Step 3: Implement** the rendering. Escape all interpolated values with the existing `esc`.
- [ ] **Step 4: Run the tests — expect PASS.**
- [ ] **Step 5: Commit** `feat(ui): AI settings section, source proof line, free-pick note`.

---

### Task 15: App wiring & composition root

**Files:**
- Modify: `src/ui/app.ts`
- Modify: `src/main.ts`
- Test: `src/ui/app.test.ts`

**Interfaces:**
- Consumes: everything above. `AppDeps` gains `bridge?: AiBridge` (defaults to `tauriBridge()`), so tests inject a fake.
- Produces: new click handlers — `ai-toggle` (flip `settings.ai.enabled`, persist, call `deps.engine.warm?.(settings)` when turning on, reload daily), `ai-connect-cli` (set `connection:"cli"`, persist, render), `ai-connect-api` (read `#ai-key-input`, `await bridge.keychainSet(value)`, set `connection:"api"`, persist, render), cap inc/dec (clamp ≥ 0, persist, render). On opening settings, call `bridge.detect()` to choose which connect control to show. After the initial `loadDaily`, call `deps.engine.warm?.(settings)` so the AI pool starts filling in the background when AI is already on. `main.ts` composes: free `Engine` (K.pool), AI `Engine` (`makeAiFetch`, `poolKey: K.aiPool`, `dailyKey: "marginalia.daily.ai"`), `makeDispatchSource` as `engine`, `makeDispatchSearch(defaultWikiSearch, makeAiSearch(...), getSettings)` as `explore`'s search, and `tauriBridge()`.

- [ ] **Step 1: Write the failing tests** (mount with fake `bridge`/`store`/engine) — clicking `ai-toggle` persists `ai.enabled = true`; clicking `ai-connect-api` with a value in `#ai-key-input` calls `bridge.keychainSet` with that value and persists `connection:"api"`; the key value is **not** written to the store (assert no settings field holds it).
- [ ] **Step 2: Run `npx vitest run src/ui/app.test.ts` — expect FAIL.**
- [ ] **Step 3: Implement** the handlers in `app.ts` and the composition in `main.ts`.
- [ ] **Step 4: Run `npm test` (full suite), then `npm run build` (tsc+vite), then `cd src-tauri && cargo check` — all expected to pass.**
- [ ] **Step 5: Commit** `feat(ai): wire AI mode into the app and composition root`.

---

## Notes for the executor

- Run the **full** `npm test` at the end of every task, not just the task's own file — the shared `Piece`/`Settings`/`Engine`/`isInteresting` changes ripple.
- The AI prompt's exact wording (Task 7) and the reputable-domain starter list (Task 3) are flagged for an owner review before the feature ships; implement sensible versions now.
- Keep the Rust key handling (Task 12) auditable: the key is read only inside `ai_ask_api`, never returned to the webview, never logged.
