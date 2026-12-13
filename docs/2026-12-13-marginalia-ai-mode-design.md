# Marginalia — AI Mode Design Document

- **Date:** 2026-12-13
- **Owner:** Omar Ali
- **Repo:** public, personal GitHub account `omarbo4k4` only (never work accounts)
- **Builds on:** `docs/2026-12-09-marginalia-design.md` (the overall product; AI
  mode was reserved there as opt-in). This document specifies AI mode in full.
- **Status:** Draft for owner approval

---

## 1. Intent & the why

The free widget hands out one real, cited piece a day from a small set of
curated sources (Wikipedia featured feed, on-this-day, most-read, topic
search). It works and it never invents — but the well is finite, and the same
corners come round again.

Omar wants AI mode to open the whole web. The decision he made:

> **When AI mode is on, it powers everything** — the morning card, "Another",
> "Explore a topic" — using the user's **own Claude**, searching the live web.
> When it's off, the widget is exactly the free curated experience it is today.

The point is reach *without* giving up the one promise Marginalia cannot break:
**every fact is real and traces to a clickable source; nothing is invented,
altered, or added.** AI mode must be held to a guardrail at least as strict as
free mode, not a looser one — the moment the web opens up is the moment the
invention risk is highest, so verification gets *stronger* here, not weaker.

## 2. Goals

- A single **AI toggle** in Settings. Off → today's free curated mode, untouched.
  On → the daily card, "Another", and "Explore a topic" all come from the user's
  Claude searching the web.
- **Connect your own Claude** from Settings: use the local `claude` CLI when it's
  present (no extra charge for users on a Claude subscription — model tokens
  *and* web searches are covered by their plan, counting only toward its usage
  limits), otherwise paste an Anthropic API key (pay-as-you-go: ~1¢ per search
  plus tokens). Both supported, **CLI preferred**.
- **The guardrail is independent verification, not trust.** For every piece,
  Claude returns the fact, the exact source URL it opened, and the exact
  sentence(s) on that page that state the fact. The app then **re-fetches that
  URL itself** (through the Rust core) and confirms the quoted sentence really
  appears on the live page before anything is shown. Fails → discard, try the
  next, never show it.
- **Reputable sources only.** A wide web search, but every cited page must be on
  a reputable domain (major reference sites, universities, museums, science /
  history bodies, established news). Verification proves the sentence is on the
  page; the reputable-domain rule is what proves the page is worth trusting.
- **Always a card.** If Claude is unreachable, returns nothing, or nothing
  survives verification, AI mode **falls back to the free curated pool** so the
  user never hits a dead end — with a small, honest note that it's a free pick.
- **Leans to interests** the same way free mode does: when "learn from what I
  like" is on, the AI search is biased toward the user's starred genres; off =
  pure surprise.
- **Cheap and instant**, especially for API-key users: a small pool of verified
  AI pieces is pre-fetched and reused for "Another", refilled in the background,
  so one web search feeds several cards instead of one search per card.
- **Transparent about cost.** The AI section shows **real token and search
  counts** (not estimates), and API-key users get a clear up-front disclaimer
  that it spends money plus a running estimated cost. Subscription-CLI users see
  that it uses their plan allowance at no extra charge.
- **Language:** the AI searches and answers in the user's chosen language
  (English / Arabic), plain words, same as free mode.
- The user's **API key never leaves the device** except in calls to Anthropic's
  own API, is stored in the OS keychain, and is never written to logs.

## 3. Non-goals (not this project)

- **Chat / "dig deeper" conversation** on a piece — still a later phase, as in
  the 2026-12-09 doc. AI mode here is one-shot retrieval, not a conversation.
  (The earlier brainstorm floated a "dig deeper" action; it is explicitly
  **deferred** — see §9.)
- **Streaming / typing-in UI.** A card appears when it's ready and verified, not
  token by token.
- **No Claude Agent SDK, no agent frameworks, no copied assistant-repo code**
  (owner's standing rule). Plain libraries only (HTTP client, keychain).
- Not changing free mode's behaviour at all when AI is off.
- Not code-signing or the installable release — that's the separate "publish"
  track the owner deferred in favour of this.

## 4. Anti-goals (would make it a failure even if it "works")

- **Showing a fact the live source doesn't actually support** — the core-promise
  failure. An AI card that was shown on Claude's say-so without the app
  re-checking the page is this failure, even if the fact happens to be true.
- A dead end: AI on, Claude hiccups, and the user gets an error instead of a card.
- A surprise bill: an API-key user turns it on and every refresh silently costs a
  web search with no warning.
- The key leaking — into a log, a crash report, the repo, or any host but
  Anthropic.
- Losing the plain, calm reading feel — AI mode must look and read like the rest
  of the widget, not like a chat app bolted on.

## 5. Constraints

- **Free mode stays the default and the fallback.** No key, no account, no
  network dependence beyond the existing sources is required for the core
  experience. AI is strictly additive.
- **Verification runs in the Rust core.** The webview can fetch Wikipedia
  (it sends `origin=*`), but arbitrary web pages don't send CORS headers, so the
  webview can't fetch them. All AI-mode web access — the API call, the CLI call,
  and the re-fetch-to-verify — goes through Rust commands.
- **The CLI path is desktop-only** (there must be a `claude` binary on the
  machine). The API-key path works for any user.
- Arbitrary-URL fetches are **https-only**, time-bounded, and size-capped, and
  return text only.
- Built on the existing Tauri app; reuse the existing `Piece`, `Engine`,
  `explore`, and `isGrounded` seams rather than forking them.
- **The UI never blocks on a live AI call.** A full agentic web search takes
  roughly one to two minutes (measured), so AI pieces are always fetched in the
  **background** into the pool and shown from it instantly — never fetched
  synchronously in front of the user.
- **The driving model is pinned to a lean, fast tier** (configurable), not the
  user's heavy default — see §7.1.
- Personal repo `omarbo4k4` only.

## 6. Approaches considered

Three real decisions. The free-vs-AI split itself was settled in the 2026-12-09
doc (Hybrid C); these are the AI-mode build choices.

### 6.1 How the widget reaches the user's Claude

- **A — CLI only.** Shell out to the local `claude`. Free out of pocket for users
  on a Claude subscription (tokens and searches are covered by their plan, within
  its usage limits), no key to manage — but desktop-only and useless to anyone
  without the CLI installed, i.e. almost every non-developer who installs the
  public app.
- **B — API key only.** POST to the Anthropic API with a pasted key. Works for
  anyone, returns structured results. But costs money per search and asks every
  user for a key.
- **C — Both, CLI preferred (CHOSEN).** Detect the local `claude`; if it's there,
  use it (tokens ride the user's Claude plan). If not, offer the key field. Nobody
  is locked out and the public still has a path. The extra cost over A is one more
  Rust command and a connect UI that already has to exist for B.

  **Cost differs sharply by path.** On the **CLI with a Claude subscription**
  there is **no per-search dollar charge** — model tokens *and* web searches are
  covered by the user's plan; they count toward its usage limits (very heavy use
  can be throttled, but nothing is billed). On an **API key**, Anthropic bills the
  web-search tool at **~$0.01 per search plus token costs** (confirmed in the API
  docs). So AI mode is effectively **free for subscription-CLI users** (the owner
  included) and **pay-as-you-go for key users** — which is why the cost guard
  (§7.5) matters mainly for the key path, though the usage readout shows on both.
  A real card is a bare Messages API call with a lean model and our small prompt
  — not the Claude Code harness — so the key-path cost is far lower than the
  probe: roughly **1–1.5¢ per card on Haiku 5.5** (mostly the 1¢ search) or
  **~5–6¢ on Sonnet-class**, and one search fills several pooled cards.

  **Verified 2026-12-13:** a headless `claude -p … --output-format json` run with
  WebSearch allowed browsed the web and returned the exact JSON contract in §7.1,
  with no permission prompt and no hang — so the CLI path, which the owner made a
  hard requirement, works. It was slow (~110s) on a heavy default model. The run's
  reported **~$0.43 is the API-equivalent list price** the CLI prints for
  telemetry, **not** a charge to a subscription — on the owner's plan it billed
  **nothing**, just used allowance (and almost all of that notional figure was
  Opus tokens; the search itself was ~$0.01). §7.1 (lean pinned model) and §7.4
  (background pooling) cut both latency and allowance use down.

### 6.2 How a fact is proven real

- **A — Trust Claude's citation.** Show the URL and quote Claude returns. Simplest.
  But it trusts the model's self-report — exactly what Marginalia exists not to do
  — and only the API's web-search tool returns structured citations, so the CLI
  path wouldn't fit the same code.
- **B — Re-fetch and verify, uniformly (CHOSEN).** Claude returns fact + URL +
  exact quote; the Rust core fetches the URL and confirms the quote is on the live
  page (`isGrounded`, the same check free mode uses) before the card shows. Same
  code for CLI and API. More work (a Rust fetch + HTML-to-text step), and it's the
  whole reason the product is trustworthy, so the work is the point.

### 6.3 What the card actually shows

This is the one that touches the promise most directly, so it's called out for the
owner's eyes (see hand-off notes).

- **A — Verbatim only.** The card body *is* the exact sentence from the page, shown
  as a quote. Ironclad — identical guarantee to free mode — but reads as a raw
  pull-quote and can't be rendered in the user's language if the source is in the
  other one.
- **B — Retelling only.** Show Claude's plain-language retelling; verify a quote
  exists behind it but don't show the quote. Reads best, but what the user *sees*
  is Claude's words, and "faithful retelling" quietly reintroduces the alteration
  risk the product forbids.
- **C — Retelling + a verified proof line (CHOSEN).** The card body is Claude's
  plain-language fact (in the user's language, at the chosen length); directly
  under it sits the **exact source sentence**, verbatim, verified present on the
  live page, with the clickable link. The reader gets the easy version *and* the
  real words side by side — which is literally what *marginalia* are: a note
  beside the real text. The guarantee the app enforces is on the verbatim quote;
  the retelling is clearly a retelling sitting next to its proof. Chosen because it
  keeps the ironclad check, reads well, and works across languages.

## 7. The "how" decided

### 7.1 The AI contract (connection-agnostic)

One prompt, used for both CLI and API, asks Claude to **search the live web** and
return **strict JSON only** — an array of candidate pieces, each:

```
{
  "title":    short title for the card,
  "genre":    one category word (History, Science, Nature, …),
  "fact":     plain-language retelling in the user's language, 1–3 sentences,
  "sourceUrl": the https URL of a page actually opened,
  "quote":    the exact sentence(s) from that page that state the fact,
              copied verbatim in the page's own language
}
```

The prompt (exact wording left to the builder and **reviewed with the owner
before it ships**, per the 2026-12-09 doc) must: look for something *surprising*
and reject the mundane; report **only** what the opened pages say; give the **real
URL it opened**; copy an **exact** supporting sentence; search and write in the
**user's chosen language**, plain words; **cite only reputable sources** (major
reference sites, universities, museums, science / history bodies, established
news); and **bias toward the user's starred genres when interest-learning is
on**. Output is JSON and nothing else. (The reputable-domain rule is also
enforced by the app in §7.2, not left to the prompt alone.)

- **API path:** POST to the Anthropic Messages API with the user's key and the
  **web-search tool** enabled, so Claude actually browses. Request several
  candidates in one call (fills the pool — see §7.4). Use a **lean, fast model**
  (Sonnet-class by default, configurable down to Haiku-class for cost) — the
  probe showed a Haiku-class worker handled the actual browsing well.
- **CLI path:** spawn the local `claude` in headless mode
  (`claude -p … --output-format json` with `--allowedTools WebSearch WebFetch`,
  and **`--model` pinned to a lean tier** so it doesn't inherit the user's heavy
  default) and read its stdout. Same prompt, same JSON contract.

### 7.2 Verification (the guardrail)

For each candidate, in the Rust core:

1. Reject if `sourceUrl` isn't https, or if its domain isn't on the reputable
   list (an allowlist of trusted domains / patterns, enforced by the app — so a
   non-reputable page never shows even if Claude cited it).
2. `fetch_url_text(sourceUrl)` — GET the page (timeout + size cap), strip HTML to
   text.
3. `isGrounded(quote, pageText)` — the existing normalized verbatim-substring
   check. The quote must actually appear on the live page.
4. Pass → the candidate becomes a verified `Piece`; fail → discard and move on.

The displayed `Piece` carries the plain `fact` (shown as the body), the verified
`quote` (shown as the proof line), the `sourceUrl`, and the source's host as
`sourceName`. Nothing reaches a card without step 3 passing on this machine — not
on Claude's word.

> **Note on `isGrounded`:** today it checks that the shown text is a substring of
> `sourceExtract`. AI mode uses it the other way — `isGrounded(quote, pageText)`,
> quote ⊆ live page. Same function, same guarantee. The `fact`/retelling is *not*
> substring-checked (it's a rephrasing); its trust comes from sitting beside the
> verified quote, which is (6.3-C).

### 7.3 Where AI mode plugs in

A new module (e.g. `src/ai/source.ts`) exposes the AI source behind the **same
seams the free mode already uses**, so the Engine and Explore don't fork:

- An AI implementation of `fetchFeatured(lang, date) → Piece[]` (returns already
  **verified** pieces) that the `Engine` uses when AI mode is on.
- An AI implementation of `explore`'s `search(lang, topic) → Piece[]` dep.

When AI mode is on, `daily`, `another`, and `explore` all draw from AI pieces;
when off, they use the existing Wikipedia source exactly as now. The toggle picks
which source the UI wires into the Engine/Explore at render time.

### 7.4 Pool & cost

Reuse the Engine's existing pool/seen machinery. The AI source fills the pool with
**several verified candidates per Claude call**, so:

- "Another" is instant and draws from the pool, not a fresh search each tap.
- For API-key users, one billed web search feeds several cards instead of one.
- The pool refills in the **background** when it runs low (the Engine already has
  `POOL_MIN`/`ensurePool`; the AI source refills the same way).

Because a live search takes ~1–2 minutes, the pool is **the only thing the UI
ever reads from** for AI pieces: a card is always served instantly from the pool
while refills happen in the background. The UI never shows a spinner waiting on
Claude.

### 7.5 Connect & Settings UI

A new **AI** section in Settings:

- An **AI mode** toggle — **off by default**.
- A **Connect** control:
  - On open, the app calls `ai_detect()`. If `claude` is found → a one-tap
    **"Use my Claude"** (model tokens ride your plan; searches are still billed).
  - Otherwise → an obscured **API-key field**; on save the key goes to the OS
    keychain (never localStorage, never a file in the repo).
  - **A clear money disclaimer when connecting an API key** (and repeated in the
    AI section): *using an API key spends real money — about 1–2¢ per card on a
    lean model, billed to your Anthropic account.* The subscription-CLI path
    shows instead: *this uses your Claude plan's allowance, at no extra charge.*
  - **A usage readout.** Both the API response and the CLI JSON report exact
    **token counts and search counts**, so the AI section shows tokens used and
    searches made (today / this session), and for the **API-key path an estimated
    cost** computed from those tokens + searches. Real measured numbers, not
    guesses.
  - **A soft daily cap on searches** (sensible default, user-adjustable, can be
    switched off). The cap chiefly protects **API-key** users from a surprise
    bill. Not a full budget subsystem — a cap plus the usage readout above.
- Turning AI mode on without a working connection prompts the user to connect
  first; it never silently does nothing.

### 7.6 Fallback behaviour

If, with AI on, Claude is unreachable / returns nothing / nothing verifies:
the Engine falls back to the **free curated pool** and the card shows a small,
unobtrusive note (e.g. *"A free pick — your Claude was unreachable."*). AI is
retried on the next request. The user always gets a real, cited card.

### 7.7 Security & privacy

- The API key lives in the **OS keychain** (via a cross-platform keychain
  library). It is read only to make the Anthropic call, **never logged**, never
  sent anywhere but `api.anthropic.com`, never committed.
- No user personal data goes into prompts (no name, no email, only the topic /
  interest genres the user chose).
- `fetch_url_text` is https-only, has a timeout and a response-size cap, follows a
  bounded number of redirects, and returns text only — it is a read, never a
  credential-bearing request.

### 7.8 New Rust commands (surface)

- `ai_detect() -> bool` — is a usable `claude` on PATH.
- `ai_ask_cli(prompt: String) -> String` — run the local `claude`, return stdout.
- `ai_ask_api(prompt: String) -> String` — POST to the Anthropic API with the
  stored key + web-search tool, return the response text.
- `fetch_url_text(url: String) -> String` — verified-fetch a page to text.
- `keychain_set(key)` / `keychain_has() -> bool` / `keychain_clear()` — manage the
  stored key (never a getter that returns the key to the webview; the key is used
  Rust-side in `ai_ask_api`).

Capabilities: the existing `default.json` gains permission to invoke these
commands. New crates: an HTTP client (e.g. `reqwest`) and a keychain crate (e.g.
`keyring`) — plain libraries, within the owner's "no frameworks" rule.

## 8. Left to the builder

- The **exact AI prompt wording** — reviewed with the owner before it ships.
- Exact `claude` CLI flags and PATH-resolution for GUI-launched apps (macOS login
  shells have a minimal PATH; resolve the full binary path).
- The HTML-to-text approach on the Rust side, and the timeout / size / redirect
  caps (propose sane numbers).
- Keychain service/account naming.
- The exact contents of the reputable-domain allowlist (propose a starter set;
  owner may tweak) and the lean model tier's exact id for each path.
- AI pool size and refill thresholds (start from the existing `POOL_MIN`).
- The concrete connect-panel and AI-section layout — shown to the owner as a
  mockup to react to, in the existing visual language.
- The verified-fetch's text-normalization details so real quotes aren't rejected
  by invisible differences (entities, whitespace, Arabic diacritics) — the quote
  check must be forgiving of formatting but not of content.

## 9. Reserved for later (designed-for, not built now)

- **"Dig deeper" / chat on a piece** — a follow-up conversation with the cited
  Claude. The AI contract and the source seam leave room for it, but it is not in
  this project.
- Code-signing and the installable cross-platform release (the deferred "publish"
  track).
- Caching verified pages to re-check a re-shown AI piece without re-fetching.
