import { basename, dirname, extname, type RepoContext } from '../context.js';
import { ERROR_TRACKERS, LIBRARY_UNIT_RE, NOT_SRC_RE, SRC_EXT, TEST_DIR_RE, TEST_FILE_RE } from './patterns.js';

export interface UnitStats {
  /** Repository relative folder, `''` for the root. */
  unit: string;
  label: string;
  src: number;
  tests: number;
  hasTracker: boolean;
  isLibrary: boolean;
}

export function isTestFile(rel: string): boolean {
  return TEST_FILE_RE.test(basename(rel)) || TEST_DIR_RE.test(`/${dirname(rel)}/`);
}

export function isSourceFile(rel: string): boolean {
  return SRC_EXT.has(extname(rel));
}

/** Test and source file counts plus error tracker detection for each unit, computed once per scan. */
export function unitStats(ctx: RepoContext): UnitStats[] {
  return ctx.once('units.stats', () => {
    const units = ctx.units;
    const nested = units.filter((u) => u !== '');
    return units.map((unit) => {
      let src = 0;
      let tests = 0;
      for (const f of ctx.files) {
        if (unit && !f.startsWith(`${unit}/`)) continue;
        // The root unit of a Laravel app does not count the files of its resources/js unit.
        if (!unit && nested.some((n) => f.startsWith(`${n}/`))) continue;
        if (!isSourceFile(f)) continue;
        const rel = unit ? f.slice(unit.length + 1) : f;
        if (isTestFile(rel)) tests++;
        else if (!NOT_SRC_RE.test(basename(f))) src++;
      }
      const manifest = ctx.manifest(unit);
      return {
        unit,
        label: unit || '(root)',
        src,
        tests,
        hasTracker: ERROR_TRACKERS.some((t) => manifest.includes(t)),
        isLibrary: LIBRARY_UNIT_RE.test(unit),
      };
    });
  });
}

/** Test files in a shared root folder (test/, tests/, e2e/, __tests__/) of a monorepo. */
export function sharedRootTests(ctx: RepoContext): number {
  if (ctx.units[0] === '') return 0;
  return ctx.files.filter((f) => /^(test|tests|e2e|__tests__)\//.test(f) && isSourceFile(f)).length;
}

/** Dependencies that mean a package is deployed as an app or service, not published as a library. */
const APP_DEPS = [
  'express',
  'fastify',
  'koa',
  'hono',
  '@nestjs/core',
  '@hapi/hapi',
  'next',
  'nuxt',
  '@remix-run/node',
  '@sveltejs/kit',
  'astro',
  'react-dom',
  'react-native',
  'expo',
  'electron',
  'vite',
  'vue',
  'svelte',
  '@angular/core',
];

/**
 * True when the repository is a published library or CLI rather than a deployed app. Rules about running
 * services (error tracking, health endpoints, end-to-end tests) do not apply to those.
 */
export function isLibrary(ctx: RepoContext): boolean {
  return ctx.once('units.isLibrary', () => {
    if (ctx.units.length !== 1 || ctx.units[0] !== '' || ctx.exists('artisan')) return false;
    const composer = ctx.read('composer.json');
    if (/"type"\s*:\s*"(library|composer-plugin)"/.test(composer)) return true;
    const raw = ctx.read('package.json');
    if (!raw) return false;
    let pkg: Record<string, unknown>;
    try {
      pkg = JSON.parse(raw) as Record<string, unknown>;
    } catch {
      return false;
    }
    const published = 'bin' in pkg || 'exports' in pkg || ('main' in pkg && pkg.private !== true);
    const deps = { ...(pkg.dependencies as object), ...(pkg.peerDependencies as object) };
    return published && !APP_DEPS.some((d) => d in deps);
  });
}
