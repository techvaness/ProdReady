# TODO

## Urgent

- [ ] **GitHub billing lock**: GitHub refuses to start Actions jobs ("account is locked due to a billing issue"). Until
      the owner fixes it under Settings, Billing and plans, CI and the self-scan cannot run. Then re-run CI on `main`.
- [x] 0.2.0 published on npm.
- [ ] **Publish 0.2.2** (security fixes, see docs/security-audit.md), then tag `v0.2.2` and move `v0` to it. The
      action now runs the exact version in its package.json, so `@main` fails until 0.2.2 is on npm.

## Launch follow-ups

- [x] Ruleset on the default branch: no force pushes, no deletion.
- [ ] Add "require status checks" (the 4 test jobs and the self-scan) to the ruleset once CI can run.
- [ ] npm trusted publishing for `release.yml` (environment `npm`), so tags publish without a token or 2FA prompt.
- [x] 0.2.0 on npm, tagged `v0.2.0` with a moving `v0` tag; README uses `@v0`.
- [x] Listed on the GitHub Marketplace as "ProdReady Score" (release v0.2.1).
- [ ] Private vulnerability reporting (Settings, Code security).
- [ ] Social preview image (Settings, Social preview) made from `assets/banner-dark.svg`.
- [ ] A real terminal GIF as a fallback for clients that do not animate SVG (the npm website).
- [ ] Review the 3 Dependabot pull requests once CI runs (#12 is a major TypeScript upgrade).

## Security follow-ups (docs/security-audit.md)

- [ ] Protect release tags: a ruleset for `v*` tags so only the owner can create, move or delete them (users run
      whatever `v0` points at).
- [ ] Run the hardening tests on Linux once CI works: the `/dev/zero` symlink test has only ever been skipped.
- [ ] PR-07 (deferred): warn in the action when a pull request changes `prodready.config.json` or the baseline.
- [ ] Pin the actions in `ci.yml` by SHA too (low value: that job has no secrets and a read-only token).
- [ ] Replace `script-src 'unsafe-inline'` in the HTML report's CSP with a hash of the inline script.

## v0.3

- [ ] `--fix` for safe fixes (add `.env` to .gitignore, LICENSE, a starter CI workflow).
- [ ] Score badge (shields.io endpoint JSON).
- [ ] Python and Go depth: Django and FastAPI health, shutdown and logging; Go error trackers and loggers.
- [ ] Confidence on findings, so low-confidence rules can be shown without being scored.
- [ ] Architecture signals as unscored INFO: files that change often and that many files import.

## Engineering floor notes

- Error tracking, health checks and uptime monitoring do not apply: prodready is a CLI with no server, and it is
  deliberately telemetry-free. Crashes surface as "Rule crashed" findings and bug reports instead.
