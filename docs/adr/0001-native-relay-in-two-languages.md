# 0001 — A native messaging relay, in PowerShell and in Node

- **Date**: 2026-12-11
- **Status**: accepted, amended by [0009](0009-launch-through-wmi.md) on Firefox
- **Grilling session**: relay language and supported systems, 2026-12-11

## Context

A browser extension cannot start a program. It needs a local companion, here called the
relay. The extension targets Vivaldi and Edge first, will be shared on GitHub, and must
support Windows, Linux and macOS.

A spike in Vivaldi on Windows (2026-12-11) established that:

- clicks on the icon and in its context menu reach the service worker, although another
  extension of the same author had met dead service worker events in Vivaldi;
- Vivaldi reads the native messaging hosts registered for Chrome;
- the badge text of the icon does not show up, so it cannot carry any feedback.

## Decision

- The extension talks to the relay through native messaging.
- There are two interchangeable relays: `relay.ps1` (Windows, nothing to install) and
  `relay.mjs` (Node, every system). Users choose one at install time.
- Both implement `docs/relay-protocol.md` and must pass the same test suite,
  `tests/relay.test.ts`.
- Failures are shown as notifications.

## Alternatives considered

- **PowerShell only**: would have limited the extension to Windows.
- **Node only**: would have forced every Windows user to install Node.
- **Go executable**: binaries to build and publish, flagged by Windows when unsigned.

## Consequences

- Any change of behaviour has to be made in both relays. The shared tests catch drift on
  Windows; elsewhere only the Node relay runs.
- The installer has to register the relay with each browser.
- The extension ID is fixed by the key in `relay/identity.json`. Changing that key breaks
  every installed relay.
- Linux and macOS are written but untested.
