import { describe, expect, it } from 'vitest';
import {
  SECRET_PATTERNS,
  secCommittedSecrets,
  secDebugHardcoded,
  secMassAssignment,
  secPublicEnvSecret,
  secShellInterpolation,
} from '../src/rules/code-security.js';
import { obsGracefulShutdown } from '../src/rules/observability.js';
import { check, makeRepo, statuses, write } from './helpers.js';

// Fake credentials are assembled at runtime so this file never contains a scannable secret itself.
const j = (...parts: string[]) => parts.join('');
const FAKE = {
  aws: j('AK', 'IA', 'Q7RT2MNB4XZPLK8W'),
  key: j('-----BEGIN ', 'RSA PRIVATE ', 'KEY-----'),
  github: j('gh', 'p_', 'a'.repeat(36)),
  stripe: j('sk', '_live_', 'b'.repeat(24)),
  google: j('AI', 'za', 'c'.repeat(35)),
  anthropic: j('sk-', 'ant-', 'd'.repeat(48)),
};

describe('security/committed-secrets', () => {
  it.each(Object.entries(FAKE))('finds a %s and never prints it', (_name, secret) => {
    const [c] = check(secCommittedSecrets, makeRepo({ 'src/config.ts': `\nexport const k = '${secret}';\n` }));
    expect(c).toMatchObject({ status: 'FAIL', file: 'src/config.ts', line: 2 });
    expect(JSON.stringify(c)).not.toContain(secret);
  });

  it('only warns inside test files', () => {
    expect(statuses(secCommittedSecrets, makeRepo({ 'test/a.test.ts': FAKE.stripe }))).toEqual(['WARN']);
  });

  it('ignores documentation placeholders and lockfiles', () => {
    const root = makeRepo({
      'README.md': j('AK', 'IAIOSFODNN7EXAMPLE'),
      'package-lock.json': FAKE.github,
    });
    expect(statuses(secCommittedSecrets, root)).toEqual(['PASS']);
  });

  it('skips files git ignores, such as a local .env', () => {
    const root = makeRepo({ '.gitignore': '.env\n' }, { git: true });
    write(root, '.env', `KEY=${FAKE.stripe}`);
    expect(statuses(secCommittedSecrets, root)).toEqual(['PASS']);
  });

  it('caps the list and says how many more there are', () => {
    const files = Object.fromEntries([...Array(30)].map((_, i) => [`s${i}.ts`, FAKE.aws]));
    const checks = check(secCommittedSecrets, makeRepo(files));
    expect(checks).toHaveLength(26);
    expect(checks[25]).toMatchObject({ status: 'INFO', message: '5 more possible secrets not listed.' });
  });

  it('has patterns that do not match their own source', () => {
    for (const { re } of SECRET_PATTERNS) {
      re.lastIndex = 0;
      expect(re.test(re.source)).toBe(false);
    }
  });
});

describe('security/public-env-secret', () => {
  const next = { 'package.json': '{"dependencies":{"next":"15"}}' };
  const name = j('NEXT_', 'PUBLIC_', 'STRIPE_SECRET_KEY');

  it('only applies to frontend projects', () => {
    expect(statuses(secPublicEnvSecret, makeRepo({ '.env.example': `${name}=` }))).toEqual([]);
  });

  it('fails on a secret-looking browser variable, once per name', () => {
    const root = makeRepo({
      ...next,
      '.env.example': `${name}=\n`,
      'src/pay.ts': `process.env.${name}; process.env.${name}`,
    });
    const checks = check(secPublicEnvSecret, root);
    expect(checks.map((c) => c.status)).toEqual(['FAIL']);
    expect(checks[0]?.message).toContain(name);
  });

  it('allows publishable and public keys', () => {
    const ok = j('NEXT_', 'PUBLIC_', 'STRIPE_PUBLISHABLE_KEY');
    const vite = j('VITE_', 'PAYSTACK_PUBLIC_KEY');
    expect(statuses(secPublicEnvSecret, makeRepo({ ...next, '.env.example': `${ok}=\n${vite}=\n` }))).toEqual(['PASS']);
  });
});

describe('security/mass-assignment', () => {
  const laravel = { artisan: '', 'composer.json': '{"require":{"laravel/framework":"^12"}}' };

  it('warns about an unguarded model', () => {
    const root = makeRepo({ ...laravel, 'app/Models/User.php': '<?php class User { protected $guarded = []; }' });
    expect(check(secMassAssignment, root)[0]).toMatchObject({ status: 'WARN', file: 'app/Models/User.php' });
    expect(check(secMassAssignment, root)[0]?.message).toContain('User allows');
  });

  it('warns about Model::unguard()', () => {
    const root = makeRepo({ ...laravel, 'app/Providers/AppServiceProvider.php': 'Model::unguard();' });
    expect(statuses(secMassAssignment, root)).toEqual(['WARN']);
  });

  it('passes $fillable models and skips non-Laravel projects', () => {
    expect(
      statuses(secMassAssignment, makeRepo({ ...laravel, 'app/Models/U.php': "protected $fillable = ['name'];" })),
    ).toEqual(['PASS']);
    expect(statuses(secMassAssignment, makeRepo({ 'app/Models/U.php': 'protected $guarded = [];' }))).toEqual([]);
  });
});

describe('security/debug-hardcoded', () => {
  it('fails on a hard-coded Laravel debug flag', () => {
    expect(statuses(secDebugHardcoded, makeRepo({ 'config/app.php': "'debug' => true," }))).toEqual(['FAIL']);
  });

  it('passes when debug follows the environment', () => {
    expect(
      statuses(secDebugHardcoded, makeRepo({ 'config/app.php': "'debug' => (bool) env('APP_DEBUG', false)," })),
    ).toEqual(['PASS']);
  });

  it('fails on DEBUG = True in Django production settings only', () => {
    expect(statuses(secDebugHardcoded, makeRepo({ 'mysite/settings/production.py': 'DEBUG = True\n' }))).toEqual([
      'FAIL',
    ]);
    expect(statuses(secDebugHardcoded, makeRepo({ 'mysite/settings/dev.py': 'DEBUG = True\n' }))).toEqual([]);
  });
});

describe('security/shell-interpolation', () => {
  it('warns about exec with an interpolated template string', () => {
    const src = "import { exec } from 'child_process';\nexec(`convert ${file} out.png`);\n";
    expect(check(secShellInterpolation, makeRepo({ 'src/img.ts': src }))[0]).toMatchObject({ status: 'WARN', line: 2 });
  });

  it('allows execFile with arguments and RegExp.exec', () => {
    const src = "import { execFile } from 'child_process';\nexecFile('convert', [file]);\nconst m = re.exec(`${x}`);\n";
    expect(statuses(secShellInterpolation, makeRepo({ 'src/img.ts': src }))).toEqual(['PASS']);
  });

  it('warns about PHP shell functions with variables, but not PDO exec', () => {
    expect(statuses(secShellInterpolation, makeRepo({ 'app/a.php': 'shell_exec("ls $dir");' }))).toEqual(['WARN']);
    expect(statuses(secShellInterpolation, makeRepo({ 'app/a.php': '$pdo->exec($sql);' }))).toEqual(['PASS']);
  });

  it('ignores test files', () => {
    const src = "require('child_process').exec(`rm ${x}`)";
    expect(statuses(secShellInterpolation, makeRepo({ 'src/a.test.ts': src, 'src/b.ts': '' }))).toEqual(['PASS']);
  });
});

describe('observability/graceful-shutdown', () => {
  const express = { 'package.json': '{"dependencies":{"express":"5"}}' };

  it('warns about a Node server without a SIGTERM handler', () => {
    expect(statuses(obsGracefulShutdown, makeRepo({ ...express, 'src/server.ts': 'app.listen(3000)' }))).toEqual([
      'WARN',
    ]);
  });

  it('passes with a handler, a NestJS hook or a shutdown library', () => {
    expect(
      statuses(obsGracefulShutdown, makeRepo({ ...express, 'src/server.ts': "process.on('SIGTERM', close)" })),
    ).toEqual(['PASS']);
    const nest = {
      'package.json': '{"dependencies":{"@nestjs/core":"11"}}',
      'src/main.ts': 'app.enableShutdownHooks()',
    };
    expect(statuses(obsGracefulShutdown, makeRepo(nest))).toEqual(['PASS']);
    const lib = { 'package.json': '{"dependencies":{"express":"5","http-terminator":"3"}}' };
    expect(statuses(obsGracefulShutdown, makeRepo(lib))).toEqual(['PASS']);
  });

  it('does not apply to projects that are not Node servers', () => {
    expect(statuses(obsGracefulShutdown, makeRepo({ 'package.json': '{"dependencies":{"next":"15"}}' }))).toEqual([]);
  });

  it('checks each app of a monorepo', () => {
    const root = makeRepo({
      'apps/api/package.json': '{"dependencies":{"fastify":"5"}}',
      'apps/api/src/main.ts': "process.on('SIGTERM', stop)",
      'apps/jobs/package.json': '{"dependencies":{"koa":"3"}}',
      'apps/jobs/src/main.ts': '',
    });
    expect(check(obsGracefulShutdown, root).map((c) => [c.status, c.file])).toEqual([
      ['PASS', undefined],
      ['WARN', 'apps/jobs'],
    ]);
  });
});
