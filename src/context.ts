import { execFileSync } from 'node:child_process';
import { closeSync, existsSync, fstatSync, openSync, readSync, readdirSync, realpathSync, statSync } from 'node:fs';
import path from 'node:path';
import { matcher } from './glob.js';

/** Folders that never hold first-party source: dependencies, build output, caches, native shells. */
export const SKIP_DIRS = new Set([
  'node_modules',
  'vendor',
  '.git',
  'dist',
  'build',
  '.next',
  'coverage',
  'out',
  '.turbo',
  '.expo',
  'storage',
  'cache',
  'release',
  'public',
  '.venv',
  'venv',
  '__pycache__',
  '.nuxt',
  'Pods',
  'android',
  'ios',
  '.gradle',
  'target',
  'bin',
  'obj',
  'legacy',
  'tmp',
  '.cache',
]);
/** Hidden folders that are still worth walking. */
const KEEP_HIDDEN = new Set(['.github', '.maestro']);
const MANIFESTS = ['package.json', 'composer.json', 'pyproject.toml', 'requirements.txt', 'go.mod'];
const UNIT_MANIFESTS = ['package.json', 'composer.json', 'pyproject.toml', 'go.mod'];
const MAX_FILES = 50_000;

export interface ContextOptions {
  /** Globs of files to leave out of the scan (see `globToRegExp`). */
  ignore?: readonly string[];
}

export interface GitResult {
  ok: boolean;
  stdout: string;
}

/**
 * Everything a rule may look at, gathered once per scan.
 * Paths are repository relative with forward slashes; `''` is the root.
 */
export class RepoContext {
  readonly root: string;
  /**
   * Every file outside SKIP_DIRS and the configured ignore globs, repository relative. In a git repository
   * this is the tracked files plus untracked ones that git does not ignore, so a local, git-ignored `.env`
   * or build output never produces findings.
   */
  readonly files: string[];
  /** The root with symlinks resolved, so containment checks compare real paths. */
  private readonly realRoot: string;
  private readonly cache = new Map<string, string>();
  private readonly memo = new Map<string, unknown>();

  constructor(root: string, options: ContextOptions = {}) {
    this.root = path.resolve(root);
    this.realRoot = safeRealpath(this.root) ?? this.root;
    const ignored = matcher(options.ignore ?? []);
    const listed = this.isGitRepo ? gitFiles(this) : undefined;
    this.files = (listed ?? walk(this.root)).filter((f) => !ignored(f));
  }

  /**
   * The real path of a repository relative path, or `undefined` when it is missing or resolves outside the
   * repository. A scanned repository is untrusted input: a committed symlink must never make the scan read
   * the runner's own files (`~/.ssh`, `/proc/self/environ`) or a device such as `/dev/zero`.
   */
  private inside(rel: string): string | undefined {
    const real = safeRealpath(path.join(this.root, rel));
    if (real === undefined) return undefined;
    const fromRoot = path.relative(this.realRoot, real);
    if (fromRoot === '' || (!fromRoot.startsWith('..') && !path.isAbsolute(fromRoot))) return real;
    return undefined;
  }

  /**
   * Reads up to `limit` bytes of a repository relative file as UTF-8, or `''` when it is missing, unreadable,
   * not a regular file or outside the repository. Only `limit` bytes are ever loaded, however large the file.
   */
  read(rel: string, limit = 400_000): string {
    const key = `${rel}:${limit}`;
    const hit = this.cache.get(key);
    if (hit !== undefined) return hit;
    let text = '';
    const real = this.inside(rel);
    if (real !== undefined) {
      let fd: number | undefined;
      try {
        fd = openSync(real, 'r');
        const stat = fstatSync(fd);
        if (stat.isFile()) {
          const buf = Buffer.alloc(Math.min(limit, stat.size));
          let n = 0;
          while (n < buf.length) {
            const got = readSync(fd, buf, n, buf.length - n, n);
            if (got === 0) break;
            n += got;
          }
          text = buf.subarray(0, n).toString('utf8');
        }
      } catch {
        text = '';
      } finally {
        if (fd !== undefined) closeSync(fd);
      }
    }
    this.cache.set(key, text);
    return text;
  }

  exists(rel: string): boolean {
    return this.inside(rel) !== undefined;
  }

  isDir(rel: string): boolean {
    const real = this.inside(rel);
    if (real === undefined) return false;
    try {
      return statSync(real).isDirectory();
    } catch {
      return false;
    }
  }

  /** Lists a directory's entries, or `[]`. */
  list(rel: string): string[] {
    const real = this.inside(rel);
    if (real === undefined) return [];
    try {
      return readdirSync(real).sort();
    } catch {
      return [];
    }
  }

  /**
   * Runs a read-only git command in the repository. Never throws, and never runs a command the repository's
   * own `.git/config` names (see `gitEnv`).
   */
  git(args: string[]): GitResult {
    return runGit(
      this.root,
      args,
      this.once('gitEnv', () => gitEnv(this.root)),
    );
  }

  get isGitRepo(): boolean {
    return this.once('isGitRepo', () => this.git(['rev-parse', '--is-inside-work-tree']).ok);
  }

  /** Concatenated dependency manifests of a unit (app or package) folder. */
  manifest(unit: string): string {
    let text = MANIFESTS.map((m) => this.read(join(unit, m))).join('\n');
    if (unit !== '' && !text.trim()) text = this.read('package.json');
    return text;
  }

  /**
   * The deployable units of the repository: each `apps/*`, `packages/*` or `services/*` folder with
   * a manifest in a monorepo, otherwise the root (plus `resources/js` in a Laravel app).
   */
  get units(): string[] {
    return this.once('units', () => {
      const units: string[] = [];
      for (const group of ['apps', 'packages', 'services']) {
        for (const d of this.list(group)) {
          const unit = `${group}/${d}`;
          if (this.isDir(unit) && UNIT_MANIFESTS.some((m) => this.exists(join(unit, m)))) {
            units.push(unit);
          }
        }
      }
      if (units.length) return units;
      const result = [''];
      if (this.exists('artisan') && this.isDir('resources/js')) result.push('resources/js');
      return result;
    });
  }

  /** Memoises a derived value for the lifetime of the scan, so rules can share work. */
  once<T>(key: string, compute: () => T): T {
    if (!this.memo.has(key)) this.memo.set(key, compute());
    return this.memo.get(key) as T;
  }
}

function runGit(cwd: string, args: string[], env: NodeJS.ProcessEnv): GitResult {
  try {
    const stdout = execFileSync('git', args, {
      cwd,
      env,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
      timeout: 60_000,
      maxBuffer: 32 * 1024 * 1024,
    });
    return { ok: true, stdout: stdout.trim() };
  } catch {
    return { ok: false, stdout: '' };
  }
}

/** Settings that make git run a program, and that no command prodready runs needs. */
const NO_PROGRAMS: [string, string][] = [
  ['core.fsmonitor', 'false'],
  ['log.showSignature', 'false'],
  ['diff.external', ''],
];
/** Per-driver program settings, which can only be switched off by name. */
const DRIVER_PROGRAMS = '^(filter|diff|merge)[.].+[.](clean|smudge|process|textconv|command|driver)$';

/**
 * The environment for git commands. Git trusts a repository's `.git/config` completely, and a folder from an
 * archive or a share can carry one whose `core.fsmonitor` or filter drivers run arbitrary programs on
 * `git ls-files` or `git diff`. Configuration passed through `GIT_CONFIG_COUNT` outranks every config file,
 * so these settings switch those programs off. They are passed by environment rather than `-c`, which would
 * misread a driver name that contains `=`.
 */
function gitEnv(root: string): NodeJS.ProcessEnv {
  const settings = [...NO_PROGRAMS];
  const listed = runGit(root, ['config', '-z', '--name-only', '--get-regexp', DRIVER_PROGRAMS], withConfig(settings));
  for (const name of listed.stdout.split(String.fromCharCode(0))) if (name) settings.push([name, '']);
  return withConfig(settings);
}

function withConfig(settings: [string, string][]): NodeJS.ProcessEnv {
  const env: NodeJS.ProcessEnv = { ...process.env, GIT_TERMINAL_PROMPT: '0' };
  const first = Number(env.GIT_CONFIG_COUNT) || 0; // keep any the user already set
  settings.forEach(([key, value], i) => {
    env[`GIT_CONFIG_KEY_${first + i}`] = key;
    env[`GIT_CONFIG_VALUE_${first + i}`] = value;
  });
  env.GIT_CONFIG_COUNT = String(first + settings.length);
  return env;
}

function safeRealpath(p: string): string | undefined {
  try {
    return realpathSync.native(p);
  } catch {
    return undefined;
  }
}

export function join(...parts: string[]): string {
  return parts.filter(Boolean).join('/');
}

export function basename(rel: string): string {
  return rel.slice(rel.lastIndexOf('/') + 1);
}

export function dirname(rel: string): string {
  const i = rel.lastIndexOf('/');
  return i === -1 ? '' : rel.slice(0, i);
}

export function extname(rel: string): string {
  const name = basename(rel);
  const i = name.lastIndexOf('.');
  return i <= 0 ? '' : name.slice(i);
}

function skippedDir(name: string): boolean {
  return SKIP_DIRS.has(name) || (name.startsWith('.') && !KEEP_HIDDEN.has(name));
}

/** Tracked plus untracked, not ignored files, filtered like the walk. `undefined` when git cannot list them. */
function gitFiles(ctx: RepoContext): string[] | undefined {
  const r = ctx.git(['ls-files', '-z', '--cached', '--others', '--exclude-standard']);
  if (!r.ok) return undefined;
  const seen = new Set<string>();
  for (const f of r.stdout.split(String.fromCharCode(0))) {
    if (!f || seen.has(f) || seen.size >= MAX_FILES) continue;
    if (f.split('/').slice(0, -1).some(skippedDir)) continue;
    if (!existsSync(path.join(ctx.root, f))) continue; // deleted but not yet committed
    seen.add(f);
  }
  return [...seen].sort();
}

function walk(root: string): string[] {
  const out: string[] = [];
  const stack: string[] = [''];
  while (stack.length && out.length < MAX_FILES) {
    const rel = stack.pop() as string;
    let entries;
    try {
      entries = readdirSync(path.join(root, rel), { withFileTypes: true });
    } catch {
      continue;
    }
    for (const e of entries) {
      const child = join(rel, e.name);
      if (e.isDirectory()) {
        if (!skippedDir(e.name)) stack.push(child);
      } else if (e.isFile()) {
        out.push(child);
      }
    }
  }
  return out.sort();
}
