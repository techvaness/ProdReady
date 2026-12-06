import { existsSync, statSync } from 'node:fs';
import path from 'node:path';
import { fingerprint } from '../baseline.js';
import { builtinRules } from '../rules/index.js';
import type { Finding, ScanResult } from '../types.js';

const HOME = 'https://github.com/techvaness/ProdReady-Cli';
/** Files a repository-level finding can be pinned to: GitHub code scanning needs a file for every result. */
const ANCHORS = ['README.md', 'package.json', 'composer.json', 'pyproject.toml', 'go.mod'];

function isFile(root: string, rel: string): boolean {
  try {
    return statSync(path.join(root, rel)).isFile();
  } catch {
    return false;
  }
}

/** The file a finding points at, falling back to a manifest or README for folder and repository findings. */
function anchor(root: string, f: Finding): { uri: string; line?: number } | undefined {
  if (f.file && isFile(root, f.file)) return { uri: f.file, line: f.line };
  const base = f.file ?? '';
  for (const a of ANCHORS) {
    const rel = base ? `${base}/${a}` : a;
    if (isFile(root, rel)) return { uri: rel };
  }
  const fallback = ANCHORS.find((a) => existsSync(path.join(root, a)));
  return fallback ? { uri: fallback } : undefined;
}

/** SARIF 2.1.0 for GitHub code scanning and other SARIF viewers. Only WARN and FAIL become results. */
export function sarif(result: ScanResult): string {
  const known = new Map(builtinRules.map((r) => [r.id, r]));
  const issues = result.findings.filter((f) => f.status === 'FAIL' || f.status === 'WARN');
  const ruleIds = [...new Set([...builtinRules.map((r) => r.id), ...issues.map((f) => f.ruleId)])];
  const doc = {
    $schema: 'https://json.schemastore.org/sarif-2.1.0.json',
    version: '2.1.0',
    runs: [
      {
        tool: {
          driver: {
            name: 'prodready',
            version: result.version,
            informationUri: HOME,
            rules: ruleIds.map((id) => {
              const r = known.get(id);
              return {
                id,
                name: id.replace(/[/-](.)/g, (_m, c: string) => c.toUpperCase()),
                shortDescription: { text: r?.title ?? id },
                fullDescription: { text: r?.description ?? id },
                helpUri: `${HOME}#what-it-checks`,
                properties: { tags: ['production-readiness', r?.area ?? 'custom'] },
              };
            }),
          },
        },
        results: issues.map((f) => {
          const at = anchor(result.root, f);
          return {
            ruleId: f.ruleId,
            level: f.status === 'FAIL' ? 'error' : 'warning',
            message: { text: f.fix ? `${f.message} Fix: ${f.fix}` : f.message },
            locations: at
              ? [
                  {
                    physicalLocation: {
                      artifactLocation: { uri: at.uri },
                      ...(at.line ? { region: { startLine: at.line } } : {}),
                    },
                  },
                ]
              : [],
            partialFingerprints: { 'prodready/v1': fingerprint(f) },
            ...(f.suppressed ? { suppressions: [{ kind: 'external', justification: f.suppressed }] } : {}),
          };
        }),
      },
    ],
  };
  return JSON.stringify(doc, null, 2);
}
