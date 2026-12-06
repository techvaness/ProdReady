import type { Rule } from '../types.js';

export const docsReadme: Rule = {
  id: 'docs/readme',
  area: 'docs',
  title: 'README',
  description: 'The README is how the next person (or you in six months) learns to run and deploy the project.',
  run(ctx) {
    const readme = ctx.list('').find((f) => /^readme(\.\w+)?$/i.test(f));
    if (!readme) {
      return [
        {
          status: 'WARN',
          message: 'No README.',
          fix: 'Add a README with what it is, how to run it and how to deploy it.',
        },
      ];
    }
    if (ctx.read(readme).trim().length < 200) {
      return [
        {
          status: 'WARN',
          message: `${readme} is almost empty.`,
          fix: 'Explain how to run, test and deploy the project.',
          file: readme,
        },
      ];
    }
    return [{ status: 'PASS', message: `${readme} present.`, file: readme }];
  },
};

export const docsLicense: Rule = {
  id: 'docs/license',
  area: 'docs',
  title: 'License',
  description: 'Code without a license cannot legally be used or contributed to by anyone else.',
  run(ctx) {
    const lic = ctx.list('').find((f) => /^(licen[cs]e|copying)(\.\w+)?$/i.test(f));
    if (lic) return [{ status: 'PASS', message: `${lic} present.`, file: lic }];
    const pkg = ctx.read('package.json');
    if (/"private"\s*:\s*true/.test(pkg)) return [];
    return [
      {
        status: 'INFO',
        message: 'No LICENSE file.',
        fix: 'Open source projects need one (MIT, Apache-2.0). Private projects can ignore this.',
      },
    ];
  },
};

export const docsRules = [docsReadme, docsLicense];
