# 0010 — Releases on GitHub

- **Date**: 2026-12-15
- **Status**: accepted
- **Grilling session**: GitHub release v0.1.0, 2026-12-15

## Context

Version 0.1.0 is in the catalogue of Mozilla, see [0008](0008-firefox.md). Users of Vivaldi,
Edge and Chrome still had to install Node.js and build the extension, as
[0003](0003-typescript-vite-crxjs.md) foresaw until a release provides it. Users of Firefox
needed a copy of the repository for the relay.

Established facts:

- Both relay installers read nothing outside the `relay` folder.
- The PowerShell scripts of the relay run with `-ExecutionPolicy Bypass`: the mark Windows puts
  on files extracted from a downloaded archive does not stop them.
- A ruleset protects `main`, but no rule restricts tags. The token of workflows can only read
  by default.

## Decision

- Pushing a tag `vX.Y.Z` publishes a GitHub release, built by `.github/workflows/release.yml`.
  The maintainer pushes the tag.
- The workflow first runs `ci.yml`, made reusable, on Windows, Linux and macOS. It refuses a
  tag that differs from the version in `package.json`. When either fails, no release is created.
- Only the job that publishes may write to the repository (`contents: write`).
- The release holds one asset, `streamlink-launcher-X.Y.Z.zip`, which extracts to a single
  folder with `extension` (the build for Chromium browsers), `relay` and `LICENSE`.
- No file for Firefox: the notes link to Firefox Add-ons.
- The release is public as soon as the workflow ends. Its notes are the fixed text of
  `.github/release-notes.md`, followed by those GitHub generates from the merged pull requests.
- No provenance attestation.
- The README offers the release first, and building from source as an alternative.

## Alternatives considered

- **Archive built by hand on the author's machine**: no new workflow, but nothing would tie the
  archive to the source, and every version would repeat the steps.
- **Draft release, published by hand**: recommended, to check the archive and the notes before
  anyone sees them. The author preferred immediate publication.
- **Two archives, extension and relay**: Firefox users would download only the relay, but the
  README would have two files to explain.
- **Extension alone, relay from the source archive GitHub adds**: two downloads for Chromium
  browsers, one of them full of sources and tests.
- **Signed `.xpi` attached to the release**: a copy of the one on Firefox Add-ons, without its
  automatic updates, to fetch again for every version.
- **Checking only the version, or nothing**: the checks of pull requests are advisory
  ([0007](0007-contributions.md)), so a failure could reach a release.
- **Provenance attestation**: two more permissions for a check few users would run. It can be
  added later.
- **Building first in the README, the release as an option**: keeps Node.js a requirement for
  most users.

## Consequences

- Users of Chromium browsers no longer need Node.js. Users of Firefox on Windows need neither
  Node.js nor Git.
- An unpacked extension does not update itself: each version means a new download, and the
  relay installer run again.
- A mistake is public at once: it is fixed by a new version, or by editing the release by hand.
- A new version is a pull request that raises `version` in `package.json`, then a tag on the
  merged commit. The submission to Mozilla stays separate.
- `ci.yml` blocks a release while it stays advisory on pull requests.
- Touches `.github/workflows/ci.yml`, `.github/workflows/release.yml`,
  `.github/release-notes.md`, the README, CONTRIBUTING.md and CLAUDE.md.
