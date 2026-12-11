# 0009 — The PowerShell relay starts programs through WMI

- **Date**: 2026-12-11
- **Status**: accepted
- **Grilling session**: use with Firefox, 2026-12-11

## Context

On Windows, Firefox runs a relay in a job object, and terminates that job as soon as the relay
exits. Whatever the relay has started dies with it, unless it was created with the
`CREATE_BREAKAWAY_FROM_JOB` flag. A spike in an identical job (2026-12-11) showed that:

- with both relays, Streamlink is killed right after the relay has reported success;
- a process created through WMI (Windows Management Instrumentation) is out of the job, and
  survives. It runs in the session, on the desktop and with the rights of the user.

Neither `Start-Process` nor Node can set that flag.

## Decision

- `relay.ps1` starts Streamlink and the overlay helper through the `Create` method of the WMI
  class `Win32_Process`, whatever the browser.
- On Windows, the Node relay is not registered with Firefox: its installer says so.

## Alternatives considered

- **WMI for Firefox only**: leaves the other browsers alone, but makes two ways to launch.
- **Node relay starting PowerShell**: more code, and a slower start.
- **No Node relay on Windows**: simpler, but removes an existing option.

## Consequences

- `tests/fixtures/runLikeFirefox.ps1` reproduces what Firefox does, to check that Streamlink
  survives.
- Launching depends on the WMI service of Windows, on by default. A company may forbid it.
- Streamlink is no longer a descendant of the browser: whether VLC still opens in front of the
  other windows is to be checked.
- On Linux and macOS, the Node relay detaches Streamlink as before. Not checked in Firefox.
