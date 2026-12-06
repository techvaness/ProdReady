import { basename, extname, type RepoContext } from '../context.js';
import type { Check, Rule } from '../types.js';
import { isTestFile } from './units.js';

/**
 * High-confidence secret formats. Each one has a fixed prefix and length, so a match is almost never a
 * false positive. Generic "password = ..." guessing is deliberately left out.
 */
export const SECRET_PATTERNS: { label: string; re: RegExp }[] = [
  { label: 'AWS access key', re: /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/g },
  { label: 'Private key', re: /-----BEGIN (?:RSA |EC |DSA |OPENSSH |PGP |ENCRYPTED )?PRIVATE KEY(?: BLOCK)?-----/g },
  { label: 'GitHub token', re: /\b(?:gh[pousr]_[A-Za-z0-9]{36,}|github_pat_[A-Za-z0-9_]{60,})\b/g },
  { label: 'Stripe or Paystack live secret key', re: /\b(?:sk|rk)_live_[0-9a-zA-Z]{20,}\b/g },
  { label: 'Flutterwave secret key', re: /\bFLWSECK-[0-9a-f]{32}-X\b/g },
  { label: 'Slack token', re: /\bxox[abprs]-[0-9A-Za-z-]{10,}\b/g },
  { label: 'Google API key', re: /\bAIza[0-9A-Za-z_-]{35}\b/g },
  { label: 'OpenAI API key', re: /\bsk-proj-[A-Za-z0-9_-]{40,}/g },
  { label: 'Anthropic API key', re: /\bsk-ant-[A-Za-z0-9_-]{40,}/g },
  { label: 'npm token', re: /\bnpm_[A-Za-z0-9]{36}\b/g },
  { label: 'SendGrid API key', re: /\bSG\.[A-Za-z0-9_-]{22}\.[A-Za-z0-9_-]{43}\b/g },
];

/** Files that are never worth reading for secrets: lockfiles, snapshots, minified and binary-ish assets. */
const SKIP_SECRET_FILE =
  /(^|\/)(package-lock\.json|pnpm-lock\.yaml|yarn\.lock|composer\.lock|poetry\.lock|uv\.lock|Cargo\.lock|go\.sum)$|\.(snap|min\.js|min\.css|map|png|jpe?g|gif|webp|ico|pdf|zip|gz|woff2?|ttf|eot|mp4|mp3|lockb)$/i;
const MAX_FINDINGS = 25;

function lineOf(text: string, index: number): number {
  return text.slice(0, index).split('\n').length;
}

export const secCommittedSecrets: Rule = {
  id: 'security/committed-secrets',
  area: 'security',
  title: 'No secrets in the code',
  description: 'A key in the repository is a key for everyone who can read it, in every clone and fork, forever.',
  run(ctx) {
    const out: Check[] = [];
    let total = 0;
    for (const f of ctx.files) {
      if (SKIP_SECRET_FILE.test(f)) continue;
      const text = ctx.read(f, 1_000_000);
      if (!text || text.includes(String.fromCharCode(0))) continue;
      for (const { label, re } of SECRET_PATTERNS) {
        re.lastIndex = 0;
        for (let m = re.exec(text); m; m = re.exec(text)) {
          if (/EXAMPLE|XXXX|0000000000/i.test(m[0])) continue; // documentation placeholders
          total++;
          if (out.length >= MAX_FINDINGS) continue;
          const inTest = isTestFile(f);
          out.push({
            status: inTest ? 'WARN' : 'FAIL',
            // Never echo the secret itself: only what it looks like and where it is.
            message: `${label} in ${f}${inTest ? ' (a test file; fine only if it is fake)' : ''}.`,
            fix: 'Revoke and rotate it now, move it to an environment variable or secret manager, and purge it from git history.',
            file: f,
            line: lineOf(text, m.index),
          });
        }
      }
    }
    if (total > MAX_FINDINGS) {
      out.push({ status: 'INFO', message: `${total - MAX_FINDINGS} more possible secrets not listed.` });
    }
    return out.length ? out : [{ status: 'PASS', message: 'No known secret formats found in repository files.' }];
  },
};

const FRONTEND_DEPS = ['next', 'vite', 'expo', 'react-scripts', 'nuxt', '@sveltejs/kit', 'astro'];
/** Variables that frameworks inline into the browser bundle, with names that say they are secret. */
const PUBLIC_SECRET_RE =
  /\b(?:NEXT_PUBLIC|VITE|EXPO_PUBLIC|REACT_APP|NUXT_PUBLIC)_[A-Z0-9_]*?(?:SECRET|PRIVATE_KEY|PASSWORD|SERVICE_ROLE)[A-Z0-9_]*/g;

export const secPublicEnvSecret: Rule = {
  id: 'security/public-env-secret',
  area: 'security',
  title: 'No secrets in browser variables',
  description:
    'NEXT_PUBLIC_, VITE_ and similar variables are copied into the JavaScript every visitor downloads. A secret there is public.',
  run(ctx) {
    const usesFrontend = ctx.files
      .filter((f) => basename(f) === 'package.json')
      .some((f) => FRONTEND_DEPS.some((d) => ctx.read(f).includes(`"${d}"`)));
    if (!usesFrontend) return [];
    const seen = new Set<string>();
    const out: Check[] = [];
    for (const f of ctx.files) {
      const name = basename(f);
      const isEnv = name.startsWith('.env');
      if (!isEnv && !/\.(m?[jt]sx?|vue|svelte|astro)$/.test(extname(f) || name)) continue;
      if (isTestFile(f)) continue;
      const text = ctx.read(f);
      PUBLIC_SECRET_RE.lastIndex = 0;
      for (let m = PUBLIC_SECRET_RE.exec(text); m; m = PUBLIC_SECRET_RE.exec(text)) {
        if (seen.has(m[0])) continue;
        seen.add(m[0]);
        out.push({
          status: 'FAIL',
          message: `${m[0]} is exposed to the browser.`,
          fix: 'Use it only on the server under a name without the public prefix, and rotate it if it was ever deployed.',
          file: f,
          line: lineOf(text, m.index),
        });
      }
    }
    return out.length ? out : [{ status: 'PASS', message: 'No secret-looking browser variables.' }];
  },
};

function isLaravel(ctx: RepoContext): boolean {
  return ctx.exists('artisan') && ctx.read('composer.json').includes('laravel/framework');
}

export const secMassAssignment: Rule = {
  id: 'security/mass-assignment',
  area: 'security',
  title: 'Models guard mass assignment',
  description:
    'A Laravel model with `$guarded = []` lets a request set any column, such as is_admin or balance, unless every input is filtered.',
  run(ctx) {
    if (!isLaravel(ctx)) return [];
    const out: Check[] = [];
    for (const f of ctx.files.filter((x) => x.startsWith('app/') && x.endsWith('.php'))) {
      const text = ctx.read(f);
      const m = /protected\s+\$guarded\s*=\s*(?:\[\s*\]|array\(\s*\))\s*;/.exec(text);
      if (m) {
        out.push({
          status: 'WARN',
          message: `${basename(f).replace(/[.]php$/, '')} allows mass assignment of every column.`,
          fix: 'List the assignable columns in $fillable, and validate requests with a FormRequest.',
          file: f,
          line: lineOf(text, m.index),
        });
      }
    }
    if (ctx.read('app/Providers/AppServiceProvider.php').includes('Model::unguard()')) {
      out.push({
        status: 'WARN',
        message: 'Model::unguard() turns off mass assignment protection for every model.',
        fix: 'Remove it and use $fillable on each model.',
        file: 'app/Providers/AppServiceProvider.php',
      });
    }
    return out.length ? out : [{ status: 'PASS', message: 'Models guard mass assignment.' }];
  },
};

export const secDebugHardcoded: Rule = {
  id: 'security/debug-hardcoded',
  area: 'security',
  title: 'Debug mode is not hard-coded on',
  description: 'Debug pages print stack traces, queries and environment values to anyone who triggers an error.',
  run(ctx) {
    const out: Check[] = [];
    let applies = false;
    if (ctx.exists('config/app.php')) {
      applies = true;
      const text = ctx.read('config/app.php');
      const m = /['"]debug['"]\s*=>\s*true\b/.exec(text);
      if (m) {
        out.push({
          status: 'FAIL',
          message: "config/app.php hard-codes 'debug' => true for every environment.",
          fix: "Use 'debug' => (bool) env('APP_DEBUG', false).",
          file: 'config/app.php',
          line: lineOf(text, m.index),
        });
      }
    }
    for (const f of ctx.files.filter((x) => /(^|\/)(settings\/)?(prod|production)\.py$/.test(x))) {
      applies = true;
      const text = ctx.read(f);
      const m = /^DEBUG\s*=\s*True\b/m.exec(text);
      if (m) {
        out.push({
          status: 'FAIL',
          message: `${f} turns DEBUG on in production settings.`,
          fix: 'Set DEBUG = False in production settings.',
          file: f,
          line: lineOf(text, m.index),
        });
      }
    }
    if (!applies) return [];
    return out.length ? out : [{ status: 'PASS', message: 'Debug mode follows the environment.' }];
  },
};

/**
 * child_process exec or execSync with a template string that interpolates values. A bare `exec(` or one
 * called on child_process counts; method calls such as `regex.exec(` do not.
 */
const NODE_SHELL_RE = /(?:(?<![\w$.])|(?<=\b(?:child_process|childProcess|cp)\.))(?:exec|execSync)\s*\(\s*`[^`]*\$\{/g;
/** PHP shell functions (not ->exec methods) called with a variable or an interpolated string. */
const PHP_SHELL_RE =
  /(?<![>:$\w])(?:shell_exec|exec|system|passthru|popen|proc_open)\s*\(\s*(?:\$|"[^"]*\$|'[^']*'\s*\.)/g;

export const secShellInterpolation: Rule = {
  id: 'security/shell-interpolation',
  area: 'security',
  title: 'No shell commands built from strings',
  description:
    'A shell command built by pasting in values runs whatever those values contain. One unescaped filename is enough.',
  run(ctx) {
    const sources = ctx.files.filter((f) => /\.(m?[jt]sx?|cjs|php)$/.test(f) && !isTestFile(f));
    if (!sources.length) return [];
    const out: Check[] = [];
    for (const f of sources) {
      const text = ctx.read(f);
      const php = f.endsWith('.php');
      if (!php && !text.includes('child_process')) continue;
      const re = php ? PHP_SHELL_RE : NODE_SHELL_RE;
      re.lastIndex = 0;
      for (let m = re.exec(text); m; m = re.exec(text)) {
        out.push({
          status: 'WARN',
          message: `Shell command built from a string in ${f}.`,
          fix: php
            ? 'Use escapeshellarg() on every value, or Symfony Process with an argument array.'
            : 'Use execFile or spawn with an argument array instead of exec with a template string.',
          file: f,
          line: lineOf(text, m.index),
        });
      }
    }
    return out.length ? out : [{ status: 'PASS', message: 'No shell commands are built from strings.' }];
  },
};

export const codeSecurityRules = [
  secCommittedSecrets,
  secPublicEnvSecret,
  secMassAssignment,
  secDebugHardcoded,
  secShellInterpolation,
];
