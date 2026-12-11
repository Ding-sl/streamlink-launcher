# 0007 — How contributions work

- **Date**: 2026-12-11
- **Status**: accepted
- **Grilling session**: contributions and templates, 2026-12-11

## Context

The repository is public and open to contributions. Its author can only test Windows, while
the project also targets Linux and macOS.

## Decision

- A new feature or a change of behaviour starts with an issue. Bug fixes, translations and
  documentation do not need one.
- Contributions are under the license of the project, see [0006](0006-gpl-license.md).
- Every pull request is checked on Windows, Linux and macOS by GitHub Actions. The result
  is advisory: it does not block merging.
- Issues follow a template: bug, feature, Linux or macOS report, breakage by an update, or
  question. Vulnerabilities are reported privately, through GitHub.
- There is no code of conduct.

## Alternatives considered

- **Pull requests without an issue**: less friction, but some would have to be refused
  after the work is done.
- **Checks on Windows only**: faster, but Linux and macOS would stay entirely untested.
- **Contributor Covenant**: requires a private contact, which the author does not publish.

## Consequences

- The checks cover the Node relay and its installer on Linux and macOS, but no real
  browser, Streamlink or VLC.
- The result of a failing check has to be read before merging, as nothing prevents it.
