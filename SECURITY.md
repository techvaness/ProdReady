# Security policy

## Supported versions

Only the latest minor release receives security fixes.

## Reporting a vulnerability

Please **do not open a public issue**. Report it privately through [GitHub security advisories](https://github.com/techvaness/prodready/security/advisories/new).

You can expect a first reply within 3 working days and a fix or a plan within 14 days.

## Design guarantees

prodready reads untrusted repositories, so it is built to be safe to run on them:

- It never executes code from the scanned repository (no install scripts, no package.json scripts).
- It only runs read-only `git` commands, with arguments passed as an array (never through a shell).
- It makes no network calls and sends no telemetry.

A way to break any of these guarantees counts as a vulnerability.
