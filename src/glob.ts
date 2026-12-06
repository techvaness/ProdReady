/**
 * Turns a gitignore-style glob into a RegExp over repository relative paths.
 *
 * - `*` matches within one path segment, `**` across segments, `?` one character.
 * - A pattern without a slash matches at any depth (`*.min.js`, `generated`); one with a slash is anchored
 *   to the root (`src/legacy`, `/docs`).
 * - A pattern that names a folder also matches everything inside it.
 */
export function globToRegExp(pattern: string): RegExp {
  let p = pattern.trim().split(String.fromCharCode(92)).join('/');
  if (p.endsWith('/')) p = p.slice(0, -1);
  const anchored = p.startsWith('/') || p.includes('/');
  p = p.replace(/^[/]/, '');
  let re = '';
  for (let i = 0; i < p.length; i++) {
    const c = p[i] as string;
    if (c === '*') {
      if (p[i + 1] === '*') {
        i++;
        if (p[i + 1] === '/') {
          i++;
          re += '(?:.*/)?';
        } else {
          re += '.*';
        }
      } else {
        re += '[^/]*';
      }
    } else if (c === '?') {
      re += '[^/]';
    } else {
      re += escapeChar(c);
    }
  }
  return new RegExp(`${anchored ? '^' : '^(?:.*/)?'}${re}(?:/.*)?$`);
}

const SPECIAL = new Set('.+^$(){}|[]'.split('').concat(String.fromCharCode(92)));

function escapeChar(c: string): string {
  return SPECIAL.has(c)
    ? `[${c === '^' || c === ']' || c === String.fromCharCode(92) ? String.fromCharCode(92) + c : c}]`
    : c;
}

/** Builds a matcher for a list of globs. Blank lines and `#` comments are skipped; an empty list matches nothing. */
export function matcher(patterns: readonly string[]): (rel: string) => boolean {
  const res = patterns.filter((p) => p.trim() && !p.trim().startsWith('#')).map(globToRegExp);
  return (rel) => res.some((r) => r.test(rel));
}
