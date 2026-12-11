# CLAUDE.md

Browser extension (Manifest V3) that opens the current Twitch page in Streamlink, through
a native messaging relay.

## Commands

- `npm run check`: types, lint, tests and build. Run it before declaring anything done.
- `npx vitest run src`: fast tests only, without the relays.
- `relay/install.ps1`: installs a **copy** of the relay in `%LOCALAPPDATA%\streamlink-launcher`.
  Run it again after changing a relay.

## Layout

- `src/core/`: pure logic, unit-tested, no `chrome.*` call.
- `src/background.ts`: the service worker, the only file that uses `chrome.*`.
- `relay/`: the two relays, their ad overlay helpers, their installers, and `identity.json`
  (extension ID and host name).
- `public/_locales/`: interface texts, in English and French. Keep both in step.

## Rules

- The two relays, and their overlay helpers, must behave the same: change both, and extend `tests/relay.test.ts`.
  `docs/relay-protocol.md` is the contract.
- The relay is the security boundary (see ADR 0002). It never accepts a URL, an option or
  a command.
- `.ps1` files stay ASCII, and `relay.ps1` must write nothing but its response to stdout.
- Never change `extensionKey` in `relay/identity.json`: it would break installed relays.
- Never run Streamlink at the `debug` log level: it logs the user's Twitch token.
- Vivaldi does not show badge texts: use notifications for feedback.

## Decisions

Every feature or design choice starts with a grilling session. Structuring decisions are
recorded in `docs/adr/`, from the `0000-template.md` template, in the same commit as the code.
