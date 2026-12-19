# pepito

Network test utilities for Vitest browser mode: `setupNetwork`, `mount`,
request descriptors and five async matchers over the traffic MSW observes.
Published as `@yabbadabbadev/pepito` (npm). This repo contains ONLY the
library, its docs and its CI/CD.

Born in the evaluation repo `../vbmmsw` (private; the browser-mode-vs-jsdom
experiment that produced the GO and the measured findings this package is
built on) and extracted here with a clean history on 2026-08-17. Its
real-world consumer lives in `../vbmmsw-consumer` (private; «La Despensa») —
that repo's CI is the acceptance suite.

## Status

| Phase              | State                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Migration spec     | written: `docs/superpowers/specs/2026-08-17-standalone-repo-design.md`                                                                                                                                                                                                                                                                                                                                                                                        |
| Migration plan     | written: `docs/superpowers/plans/2026-08-17-standalone-repo.md`                                                                                                                                                                                                                                                                                                                                                                                               |
| Execution          | **Done** (2026-08-17): all 7 tasks executed and merged. Library green (67/67 tests, 99.56%/96.66% coverage), CI/CD in place, full English translation, agent-facing references written; migration PR #2 merged here with CI green, `vbmmsw` #19 and `vbmmsw-consumer` #11 merged. `v0.1.0` published to npm without `--provenance` — the repo was private then.                                                                                               |
| Trusted publishing | **Done** (2026-08-20): `release-please` plus OIDC replaced the tagged, token-based publish, and the repository moved to a fresh public one. `0.1.1` published with provenance, verified against the registry: `latest`, `dist.attestations` carries a `https://slsa.dev/provenance/v1` predicate, `npm audit signatures` reports verified signatures and attestations. No long-lived publishing credential exists — the `NPM_TOKEN` was removed, not rotated. |

## Non-negotiable rules

- **English everywhere** from this repo on: code comments, TSDoc, test names,
  docs, commit messages — and failure messages, which are product (they were
  Spanish in the source repo; translating them is part of the migration and
  their pinned message tests move with them).
- **Never commit on `main`**: work branch and PR, always.
- **Verify APIs before writing against them.** This stack moves fast; read
  `node_modules/**/*.d.ts` or measure. The package exists because of measured
  findings — don't regress into guessing. A meter that cannot measure must go
  red and carry its evidence.
- **Measured vs assumed stays labeled.** Findings get written down in
  `.agents/docs/references/` (agent-facing) or `docs/` (user-facing) the
  moment they're made.
- **The quality harness is not optional**: strict TS (`strict`,
  `noUncheckedIndexedAccess`, `noUnusedLocals`, `noUnusedParameters`), Oxlint
  0 warnings, Prettier clean, 90/90 coverage on `src/`, TDD with the red
  visible, TSDoc on everything exported, and the four bans on AI-looking code
  (comments restating code; generic names; premature abstraction; suspicious
  uniformity).
- **No brand references** to any real company, anywhere.

## Commands

```bash
npm test                # vitest run, browser mode headless
npm run test:watch
npm run test:verbose    # the only way to see console.log (network.log())
npm run coverage        # enforces 90/90 thresholds
npm run typecheck
npm run build           # tsc -p tsconfig.build.json → dist/
npm run lint            # 0 warnings tolerated
npm run format
npm run format:check    # what CI runs
npm run setup           # playwright install chromium (one-off)
```

Use the npm scripts, not bare `npx`. Exception: one-off installs
(`npx msw init public --save`, `playwright install`).

## Architecture (one paragraph per boundary)

- `src/msw-events.ts` is the ONLY file that touches `worker.events` (MSW's
  life-cycle API is mid-migration upstream; changes get absorbed in one file).
- `src/traffic-registry.ts` is pure state: entries keyed by `requestId`,
  bodies stored as promises resolved only at assertion time, in-flight
  tracking as a Set, `waitForNetworkIdle` with a hard timeout that throws
  with a dump of what's pending, and `snapshotAfterIdle` (two-observation
  stability check over real timers unaffected by `vi.useFakeTimers()`).
- Matchers share ONE decision point between retry (positive) and
  wait-for-calm (negated/counts) — `snapshotAfterIdle` closes the measured
  blind window; never call `waitForNetworkIdle` raw.
- Failure messages are product: composed only in `failure-messages.ts`, built
  on `this.utils` (matcherHint/diff — ANSI survives from browser to
  terminal, measured), pinned by tests.
- Type augmentation targets `'vitest'` (`interface Assertion<R, T>`, Vitest 5).
  Historically targeted `@vitest/expect` on Vitest 4; see
  `.agents/docs/references/measured-foundations.md` §9.
- Import side effects register the matchers — never add `sideEffects: false`.

## Workflow

This repo uses **superpowers**: `brainstorming` before designing anything
new, `writing-plans` before implementing, `subagent-driven-development` to
execute (fresh subagent per task, review between tasks), and
`verification-before-completion` — command plus output, never intention.

The agent-facing references in `.agents/docs/references/` are loaded on
demand, not always: `measured-foundations.md` (the findings the design stands
on, each labeled measured or reasoned, with pointers to the original evidence
in `../vbmmsw/docs/knowledge/` — private) before touching the event listeners, the
registry, the matchers or the storage cleanup; `build-tooling.md` before
touching the build; `ai-collaboration.md` for the collaboration patterns this
repo already runs on (context management, steering, verification,
anti-patterns), distilled from `/ai-patterns`.

## Releasing

`CONTRIBUTING.md` carries the runbook. `release-please` keeps a release PR
open on `main`; the bot's PR needs a manual workflow approval before its
`quality` check can even run (`gh api -X POST .../actions/runs/<id>/approve`
or the Actions UI) — merging it then creates the tag and triggers the
publish job in the same `.github/workflows/release.yml`, authenticating with
OIDC against a trusted publisher registered on npmjs.com — no token, no
secret, ever. `--provenance` is never passed: this repo is public and the
registry attaches provenance automatically, proven by `0.1.1`. See
`docs/trusted-publishing.md` for the reasoning and
`.agents/docs/references/publishing-trust.md` for the sourced findings.
