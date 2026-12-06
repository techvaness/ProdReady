# Security audit, December 2026

Scope: the prodready CLI (`src/`), its reports, the GitHub Action (`action.yml`) and the release and CI
workflows, as released in 0.2.1. Fixed in 0.2.2, commits `e737ac0` to `42ad91b`.

**Threat model.** prodready reads repositories it did not write: a pull request run through the action, a
project downloaded to scan, a colleague's folder. Everything in the scanned folder (file names, file contents,
symlinks, `prodready.config.json`, the baseline, and `.git` itself) is untrusted input. The action also holds a
token that can comment on pull requests, and the release job can publish to npm.

## Findings

| ID    | Severity | Finding                                                                 | Status               |
| :---- | :------- | :---------------------------------------------------------------------- | :------------------- |
| PR-09 | High     | Scanning a folder ran programs named in its `.git/config`               | Fixed, `42ad91b`     |
| PR-01 | Medium   | Anyone could hijack or hide the action's pull request comment           | Fixed, `2e3be9e`     |
| PR-02 | Medium   | Committed symlinks made the scan read files outside the repository      | Fixed, `e737ac0`     |
| PR-03 | Medium   | The action ran whatever `prodready-cli` npm had most recently published | Fixed, `2e3be9e`     |
| PR-06 | Low      | The npm publish job ran unpinned actions and `npm@latest`               | Fixed, `377cef4`     |
| PR-04 | Low      | File names could inject links, images and @mentions into the PR comment | Fixed, `7aec113`     |
| PR-05 | Low      | Reading one large file cost its whole size in memory                    | Fixed, `e737ac0`     |
| PR-08 | Low      | File names could send escape sequences to the user's terminal           | Fixed, `3d4e3b9`     |
| PR-07 | Info     | A pull request can relax the config or baseline that gates it           | Deferred, documented |

Every fixed finding has a regression test that failed before its fix: `test/hardening-git.test.ts` (PR-09),
`test/action-run.test.ts` (PR-01, PR-03), `test/hardening-fs.test.ts` (PR-02, PR-05),
`test/workflows.test.ts` (PR-06) and `test/hardening-output.test.ts` (PR-04, PR-08).

### PR-09 (High): code execution from the scanned folder's git config

**Evidence:** `src/context.ts`, `RepoContext.git()`, which ran `git` in the scanned folder with that folder's
configuration. **Reproduced:** a repository with `core.fsmonitor` set to a command, scanned with
`prodready <folder>`, ran the command (a marker file appeared). An isolated test of every git command
prodready runs showed `core.fsmonitor` firing on `git ls-files` (every scan) and `filter.<name>.process` and
`.clean` firing on `git diff` (`--changed`).

`SECURITY.md` already promised that prodready "never executes code from the scanned repository", so this
broke a stated guarantee.

**Impact:** code execution as the user who scans a folder that arrived with its `.git` directory (an archive,
a shared drive). A fresh `git clone`, including the action's checkout, is not affected, because clones do not
copy `.git/config`.

**Fix:** every git command runs with configuration that outranks all config files (`GIT_CONFIG_COUNT`):
fsmonitor off, signature checks off, external diff off, and every filter, diff and merge driver the
repository defines set to empty. `status` and `diff` skip submodules.

### PR-01 (Medium): the pull request comment could be hijacked

**Evidence:** `action.yml` found its "sticky" comment by body alone: the first comment starting with
`<!-- prodready -->`. **Reproduced:** with a planted comment from another account ahead of the bot's own, the
action's real shell step patched the planted comment and never posted its own.

**Impact:** anyone who can comment on a pull request (on a public repository, anyone) could post the marker
first, so later runs edit their comment or fail to, and reviewers see a fake "All checks pass" instead of the
real report.

**Fix:** only a marker comment written by the account the token posts as is updated.

### PR-02 (Medium): symlinks followed outside the repository

**Evidence:** `src/context.ts`, `read()`, `exists()`, `isDir()` and `list()` used paths without checking where
they resolve. **Reproduced:** a committed symlink (git mode 120000) to a credentials file outside the
repository was read, and `security/committed-secrets` reported a key "in" the link.

**Impact:** a scanned repository could make prodready read any file the user or runner can read
(`~/.aws/credentials`, `/proc/self/environ`). Values were never printed, but the existence and line of a
secret leaked into reports, and a link to `/dev/zero` would read forever (Linux, not reproduced on Windows).

**Fix:** one containment check on the real path for every file access, and only regular files are read.
Symlinks that stay inside the repository still work.

### PR-03 (Medium): unpinned CLI in the action

**Evidence:** `action.yml`, input `version`, default `latest`. **Reproduced:** the action's shell step ran
`npx --yes prodready-cli@latest`.

**Impact:** every workflow on `@v0` ran the most recent npm publish, with that job's token. One bad or
compromised publish would reach every user at once, without a new action release.

**Fix:** the default runs the exact version in the action's own `package.json`. A release tag must therefore
only point at a commit whose version is on npm (see the release steps in `CONTRIBUTING.md`).

### PR-06 (Low): unpinned code in the publish job

**Evidence:** `.github/workflows/release.yml` used `actions/checkout@v4`, `actions/setup-node@v4` and
`npm install -g npm@latest` in the job that holds `id-token: write`. **Fix:** actions pinned to full commit
SHAs (v4.4.0) and npm to an exact version, with a test that keeps them pinned.

### PR-04 (Low): Markdown injection in the PR comment and job summary

**Evidence:** `src/reporters/markdown.ts` escaped only pipes and newlines. **Reproduced:** GitHub's Markdown API
rendered a crafted file name as a disguised link, a proxied remote image and a user mention, and a backtick in
the name closed the location's code span early. **Fix:** HTML, link brackets, pipes, @mentions and bare URLs
are neutralised (the same row now renders with no anchors, images or mentions), and locations use a code span
fence longer than any backtick run.

### PR-05 (Low): unbounded reads

**Evidence:** `read()` loaded the whole file, then cut it to the limit. **Reproduced:** 858 MB peak memory to
read 1 MB of a 400 MB file. **Fix:** at most `limit` bytes are loaded (a test keeps a 256 MB file under 180 MB
peak memory).

### PR-08 (Low): terminal escape injection

**Evidence:** `src/reporters/pretty.ts` printed messages and file names as they were. Linux allows escape
sequences in file names. **Not reproduced end to end** (Windows forbids control characters in file names);
proved at the engine level with a unit test. **Fix:** the engine replaces control characters in every
message, fix and file name, so every report receives printable text.

### PR-07 (Info, deferred): a pull request can relax its own gate

A pull request can edit `prodready.config.json` or `.prodready-baseline.json` to switch off or baseline the
rule that would fail it, as with any linter whose config lives in the repository. Mitigation for teams that
gate on prodready: add both files to `CODEOWNERS` so changes to them need an owner's review.

## Controls that held up

- The HTML report embeds data as escaped JSON, renders it with `textContent` only, and ships a strict CSP;
  a test plants a `</script>` payload.
- Action inputs reach its shell only through environment variables; a test forbids `${{ }}` inside `run`.
- git is run with `execFileSync` and argument arrays, never through a shell.
- Secret values are never printed, and every secret pattern is linear (no catastrophic backtracking).
- No known vulnerabilities in dependencies (`npm audit`), no secrets in the working tree or full git history,
  and the npm package ships only `dist`, the README and the LICENSE.
- Workflows default to `contents: read`.

## Limits of this audit

- **CI could not run** (the GitHub account is locked over billing), so every test ran on Windows only. The
  Linux-only test (a symlink to `/dev/zero`) has never run, and the action's shell tests ran under Git Bash.
- The `log.showSignature` with `gpg.program` vector could not be triggered in testing; it is switched off
  anyway.
- Tokens from GitHub Apps cannot read their own login, so with such a token the action posts a new comment on
  each run instead of updating one (safe, but noisy).
- Not covered: the security of npm, GitHub and the user's own git installation, and repositories with
  submodules beyond skipping them in `status` and `diff`.
