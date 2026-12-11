# 0008 — Firefox support

- **Date**: 2026-12-11
- **Status**: accepted
- **Grilling session**: use with Firefox, 2026-12-11

## Context

The extension only ran in Chromium browsers. Established facts, from the source code and the
documentation of Firefox:

- Firefox runs the background of an extension as a script, not as a service worker. It keeps
  it alive as long as a native messaging port is open.
- It rejects the `requireInteraction` option of notifications.
- It only installs for good the extensions signed by Mozilla, and identifies each by an ID
  chosen by its author, which can never change once published.
- From November 2025, new extensions must declare the data they transmit, from Firefox 140.
  Mozilla counts what is sent to a native application. It requires no explicit consent for
  data sent by a single click, as long as the listing and the button make it clear.
- Mozilla forbids storing data from private windows. The relay keeps logs that name the
  channel for 24 hours.
- Its catalogue already holds "Streamlink Launcher for Twitch", by another author, which does
  much the same thing.

## Decision

- The same source gives two extensions: `npm run build` for Chromium, in `dist`, and
  `npm run build:firefox`, in `dist-firefox`. Firefox 140 is required, on a computer.
- It will be published in the public catalogue of Mozilla, as "Twitch to VLC with
  Streamlink". The project and the other browsers keep the name "Streamlink Launcher".
- Its ID is `streamlink-launcher@ding-sl.github.io`.
- It declares that it collects no data, relying on the implicit consent described above.
- It is disabled in private windows.

## Alternatives considered

- **Signed, but out of the catalogue**: recommended, as it needs no public listing. The author
  preferred the catalogue, which also updates the extension automatically.
- **Unsigned**: to be loaded again at each start of Firefox.
- **Same name as in the other browsers**: too close to the existing extension.
- **Declaring the browsing activity**: safer with regard to Mozilla, but the installation
  prompt would worry users for data that never leave their computer.
- **Deleting the logs of private windows**: would extend the protocol and both relays.

## Consequences

- The installers register the relay with Firefox too, with a host manifest of its own.
- A reviewer of Mozilla may ask for another declaration of data.
- The relay is still installed separately, from this repository.
- The steps of a publication are in `docs/firefox-publishing.md`.
- Tried in Firefox on Windows on 2026-12-11, with a live channel. Not checked on Linux and macOS.
