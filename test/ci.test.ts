import { describe, expect, it } from 'vitest';
import { ciDeployGated, ciNoSwallowedFailures, ciPresent, ciRunsTests } from '../src/rules/ci.js';
import { check, makeRepo, statuses } from './helpers.js';

const TESTING = 'on:\n  pull_request:\njobs:\n  test:\n    runs-on: ubuntu-latest\n    steps:\n      - run: npm test\n';
const BUILD_ONLY = 'on:\n  push:\njobs:\n  build:\n    steps:\n      - run: npm run build\n';

describe('ci/present', () => {
  it('fails without any pipeline', () => {
    expect(statuses(ciPresent, makeRepo({ 'a.ts': '' }))).toEqual(['FAIL']);
  });

  it('accepts GitHub Actions and GitLab CI', () => {
    expect(statuses(ciPresent, makeRepo({ '.github/workflows/ci.yml': TESTING }))).toEqual(['PASS']);
    expect(statuses(ciPresent, makeRepo({ '.gitlab-ci.yml': 'test:\n  script: npm test\n' }))).toEqual(['PASS']);
  });
});

describe('ci/runs-tests', () => {
  it('does not apply without CI', () => {
    expect(statuses(ciRunsTests, makeRepo({}))).toEqual([]);
  });

  it('fails when no workflow runs tests', () => {
    const [c] = check(ciRunsTests, makeRepo({ '.github/workflows/build.yml': BUILD_ONLY }));
    expect(c).toMatchObject({ status: 'FAIL', file: '.github/workflows/build.yml' });
  });

  it.each(['npm test', 'pnpm run test', 'php artisan test', 'vendor/bin/pest', 'pytest -q', 'go test ./...'])(
    'recognises `%s`',
    (cmd) => {
      const root = makeRepo({ '.github/workflows/ci.yml': `jobs:\n  t:\n    steps:\n      - run: ${cmd}\n` });
      expect(statuses(ciRunsTests, root)).toEqual(['PASS']);
    },
  );
});

describe('ci/deploy-gated', () => {
  it('warns when a deploy on push does not wait for tests', () => {
    const deploy =
      'name: Deploy\non:\n  push:\n    branches: [main]\njobs:\n  deploy:\n    steps:\n      - run: ./deploy.sh\n';
    const [c] = check(ciDeployGated, makeRepo({ '.github/workflows/deploy.yml': deploy }));
    expect(c?.status).toBe('WARN');
    expect(c?.message).toContain('main');
  });

  it('passes a deploy that needs a test job', () => {
    const deploy = 'on:\n  push:\njobs:\n  test:\n    steps:\n      - run: npm test\n  deploy:\n    needs: test\n';
    expect(statuses(ciDeployGated, makeRepo({ '.github/workflows/deploy.yml': deploy }))).toEqual(['PASS']);
  });

  it('passes a manual deploy', () => {
    const deploy = 'on:\n  workflow_dispatch:\njobs:\n  deploy:\n    steps:\n      - run: ./deploy.sh\n';
    expect(statuses(ciDeployGated, makeRepo({ '.github/workflows/deploy.yml': deploy }))).toEqual(['PASS']);
  });

  it('does not apply without deploy workflows', () => {
    expect(statuses(ciDeployGated, makeRepo({ '.github/workflows/ci.yml': TESTING }))).toEqual([]);
  });
});

describe('ci/no-swallowed-failures', () => {
  it('fails on `|| true` after tests, with the line number', () => {
    const wf = 'jobs:\n  t:\n    steps:\n      - run: npm test || true\n';
    const [c] = check(ciNoSwallowedFailures, makeRepo({ '.github/workflows/ci.yml': wf }));
    expect(c).toMatchObject({ status: 'FAIL', line: 4 });
  });

  it('warns on continue-on-error in a testing workflow', () => {
    const wf = 'jobs:\n  t:\n    continue-on-error: true\n    steps:\n      - run: npm test\n';
    expect(statuses(ciNoSwallowedFailures, makeRepo({ '.github/workflows/ci.yml': wf }))).toEqual(['WARN']);
  });

  it('passes an honest workflow', () => {
    expect(statuses(ciNoSwallowedFailures, makeRepo({ '.github/workflows/ci.yml': TESTING }))).toEqual(['PASS']);
  });
});
