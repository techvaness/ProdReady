import { basename, extname } from '../context.js';
import type { Check, Rule } from '../types.js';
import { HEALTH_RE, LOGGERS, SRC_EXT } from './patterns.js';
import { isLibrary, isTestFile, unitStats } from './units.js';

const ENV_EXAMPLES = new Set(['.env.example', '.env.sample', '.env.template', '.env.dist']);
const DSN_RE = /^\s*[A-Z_]*(SENTRY|BUGSNAG|ROLLBAR|HONEYBADGER)[A-Z_]*(DSN|KEY|TOKEN)[A-Z_]*\s*=/;

export const obsErrorTracker: Rule = {
  id: 'observability/error-tracker',
  area: 'observability',
  title: 'Error tracking',
  description: 'Without an error tracker, you learn about crashes from angry users instead of alerts.',
  run(ctx) {
    if (isLibrary(ctx)) return [];
    const stats = unitStats(ctx).filter((u) => u.src >= 3 && ctx.manifest(u.unit).trim());
    if (!stats.length) return [];
    if (!stats.some((u) => u.hasTracker)) {
      return [
        {
          status: 'FAIL',
          message: 'No error tracker dependency anywhere (Sentry or similar).',
          fix: 'Install Sentry (or Bugsnag, Rollbar, Honeybadger) and set its DSN in every environment.',
        },
      ];
    }
    const out: Check[] = stats
      .filter((u) => !u.hasTracker && u.unit !== '' && !u.isLibrary)
      .map((u) => ({
        status: 'WARN' as const,
        message: `${u.label}: no error tracker dependency.`,
        fix: 'Install the same error tracker the other apps use.',
        file: u.unit,
      }));
    return out.length ? out : [{ status: 'PASS', message: 'Error tracker installed.' }];
  },
};

export const obsDsnDocumented: Rule = {
  id: 'observability/dsn-documented',
  area: 'observability',
  title: 'Error tracker is configured',
  description: 'An installed tracker with an empty DSN is silently switched off.',
  run(ctx) {
    if (isLibrary(ctx)) return [];
    if (!unitStats(ctx).some((u) => u.hasTracker)) return [];
    for (const f of ctx.files.filter((x) => ENV_EXAMPLES.has(basename(x)))) {
      const lines = ctx.read(f).split('\n');
      const i = lines.findIndex((l) => DSN_RE.test(l));
      if (i !== -1) {
        const name = (lines[i] ?? '').split('=')[0]?.trim();
        return [
          {
            status: 'PASS',
            message: `Error tracker variable ${name} is documented. Make sure it is set in staging and production.`,
            file: f,
            line: i + 1,
          },
        ];
      }
    }
    return [
      {
        status: 'WARN',
        message: 'An error tracker is installed but no DSN variable is documented in .env.example.',
        fix: 'Add SENTRY_DSN= (or similar) to .env.example so every environment sets it.',
      },
    ];
  },
};

export const obsHealthEndpoint: Rule = {
  id: 'observability/health-endpoint',
  area: 'observability',
  title: 'Health endpoint',
  description: 'Load balancers, deploys and uptime monitors need a cheap URL that says the app is alive.',
  run(ctx) {
    if (isLibrary(ctx)) return [];
    const sources = ctx.files.filter((f) => SRC_EXT.has(extname(f)) && !isTestFile(f));
    if (sources.length < 3) return [];
    for (const f of sources) {
      const text = ctx.read(f, 200_000);
      const m = HEALTH_RE.exec(text);
      if (m) {
        const line = text.slice(0, m.index).split('\n').length;
        return [{ status: 'PASS', message: 'Health endpoint found.', file: f, line }];
      }
    }
    return [
      {
        status: 'WARN',
        message: 'No health endpoint found (/health, /healthz or Laravel /up).',
        fix: 'Add one and point an uptime monitor at it.',
      },
    ];
  },
};

export const obsStructuredLogger: Rule = {
  id: 'observability/structured-logger',
  area: 'observability',
  title: 'Structured logging',
  description: 'JSON logs with a request id are searchable during an incident; console.log is not.',
  run(ctx) {
    if (isLibrary(ctx)) return [];
    const manifests = ctx.files.filter((f) =>
      ['package.json', 'composer.json', 'pyproject.toml'].includes(basename(f)),
    );
    if (!manifests.length) return [];
    for (const f of manifests) {
      const text = ctx.read(f);
      const found = LOGGERS.find(
        (l) => new RegExp(`"${l}["/]`).test(text) || new RegExp(`^\\s*${l}\\b`, 'm').test(text),
      );
      if (found || text.includes('laravel/framework')) {
        return [{ status: 'PASS', message: `Structured logger: ${found ?? 'Laravel (Monolog)'}.`, file: f }];
      }
    }
    return [
      {
        status: 'WARN',
        message: 'No structured logger dependency (pino, winston, structlog or similar).',
        fix: 'Log JSON with a request id, and never log secrets or personal data.',
      },
    ];
  },
};

export const observabilityRules = [obsErrorTracker, obsDsnDocumented, obsHealthEndpoint, obsStructuredLogger];
