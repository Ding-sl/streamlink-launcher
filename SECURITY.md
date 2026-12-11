# Security policy

Streamlink Launcher lets a browser start a program on your computer, so security problems
matter.

## Reporting a vulnerability

Please do not open a public issue. Report it privately with
[this form](https://github.com/Ding-sl/streamlink-launcher/security/advisories/new). Say
what an attacker controls, what they can do, and how to reproduce it.

You should get an answer within a week.

Problems in [Streamlink](https://github.com/streamlink/streamlink/security) or
[VLC](https://www.videolan.org/security/) themselves go to these projects.

## Supported versions

Only the latest version receives security fixes.

## What the project guarantees

Any way to break one of these is a vulnerability:

- **Only a click starts Streamlink.** Neither a web page nor another extension can.
- **The relay only starts Streamlink**, on a Twitch channel or video. It accepts neither a
  URL, an option nor a command.
- **The extension sends nothing over the network** and collects nothing. It reads the
  address of a tab only when you click its icon.
- **The relay needs no administrator rights**, and its installer downloads nothing.

## Known limits

- **Logs may hold temporary Twitch tokens** while a stream is running. They stay on your
  computer, in a folder of your own account, and are hidden once the stream is over.
- **The relay trusts your user account.** A malicious program that already runs under your
  account could change its files, as it could those of any of your programs.
