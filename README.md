<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/banner-dark.svg">
    <img alt="prodready: How ready is your repo for production?" src="assets/banner-light.svg" width="900">
  </picture>
</p>

<p align="center">
  <a href="https://www.npmjs.com/package/prodready-cli"><img alt="npm" src="https://img.shields.io/npm/v/prodready-cli?color=3fb950&label=npm&logo=npm"></a>
  <a href="https://github.com/techvaness/ProdReady-Cli/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/techvaness/ProdReady-Cli/actions/workflows/ci.yml/badge.svg"></a>
  <a href="LICENSE"><img alt="MIT license" src="https://img.shields.io/badge/license-MIT-blue"></a>
  <img alt="Node 20+" src="https://img.shields.io/badge/node-%3E%3D20-339933?logo=node.js&logoColor=white">
  <a href="https://github.com/techvaness/ProdReady-Cli/issues?q=is%3Aopen+label%3A%22good+first+issue%22"><img alt="good first issues" src="https://img.shields.io/github/issues/techvaness/ProdReady-Cli/good%20first%20issue?color=7057ff&label=good%20first%20issues"></a>
  <a href="CONTRIBUTING.md"><img alt="PRs welcome" src="https://img.shields.io/badge/PRs-welcome-ff69b4"></a>
</p>

<p align="center">
  <b>One command. Six areas. A score from 0 to 100, and a list of exactly what to fix.</b><br>
  No signup, no upload, no config. Your code never leaves your machine.
</p>

<p align="center">
  <a href="#-quick-start">Quick start</a> ·
  <a href="#-what-it-checks">What it checks</a> ·
  <a href="#-use-it-in-ci">Use it in CI</a> ·
  <a href="#-contributing-write-your-first-rule-in-5-minutes">Write a rule</a> ·
  <a href="#-roadmap">Roadmap</a>
</p>

<br>

<p align="center">
  <img alt="prodready scanning a sample API: an overall score of 81 (grade B), a score per area, and a fix for every warning" src="assets/demo.svg" width="900">
</p>

---

## <img src="assets/icons/why.svg" width="24" height="24" alt=""> Why prodready?

Most outages don't come from clever bugs. They come from boring gaps nobody noticed: CI that never runs the tests, a deploy that doesn't wait for them, an error tracker that was installed but never switched on, a `.env` file committed in the first week.

**prodready finds those gaps in seconds**, on any repository, in any language it knows (Node, TypeScript, PHP and Laravel, Python, Go), and tells you how to close each one.

**Built to stay quiet when things are fine.** Every rule ships with tests for when it should *not* fire: git-ignored files are never scanned, libraries are not asked for health endpoints, fake keys in test files only warn, `regex.exec()` is not mistaken for a shell call. A tool that cries wolf gets uninstalled.

> [!TIP]
> Every finding is a **lead, not a verdict**. prodready points at the file and line, and explains why it matters and how to fix it. You decide.

## <img src="assets/icons/quick-start.svg" width="24" height="24" alt=""> Quick start

```bash
npx prodready-cli              # scan the current folder
npx prodready-cli ../my-app    # scan another repository
npx prodready-cli --verbose    # also show what already passes
npx prodready-cli -f html -o report.html   # interactive report to open in a browser
npx prodready-cli init         # create a starter prodready.config.json
```

No install needed. Requires Node 20 or newer.

<details>
<summary><img src="assets/icons/options.svg" width="16" height="16" alt=""> <b>All options</b></summary>

<br>

| Option | What it does |
| :-- | :-- |
| `[path]` | Repository to scan. Defaults to the current folder. |
| `-f, --format <format>` | `pretty` (default), `json`, `markdown` (PR comments, job summaries), `sarif` (GitHub code scanning) or `html` (interactive report). |
| `-o, --output <file>` | Write the report to a file instead of the terminal. |
| `--json` | Shorthand for `--format json`. |
| `--fail-on <fail\|warn\|never>` | Exit with code 1 when a finding is at or above this level. Default: `fail`. |
| `--changed [base]` | Only report findings in files changed since the merge-base with `base` (default: the main branch). |
| `--update-baseline` | Record today's findings as known in `.prodready-baseline.json`. |
| `--no-baseline` | Ignore the baseline file. |
| `-v, --verbose` | Show passing and suppressed checks too. |
| `--list-rules` | List every rule and exit. |
| `init [path]` | Create a starter `prodready.config.json` (never overwrites). |

**Exit codes:** `0` nothing at or above `--fail-on` · `1` findings at or above it · `2` bad path, option or config.

</details>

## <img src="assets/icons/checks.svg" width="24" height="24" alt=""> What it checks

prodready runs its rules across six areas of production readiness. Each rule scores PASS (1), WARN (0.5) or FAIL (0). Areas average their rules, and the overall score weights the areas by how much they hurt when they go wrong:

```mermaid
pie showData
    title How the overall score is weighted
    "ci" : 3
    "tests" : 3
    "security" : 3
    "observability" : 2
    "git" : 1
    "docs" : 1
```

<details open>
<summary><img src="assets/icons/rules.svg" width="16" height="16" alt=""> <b>Every rule</b> (this table is generated from the code, so it is always up to date)</summary>

<br>

<!-- rules:start (generated by `npm run docs`, do not edit) -->

| Area | Rule | Why it matters |
| :-- | :-- | :-- |
| <img src="assets/icons/area-git.svg" width="16" height="16" alt=""> git | `git/repo`<br>Version control with a remote | Work that only exists on one machine is one disk failure away from being lost. |
| <img src="assets/icons/area-git.svg" width="16" height="16" alt=""> git | `git/dirty-tree`<br>Clean working tree | Uncommitted changes are invisible to reviewers, CI and backups. |
| <img src="assets/icons/area-git.svg" width="16" height="16" alt=""> git | `git/unpushed`<br>Commits are pushed | Commits that are not on a remote are not backed up and not reviewed. |
| <img src="assets/icons/area-git.svg" width="16" height="16" alt=""> git | `git/branches`<br>No branch sprawl | Many half-finished branches are how work gets lost or merged in a broken state. |
| <img src="assets/icons/area-git.svg" width="16" height="16" alt=""> git | `git/huge-commits`<br>Reviewable commits | Commits that add thousands of lines (lockfiles and generated files aside) cannot be reviewed or reverted safely. |
| <img src="assets/icons/area-ci.svg" width="16" height="16" alt=""> ci | `ci/present`<br>CI pipeline exists | Without CI, nothing stops a broken change from reaching production. |
| <img src="assets/icons/area-ci.svg" width="16" height="16" alt=""> ci | `ci/runs-tests`<br>CI runs the tests | A pipeline that only builds will happily ship code that fails its own tests. |
| <img src="assets/icons/area-ci.svg" width="16" height="16" alt=""> ci | `ci/deploy-gated`<br>Deploys wait for tests | A deploy that does not wait for tests ships whatever was pushed, green or not. |
| <img src="assets/icons/area-ci.svg" width="16" height="16" alt=""> ci | `ci/no-swallowed-failures`<br>Test failures are not hidden | `\|\| true` and `continue-on-error` turn a red build green without fixing anything. |
| <img src="assets/icons/area-tests.svg" width="16" height="16" alt=""> tests | `tests/per-unit`<br>Every app has tests | Code without tests breaks silently the next time someone changes it. |
| <img src="assets/icons/area-tests.svg" width="16" height="16" alt=""> tests | `tests/e2e`<br>End-to-end tests | Unit tests pass while the login page is broken; end-to-end tests catch what users see. |
| <img src="assets/icons/area-observability.svg" width="16" height="16" alt=""> observability | `observability/error-tracker`<br>Error tracking | Without an error tracker, you learn about crashes from angry users instead of alerts. |
| <img src="assets/icons/area-observability.svg" width="16" height="16" alt=""> observability | `observability/dsn-documented`<br>Error tracker is configured | An installed tracker with an empty DSN is silently switched off. |
| <img src="assets/icons/area-observability.svg" width="16" height="16" alt=""> observability | `observability/health-endpoint`<br>Health endpoint | Load balancers, deploys and uptime monitors need a cheap URL that says the app is alive. |
| <img src="assets/icons/area-observability.svg" width="16" height="16" alt=""> observability | `observability/structured-logger`<br>Structured logging | JSON logs with a request id are searchable during an incident; console.log is not. |
| <img src="assets/icons/area-observability.svg" width="16" height="16" alt=""> observability | `observability/graceful-shutdown`<br>Graceful shutdown | Every deploy stops the old process with SIGTERM. Without a handler, requests in flight are cut off and users see errors. |
| <img src="assets/icons/area-security.svg" width="16" height="16" alt=""> security | `security/env-ignored`<br>Secrets stay out of git | A committed .env file leaks every key in it to anyone who can read the repository, forever. |
| <img src="assets/icons/area-security.svg" width="16" height="16" alt=""> security | `security/lockfile`<br>Dependencies are locked | Without a lockfile every install can pull a different, possibly compromised, version. |
| <img src="assets/icons/area-security.svg" width="16" height="16" alt=""> security | `security/committed-secrets`<br>No secrets in the code | A key in the repository is a key for everyone who can read it, in every clone and fork, forever. |
| <img src="assets/icons/area-security.svg" width="16" height="16" alt=""> security | `security/public-env-secret`<br>No secrets in browser variables | NEXT_PUBLIC_, VITE_ and similar variables are copied into the JavaScript every visitor downloads. A secret there is public. |
| <img src="assets/icons/area-security.svg" width="16" height="16" alt=""> security | `security/mass-assignment`<br>Models guard mass assignment | A Laravel model with `$guarded = []` lets a request set any column, such as is_admin or balance, unless every input is filtered. |
| <img src="assets/icons/area-security.svg" width="16" height="16" alt=""> security | `security/debug-hardcoded`<br>Debug mode is not hard-coded on | Debug pages print stack traces, queries and environment values to anyone who triggers an error. |
| <img src="assets/icons/area-security.svg" width="16" height="16" alt=""> security | `security/shell-interpolation`<br>No shell commands built from strings | A shell command built by pasting in values runs whatever those values contain. One unescaped filename is enough. |
| <img src="assets/icons/area-docs.svg" width="16" height="16" alt=""> docs | `docs/readme`<br>README | The README is how the next person (or you in six months) learns to run and deploy the project. |
| <img src="assets/icons/area-docs.svg" width="16" height="16" alt=""> docs | `docs/license`<br>License | Code without a license cannot legally be used or contributed to by anyone else. |

<!-- rules:end -->

</details>

<details>
<summary><img src="assets/icons/scoring.svg" width="16" height="16" alt=""> <b>How a scan works</b></summary>

<br>

```mermaid
flowchart LR
    A["your repo"] --> B["RepoContext<br/>files, git, manifests,<br/>apps in a monorepo"]
    B --> C{"rules"}
    C --> D1["git"]
    C --> D2["ci"]
    C --> D3["tests"]
    C --> D4["observability"]
    C --> D5["security"]
    C --> D6["docs"]
    D1 & D2 & D3 & D4 & D5 & D6 --> E["score<br/>0 to 100, A to F"]
    E --> F1["terminal"]
    E --> F2["JSON"]
    E --> F3["Markdown"]
    classDef rule fill:#1f6feb22,stroke:#1f6feb
    classDef out fill:#3fb95022,stroke:#3fb950
    class D1,D2,D3,D4,D5,D6 rule
    class F1,F2,F3 out
```

The repository is read once into a `RepoContext`. Every rule is a small, pure function of that context, which makes rules easy to write and easy to test. prodready runs `git` read-only, makes no network calls and sends no telemetry.

| Grade | Score |
| :-: | :-- |
| <img src="assets/icons/dot-green.svg" width="12" height="12" alt=""> **A** | 90 to 100 |
| <img src="assets/icons/dot-green.svg" width="12" height="12" alt=""> **B** | 75 to 89 |
| <img src="assets/icons/dot-yellow.svg" width="12" height="12" alt=""> **C** | 60 to 74 |
| <img src="assets/icons/dot-orange.svg" width="12" height="12" alt=""> **D** | 40 to 59 |
| <img src="assets/icons/dot-red.svg" width="12" height="12" alt=""> **F** | 0 to 39 |

</details>

## <img src="assets/icons/ci.svg" width="24" height="24" alt=""> Use it in CI

Add the action and every pull request gets a score, one comment that updates itself on each push, and a red build when something fails:

```yaml
# .github/workflows/prodready.yml
name: prodready
on: [push, pull_request]
permissions:
  contents: read
  pull-requests: write # for the comment
jobs:
  prodready:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
        with:
          fetch-depth: 0 # git rules and --changed need history
      - uses: techvaness/ProdReady-Cli@v0
        with:
          fail-on: fail # or warn, or never
```

<details>
<summary><img src="assets/icons/options.svg" width="16" height="16" alt=""> <b>Action inputs and outputs</b></summary>

<br>

| Input | Default | What it does |
| :-- | :-- | :-- |
| `path` | `.` | Folder to scan. |
| `fail-on` | `fail` | Fail the job on findings at or above `fail`, `warn`, or `never`. |
| `comment` | `true` | Keep one pull request comment up to date with the report. |
| `changed` | `false` | On pull requests, only report findings in files the pull request changes. |
| `sarif` | `false` | Write `prodready.sarif` for GitHub code scanning (see below). |
| `version` | `latest` | The `prodready-cli` version to run. |

Outputs: `score`, `grade` and `sarif-file`. The report also lands on the run's summary page.

</details>

<details>
<summary><img src="assets/icons/checks.svg" width="16" height="16" alt=""> <b>Show findings in the GitHub Security tab (SARIF)</b></summary>

<br>

```yaml
permissions:
  contents: read
  security-events: write
steps:
  - uses: actions/checkout@v4
  - uses: techvaness/ProdReady-Cli@v0
    id: prodready
    with:
      sarif: true
      fail-on: never
  - uses: github/codeql-action/upload-sarif@v3
    with:
      sarif_file: ${{ steps.prodready.outputs.sarif-file }}
```

</details>

<details>
<summary><img src="assets/icons/library.svg" width="16" height="16" alt=""> <b>Other CI systems</b></summary>

<br>

```bash
npx prodready-cli --fail-on fail                     # gate the build
npx prodready-cli --format markdown --fail-on never  # report for a summary or comment
npx prodready-cli --format sarif -o prodready.sarif  # for SARIF viewers
```

</details>

## <img src="assets/icons/roadmap.svg" width="24" height="24" alt=""> Adopt it on an existing project

Nobody fixes 40 findings before lunch. Record what's there today, and fail only on what's new:

```bash
npx prodready-cli --update-baseline   # writes .prodready-baseline.json: commit it
npx prodready-cli                     # known findings no longer fail the build; new ones do
```

The baseline matches findings by rule, file and wording, never by line number, so editing code near a known finding does not bring it back. The score still counts everything: a baseline hides debt, it does not pay it. Fix things over time and run `--update-baseline` again.

On pull requests, `--changed` (or the action's `changed: true`) narrows file-level findings to the files the branch touched.

## <img src="assets/icons/config.svg" width="24" height="24" alt=""> Configuration

There's nothing to configure to get started. When a rule doesn't fit your project, add `prodready.config.json` to the repository root (or a `"prodready"` key in `package.json`):

```json
{
  "rules": {
    "docs/license": "off",
    "tests/e2e": "warn",
    "git/dirty-tree": "fail"
  },
  "ignore": ["src/generated", "*.min.js", "fixtures/"]
}
```

| Setting | Effect |
| :-- | :-- |
| `"off"` | Skip the rule. |
| `"warn"` | Report a FAIL as a WARN. |
| `"fail"` | Report a WARN as a FAIL (stricter). |

`ignore` takes gitignore-style globs. Files git ignores are never scanned in the first place. Run `npx prodready-cli init` for a starter file with editor autocomplete.

<details>
<summary><img src="assets/icons/library.svg" width="16" height="16" alt=""> <b>Use it as a library</b></summary>

<br>

```ts
import { scan, markdown } from 'prodready-cli';

const result = scan('.');
console.log(result.score, result.grade); // 81 'B'
console.log(markdown(result));
```

</details>

## <img src="assets/icons/contribute.svg" width="24" height="24" alt=""> Contributing: write your first rule in 5 minutes

prodready gets smarter one rule at a time, and **every rule is a great first contribution**: it's one small function and one test file. You don't need to understand the rest of the code.

```mermaid
flowchart LR
    A["pick an idea<br/>or a good first issue"] --> B["add a rule<br/>src/rules/&lt;area&gt;.ts"]
    B --> C["add a test<br/>test/&lt;area&gt;.test.ts"]
    C --> D["npm run check"]
    D --> E["open a PR"]
    E --> F["your rule runs on<br/>thousands of repos"]
    style A fill:#7057ff22,stroke:#7057ff
    style F fill:#3fb95022,stroke:#3fb950
```

<details open>
<summary><img src="assets/icons/example.svg" width="16" height="16" alt=""> <b>What a rule looks like</b></summary>

<br>

```ts
// src/rules/docs.ts
export const docsChangelog: Rule = {
  id: 'docs/changelog',
  area: 'docs',
  title: 'Changelog',
  description: 'Users upgrading need to know what changed and what might break.',
  run(ctx) {
    if (ctx.files.some((f) => /^changelog/i.test(f))) {
      return [{ status: 'PASS', message: 'CHANGELOG present.' }];
    }
    return [{ status: 'WARN', message: 'No CHANGELOG.', fix: 'Add CHANGELOG.md, or use changesets.' }];
  },
};
```

```ts
// test/docs.test.ts
it('warns without a changelog', () => {
  expect(statuses(docsChangelog, makeRepo({}))).toEqual(['WARN']);
  expect(statuses(docsChangelog, makeRepo({ 'CHANGELOG.md': '# 1.0' }))).toEqual(['PASS']);
});
```

Add it to the area's list at the bottom of the file, run `npm run docs` to refresh the table above, and you're done. `makeRepo` builds a throwaway repository in a temp folder, so tests never touch your disk.

</details>

<details>
<summary><img src="assets/icons/ideas.svg" width="16" height="16" alt=""> <b>Rule ideas waiting for someone</b></summary>

<br>

| Area | Idea | Difficulty |
| :-- | :-- | :-: |
| <img src="assets/icons/area-security.svg" width="16" height="16" alt=""> security | Lockfile is committed but CI runs `npm install` instead of `npm ci` | <img src="assets/icons/dot-green.svg" width="12" height="12" alt=""> easy |
| <img src="assets/icons/area-security.svg" width="16" height="16" alt=""> security | Dependabot or Renovate is configured | <img src="assets/icons/dot-green.svg" width="12" height="12" alt=""> easy |
| <img src="assets/icons/area-docs.svg" width="16" height="16" alt=""> docs | `CONTRIBUTING.md` and `SECURITY.md` exist | <img src="assets/icons/dot-green.svg" width="12" height="12" alt=""> easy |
| <img src="assets/icons/area-ci.svg" width="16" height="16" alt=""> ci | Workflows pin actions to a version or SHA, not `@main` | <img src="assets/icons/dot-green.svg" width="12" height="12" alt=""> easy |
| <img src="assets/icons/area-ci.svg" width="16" height="16" alt=""> ci | Workflows set `permissions:` (least privilege for `GITHUB_TOKEN`) | <img src="assets/icons/dot-yellow.svg" width="12" height="12" alt=""> medium |
| <img src="assets/icons/area-ci.svg" width="16" height="16" alt=""> ci | Support `on: [push]` and `on: push` (inline trigger forms) in deploy checks | <img src="assets/icons/dot-yellow.svg" width="12" height="12" alt=""> medium |
| <img src="assets/icons/area-observability.svg" width="16" height="16" alt=""> observability | Go and Rust error trackers and loggers (`zap`, `zerolog`, `tracing`) | <img src="assets/icons/dot-yellow.svg" width="12" height="12" alt=""> medium |
| <img src="assets/icons/area-security.svg" width="16" height="16" alt=""> security | Dockerfile runs as a non-root user | <img src="assets/icons/dot-yellow.svg" width="12" height="12" alt=""> medium |
| <img src="assets/icons/area-tests.svg" width="16" height="16" alt=""> tests | Read coverage reports (`lcov`, `clover`) when present | <img src="assets/icons/dot-orange.svg" width="12" height="12" alt=""> harder |

Comment on the matching issue (or open one) so nobody duplicates work.

</details>

Read [CONTRIBUTING.md](CONTRIBUTING.md) for setup, conventions and how releases work. Found a false positive? That's a bug too. [Report it](https://github.com/techvaness/ProdReady-Cli/issues/new?template=false_positive.yml), it's the most useful feedback there is.

### <img src="assets/icons/contributors.svg" width="24" height="24" alt=""> Contributors

<a href="https://github.com/techvaness/ProdReady-Cli/graphs/contributors">
  <img alt="Contributors" src="https://contrib.rocks/image?repo=techvaness/ProdReady-Cli">
</a>

## <img src="assets/icons/roadmap.svg" width="24" height="24" alt=""> Roadmap

```mermaid
flowchart LR
    V1["v0.1<br/>CLI, 19 rules,<br/>score, config"] --> V2["v0.2<br/>25 rules incl. secrets,<br/>GitHub Action, SARIF,<br/>HTML report, baseline"]
    V2 --> V3["v0.3<br/>--fix for safe fixes,<br/>score badge,<br/>Python and Go depth"]
    V3 --> V4["v1.0<br/>stable rule API,<br/>plugin packs,<br/>docs site"]
    style V1 fill:#3fb95033,stroke:#3fb950
    style V2 fill:#3fb95033,stroke:#3fb950
    style V3 fill:#d2992233,stroke:#d29922
```

Have an idea that isn't here? [Start a discussion](https://github.com/techvaness/ProdReady-Cli/discussions).

## <img src="assets/icons/faq.svg" width="24" height="24" alt=""> FAQ

<details>
<summary><b>Does prodready upload my code anywhere?</b></summary>
<br>
No. It reads files locally, runs read-only <code>git</code> commands, and makes no network calls. There is no telemetry.
</details>

<details>
<summary><b>It flagged something that's fine in my project. What do I do?</b></summary>
<br>
Turn the rule off or down in <code>prodready.config.json</code>, and please <a href="https://github.com/techvaness/ProdReady-Cli/issues/new?template=false_positive.yml">report the false positive</a> so the rule gets smarter for everyone.
</details>

<details>
<summary><b>Which languages and frameworks does it understand?</b></summary>
<br>
Node and TypeScript (Express, Next.js, React, React Native), PHP and Laravel, Python and Go, plus monorepos with <code>apps/*</code>, <code>packages/*</code> or <code>services/*</code>. Adding a stack usually means extending a list in <code>src/rules/patterns.ts</code>, which makes a great first PR.
</details>

<details>
<summary><b>How is this different from a linter?</b></summary>
<br>
Linters check code style and bugs inside files. prodready checks the things around the code that keep it running in production: CI, tests, deploy gates, monitoring, secrets and repository hygiene.
</details>

## <img src="assets/icons/star.svg" width="24" height="24" alt=""> Star history

<a href="https://star-history.com/#techvaness/ProdReady-Cli&Date">
  <img alt="Star history chart" src="https://api.star-history.com/svg?repos=techvaness/ProdReady-Cli&type=Date" width="600">
</a>

## <img src="assets/icons/license.svg" width="24" height="24" alt=""> License

[MIT](LICENSE). Use it, fork it, ship it.

Icons by [Lucide](https://lucide.dev) (ISC license).
