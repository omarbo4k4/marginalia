# Free-mode v2 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: subagent-driven-development. Steps use `- [ ]`.

**Goal:** Broaden free mode beyond Wikipedia, cut history over-weighting, switch to manual interests, and give Explore a suggested-topics rail — all grounded + cited, bilingual promise intact.

**Spec:** `docs/2026-12-14-marginalia-free-mode-v2-design.md`

## Global Constraints
- Grounding unchanged: real prose extract + stable URL; `isGrounded` passes before display.
- Bilingual: English-only sources (arXiv, Met) used ONLY when `lang === "en"`; Arabic mode = Wikipedia + Arabic Wikimedia siblings.
- Keyless; CORS directly or via Rust `fetch_url_text` (raw variant where needed). No new secrets.
- No new deps. TDD; full `npm test` + `cargo test` green per task.

## Review Focus
- A source that returns an item with no groundable extract → skipped, never shown ungrounded.
- Arabic mode must never surface an English-only source's piece.
- Manual interests: removing all interests reverts to pure serendipity; adding "Rome" boosts Roman titles specifically.
- Explore suggestions are only ever real result-derived topics (never invented).
- Genre rebalance: no single genre (esp. History) dominates the daily pool.

### Task FM1: History balance
**Files:** `src/sources/wikipedia.ts`, `src/content/interestingness.ts` (+ tests).
- [ ] Failing test: `mapFeatured` emits at most N (=4) History pieces from a feed with many `onthisday` events; `GENRE_BASE.History` is no longer strictly greater than every other genre.
- [ ] Cap the `onthisday` loop at 4; rebalance `GENRE_BASE` (History ~20, Featured ~22, Popular ~18, Topic ~18, and add new-genre entries, see FM2+). Watch pass; commit.

### Task FM2: Wikimedia siblings source (Wikiquote + Wikivoyage)
**Files:** `src/sources/wikimedia.ts` (new) + `src/sources/wikimedia.test.ts` + fixtures.
**Interfaces:** Produces `wikiquoteUrl(lang)`, `wikivoyageUrl(lang)`, `mapWikiquote(json,lang): Piece[]` (genre `Quote`), `mapWikivoyage(json,lang): Piece[]` (genre `Travel`); each piece has a real extract + article URL. Reuse `fetchPieces` from `wikipedia.ts`.
- [ ] Failing tests mapping saved fixture JSON → grounded `Piece[]` with correct genre, title, extract, url (AR + EN hosts).
- [ ] Implement using the REST/Action API patterns of `wikipedia.ts`; commit.

### Task FM3: arXiv science source (English-only)
**Files:** `src/sources/arxiv.ts` (new) + test + fixture; Rust raw-fetch if needed.
**Interfaces:** `arxivUrl(topic?)`, `mapArxiv(atomXml: string): Piece[]` (genre `Science`, abstract prose + `abs/` URL). arXiv has no CORS and returns Atom XML → fetch RAW via Rust. If the existing `fetch_url_text` strips tags (it does), add a Rust command `fetch_url_raw({url}) -> String` (reuse the same https-only redirect policy) and a bridge method `fetchUrlRaw`. Parse the Atom in TS.
**Interfaces (consumed):** verify.ts/explore grounding (`isGrounded`).
- [ ] Failing test: `mapArxiv(fixtureAtom)` → grounded Science pieces (title, abstract extract, abs URL). Rust test for `fetch_url_raw` (returns body unmodified; https-only redirect cap preserved).
- [ ] Implement; `cargo test` + vitest green; commit. **Ruling point:** if raw-fetch infra proves heavy, this task may be deferred to v0.3 — record in ledger.

### Task FM4: Met Museum art source (English-only)
**Files:** `src/sources/met.ts` (new) + test + fixture.
**Interfaces:** `metSearchUrl(topic)`, `metObjectUrl(id)`, `mapMetObject(json): Piece` (genre `Art`, label text = title + artist/culture + date + medium, `objectURL` as source, `primaryImage` captured). Grounded against the object page.
- [ ] Failing test: a fixture object → a piece whose displayed label is grounded (verbatim substring) against the object's own fields/page; an object with no groundable text → skipped.
- [ ] Implement; commit. **Ruling point:** if grounding is consistently fragile for Met, drop from v0.2.0 with a ledger note (never show ungrounded).

### Task FM5: Blend sources + language gating
**Files:** `src/content/engine.ts` / source composition in `src/ui/app.ts` + `src/main.ts` (+ tests).
**Interfaces (consumed):** FM2–FM4 maps; `settings.lang`.
- [ ] Failing test: the free source pool draws from Wikipedia + enabled sibling/EN-only sources; in `lang:"ar"` no English-only (arXiv/Met) pieces appear; in `lang:"en"` they can.
- [ ] Compose a combined free source that fetches/maps from the set, lang-gating English-only feeds; keep non-blocking pool/refill behavior. Commit.

### Task FM6: Manual interests editor
**Files:** `src/ui/card.ts` (`buildSettings`), `src/ui/app.ts`, `src/i18n/strings.ts` (+ tests).
**Interfaces:** Settings UI: text input `#interest-input` + `data-action="interest-add"`; chip list each with `data-action="interest-remove"` + `data-interest="<term>"`. App handlers mutate `settings.interests` (dedupe, trim) + persist. The card star now adds the piece's subject/title term (or an "add to interests" affordance) instead of the broad genre. New strings EN/AR: `interestsEditorLabel`, `interestAddPlaceholder`, `interestAdd`, `interestRemove`.
- [ ] Failing tests: add persists & renders a chip; remove deletes it; empty interests → `pickBest` serendipity. Watch fail → implement → pass. Commit.

### Task FM7: Explore suggested-topics rail
**Files:** `src/content/explore.ts`, `src/ui/card.ts`, `src/ui/app.ts`, `src/i18n/strings.ts` (+ tests).
**Interfaces:** `explore()` also returns/surfaces suggested topics derived from the real result titles (not shown as the main piece). Card renders them as chips `data-action="explore-suggest"` `data-topic="<t>"`; clicking runs Explore on that topic. String `exploreSuggestionsLabel` EN/AR.
- [ ] Failing tests: results yield suggestion chips from real titles; clicking a chip triggers explore on that topic; no suggestions → no rail. Implement; commit.

## Finish
After FM1–FM7 (+ connection UX) are on the branch: ONE whole-branch review (opus) over the full v0.2.0 diff, single fix wave, then merge + release.
