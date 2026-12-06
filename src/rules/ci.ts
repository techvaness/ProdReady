import type { RepoContext } from '../context.js';
import type { Check, Rule } from '../types.js';
import { TEST_CMD_RE } from './patterns.js';

interface Workflow {
  file: string;
  text: string;
}

function workflows(ctx: RepoContext): Workflow[] {
  return ctx.once('ci.workflows', () => {
    const files = ctx
      .list('.github/workflows')
      .filter((f) => /\.ya?ml$/.test(f))
      .map((f) => `.github/workflows/${f}`);
    if (ctx.exists('.gitlab-ci.yml')) files.push('.gitlab-ci.yml');
    return files.map((file) => ({ file, text: ctx.read(file) }));
  });
}

export const ciPresent: Rule = {
  id: 'ci/present',
  area: 'ci',
  title: 'CI pipeline exists',
  description: 'Without CI, nothing stops a broken change from reaching production.',
  run(ctx) {
    const wf = workflows(ctx);
    if (!wf.length) {
      return [
        {
          status: 'FAIL',
          message: 'No CI pipeline (.github/workflows or .gitlab-ci.yml).',
          fix: 'Add a workflow that runs lint, typecheck and tests on every push and pull request.',
        },
      ];
    }
    return [{ status: 'PASS', message: `CI pipeline: ${wf.map((w) => w.file).join(', ')}.` }];
  },
};

export const ciRunsTests: Rule = {
  id: 'ci/runs-tests',
  area: 'ci',
  title: 'CI runs the tests',
  description: 'A pipeline that only builds will happily ship code that fails its own tests.',
  run(ctx) {
    const wf = workflows(ctx);
    if (!wf.length) return [];
    const testing = wf.filter((w) => TEST_CMD_RE.test(w.text));
    if (!testing.length) {
      return [
        {
          status: 'FAIL',
          message: 'CI exists but no workflow runs the test suite.',
          fix: 'Add a test step (for example `npm test`) to the workflow that runs on pull requests.',
          file: wf[0]?.file,
        },
      ];
    }
    return [{ status: 'PASS', message: `Tests run in CI: ${testing.map((w) => w.file).join(', ')}.` }];
  },
};

export const ciDeployGated: Rule = {
  id: 'ci/deploy-gated',
  area: 'ci',
  title: 'Deploys wait for tests',
  description: 'A deploy that does not wait for tests ships whatever was pushed, green or not.',
  run(ctx) {
    const out: Check[] = [];
    let deploys = 0;
    for (const w of workflows(ctx)) {
      const name = w.file.slice(w.file.lastIndexOf('/') + 1);
      const isDeploy = /deploy|release|publish/i.test(name) || /^\s*name:.*deploy/im.test(w.text);
      if (!isDeploy) continue;
      deploys++;
      const gated = TEST_CMD_RE.test(w.text) || /^\s*needs\s*:/m.test(w.text) || w.text.includes('workflow_run');
      const onBlock = /^on:\s*\n((?:[ \t]+.*\n?)+)/m.exec(w.text);
      const triggers = onBlock?.[1] ?? '';
      const auto = /^\s{2}(push|pull_request|schedule)\s*:/m.test(triggers);
      if (!gated && auto) {
        const branch = /branches:\s*\[?\s*([\w/.-]+)/.exec(triggers)?.[1] ?? 'the pushed branch';
        out.push({
          status: 'WARN',
          message: `${w.file} deploys on push to ${branch} without running or waiting for tests.`,
          fix: `Add \`needs:\` on a test job, or make branch protection on ${branch} require CI to pass.`,
          file: w.file,
        });
      }
    }
    if (!deploys) return [];
    return out.length ? out : [{ status: 'PASS', message: 'Deploy workflows run or wait for tests.' }];
  },
};

export const ciNoSwallowedFailures: Rule = {
  id: 'ci/no-swallowed-failures',
  area: 'ci',
  title: 'Test failures are not hidden',
  description: '`|| true` and `continue-on-error` turn a red build green without fixing anything.',
  run(ctx) {
    const wf = workflows(ctx);
    if (!wf.length) return [];
    const out: Check[] = [];
    for (const w of wf) {
      const swallow = findLine(w.text, /test[^\n]*\|\|\s*true/);
      if (swallow) {
        out.push({
          status: 'FAIL',
          message: `${w.file} swallows test failures with \`|| true\`.`,
          fix: 'Remove `|| true` and fix or quarantine the failing tests openly.',
          file: w.file,
          line: swallow,
        });
      }
      const cont = findLine(w.text, /continue-on-error:\s*true/);
      if (cont && TEST_CMD_RE.test(w.text)) {
        out.push({
          status: 'WARN',
          message: `${w.file} uses continue-on-error; check it is not hiding failing tests.`,
          file: w.file,
          line: cont,
        });
      }
    }
    return out.length ? out : [{ status: 'PASS', message: 'No workflow hides test failures.' }];
  },
};

function findLine(text: string, re: RegExp): number | undefined {
  const i = text.split('\n').findIndex((l) => re.test(l));
  return i === -1 ? undefined : i + 1;
}

export const ciRules = [ciPresent, ciRunsTests, ciDeployGated, ciNoSwallowedFailures];
