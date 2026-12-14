# AI Connection UX & Source Visibility Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make AI-mode's CLI connection honest and fixable (truthful status, inline guide, manual path), label each card's origin, and trim the usage line — without touching the grounding/citation guarantee.

**Architecture:** Extend the existing AI settings surface and card renderer. Detection already exists (`ai_detect` → `resolve_claude`); surface it truthfully, let an explicit user-provided path override feed into it (frontend → bridge → Rust), and add origin labeling in `buildCard`. Vanilla TS + Vitest/jsdom frontend, Tauri v2 Rust core.

**Tech Stack:** TypeScript + Vite + Vitest (jsdom); Rust (Tauri v2) with `cargo test`.

**Spec:** `docs/2026-12-14-marginalia-ai-connection-ux-design.md`

## Global Constraints

- Never weaken the grounding guarantee: `origin: "ai"` is still set only in `verify.ts` after reputable-domain + re-fetch + verbatim-quote checks. No task changes that path.
- API key stays keychain-only (never a file/log/localStorage); the CLI **path** is a plain, non-secret setting.
- The connection "test" must **not** run a real Claude query (no allowance/cost spent) — resolution/`--version` only.
- All user-facing strings are bilingual EN + AR, RTL-safe for Arabic.
- No new dependencies, no agent frameworks, no copied assistant-repo code.
- TDD: every behavior change has a test written and watched fail first. Full suite (`npm test`, `cargo test`) green before a task is complete.

## Review Focus

- **CLI not detected but `connection === "cli"` stored:** status must read "not found" (amber) and the guide must appear — never a fake ✓. (Task 6/7.)
- **Explicit path that doesn't exist / isn't executable:** `resolve_claude` must reject it (fail `--version`) and fall back to normal resolution, not crash or hang. (Task 3.)
- **Explicit path containing shell metacharacters / spaces:** passed as a single argv element to the process, never through a shell. (Task 3.)
- **Arabic (RTL):** new status, guide, path field, and the card origin badge render correctly right-to-left. (Tasks 5/6/7.)
- **`cliPath` absent (default/older persisted settings):** everything behaves exactly as today (optional field, no regression). (Tasks 1/4/8.)

---

### Task 1: `cliPath` setting

**Files:**
- Modify: `src/types.ts`
- Test: `src/types.test.ts` (if present) or assert via an existing settings test

**Interfaces:**
- Produces: `AiSettings.cliPath?: string` (optional; absent by default). `DEFAULT_SETTINGS.ai` unchanged except the field stays optional/undefined.

- [ ] **Step 1:** Write a failing test asserting `DEFAULT_SETTINGS.ai.cliPath` is `undefined` and that an `AiSettings` object with `cliPath: "/x/claude"` type-checks.
- [ ] **Step 2:** Run it; expect fail/compile error.
- [ ] **Step 3:** Add `cliPath?: string;` to `AiSettings` in `src/types.ts`. Leave `DEFAULT_SETTINGS` as-is (no `cliPath`).
- [ ] **Step 4:** Run test → pass; `npx tsc --noEmit` clean.
- [ ] **Step 5:** Commit.

### Task 2: i18n strings

**Files:**
- Modify: `src/i18n/strings.ts`
- Test: `src/i18n/strings.test.ts` (or add one)

**Interfaces:**
- Produces keys (EN + AR), exact ids: `aiConnected`, `aiCliNotFound`, `aiGuideInstall`, `aiGuidePath`, `aiTestCli`, `aiCliPathPlaceholder`, `aiSetCliPath`, `aiSourceClaude`.
- Suggested EN copy: `aiConnected` = "Connected · using your Claude"; `aiCliNotFound` = "Claude CLI not found"; `aiGuideInstall` = "Install Claude Code"; `aiGuidePath` = "If it's installed, make sure `claude` is on your PATH — or set the path below."; `aiTestCli` = "Test again"; `aiCliPathPlaceholder` = "Path to the claude binary"; `aiSetCliPath` = "Use this path"; `aiSourceClaude` = "from your Claude · web". AR = faithful translations, RTL.

- [ ] **Step 1:** Write a failing test asserting every new key exists and is non-empty in **both** `en` and `ar`.
- [ ] **Step 2:** Run → fail.
- [ ] **Step 3:** Add the keys to both language dicts.
- [ ] **Step 4:** Run → pass; `tsc --noEmit` clean (Dict type stays consistent across langs).
- [ ] **Step 5:** Commit.

### Task 3: Rust — explicit CLI path + Windows-aware resolution

**Files:**
- Modify: `src-tauri/src/lib.rs`
- Test: cargo unit tests in `lib.rs`

**Interfaces:**
- Produces: `resolve_claude(explicit: Option<&str>) -> Option<String>` — if `explicit` is `Some(p)` and `claude_works(p)` (i.e. `<p> --version` exits 0), return `p`; else fall back to platform-appropriate resolution.
- `#[tauri::command] fn ai_detect(cli_path: Option<String>) -> bool` → `resolve_claude(cli_path.as_deref()).is_some()`.
- `#[tauri::command] async fn ai_ask_cli(prompt: String, model: String, cli_path: Option<String>)` → resolves with `cli_path.as_deref()` first.
- **Cross-platform resolution** (the current code is Unix-only — `sh -lc` and `~/.local/bin` don't exist on Windows, and `claude` ships as `claude.cmd` there, so detection always fails → no CLI option shown on Windows):
  - Unix (`#[cfg(unix)]`): current behavior — inherited PATH, then `sh -lc 'command -v claude'`, then common Unix paths.
  - Windows (`#[cfg(windows)]`): try `claude` and `claude.cmd`; resolve via `where claude` (cmd's PATH lookup); check common install dirs from env — `%APPDATA%\npm\claude.cmd`, `%LOCALAPPDATA%\...`, npm/pnpm global bins. `claude_works` must invoke `.cmd` correctly on Windows (via `cmd /C` if a bare spawn won't run a `.cmd`).

- [ ] **Step 1:** Write failing cargo tests: (a) `resolve_claude(Some("/definitely/not/here/claude"))` does not short-circuit — falls back / returns `None`, never panics; (b) `claude_works` returns false for a bogus path; (c) a platform-resolution unit (where feasible) — e.g. the Windows candidate list is non-empty and uses `%APPDATA%`/`%LOCALAPPDATA%` when set (guard with `#[cfg(windows)]`), the Unix list uses `$HOME`.
- [ ] **Step 2:** `cargo test` → fail (signature/behavior missing).
- [ ] **Step 3:** Add the `explicit` parameter to `resolve_claude`; add the `#[cfg(windows)]` / `#[cfg(unix)]` resolution branches and Windows `claude_works`; thread `cli_path` through `ai_detect` and `ai_ask_cli`. Pass the explicit path as a single argv element (no shell interpolation). Keep the 120s timeout / kill behavior.
- [ ] **Step 4:** `cargo test` → pass; `cargo check` clean. (Windows branches compile-guarded; the CI release workflow's Windows runner is the real cross-check.)
- [ ] **Step 5:** Commit.

### Task 4: Bridge — optional `cliPath`

**Files:**
- Modify: `src/ai/bridge.ts`
- Test: `src/ai/bridge.test.ts` (or add)

**Interfaces:**
- Consumes: Task 3's command args (`cli_path`).
- Produces: `detect(cliPath?: string): Promise<boolean>` and `askCli(prompt, model, cliPath?: string): Promise<string>`; `tauriBridge()` forwards `cli_path` to `invoke`.

- [ ] **Step 1:** Write a failing test (mock `invoke`) asserting `detect("/x")` invokes `ai_detect` with `{ cli_path: "/x" }`, and `detect()` invokes with `{ cli_path: undefined }`; same for `askCli`.
- [ ] **Step 2:** Run → fail.
- [ ] **Step 3:** Add the optional param to the interface and `tauriBridge` impl.
- [ ] **Step 4:** Run → pass; `tsc --noEmit` clean.
- [ ] **Step 5:** Commit.

### Task 5: Card source badge

**Files:**
- Modify: `src/ui/card.ts`, `src/styles.css`
- Test: `src/ui/card.test.ts`

**Interfaces:**
- Consumes: Task 2 `aiSourceClaude`; existing `piece.origin`.
- Produces: in `buildCard`, when `piece.origin === "ai"`, render `<p class="ai-pick">${esc(s.aiSourceClaude)}</p>`; the existing `.free-pick` note (AI enabled + origin !== "ai") is unchanged.

- [ ] **Step 1:** Write failing DOM tests: an `origin:"ai"` piece yields one `.ai-pick` with the AI-source text and **no** `.free-pick`; a free piece (AI enabled) yields `.free-pick` and **no** `.ai-pick`.
- [ ] **Step 2:** Run → fail.
- [ ] **Step 3:** Add the `.ai-pick` branch in `buildCard`; add `.ai-pick` CSS (light+dark+RTL), styled as a quiet origin note distinct from `.free-pick`.
- [ ] **Step 4:** Run → pass.
- [ ] **Step 5:** Commit.

### Task 6: Settings — usage trim + connection status/guide/path field

**Files:**
- Modify: `src/ui/card.ts` (`buildSettings`), `src/styles.css`
- Test: `src/ui/card.test.ts`

**Interfaces:**
- Consumes: Task 2 strings; `AiSettings.cliPath` (Task 1). `buildSettings` gains a param for live CLI detection: `buildSettings(settings, s, usage?, apiKeyPresent?, cliDetected?: boolean)`.
- Produces DOM:
  - `.ai-usage` shows only "Searches: N" (drop tokens + est. cost spans).
  - When `connection === "cli"`: `cliDetected` → `.ai-status.ok` with `aiConnected`; else `.ai-status.warn` with `aiCliNotFound` + a `.ai-guide` block (install link to `https://claude.com/claude-code`, `aiGuidePath`, a `data-action="ai-test-cli"` button, a `#ai-cli-path` input prefilled with `cliPath`, and a `data-action="ai-set-cli-path"` button).
  - Not-connected (connection === null) path keeps the existing connect controls, plus the path field/guide available.

- [ ] **Step 1:** Write failing DOM tests: (a) usage line has no tokens/cost text but has searches; (b) `connection:"cli"` + `cliDetected:true` renders `.ai-status.ok`; (c) `connection:"cli"` + `cliDetected:false` renders `.ai-status.warn` + `.ai-guide` + `#ai-cli-path` (value = `cliPath`) + `ai-test-cli` + `ai-set-cli-path`.
- [ ] **Step 2:** Run → fail.
- [ ] **Step 3:** Implement in `buildSettings`; add the `cliDetected` param; add CSS for `.ai-status.ok/.warn`, `.ai-guide`, `#ai-cli-path` (light+dark+RTL). Remove tokens/cost spans only (keep searches; `estimateCostUSD`/usage utilities remain in code).
- [ ] **Step 4:** Run → pass; `tsc --noEmit` clean.
- [ ] **Step 5:** Commit.

### Task 7: App wiring

**Files:**
- Modify: `src/ui/app.ts`
- Test: `src/ui/app.test.ts` (or extend)

**Interfaces:**
- Consumes: Tasks 1,2,4,6. Uses existing `cliDetected` state from `refreshConnectState`.
- Produces: pass `cliDetected` into `buildSettings`; pass `settings.ai.cliPath` into `bridge.detect(...)` and the CLI ask path; handlers:
  - `ai-test-cli` → `void bridge.detect(settings.ai.cliPath).then(f => { cliDetected = f; render(); })`.
  - `ai-set-cli-path` → read `#ai-cli-path` value, set `settings.ai.cliPath` (trim; empty → delete field), `persist()`, re-detect with the new path, `render()`.

- [ ] **Step 1:** Write failing tests (mock bridge): clicking `ai-set-cli-path` persists `cliPath` and calls `detect` with it; clicking `ai-test-cli` re-runs `detect` with the stored `cliPath` and updates the rendered status.
- [ ] **Step 2:** Run → fail.
- [ ] **Step 3:** Implement handlers and the `cliPath`/`cliDetected` threading; ensure the CLI ask passes `settings.ai.cliPath`.
- [ ] **Step 4:** Run → pass; `tsc --noEmit`; then full `npm test` + `cargo test` green.
- [ ] **Step 5:** Commit.
