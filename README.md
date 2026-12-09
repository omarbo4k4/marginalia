# Marginalia

One interesting, real, **cited** thing to learn each day — in the five or ten
minutes you actually have.

*Marginalia* are the notes readers scribble in the margins of a book: the "wait,
really?", the stars, the underlines where reading turns into thinking. This app
gives them back — one curious note in the margin of the world's knowledge each
morning, and another whenever you ask. History, new research, strange nature, a
story about someone from the past. Every piece is drawn from a real source and
links straight to it. **Nothing is invented.**

## The promise

The text on a card is only ever drawn from the real source it cites — never
generated. Before a card is shown, Marginalia runs a **grounded check**: the
displayed text must actually appear in the cited source, or the card is thrown
away. That is the whole point, so it is enforced in code, not just intended.

## Run it (play with v1)

> Requires Node 20+.

```bash
npm install
npm run dev      # open the printed localhost URL
```

- A daily card greets you, with a genre, a source link, and a verified tick.
- **Another** pulls a fresh piece. **Explore a topic** finds cited pieces on a
  subject you type. The **star** adds a genre to your interests.
- **Settings** (the gear): language (English / العربية, right-to-left for
  Arabic), how much to show (a few lines / a paragraph / full), and whether to
  lean toward what you like or stay pure surprise.

Content in v1 comes from Wikipedia's free, keyless feeds (featured article,
"on this day", most-read, and topic search) in your chosen language.

## Test

```bash
npm test         # vitest, unit + DOM tests
```

## What's next

- **Desktop app (Tauri):** a real auto-launching widget with tray and
  cross-platform installers (needs a one-time Rust + WebKit setup).
- **AI mode:** connect your own Claude to search the whole web — still strictly
  cited, still grounded, never invented.
- **Later:** "dig deeper" chat on a piece, and selectable themes.

## Design

See `docs/2026-12-09-marginalia-design.md` (design) and
`docs/superpowers/plans/2026-12-09-marginalia-v1.md` (this build's plan).
