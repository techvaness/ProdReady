# Contributing to prodready

Thank you for helping! prodready is built to make contributing easy: most changes are **one rule and one test**.

## Set up in two minutes

```bash
git clone https://github.com/techvaness/ProdReady-Cli.git
cd prodready
npm ci
npm run check      # lint, typecheck and the full test suite
npm run build
node dist/cli.js . # prodready scans itself
```

You need Node 20 or newer and git.

## Where things live

| Path                    | What's there                                                                                      |
| :---------------------- | :------------------------------------------------------------------------------------------------ |
| `src/rules/<area>.ts`   | The rules, one file per area. **Most contributions go here.**                                     |
| `src/rules/patterns.ts` | Shared detection lists (test commands, error trackers, loggers). Teach prodready a new tool here. |
| `src/context.ts`        | `RepoContext`: the file list, `read()`, `git()`, the apps of a monorepo.                          |
| `src/engine.ts`         | Runs the rules and applies config overrides.                                                      |
| `src/score.ts`          | Turns findings into area scores and the overall grade.                                            |
| `src/reporters/`        | Terminal, JSON and Markdown output.                                                               |
| `test/`                 | One test file per area, plus `helpers.ts` with `makeRepo()`.                                      |
| `scripts/`              | Generators for the README rules table and the SVGs in `assets/`.                                  |

## Adding a rule

1. **Pick the area**: `git`, `ci`, `tests`, `observability`, `security` or `docs`.
2. **Write the rule** in `src/rules/<area>.ts` and add it to the list at the bottom of that file.
3. **Write tests** in `test/<area>.test.ts`. Cover at least the PASS case, the problem case, and the case where the rule should not apply.
4. Run `npm run docs` to refresh the rules table in the README.
5. Run `npm run check`, then open a pull request.

### Rule checklist

- **Id** is `area/kebab-name` and never changes once released (people reference it in config files).
- **Return `[]` when the rule does not apply** (for example, a Laravel rule in a Go repo). Not applicable is not the same as passing, and it keeps the score fair.
- **Return a PASS** when the check passes, so the score reflects it.
- **FAIL** is for things that will hurt in production. **WARN** is for things that probably will. **INFO** is context that doesn't affect the score.
- Every WARN and FAIL has a **`fix`**: one actionable sentence.
- Point at a **`file`** (and `line` when you can) so people can jump straight to it.
- **Read-only.** Rules never write files, never make network calls, and only run read-only `git` commands through `ctx.git()`.
- **Fast.** Use `ctx.files` (already walked) instead of walking the disk yourself, and `ctx.once()` to share work between rules.
- **Prefer missing a problem to crying wolf.** A false positive costs more trust than a missed check.

## Tests

- `makeRepo({ 'path/file': 'contents' })` writes a throwaway repository to the temp folder and deletes it after the test.
- `makeRepo(files, { git: true })` also commits everything; `{ remote: true }` adds a pushed bare remote.
- `statuses(rule, root)` returns just the statuses, for short assertions.
- Every change ships with tests. CI runs them on Linux and Windows with Node 20 and 22.

## Style

- Prettier and ESLint are enforced by `npm run check`. Run `npm run format` to fix formatting.
- Messages are short, plain English sentences ending with a period.
- No em dashes or en dashes in code, messages or docs (use a comma, a colon or parentheses).

## False positives

If prodready flags something that is fine, please [open a false positive report](https://github.com/techvaness/ProdReady-Cli/issues/new?template=false_positive.yml). Include the rule id and the smallest file layout that reproduces it. That layout becomes the regression test.

## Releases

Maintainers release by pushing a version tag (`v0.2.0`). The release workflow runs the full test suite first and only publishes to npm if it passes, with npm provenance.

The GitHub Action runs the exact `prodready-cli` version in its own `package.json`. So move the `v0` tag that users follow only after that version is live on npm, or every workflow on `@v0` fails to install it.

## Conduct

Be kind. This project follows the [Code of Conduct](CODE_OF_CONDUCT.md).
