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

## Desktop app (Tauri)

Marginalia ships as a native desktop widget (Mac / Windows / Linux) via Tauri.
The `src-tauri/` project is set up; building it needs a one-time toolchain
install.

**1. Install Rust** (no admin needed):

```bash
curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh
# then open a new terminal, or: source "$HOME/.cargo/env"
```

**2. Install the system libraries** (Ubuntu/Debian — needs admin once):

```bash
sudo apt update
sudo apt install -y libwebkit2gtk-4.1-dev build-essential curl wget file \
  libxdo-dev libssl-dev libayatana-appindicator3-dev librsvg2-dev
```

(macOS: install Xcode Command Line Tools. Windows: Microsoft C++ Build Tools +
WebView2.)

**3. Run or build:**

```bash
npm run tauri dev      # launch the desktop app in development
npm run tauri build    # produce installers (.deb / .AppImage / .rpm, etc.)
```

Marginalia enables **launch-at-login** on first run, so it greets you each
morning; turn it off from your OS login-items if you prefer.

> **First-run warning:** unsigned builds trigger an "unidentified developer"
> warning on macOS/Windows. That's expected for a free open-source app; code
> signing (Apple ~$99/yr, a Windows cert) can be added later without changing
> the build.

## AI mode (optional)

By default Marginalia draws from Wikipedia's free feeds. Turn on **AI mode** in
Settings to instead have **your own Claude** search the whole web for the daily
card, *Another*, and *Explore* — a far wider well of knowledge, in any language.

Connect it one of two ways:

- **Use my Claude** — Marginalia calls the `claude` CLI already signed in on your
  machine (no extra cost beyond your existing plan).
- **API key** — paste an Anthropic API key (pay-per-search). The key is stored in
  your **OS keychain only** — never written to a file, never logged, and sent
  nowhere but `api.anthropic.com`.

The promise above still holds in full: every AI-sourced card is **grounded and
cited**. Claude returns a fact with a source URL and an exact quote; Marginalia
re-fetches the page and verifies the quote appears there verbatim, from a
reputable source, before the card is ever shown. AI mode can be switched off at
any time, and a daily usage cap keeps spending predictable.

## What's next

- **Later:** "dig deeper" chat on a piece, and selectable themes.

## Design

See `docs/2026-12-09-marginalia-design.md` (design) and
`docs/superpowers/plans/2026-12-09-marginalia-v1.md` (this build's plan).

## License

[MIT](LICENSE) © Omar Ali. Free to use, modify, and redistribute — keep the
copyright notice and you're set.
