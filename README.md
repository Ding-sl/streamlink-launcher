# Streamlink Launcher

A browser extension that opens the Twitch stream or video you are looking at in
[Streamlink](https://streamlink.github.io/), hence in VLC.

- **Click the icon** on a Twitch page to watch in the best quality.
- **Right-click the icon** to pick another quality, or audio only.
- **Live channels**: the tab switches to the chat alone.
- **Videos**: the Twitch player pauses, and VLC resumes at the same position.

It works in Vivaldi and Edge, and should work in Chrome, from version 120 of Chromium. It
should also work in Firefox, from version 140, but **nobody has tried it yet**.

## Ads

Streamlink filters Twitch ads out but cannot skip them: the picture waits until the
stream is back. You are told in the meantime:

- **before the stream starts**, by a notification: VLC opens once the ad is over;
- **during the stream**, by a message over the picture in VLC.

Anything else is a matter of
[Streamlink configuration](https://streamlink.github.io/cli/plugins/twitch.html).

## Installation

You need [Streamlink](https://streamlink.github.io/install.html),
[VLC](https://www.videolan.org/vlc/), and [Node.js](https://nodejs.org/) to build the
extension: 22.13 or a later 22, 24, or 26 and later.

Other players do not work, and the `player-args` of your Streamlink configuration are
ignored.

### 1. The extension

#### Vivaldi, Edge and Chrome

```bash
npm install
npm run build
```

Open `vivaldi://extensions`, `edge://extensions` or `chrome://extensions`, turn on
developer mode, then load the `dist` folder as an unpacked extension.

#### Firefox

```bash
npm install
npm run build:firefox
```

Open `about:debugging#/runtime/this-firefox`, choose "Load Temporary Add-on", then the file
`dist-firefox/manifest.json`. The extension, named "Twitch to VLC with Streamlink", is in the
extensions menu of the toolbar, where you can pin it.

Firefox forgets it when it closes: this will last until the extension is in the catalogue of
Mozilla. It does not work in private windows.

### 2. The relay

An extension cannot start a program, so a small script does it.

On Windows, with nothing else to install:

```powershell
powershell -ExecutionPolicy Bypass -File .\relay\install.ps1
```

Add `-Relay Node` to use the Node version instead, which does not work in Firefox.

On Linux and macOS (**untested**,
[reports welcome](https://github.com/Ding-sl/streamlink-launcher/issues/new/choose)):

```bash
node relay/install-unix.mjs
```

If Streamlink is not a plain command, pass it whole, for example
`node relay/install-unix.mjs flatpak run <application>`.

## Uninstallation

Remove the extension from the browser, then run the installer again with `-Remove`
(Windows) or `--remove` (Linux and macOS).

## Contributing

Bug reports, tests on Linux and macOS, translations and pull requests are welcome: see
[CONTRIBUTING.md](CONTRIBUTING.md). For a security problem, see [SECURITY.md](SECURITY.md).

## Documentation

- [Relay protocol](docs/relay-protocol.md)
- [Architecture decisions](docs/adr)
- [Publishing on addons.mozilla.org](docs/firefox-publishing.md)

## Use of AI

This project is developed with the help of AI.

## License

Copyright (C) 2026 Dingsl.

Streamlink Launcher is free software, under version 3 of the
[GNU General Public License](LICENSE): you may use, change and share it, but the versions
you share must stay under the same license, with their source code. It comes without any
warranty.
