# Marginalia — AI connection UX & source visibility (design)

**Date:** 2026-12-14
**Status:** proposed, awaiting approval
**Builds on:** `docs/2026-12-13-marginalia-ai-mode-design.md` (AI mode)

## Intent & why

AI mode works, but the connection is **opaque**. Today, tapping "Use my Claude"
silently sets `connection: "cli"` and shows a "✓" pill even if the `claude` CLI
can't actually be reached; cards then quietly fall back to free mode. The owner
can't tell (a) whether a card came from his Claude or the free source, or (b)
whether the connection is genuinely live — and if the CLI isn't found, there's
no way to fix it from the app. This change makes the connection **honest and
fixable**, and makes each card's **origin visible**. It also removes a usage
detail the owner doesn't want.

## Goals

1. Show a **truthful** CLI connection state: connected only when the CLI really
   resolves; otherwise say so.
2. When the CLI isn't found, give an **inline guide** + a one-tap re-check.
3. Let the owner **set the CLI path manually** when auto-detection misses it.
4. Label each card's **origin** so "is this AI or free?" is answerable at a glance.
5. **Remove** the token count and estimated cost from the usage line.

## Non-goals

- No change to the grounding/citation guarantee or the AI/free dispatch logic.
- The connection "test" does **not** run a real Claude query (no allowance/cost
  spent); it only checks that the CLI resolves and `--version` runs. A live card
  remains the ultimate proof.
- Not touching the API-key path beyond what already exists (keychain + `apiKeyPresent`).
- The CLI path is a plain setting, **not** secret (unlike the API key).

## Approach

Single coherent approach (the pieces share the same settings surface and state).
The only real alternative considered — a deeper "test" that runs a real query —
is rejected as a non-goal because it would spend the owner's Claude allowance
just to show a status. Detection already exists (`ai_detect`); we surface it
truthfully and let an explicit path override feed into it.

## The design, feature by feature

### 1. Verified connect status
- `buildSettings` already receives live detection via `cliDetected` (from
  `bridge.detect()` in `refreshConnectState`). Use it:
  - `connection === "cli"` **and** detected → green **"Connected · using your Claude"**.
  - `connection === "cli"` **and not** detected → amber **"Claude CLI not found"**
    + the guide (feature 2). The stored connection isn't silently honored as "✓".
  - API path unchanged (keychain `apiKeyPresent` check stays).
- "Use my Claude" still sets `connection: "cli"`, but the *status shown* reflects
  real detection, not the stored flag.

### 2. Inline connect guide
- Rendered whenever the CLI is wanted but not detected. Contains:
  - One line: install Claude Code → link `https://claude.com/claude-code`.
  - One line: "if installed, ensure `claude` is on your PATH, or set it below."
  - A **"Test again"** control (`data-action="ai-test-cli"`) that re-runs
    `bridge.detect()` and re-renders.

### 3. Manual CLI path entry
- New optional field `AiSettings.cliPath?: string` (persisted; default unset).
- UI: a text field (prefilled with current `cliPath`) + a **"Use this path"**
  control (`data-action="ai-set-cli-path"`) that saves it and re-tests.
- Bridge + Rust thread the path through:
  - `detect(cliPath?: string)`, `askCli(prompt, model, cliPath?: string)`.
  - Rust `resolve_claude(explicit: Option<&str>)`: if `explicit` is set and
    `<explicit> --version` succeeds, use it; else fall back to the current
    PATH/login-shell/common-paths resolution. `ai_detect` and `ai_ask_cli` gain
    an optional `cli_path` arg.

### 4. Card source badge
- AI card (`piece.origin === "ai"`): a small origin label **"from your Claude · web"**,
  styled like the existing `.free-pick` note (new class `.ai-pick`).
- Free card while AI enabled: existing "from the free collection" note unchanged.
- Both strings bilingual (EN/AR).

### 5. Remove token/cost from usage
- In the `.ai-usage` block, drop the **tokens** and **estimated cost** spans;
  keep **"Searches: N"** (it relates to the daily cap). `estimateCostUSD`/usage
  utilities stay in code (still record usage); only the display changes.

## New/changed i18n keys (EN + AR)
`aiConnected` ("Connected · using your Claude"), `aiCliNotFound`
("Claude CLI not found"), `aiGuideInstall`, `aiGuidePath`, `aiTestCli`
("Test again"), `aiCliPathPlaceholder`, `aiSetCliPath` ("Use this path"),
`aiSourceClaude` ("from your Claude · web"). Existing `aiTokensLabel` /
`aiEstCostLabel` become unused in UI (leave defined or remove — builder's call).

## Files touched (anticipated)
- `src/types.ts` — `AiSettings.cliPath?`.
- `src/ai/bridge.ts` — `detect`/`askCli` optional `cliPath`.
- `src-tauri/src/lib.rs` — `resolve_claude(explicit)`, `ai_detect`/`ai_ask_cli`
  optional `cli_path`; update cargo tests.
- `src/ui/card.ts` — status/guide/path UI in `buildSettings`; `.ai-pick` badge
  in `buildCard`; trim usage line.
- `src/ui/app.ts` — handlers `ai-test-cli`, `ai-set-cli-path`; pass `cliPath`
  into detect/ask; render status from `cliDetected`.
- `src/i18n/strings.ts` — new keys (EN/AR).
- `src/styles.css` — `.ai-pick`, status (green/amber), guide, path field.
- Tests: card/settings DOM tests, Rust `resolve_claude` explicit-path test.

## What's left to the builder
Exact copy wording, the status colors within the existing palette, and the
precise placement of the badge/guide within the current settings layout —
following existing patterns in `card.ts`/`styles.css`.
