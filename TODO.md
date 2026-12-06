# TODO

## Urgent

- [ ] **GitHub billing lock**: GitHub refuses to start Actions jobs ("account is locked due to a billing issue"). Until
      the owner fixes it under Settings, Billing and plans, CI and the self-scan cannot run. Then re-run CI on `main`.
- [ ] Publish 0.2.0 (`npm publish --access public` in a normal terminal, then approve the staged release on npmjs.com).

## Launch follow-ups

- [ ] Branch protection for `main`: require the CI checks, block direct pushes (after CI can run).
- [ ] npm trusted publishing for `release.yml` (environment `npm`), so tags publish without a token or 2FA prompt.
- [ ] After 0.2.0 is on npm: tag `v0.2.0`, create a moving `v0` tag, and switch the README from `@main` to `@v0`.
- [ ] List the action on the GitHub Marketplace (needs the `v0.2.0` release).
- [ ] Private vulnerability reporting (Settings, Code security).
- [ ] Social preview image (Settings, Social preview) made from `assets/banner-dark.svg`.
- [ ] A real terminal GIF as a fallback for clients that do not animate SVG (the npm website).
- [ ] Review the 3 Dependabot pull requests once CI runs (#12 is a major TypeScript upgrade).

## v0.3

- [ ] `--fix` for safe fixes (add `.env` to .gitignore, LICENSE, a starter CI workflow).
- [ ] Score badge (shields.io endpoint JSON).
- [ ] Python and Go depth: Django and FastAPI health, shutdown and logging; Go error trackers and loggers.
- [ ] Confidence on findings, so low-confidence rules can be shown without being scored.
- [ ] Architecture signals as unscored INFO: files that change often and that many files import.

## Engineering floor notes

- Error tracking, health checks and uptime monitoring do not apply: prodready is a CLI with no server, and it is
  deliberately telemetry-free. Crashes surface as "Rule crashed" findings and bug reports instead.
