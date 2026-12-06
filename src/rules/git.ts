import type { Check, Rule } from '../types.js';

/** Lockfiles, snapshots and build output do not make a commit hard to review. */
const GENERATED_RE = new RegExp(
  [
    '(^|/)(package-lock[.]json|pnpm-lock[.]yaml|yarn[.]lock|bun[.]lockb?|composer[.]lock|poetry[.]lock|uv[.]lock|Cargo[.]lock|go[.]sum)$',
    '[.]snap$',
    '[.]min[.](js|css)$',
    '(^|/)(dist|build|vendor)/',
  ].join('|'),
);

const BRANCH_EXEMPT = new Set(['main', 'master', 'develop']);

export const gitRepo: Rule = {
  id: 'git/repo',
  area: 'git',
  title: 'Version control with a remote',
  description: 'Work that only exists on one machine is one disk failure away from being lost.',
  run(ctx) {
    if (!ctx.isGitRepo) {
      return [
        { status: 'FAIL', message: 'Not a git repository.', fix: 'Run `git init`, commit, and push to a remote.' },
      ];
    }
    if (!ctx.git(['remote']).stdout) {
      return [
        {
          status: 'FAIL',
          message: 'No git remote: all work exists only on this machine.',
          fix: 'Add a remote and push.',
        },
      ];
    }
    return [{ status: 'PASS', message: 'Git repository with a remote.' }];
  },
};

export const gitDirtyTree: Rule = {
  id: 'git/dirty-tree',
  area: 'git',
  title: 'Clean working tree',
  description: 'Uncommitted changes are invisible to reviewers, CI and backups.',
  run(ctx) {
    if (!ctx.isGitRepo) return [];
    const n = lines(ctx.git(['status', '--porcelain', '--ignore-submodules=all']).stdout).length;
    if (!n) return [{ status: 'PASS', message: 'Working tree is clean.' }];
    return [
      { status: 'WARN', message: `${n} uncommitted or untracked paths.`, fix: 'Commit, ignore or discard them.' },
    ];
  },
};

export const gitUnpushed: Rule = {
  id: 'git/unpushed',
  area: 'git',
  title: 'Commits are pushed',
  description: 'Commits that are not on a remote are not backed up and not reviewed.',
  run(ctx) {
    if (!ctx.isGitRepo || !ctx.git(['remote']).stdout) return [];
    const n = lines(ctx.git(['log', '--branches', '--not', '--remotes', '--oneline']).stdout).length;
    if (!n) return [{ status: 'PASS', message: 'Every local commit is on a remote.' }];
    return [
      {
        status: n >= 10 ? 'FAIL' : 'WARN',
        message: `${n} commits exist only on this machine.`,
        fix: 'Push them.',
      },
    ];
  },
};

export const gitBranches: Rule = {
  id: 'git/branches',
  area: 'git',
  title: 'No branch sprawl',
  description: 'Many half-finished branches are how work gets lost or merged in a broken state.',
  run(ctx) {
    if (!ctx.isGitRepo) return [];
    const main = defaultBranch(ctx);
    if (!main) return [];
    const out: Check[] = [];
    const merged = ctx
      .git(['branch', '--merged', main, '--format=%(refname:short)'])
      .stdout.split(/\s+/)
      .filter((b) => b && b !== main && !BRANCH_EXEMPT.has(b));
    if (merged.length >= 5) {
      out.push({
        status: 'WARN',
        message: `${merged.length} local branches are already merged into ${main}.`,
        fix: `Delete them: git branch --merged ${main}`,
      });
    }
    const unmerged = ctx
      .git(['branch', '--no-merged', main, '--format=%(refname:short)'])
      .stdout.split(/\s+/)
      .filter(Boolean);
    if (unmerged.length >= 3) {
      const names = unmerged.slice(0, 5).join(', ') + (unmerged.length > 5 ? '...' : '');
      out.push({
        status: 'WARN',
        message: `${unmerged.length} unmerged branches (${names}).`,
        fix: 'Finish or close them.',
      });
    }
    return out.length ? out : [{ status: 'PASS', message: 'No stale or piled-up branches.' }];
  },
};

export const gitHugeCommits: Rule = {
  id: 'git/huge-commits',
  area: 'git',
  title: 'Reviewable commits',
  description:
    'Commits that add thousands of lines (lockfiles and generated files aside) cannot be reviewed or reverted safely.',
  run(ctx) {
    if (!ctx.isGitRepo) return [];
    const log = ctx.git(['log', '-30', '--numstat', '--format=@@%h']);
    if (!log.ok || !log.stdout) return [];
    const big: string[] = [];
    for (const commit of log.stdout.split('@@').filter(Boolean)) {
      const [sha, ...rows] = commit.trim().split(/\r?\n/);
      let added = 0;
      for (const row of rows) {
        const [ins, , file] = row.split(/\t/);
        if (file && !GENERATED_RE.test(file)) added += Number(ins) || 0;
      }
      if (added > 2000) big.push(`${sha} (+${added})`);
    }
    if (!big.length) return [{ status: 'PASS', message: 'Recent commits are a reviewable size.' }];
    return [
      {
        status: 'WARN',
        message: `${big.length} of the last 30 commits add more than 2,000 lines (${big.slice(0, 3).join(', ')}).`,
        fix: 'Commit one task at a time so changes can be reviewed and reverted.',
      },
    ];
  },
};

function lines(text: string): string[] {
  return text.split('\n').filter((l) => l.trim());
}

function defaultBranch(ctx: Parameters<Rule['run']>[0]): string {
  const head = ctx.git(['symbolic-ref', '--short', 'refs/remotes/origin/HEAD']).stdout;
  if (head.includes('/')) return head.slice(head.indexOf('/') + 1);
  const names = ctx.git(['branch', '--format=%(refname:short)']).stdout.split(/\s+/);
  return ['main', 'master', 'develop'].find((b) => names.includes(b)) ?? '';
}

export const gitRules = [gitRepo, gitDirtyTree, gitUnpushed, gitBranches, gitHugeCommits];
