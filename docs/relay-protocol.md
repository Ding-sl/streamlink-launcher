# Relay protocol

The contract between the extension and its relays. `relay/relay.ps1` and
`relay/relay.mjs` implement it, `tests/relay.test.ts` checks it.

The transport is [native messaging](https://developer.chrome.com/docs/extensions/develop/concepts/native-messaging):
a 4-byte little-endian length, then UTF-8 JSON. The browser starts one relay per request.

Streamlink outlives the relay. On Windows, Firefox kills whatever its relay has started itself:
only the PowerShell relay gets around it, see [ADR 0009](adr/0009-launch-through-wmi.md).

## Request

| Field | Present for | Value |
| --- | --- | --- |
| `kind` | both | `"live"` or `"video"` |
| `streams` | both | Streamlink stream names, comma-separated, by preference |
| `language` | both | `"en"` or `"fr"`, for the text shown in VLC during ads |
| `channel` | `live` | 1 to 25 characters among `a-z`, `0-9` and `_` |
| `videoId` | `video` | 1 to 20 digits, as a string |
| `offsetSeconds` | `video` | integer, from 0 to one week |

A request is at most 4096 bytes long.

## Response

Exactly one, possibly after an ad notice (see below).

Success: `{ "ok": true }`. Streamlink has been playing for 3 seconds, or is still running
after 20 seconds without having announced its player.

Failure: `{ "ok": false, "code": "…", "detail": "…" }`. `detail` is in English.

| Code | Meaning |
| --- | --- |
| `invalid_request` | The request broke the contract; nothing was started |
| `streamlink_not_found` | The configured Streamlink could not be started |
| `stream_unavailable` | Channel offline, or video unavailable |
| `streamlink_failed` | Streamlink stopped for another reason |
| `relay_error` | Unexpected failure of the relay itself |

### Ad notice

`{ "event": "ad" }`, sent at most once, before the response: an ad delays the stream. The
response comes once the ad is over.

## Files

The installer sets up a folder holding the relay and:

- `config.json`: `{ "command": ["…"] }`, the Streamlink command and its leading arguments;
- `overlay.ps1` or `overlay.mjs`: the helper that tells VLC what to show during ads, started
  with each stream. Once Streamlink has stopped, it hides the secrets of its log;
- `overlay-texts.json`: the texts shown in VLC;
- `log-secrets.json`: what to hide in logs and error details;
- `host.json` and, for Firefox, `host-firefox.json`: on Windows, what tells the browsers where the
  relay is, and which extension may start it;
- `logs/`: for each launch, a Streamlink log, its process ID, and the `.txt` file that VLC
  shows, deleted by a later launch after 24 hours, unless Streamlink is still running.
