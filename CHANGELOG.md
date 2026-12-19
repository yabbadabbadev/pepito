# Changelog

## [0.4.0](https://github.com/yabbadabbadev/pepito/compare/v0.3.2...v0.4.0) (2026-12-19)


### ⚠ BREAKING CHANGES

* Drops Vitest 4 from peerDependencies (^5.0.0) because Vitest 5's module augmentation (Assertion<R, T>) is incompatible with Vitest 4.

### Features

* tighten adapter types, forward renderOptions, and align Vitest 5 peerDependencies ([#116](https://github.com/yabbadabbadev/pepito/issues/116)) ([800dbef](https://github.com/yabbadabbadev/pepito/commit/800dbef332607ed31144d3c1396d6a028f524c95))


### Bug Fixes

* harden core matching, non-JSON bodies, fake timers, and failure messages ([#112](https://github.com/yabbadabbadev/pepito/issues/112)) ([0aa6063](https://github.com/yabbadabbadev/pepito/commit/0aa6063a1023478cf13760071ce3d471b11cd1f7))

## [0.3.2](https://github.com/yabbadabbadev/pepito/compare/v0.3.1...v0.3.2) (2026-12-13)


### Bug Fixes

* cross-origin URLs, unhandled request filtering, and msw@3 TS peer docs ([#100](https://github.com/yabbadabbadev/pepito/issues/100)) ([3fa07ae](https://github.com/yabbadabbadev/pepito/commit/3fa07aedf146b126ec87ccdaeb0d4293a2d4414c)), closes [#99](https://github.com/yabbadabbadev/pepito/issues/99)

## [0.3.1](https://github.com/yabbadabbadev/pepito/compare/v0.3.0...v0.3.1) (2026-11-14)


### Bug Fixes

* support msw 3 alongside msw 2 ([#57](https://github.com/yabbadabbadev/pepito/issues/57)) ([e2953b2](https://github.com/yabbadabbadev/pepito/commit/e2953b257b1345b458afe821cd302697e058529a))

## [0.3.0](https://github.com/yabbadabbadev/pepito/compare/v0.2.0...v0.3.0) (2026-09-05)


### Features

* broaden vitest peerDep to 4||5 and migrate to vitest 5 ([#11](https://github.com/yabbadabbadev/pepito/issues/11)) ([8bd6cde](https://github.com/yabbadabbadev/pepito/commit/8bd6cdee27e3d9d6d49b2243ff3f389fecbb3a8a))

## [0.2.0](https://github.com/yabbadabbadev/pepito/compare/v0.1.1...v0.2.0) (2026-09-02)


### Features

* framework-agnostic core + subpath adapters for /react, /vue, /svelte ([#9](https://github.com/yabbadabbadev/pepito/issues/9)) ([2a1ab74](https://github.com/yabbadabbadev/pepito/commit/2a1ab74274d8c8ac03980f368cde8260c7330f3a))

## [0.1.1](https://github.com/yabbadabbadev/pepito/compare/v0.1.0...v0.1.1) (2026-08-20)

Nothing changed for consumers of this package: no new API, no fix, no
behaviour change. `0.1.1` exists to exercise the publishing path end to end,
and it is the first release published from a public repository, so it is the
first to carry a provenance attestation.

If you are on `0.1.0`, there is no reason to upgrade beyond wanting the
attestation.

## 0.1.0 — 2026-08-14

First release: `setupNetwork`, `mount`, request descriptors (`get`, `post`,
`put`, `patch`, `del`, `query`, `request`) and the matchers
`toHaveBeenRequested`, `toHaveBeenRequestedTimes`, `toHaveBeenIntercepted`,
`toHaveRespondedWith` and `toHaveNoUnhandledRequests`, plus `network.log()`
and `network.idle()`.
