# Marginalia — Design Document

- **Date:** 2026-12-09
- **Owner:** Omar Ali
- **Repo (planned):** private → public, personal GitHub account `omarbo4k4` only (never work accounts)
- **Status:** Draft for owner approval

---

## 1. Intent & the why

Omar used to read books. Work and the daily back-and-forth with AI have eaten
the time for it, so the habit of learning something new has quietly stopped.
Marginalia brings it back in the five or ten minutes he actually has: a free,
open-source desktop widget that hands him **one genuinely interesting, real,
cited piece of knowledge** each morning when he opens the laptop — and another
whenever he asks. History, new research, strange facts about animals, a story
about someone from the past — anything in life.

The name carries the whole idea. *Marginalia* are the notes readers scribble in
the margins of a book — the "wait, really?", the stars, the underlines where
reading turns into thinking. Marginalia (the app) is the margin of the world's
knowledge for people too busy to read the whole book: one trustworthy note a
day, never invented.

This is a **public product**, meant to be installed by anyone on Mac, Windows,
or Linux with near-zero effort.

## 2. Goals

- One interesting, real, **cited** piece waiting when the laptop opens each morning.
- Pull a fresh piece **on demand**, anytime.
- **Hard guarantee:** every fact traces to a real, clickable source; nothing is
  invented, altered, or added.
- **Interestingness bar:** surprising / delightful / counterintuitive, not mundane.
- Each card shows its **genre/category** and an **"add to my interests"** button.
- **Settings page:** interest-steering toggle (learns and grows an interest list,
  biases future pieces) vs. pure-random surprise; language choice; AI connect;
  **piece length** (how much each card gives by default).
- **Length is the user's choice** and pieces can be real stories, not just facts:
  a card **scrolls** when the content is longer than the window, and a **length
  preference** sets the default size.
- **Bilingual Arabic / English**, plain simple words in whichever language, **RTL** for Arabic.
- **Free with no account** for the core experience.
- **Optional AI mode:** the user connects **their own Claude** from settings; when on,
  Claude searches the whole web for pieces (not just our few feeds) — still strictly cited.
- **Explore-a-topic** (on demand): type a subject, get interesting cited pieces about it.
- **Cross-platform**, easy install, public OSS repo.
- A **distinctive, story-driven visual identity** — not templated, not "generic AI app."

## 3. Non-goals (not this project)

- Not part of the `personal-assistant` app — Marginalia is standalone.
- Not the `chat-widget` white-label business.
- Never AI-written stories composed from memory.
- Not a news aggregator or RSS feed reader.
- **Full brand kit + social-media posts:** a separate later phase (the identity we
  choose now must carry into it).
- **Chat / "dig deeper" conversation on a piece:** later phase. The design leaves
  room for it but it is not built in the first version.

## 4. Anti-goals (would make it a failure even if it "works")

- Showing a fact that turns out invented or unsourced — a core-promise failure.
- Boring, generic, "any info thrown on the internet" content.
- An install so fiddly a non-technical person gives up.
- Looking like every other AI app (glowing gradients, chat bubbles, sci-fi).

## 5. Constraints

- Free by default; **no API key required** for the core daily piece.
- AI is **opt-in**, uses the user's **own Claude**, connected on the settings page:
  the local `claude` CLI login when it is present (free for those users, as the
  owner's own assistant already works), otherwise a **pasted Anthropic API key**
  (pay-as-you-go). **Both** are supported; most public users will use a key.
- **AI guardrail:** the model may only tell the user what the pages it actually
  opened *say*; it must attach the **real URLs it opened**; it may never invent,
  embellish, or change a fact. The widget runs a **grounded check** before a card
  appears: it confirms the stated fact actually **appears at the cited source**, not
  merely that the URL resolves. A card that fails grounding is discarded, not shown.
  Language = user's chosen language, plain words.
- Built with **Tauri** (owner delegated the framework choice).
- Personal repo only (`omarbo4k4`); no Claude Agent SDK, no agent frameworks, no
  copied assistant-repo code (owner's standing rule for personal projects).
- Code-signing is optional; ship **unsigned** first with a one-line README note on
  clicking through the first-run OS warning. Signing can be added later without
  changing the build.

## 6. Approaches considered

### Content sourcing
- **A — Real curated sources, no account.** Pieces pulled live from trusted free
  sources; cited by construction. Reliable but a finite well.
- **B — AI writes each piece with forced citations.** Richer, but needs a paid key
  for every user and is the closest thing to the invention risk being avoided.
- **C — Hybrid (chosen).** Free core = A (curated *interesting corners* of trusted
  sources). Optional AI mode = Claude does **whole-web search**, still strictly
  cited and guardrailed. Core stays free, key-free, hallucination-free; the web-wide
  power is opt-in. Chosen because it satisfies "free + easy for anyone" *and*
  "broader than a few sites" without ever relying on memory-written facts.

### Build / packaging
- **Tauri (chosen).** Rust core + web UI. Tiny native installers (few MB), login
  autostart, system-tray, native feel. Build cost (Rust toolchain) falls on the
  developer, not the user.
- **Electron (rejected).** Easiest for us to ship, but ~100–150 MB per install —
  too heavy for "just give me a fact."
- **Installable web app / PWA (rejected).** Simplest to build, but the
  "greets me when I open the laptop" moment is weak (browsers don't autostart
  cleanly) and it wouldn't feel like a real widget.

## 7. The "how" decided with the owner

- **App shell:** Tauri. Web frontend (HTML/CSS/TS). Rust core for the window, tray,
  login autostart, local file storage, and outbound HTTP to sources.
- **Free-mode sources (the interesting corners, not the firehose):** Wikipedia
  featured article, "Did you know", "On this day", and unusual/quirky article
  lists; arXiv and Semantic Scholar for fresh research; reputable science / history
  / nature sources. Each endpoint maps to a **genre**. Source URL is always kept and
  shown prominently.
- **Interestingness:** curate *which* endpoints/categories feed the pool;
  de-duplicate against a local "already seen" history; simple quality filters
  (e.g., has a real summary, notable enough, not a bare stub).
- **Interest learning:** taps on "add to my interests" grow a local list of
  genres/tags. Toggle ON → selection is weighted toward that list. Toggle OFF →
  list is ignored, pure surprise.
- **Delivery:** a card is ready on launch (the morning piece) + a "give me another"
  action anytime + an **Explore-a-topic** box (searches sources, or the whole web
  in AI mode, for a typed subject; on demand only, never hijacks the daily piece).
- **Freshness & offline (builder calls made 2026-12-09):** because a laptop usually
  sleeps rather than reboots, the "morning piece" refreshes on a **day-rollover
  and on wake/unlock**, not only on login — so a genuinely new card greets the
  user each day. A small **pre-fetched pool** of vetted pieces is kept locally so
  the card is instant on launch and still works briefly offline; it also feeds the
  seen-history de-duplication.
- **AI mode:** connect your own Claude in settings (local `claude` CLI if present,
  else pasted API key). A single strongly-guarded prompt: search for something
  *surprising*, reject the mundane and keep looking; report only what the opened
  pages say; return the real URLs opened; **search and answer in the user's chosen
  language**; write plainly. The grounded check (above) then confirms each cited
  source actually supports the fact before the card shows.
- **i18n:** Arabic / English, full RTL for Arabic, plain-language tone in both. The
  fact is **sourced in the chosen language directly** — e.g. Arabic Wikipedia / the
  Arabic edition of a source when Arabic is selected, the English edition when
  English is. Nothing is machine-translated, so the "never altered" rule holds and
  the citation is always in the language shown. (Sources that publish in both
  languages cover this; AI mode likewise searches in the chosen language.)
- **Card sizing & scroll:** the widget keeps a fixed, comfortable window size; when
  a piece runs long (a story, or a "tell me more" / Explore result), the **content
  area scrolls** while the source citation and action row stay anchored and visible,
  so the trust line and controls never scroll out of reach.
- **Length preference (settings):** the default amount each piece gives —
  **A few lines** (~2–3 sentences, a quick fact), **A paragraph** (default), or
  **Full** (a longer story / as much as the real source supports). "Tell me more"
  and Explore-a-topic may always run longer than the setting, on demand. In free
  mode, "Full" means showing more of the actual source text; in AI mode, the model
  retells at the chosen length but still only from what the cited sources say.
- **Local storage:** settings, interest list, seen-history, length preference.
  No server, no accounts.
- **Visual identity direction:** a modern **reading-room** feel — paper, ink, a
  margin rule, a hand-drawn star / underline — confident and alive, deliberately
  *not* dusty-skeuomorphic and *not* generic-AI. Driven with the frontend-design
  (and, where useful, illustration) skills. **Shown as a mockup and approved by the
  owner on 2026-12-09** (`docs/mockups/marginalia-mockup.html`): dark "desk at night"
  surface, aged-paper card, red-pencil asterisk + hand-drawn underline on the key
  phrase, vertical margin genre, ink-blue footnote source with a "checked against the
  source" tick; Fraunces / IBM Plex Sans / Amiri (Arabic).
- **Reserved for a later phase (designed-for, not built now):** chat / "dig deeper"
  on a piece (AI mode); full brand kit + social posts; **selectable themes**
  (e.g. a light "daytime paper" alternative to the default dark "desk at night").

## 8. Left to the builder

- The exact source endpoint list and the genre/category map (propose; owner may tweak).
- Specific quality-filter heuristics for the interestingness bar.
- Concrete UI layout (via mockups the owner reacts to).
- Local storage format and file locations per OS.
- The per-OS login-autostart mechanism.
- The exact wording of the AI prompt (will be reviewed before it ships).
