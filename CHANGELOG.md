# Changelog

## 0.2.2

Security release. Details and reproductions are in [docs/security-audit.md](docs/security-audit.md).

- **Scanning a folder no longer runs programs from its `.git/config`** (`core.fsmonitor`, filter and diff drivers). A folder that arrived with its `.git` directory could run code on the machine that scanned it. Fresh clones were never affected.
- The action only updates its own pull request comment, so a planted comment can no longer hide or fake the report.
- The action runs the `prodready-cli` version released with it instead of npm's `latest`.
- Symlinks that lead outside the scanned folder are not followed, and large files are no longer loaded whole.
- File names can no longer inject links, images, HTML or @mentions into the Markdown report, or escape sequences into the terminal.
- The npm publish job runs only pinned actions and tools.

## 0.2.1

- The GitHub Action is listed on the Marketplace as **ProdReady Score**, and the repository moved to `techvaness/ProdReady-Cli` (old links redirect). No CLI changes.

## 0.2.0

**Adoption**

- GitHub Action (`uses: techvaness/ProdReady-Cli@v0`): job summary, one sticky pull request comment, optional SARIF and `changed` mode, then a gate on `fail-on`.
- `--update-baseline` and `.prodready-baseline.json`: known findings stop failing the build, new ones still do. Findings are matched by rule, file and wording, never line numbers.
- `--changed [base]`: only report file-level findings in files changed since the merge-base with the main branch.
- `prodready init` writes a starter config, and `schema.json` gives editors autocomplete for rule ids.
- `ignore` globs in the config. In a git repository, files git ignores are never scanned.

**Reports**

- `--format sarif` for GitHub code scanning, and `--format html`: an interactive, self-contained report.
- `-o, --output <file>` for any format.

**Rules (19 to 25)**

- `security/committed-secrets`: high-confidence key formats, never printed, warn-only in tests.
- `security/public-env-secret`: secret-looking `NEXT_PUBLIC_`, `VITE_` and similar browser variables.
- `security/mass-assignment`: Laravel `$guarded = []` and `Model::unguard()`.
- `security/debug-hardcoded`: debug mode hard-coded on in committed Laravel or Django production config.
- `security/shell-interpolation`: shell commands built from strings in Node and PHP.
- `observability/graceful-shutdown`: Node servers without a SIGTERM handler.

## 0.1.0

- First release, published on npm as `prodready-cli` (npm blocks `prodready` as too similar to `prod-ready`): the `prodready` CLI with 19 rules across git, CI, tests, observability, security and docs.
- Overall score from 0 to 100 with a letter grade, plus a score per area.
- Terminal, JSON and Markdown output; `--fail-on` for CI gating.
- `prodready.config.json` (or a `"prodready"` key in package.json) to turn rules off, down or up.
