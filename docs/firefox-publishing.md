# Publishing on addons.mozilla.org

How to publish the extension in the catalogue of Mozilla, and the texts of its page. See
[ADR 0008](adr/0008-firefox.md) for the reasons.

## Steps

1. Raise `version` in `package.json`: Mozilla refuses a version it already has.
2. Build the extension, and check it:

   ```bash
   npm ci
   npm run check
   npx web-ext lint --source-dir dist-firefox
   ```

3. Make the two archives, from a clean and committed working tree:

   ```bash
   npx web-ext build --source-dir dist-firefox
   git archive --format=zip --output=web-ext-artifacts/source.zip HEAD
   ```

4. Send the archive of the extension on the
   [developer hub](https://addons.mozilla.org/developers/), for distribution "on this site"
   and for Firefox only, not for Android.
5. When asked, send `source.zip`: the code is bundled, so reviewers need its source.
6. Paste the notes and texts below.

## Notes to the reviewer

```text
Build: Node.js 24, then "npm ci" and "npm run build:firefox". The result is in dist-firefox.

The extension needs a native application, the relay, whose source is in the relay folder. On
Windows: powershell -ExecutionPolicy Bypass -File .\relay\install.ps1. On Linux and macOS:
node relay/install-unix.mjs. It also needs Streamlink and VLC.

Data: nothing is sent over the network. When the user clicks the button, and only then, the
channel name or the video number of the current Twitch page, the position in the video and the
chosen quality go to Streamlink, on the same computer. We rely on implicit consent for a
self-evident, single-use extension: the name, the listing and the button all say so. The
extension is disabled in private windows.
```

## Listing in English

- **Name**: Twitch to VLC with Streamlink
- **Summary**: Opens the Twitch stream or video you are looking at in VLC, through Streamlink.
  Requires Streamlink, VLC and a small program to install.

```text
Click the button on a Twitch page to watch the stream or the video in VLC.

- Live channels: the tab switches to the chat alone.
- Videos: the Twitch player pauses, and VLC resumes at the same position.
- Right-click the button to choose a quality, or audio only.

BEFORE YOU INSTALL

You need Streamlink, VLC, and a small program, the relay, as an extension cannot start VLC by
itself. Instructions: https://github.com/Ding-sl/streamlink-launcher

YOUR DATA

Nothing is sent over the Internet. When you click the button, and only then, the extension
passes the channel or video of the current page to Streamlink, on your computer. It does not
work in private windows.

This is an independent project, affiliated with neither Twitch, Streamlink nor VLC.
```

## Listing in French

- **Name**: Twitch to VLC with Streamlink
- **Summary**: Ouvre dans VLC le direct ou la vidéo Twitch que vous regardez, grâce à
  Streamlink. Nécessite Streamlink, VLC et un petit programme à installer.

```text
Cliquez sur le bouton depuis une page Twitch pour regarder le direct ou la vidéo dans VLC.

- Directs : l'onglet n'affiche plus que le chat.
- Vidéos : le lecteur de Twitch se met en pause, et VLC reprend au même endroit.
- Un clic droit sur le bouton permet de choisir la qualité, ou le son seul.

AVANT D'INSTALLER

Il vous faut Streamlink, VLC et un petit programme, le relais, car une extension ne peut pas
lancer VLC elle-même. Instructions (en anglais) :
https://github.com/Ding-sl/streamlink-launcher

VOS DONNÉES

Rien n'est envoyé sur Internet. Quand vous cliquez sur le bouton, et seulement à ce moment-là,
l'extension transmet la chaîne ou la vidéo de la page à Streamlink, sur votre ordinateur. Elle
ne fonctionne pas dans les fenêtres privées.

Ce projet est indépendant de Twitch, de Streamlink et de VLC.
```
