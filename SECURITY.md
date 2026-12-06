# Security policy

## Supported versions

Only the latest minor release receives security fixes.

## Reporting a vulnerability

Please **do not open a public issue**. Report it privately through [GitHub security advisories](https://github.com/techvaness/ProdReady-Cli/security/advisories/new).

You can expect a first reply within 3 working days and a fix or a plan within 14 days.

## Design guarantees

prodready reads untrusted repositories, so it is built to be safe to run on them:

- It never executes code from the scanned repository: no install scripts, no package.json scripts, and no
  programs named in its `.git/config` (fsmonitor, filter and diff drivers are switched off for every git call).
- It only runs read-only `git` commands, with arguments passed as an array (never through a shell).
- It never reads outside the scanned folder: symlinks that lead out of it are not followed.
- Repository data (file names, messages) reaches reports as inert text: no terminal escape sequences, and no
  links, images, HTML or @mentions in the Markdown report.
- It makes no network calls and sends no telemetry.

A way to break any of these guarantees counts as a vulnerability. Past findings are in
[docs/security-audit.md](docs/security-audit.md).
