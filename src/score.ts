import { AREAS, type Area, type AreaScore, type Finding, type ScanResult, type Status } from './types.js';

/** How much each area weighs in the overall score. */
export const AREA_WEIGHTS: Record<Area, number> = {
  git: 1,
  ci: 3,
  tests: 3,
  observability: 2,
  security: 3,
  docs: 1,
};

const POINTS: Partial<Record<Status, number>> = { PASS: 1, WARN: 0.5, FAIL: 0 };

/**
 * Scores each rule by its worst finding (PASS 1, WARN 0.5, FAIL 0; INFO does not count),
 * averages rules per area, then weights the areas. Areas with no scored rule are left out.
 */
export function score(findings: Finding[]): Pick<ScanResult, 'score' | 'grade' | 'areas'> {
  const areas: AreaScore[] = AREAS.map((area) => {
    const inArea = findings.filter((f) => f.area === area);
    const byRule = new Map<string, number>();
    for (const f of inArea) {
      const p = POINTS[f.status];
      if (p === undefined) continue;
      byRule.set(f.ruleId, Math.min(byRule.get(f.ruleId) ?? 1, p));
    }
    const values = [...byRule.values()];
    return {
      area,
      score: values.length ? Math.round((100 * values.reduce((a, b) => a + b, 0)) / values.length) : null,
      fail: inArea.filter((f) => f.status === 'FAIL').length,
      warn: inArea.filter((f) => f.status === 'WARN').length,
      pass: inArea.filter((f) => f.status === 'PASS').length,
    };
  });
  let total = 0;
  let weights = 0;
  for (const a of areas) {
    if (a.score === null) continue;
    total += a.score * AREA_WEIGHTS[a.area];
    weights += AREA_WEIGHTS[a.area];
  }
  const overall = weights ? Math.round(total / weights) : 0;
  return { score: overall, grade: grade(overall), areas };
}

export function grade(n: number): ScanResult['grade'] {
  if (n >= 90) return 'A';
  if (n >= 75) return 'B';
  if (n >= 60) return 'C';
  if (n >= 40) return 'D';
  return 'F';
}
