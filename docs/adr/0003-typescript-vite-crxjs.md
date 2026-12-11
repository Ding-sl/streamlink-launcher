# 0003 — TypeScript, Vite and CRXJS for the extension

- **Date**: 2026-12-11
- **Status**: accepted
- **Grilling session**: tooling, 2026-12-11

## Context

The extension is small. Its author already maintains a browser extension built with Vite,
CRXJS, Vitest and ESLint.

## Decision

The extension is written in TypeScript, built by Vite and CRXJS, tested by Vitest. The
relays stay plain scripts, without any build step or dependency.

## Alternatives considered

- **JavaScript without a build**: loads as is, but is untyped.

## Consequences

- Users need a built `dist/` folder: either they build it, or a release provides it.
- CRXJS brings development-only dependencies; none of them is shipped.
