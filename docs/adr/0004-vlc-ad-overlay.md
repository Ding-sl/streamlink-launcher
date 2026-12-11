# 0004 — VLC required, to show ads in the player

- **Date**: 2026-12-11
- **Status**: accepted
- **Grilling session**: what the viewer sees during ads, 2026-12-11

## Context

Streamlink filters ads out of the stream, so the picture freezes in the player for as long
as they last, without any explanation. The viewer should be told.

Established facts:

- Streamlink logs, at the `info` level, the start of an ad, usually its duration, and the
  return of the stream.
- In VLC 3.0.21 on Windows, the `marq` sub source shows a line of text read again from a
  file every second. A spike (2026-12-11) showed that it appears and disappears over a
  picture frozen for lack of data.
- VLC is not open yet during a pre-roll ad: only the extension can report that one.
- Other players refuse VLC options, and those given to Streamlink by `--player-args`
  replace those of its configuration file.

## Decision

- The relay always passes the overlay options to the player: VLC is required.
- It starts a detached helper, `overlay.ps1` or `overlay.mjs`, which follows the Streamlink
  log, writes the overlay file, and stops with Streamlink.
- The texts are in `relay/overlay-texts.json`. The request only carries a language among a
  fixed list, never a text.
- This amends [0002](0002-narrow-trust-boundary.md) on players only: they are no longer
  entirely left to the Streamlink configuration.

## Alternatives considered

- **Option of the installer, off by default**: recommended, as it kept other players
  working. Rejected by the author in favour of a single behaviour.
- **Detecting VLC in the Streamlink configuration**: more code, and it may be wrong.
- **Countdown**: more code, and it may not match the actual return of the stream.

## Consequences

- mpv, MPC-HC and the like no longer work.
- The `player-args` of the Streamlink configuration are ignored, which rules out a VLC
  started through `player=flatpak`.
- A hidden process runs along with each stream.
- The overlay depends on the wording of Streamlink's log: if it changes, the message stops
  appearing, and nothing else breaks.
- Not checked on Linux and macOS.
