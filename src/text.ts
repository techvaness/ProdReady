/** `plural(1, 'file')` is `1 file`, `plural(2, 'file')` is `2 files`. */
export function plural(n: number, word: string): string {
  return `${n} ${word}${n === 1 ? '' : 's'}`;
}
