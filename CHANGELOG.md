# Changelog

## 0.1.0

- First release, published on npm as `prodready-cli` (npm blocks `prodready` as too similar to `prod-ready`): the `prodready` CLI with 19 rules across git, CI, tests, observability, security and docs.
- Overall score from 0 to 100 with a letter grade, plus a score per area.
- Terminal, JSON and Markdown output; `--fail-on` for CI gating.
- `prodready.config.json` (or a `"prodready"` key in package.json) to turn rules off, down or up.
