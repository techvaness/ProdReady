# TODO

## Before the first public release

- [ ] Create the GitHub repository `techvaness/prodready` (public) and push.
- [ ] Publish 0.1.0 as `prodready-cli` (npm blocks `prodready` as too similar to `prod-ready`), then set up npm trusted publishing for `release.yml` (environment `npm`).
- [ ] Turn on branch protection for `main`: require the CI checks, block direct pushes.
- [ ] Enable GitHub Discussions and private vulnerability reporting.
- [ ] Open the "Rule ideas waiting for someone" from the README as `good first issue` issues.
- [ ] Add a social preview image (Settings, Social preview) made from `assets/banner-dark.svg`.
- [ ] Record a real terminal GIF as a fallback for clients that do not animate SVG (npm website).

## Engineering floor notes

- Error tracking, health checks and uptime monitoring do not apply: prodready is a CLI with no server, and it is
  deliberately telemetry-free. Crashes surface as "Rule crashed" findings and bug reports instead.

## v0.2

- [ ] GitHub Action (`action.yml`) with a sticky PR comment.
- [ ] SARIF reporter for GitHub code scanning.
- [ ] Score badge (shields.io endpoint JSON).
