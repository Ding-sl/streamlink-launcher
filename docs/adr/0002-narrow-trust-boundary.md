# 0002 — A narrow trust boundary

- **Date**: 2026-12-11
- **Status**: accepted, amended by [0004](0004-vlc-ad-overlay.md) on players
- **Grilling session**: final summary, 2026-12-11

## Context

The relay lets web-facing code start a local program. Streamlink also has options that run
arbitrary commands, such as `--player`. Streamlink already filters Twitch ads, and its own
configuration file covers players, plugins and Twitch authentication.

The Vivaldi spike showed that `activeTab` alone gives the URL of the clicked tab and the
position of its player, with no permanent access to twitch.tv.

## Decision

- The relay receives a channel name or a video number, a list of stream names and a
  position: never a URL, an option or a command. It validates each against a strict
  pattern before it starts anything.
- The host manifest only allows this extension's ID.
- The extension asks for `activeTab` and no host permission.
- Ads, players, proxies and Twitch tokens are left to the Streamlink configuration. The
  extension never reads nor transmits a Twitch token.

## Alternatives considered

- **Host permission on twitch.tv**: proposed to pause videos, made unnecessary by the
  result of the spike.

## Consequences

- Nothing happens without a click on the icon or its menu: automatic launch would need
  a new decision.
- The icon cannot be greyed out on other sites; a click there shows a notification.
- Clips are not supported.
