# 0006 — GPL-3.0 license

- **Date**: 2026-12-11
- **Status**: accepted
- **Grilling session**: license of the public repository, 2026-12-11

## Context

The repository is public, and had no license: nobody could legally reuse it. The extension
starts Streamlink and VLC as separate programs and ships neither of them, so their licenses
impose nothing.

## Decision

The project is under the GNU General Public License, version 3 only. The copyright holder
is Dingsl, a pseudonym.

## Alternatives considered

- **MIT**: recommended as the simplest, but allows closed versions.
- **Apache-2.0**: longer, with little benefit for a project of this size.
- **All rights reserved**: forbids any reuse.

## Consequences

- Whoever distributes a modified version must publish its source under the same license.
- The sole author may still change the license. Once others contribute, their agreement
  becomes necessary.
- Copies already distributed keep the license they came with.
