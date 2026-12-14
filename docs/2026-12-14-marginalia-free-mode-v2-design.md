# Marginalia — Free-mode v2 (sources, balance, interests, explore) design

**Date:** 2026-12-14
**Status:** design decisions delegated to the implementer by the owner ("handle it all"); recorded here as rulings. Ships in v0.2.0 alongside the AI-connection UX.
**Builds on:** `docs/2026-12-09-marginalia-design.md`

## Intent & why
Free mode today is Wikipedia-only and skewed to history, the "learn what I like"
star only learns broad genres, and Explore's side rail shows a useless generic
"Topic" label. The owner wants: more (reputable, citable) sources than Wikipedia,
less history, interests they manage by hand, and an Explore rail that suggests
related topics. The grounding/citation guarantee is untouched: displayed text is
always a verbatim extract from the cited URL.

## Hard constraints (unchanged)
- Every piece carries a real prose extract + a stable source URL where that text
  verifiably appears; `isGrounded` must pass before display.
- Bilingual promise: a piece shown in Arabic must be sourced in Arabic. **Ruling:**
  English-only sources (arXiv, Met) are only ever used in English mode; in Arabic
  mode free content stays Wikipedia + Arabic Wikimedia siblings.
- Keyless, CORS-reachable (directly or via the existing Rust `fetch_url_text`
  proxy). No API keys, no new secrets.

## 1. More sources
A pluggable set of free "feeds", each producing `Piece[]` with a genre label:
- **Wikimedia siblings** (same REST/Action API family as `wikipedia.ts`, `origin=*`
  CORS, Arabic editions exist — bilingual):
  - **Wikiquote** → genre `Quote` (a sourced quotation + its page).
  - **Wikivoyage** → genre `Travel` (a place/▶ "Get in"/"Understand" extract).
  - (Wiktionary/Wikisource considered but deferred: entries are structured /
    very long, grounding is awkward — revisit later.)
- **Science** (English-only): **arXiv** Atom API (`export.arxiv.org/api/query`).
  Abstract prose + the `abs/` URL. No CORS → fetch via Rust `fetch_url_text`.
  Genre `Science`.
- **Art** (English-only): **Met Museum** open collection API
  (`collectionapi.metmuseum.org`, CORS ok, no key). Genre `Art`; image + a short
  factual label (title, artist/culture, date, medium) grounded against the object
  page (`objectURL`). **Ruling:** Met is the riskiest for grounding (structured
  data, not prose). Include behind the same grounding gate; if a given object
  can't be grounded it's simply skipped, and if the source proves consistently
  ungroundable it is dropped from v0.2.0 with a note — never shown ungrounded.
- **Blending:** the free daily/Another pool mixes sources; genre weights (below)
  keep any one source from dominating. New English-only sources contribute only
  when `lang === "en"`.

## 2. Fix "too much history"
- Cap the `onthisday` fan-out in `mapFeatured` (take the first N, e.g. 4, not every
  event) so History doesn't flood the pool.
- Rebalance `GENRE_BASE` in `interestingness.ts` so History is no longer the top
  weight; spread weights so the new genres (Quote/Travel/Science/Art) surface.
  History drops to parity with the others.

## 3. Manual interests (replaces genre-from-stars)
- Interests become a user-managed list of **topic strings** (e.g. "Rome",
  "astronomy"), edited in Settings: a text input to add, a chip list with a remove
  (×) on each. Scoring already boosts a piece whose `genre + title` contains an
  interest substring — so manual subject keywords give subject-level biasing for
  free (star "Rome" → "Rome" boosts Roman titles, not all History).
- The star on a card still exists but now adds the **piece's subject/title term**
  (or offers "add to interests") rather than its broad genre; the Settings editor
  is the primary control. `learnInterests` toggle still gates whether interests
  bias the picks.

## 4. Explore: suggested topics rail
- On Explore results, replace the generic "Topic" rail with **clickable suggested
  topics** derived from the real result set (the other result titles / related
  subjects returned by the search) — selecting one runs Explore on it. No invented
  topics; suggestions come only from real search results.

## Files (anticipated)
- `src/sources/` — new `wikimedia.ts` (Wikiquote/Wikivoyage), `arxiv.ts`, `met.ts`;
  each with `*Url` + `map*` + grounding-friendly extract. Rust `fetch_url_text`
  reused for arXiv.
- `src/content/interestingness.ts` — rebalanced `GENRE_BASE`.
- `src/sources/wikipedia.ts` — cap `onthisday`.
- `src/content/engine.ts` / source composition — blend multiple free sources,
  lang-gate English-only ones.
- `src/content/explore.ts` + `src/ui/card.ts`/`app.ts` — suggested-topics rail.
- `src/ui/card.ts` (`buildSettings`) + `app.ts` — manual interests editor.
- `src/i18n/strings.ts` — new labels (genres, interests editor, suggestions).
- Tests across all; Rust unchanged except reuse.

## Out of scope for v0.2.0
Wiktionary/Wikisource; non-English art/science; per-source on/off toggles (all
blended for now).
