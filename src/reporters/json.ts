import type { ScanResult } from '../types.js';

export function json(result: ScanResult): string {
  return JSON.stringify(result, null, 2);
}
