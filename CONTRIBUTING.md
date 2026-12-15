# Contributing to Streamlink Launcher

Thanks for helping. Bug reports, tests on Linux and macOS, translations and pull requests
are all welcome, in English or in French. Please be kind to each other.

## Reporting a problem

Open an [issue](https://github.com/Ding-sl/streamlink-launcher/issues/new/choose) and pick
the template that fits. Two exceptions:

- **Security problems** go through [SECURITY.md](SECURITY.md), never through a public issue.
- **Streamlink or VLC problems** go to these projects. To find out, run
  `streamlink https://www.twitch.tv/<channel> best` in a terminal: if it fails too, the
  extension is not the cause.

## Before you write code

- **A bug, a translation or the documentation**: open a pull request directly.
- **Anything else**, such as a new feature or a change of behaviour: open an issue first,
  and wait for an answer. This spares you from working on something that would be refused.

## Setting up

You need Git 2.29 or later, as the repository uses SHA-256, the programs listed in the
[README](README.md#installation), Node.js as for
[building from source](README.md#building-from-source), and a fork of the repository.

```bash
git clone https://github.com/<you>/streamlink-launcher
cd streamlink-launcher
npm install
npm run check
```

`npm run check` runs everything: types, style, tests and build. The tests start no real
Streamlink, and those of the PowerShell relay only run on Windows.

To try a change in the browser:

1. Run `npm run build`, then reload the extension on the extensions page. For Firefox, run
   `npm run build:firefox`, open `about:debugging#/runtime/this-firefox`, choose "Load
   Temporary Add-on", then the file `dist-firefox/manifest.json`: Firefox forgets it when it
   closes.
2. After a change in `relay/`, run its installer again: it works on a copy.

## Finding your way

- `src/core/`: pure logic, with unit tests and no `chrome.*` call.
- `src/background.ts`: the service worker, the only file that uses `chrome.*`.
- `relay/`: the two relays, which start Streamlink, and their installers.
- `docs/relay-protocol.md`: what the extension and the relays say to each other.
- `docs/adr/`: the decisions that shaped the project, and why.

## Rules that matter

- **The relay accepts neither a URL, an option nor a command.** It lets a browser start a
  program: whatever it receives is checked against a strict pattern.
- **The two relays behave the same.** Change both, `relay.ps1` and `relay.mjs`, and extend
  `tests/relay.test.ts`. The same goes for `overlay.ps1` and `overlay.mjs`.
- **No secrets in logs.** Never run Streamlink at the `debug` log level, which shows Twitch
  tokens.
- **No new permission, and no data sent anywhere**, without discussing it first.
- **`.ps1` files stay ASCII**, and a relay writes nothing but its messages to its output.
- **`extensionKey` and `firefoxExtensionId` never change** in `relay/identity.json`: it would
  break every installed relay.

## Adding a language

1. Copy `public/_locales/en/messages.json` to a new `public/_locales/<language>/` folder,
   and translate it. `relayLanguage` is the code of the language.
2. Add the language to `relay/overlay-texts.json`, keeping `{seconds}` as is.
3. Allow its code in `relay.mjs` and `relay.ps1`, and in `docs/relay-protocol.md`.

## Pull requests

- One subject per pull request.
- Name commits and pull requests `feat: …`, `fix: …`, `docs: …`, `refactor: …`, `test: …`
  or `chore: …`.
- Fill in the template, and say on which system and browser you tried your change.
- A decision that is hard to undo comes with a record in `docs/adr/`, written from
  `0000-template.md`.
- Checks run on Windows, Linux and macOS. They are advisory, but please explain a failure.

Pull requests are squashed into a single commit when they are merged.

## Releasing

For maintainers, see [ADR 0010](docs/adr/0010-github-releases.md):

1. A pull request raises `version` in `package.json`.
2. Once it is merged, tag the merged commit and push the tag:

   ```bash
   git switch main
   git pull
   git tag v<version>
   git push origin v<version>
   ```

3. The Release workflow runs the checks, builds the archive and publishes the release. When the
   tag does not match `package.json` or a check fails, it stops and publishes nothing.

The Firefox version is submitted to Mozilla separately.

## License

By contributing, you agree that your contribution is licensed under version 3 of the
[GNU General Public License](LICENSE), like the rest of the project.
