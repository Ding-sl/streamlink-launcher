# Streamlink Launcher

A browser extension that opens the Twitch stream or video you are looking at in
[Streamlink](https://streamlink.github.io/), hence in VLC.

- **Click the icon** on a Twitch page to watch in the best quality.
- **Right-click the icon** to pick another quality, or audio only.
- **Live channels**: the tab switches to the chat alone.
- **Videos**: the Twitch player pauses, and VLC resumes at the same position.

It works in Vivaldi, Edge and Firefox, and should work in Chrome, from version 120 of Chromium
or 140 of Firefox.

## Ads

Streamlink filters Twitch ads out but cannot skip them: the picture waits until the
stream is back. You are told in the meantime:

- **before the stream starts**, by a notification: VLC opens once the ad is over;
- **during the stream**, by a message over the picture in VLC.

Anything else is a matter of
[Streamlink configuration](https://streamlink.github.io/cli/plugins/twitch.html).

## Installation

You need [Streamlink](https://streamlink.github.io/install.html),
[VLC](https://www.videolan.org/vlc/), and the
[latest release](https://github.com/Ding-sl/streamlink-launcher/releases/latest) of this
project: download `streamlink-launcher-<version>.zip` from its assets, then extract it.

Other players do not work, and the `player-args` of your Streamlink configuration are
ignored.

### 1. The extension

#### Firefox

Install
[Twitch to VLC with Streamlink](https://addons.mozilla.org/firefox/addon/twitch-to-vlc-with-streamlink/)
from Firefox Add-ons. It is in the extensions menu of the toolbar, where you can pin it. It does
not work in private windows.

#### Vivaldi, Edge and Chrome

Open `vivaldi://extensions`, `edge://extensions` or `chrome://extensions`, turn on
developer mode, then load the `extension` folder of the release as an unpacked extension.
Keep that folder: the browser runs the extension from it.

### 2. The relay

An extension cannot start a program, so a small script does it. Run its installer from the
folder of the release.

On Windows, with nothing else to install:

```powershell
powershell -ExecutionPolicy Bypass -File .\relay\install.ps1
```

Under the common `RemoteSigned` policy, Windows refuses to run `.\relay\install.ps1` directly
when it comes from a downloaded archive.

Add `-Relay Node` to use the Node version instead, which needs [Node.js](https://nodejs.org/)
and does not work in Firefox.

On Linux and macOS, with [Node.js](https://nodejs.org/) (**untested**,
[reports welcome](https://github.com/Ding-sl/streamlink-launcher/issues/new/choose)):

```bash
node relay/install-unix.mjs
```

If Streamlink is not a plain command, pass it whole, for example
`node relay/install-unix.mjs flatpak run <application>`.

### Updating

Firefox updates the extension by itself. In the other browsers, download the new release,
remove the old extension, then load the `extension` folder of the new one.

In every browser, run the relay installer of the new release again.

### Building from source

Instead of the release, you can build the extension, with [Node.js](https://nodejs.org/)
22.13 or a later 22, 24, or 26 and later:

```bash
git clone https://github.com/Ding-sl/streamlink-launcher
cd streamlink-launcher
npm install
npm run build
```

The extension is then in the `dist` folder, and the relay in `relay`.

## Uninstallation

Remove the extension from the browser, then run the installer again with `-Remove`
(Windows) or `--remove` (Linux and macOS).

## Contributing

Bug reports, tests on Linux and macOS, translations and pull requests are welcome: see
[CONTRIBUTING.md](CONTRIBUTING.md). For a security problem, see [SECURITY.md](SECURITY.md).

## Documentation

- [Relay protocol](docs/relay-protocol.md)
- [Architecture decisions](docs/adr)

## Use of AI

This project is developed with the help of AI.

## License

Copyright (C) 2026 Dingsl.

Streamlink Launcher is free software, under version 3 of the
[GNU General Public License](LICENSE): you may use, change and share it, but the versions
you share must stay under the same license, with their source code. It comes without any
warranty.
