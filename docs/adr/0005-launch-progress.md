# 0005 — The relay reports the progress of a launch

- **Date**: 2026-12-11
- **Status**: accepted
- **Grilling session**: what the viewer sees during ads, 2026-12-11

## Context

The relay reported success as soon as Streamlink logged `Starting player`. Streamlink
8.6.3 actually logs it before it opens the stream: a later failure went unreported, and the
tab had already switched to the chat. A pre-roll ad also delayed VLC without a word.

The only log lines that follow the actual start are at the `debug` level. At that level,
Streamlink also logs its options, including the headers that carry a Twitch token.

## Decision

- The relay never uses the `debug` level.
- A launch has succeeded once Streamlink has been running for 3 seconds after announcing
  the player, or after the end of a pre-roll ad.
- The extension opens a native messaging port. The relay may send `{ "event": "ad" }`
  before its response: the extension then shows a notification and releases the tab.
- Stream URLs, which hold access tokens, are hidden in error details, and in the log once
  Streamlink has stopped, or at the next launch if the session was interrupted.
  `relay/log-secrets.json` says what to hide.

## Alternatives considered

- **`debug` level**: exact, but writes the token to disk.
- **Leaving the tab on Twitch until VLC opens**: keeps the page if the launch fails, but
  Twitch then plays its own ad meanwhile.
- **Tooltip of the icon**: only visible when hovering over it.

## Consequences

- The tab is released about 3 seconds later than before when there is no ad.
- A failure later than these 3 seconds still goes unreported.
- Closing VLC within these 3 seconds is reported as a failure.
- The relay stays alive during a pre-roll ad.
