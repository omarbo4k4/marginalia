# Security Policy

## Reporting a vulnerability

Please **do not** open a public issue for security problems.

Instead, report it privately through GitHub's
[**private vulnerability reporting**](https://github.com/omarbo4k4/marginalia/security/advisories/new)
(the *Security* tab → *Report a vulnerability*). If you can't use that, email
`omarsps30@gmail.com`.

Please include what you found, how to reproduce it, and the impact you expect.
You'll get a response as soon as reasonably possible.

## Supported versions

Marginalia is pre-1.0; security fixes land on the latest release only.

## Security model

A few things worth knowing about how Marginalia handles data:

- **Your Anthropic API key (AI mode) is stored in your operating system's
  keychain only.** It is never written to a file, never logged, never placed in
  `localStorage`, and is sent nowhere except `api.anthropic.com`.
- **"Use my Claude" uses your local `claude` CLI's existing session.** Marginalia
  does not see, store, or transmit your Claude credentials.
- **Displayed text is never invented.** Every card's text is drawn from a cited
  source and verified against that source before it is shown (a "grounded
  check"); AI-sourced cards are additionally restricted to reputable domains.
- Marginalia talks only to the sources it cites, the Wikipedia APIs (free mode),
  and — in AI mode — `api.anthropic.com` or your local `claude` CLI. It collects
  no analytics and has no backend of its own.
