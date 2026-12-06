import { describe, expect, it } from 'vitest';
import {
  obsDsnDocumented,
  obsErrorTracker,
  obsHealthEndpoint,
  obsStructuredLogger,
} from '../src/rules/observability.js';
import { SOME_SOURCE, check, makeRepo, statuses } from './helpers.js';

const withDeps = (deps: Record<string, string>) => JSON.stringify({ dependencies: deps });

describe('observability/error-tracker', () => {
  it('fails when nothing tracks errors', () => {
    expect(statuses(obsErrorTracker, makeRepo({ ...SOME_SOURCE, 'package.json': withDeps({ express: '5' }) }))).toEqual(
      ['FAIL'],
    );
  });

  it('passes with Sentry', () => {
    const root = makeRepo({ ...SOME_SOURCE, 'package.json': withDeps({ '@sentry/node': '9' }) });
    expect(statuses(obsErrorTracker, root)).toEqual(['PASS']);
  });

  it('warns about an app missing the tracker the others use, but not about libraries', () => {
    const src = (p: string) => ({ [`${p}/a.ts`]: '', [`${p}/b.ts`]: '', [`${p}/c.ts`]: '' });
    const root = makeRepo({
      'apps/api/package.json': withDeps({ '@sentry/node': '9' }),
      ...src('apps/api'),
      'apps/web/package.json': withDeps({ react: '19' }),
      ...src('apps/web'),
      'packages/ui/package.json': withDeps({ react: '19' }),
      ...src('packages/ui'),
    });
    const checks = check(obsErrorTracker, root);
    expect(checks).toHaveLength(1);
    expect(checks[0]).toMatchObject({ status: 'WARN', file: 'apps/web' });
  });
});

describe('observability/dsn-documented', () => {
  const tracked = { ...SOME_SOURCE, 'package.json': withDeps({ '@sentry/node': '9' }) };

  it('only applies when a tracker is installed', () => {
    expect(statuses(obsDsnDocumented, makeRepo(SOME_SOURCE))).toEqual([]);
  });

  it('warns when the DSN is not documented', () => {
    expect(statuses(obsDsnDocumented, makeRepo({ ...tracked, '.env.example': 'APP_KEY=\n' }))).toEqual(['WARN']);
  });

  it('passes and points at the documented variable', () => {
    const [c] = check(obsDsnDocumented, makeRepo({ ...tracked, '.env.example': 'APP_KEY=\nSENTRY_DSN=\n' }));
    expect(c).toMatchObject({ status: 'PASS', file: '.env.example', line: 2 });
  });
});

describe('observability/health-endpoint', () => {
  it('finds an Express health route', () => {
    const root = makeRepo({ ...SOME_SOURCE, 'src/app.ts': "app.get('/healthz', (_req, res) => res.send('ok'));\n" });
    expect(check(obsHealthEndpoint, root)[0]).toMatchObject({ status: 'PASS', file: 'src/app.ts', line: 1 });
  });

  it('finds the Laravel /up route', () => {
    const root = makeRepo({ ...SOME_SOURCE, 'bootstrap/app.php': "->withRouting(\n  health: '/up',\n)" });
    expect(statuses(obsHealthEndpoint, root)).toEqual(['PASS']);
  });

  it('ignores routes that only appear in tests', () => {
    const root = makeRepo({ ...SOME_SOURCE, 'src/app.test.ts': "request('/health')" });
    expect(statuses(obsHealthEndpoint, root)).toEqual(['WARN']);
  });
});

describe('observability/structured-logger', () => {
  it('passes with pino', () => {
    expect(statuses(obsStructuredLogger, makeRepo({ 'package.json': withDeps({ pino: '9' }) }))).toEqual(['PASS']);
  });

  it('passes a Laravel app (Monolog)', () => {
    expect(
      statuses(obsStructuredLogger, makeRepo({ 'composer.json': '{"require":{"laravel/framework":"^12"}}' })),
    ).toEqual(['PASS']);
  });

  it('warns without a logger', () => {
    expect(statuses(obsStructuredLogger, makeRepo({ 'package.json': withDeps({ express: '5' }) }))).toEqual(['WARN']);
  });
});
