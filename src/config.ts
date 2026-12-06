import { readFileSync } from 'node:fs';
import path from 'node:path';
import type { Config, RuleSetting } from './types.js';

export const CONFIG_FILE = 'prodready.config.json';
const SETTINGS: RuleSetting[] = ['off', 'warn', 'fail'];

export class ConfigError extends Error {}

/** Reads `prodready.config.json`, or the `"prodready"` key of package.json, from the repository root. */
export function loadConfig(root: string): Config {
  const own = readJson(path.join(root, CONFIG_FILE));
  if (own !== undefined) return validate(own, CONFIG_FILE);
  const pkg = readJson(path.join(root, 'package.json'));
  if (pkg && typeof pkg === 'object' && 'prodready' in pkg) {
    return validate((pkg as Record<string, unknown>).prodready, 'package.json "prodready"');
  }
  return {};
}

function readJson(file: string): unknown {
  let text: string;
  try {
    text = readFileSync(file, 'utf8');
  } catch {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch (e) {
    throw new ConfigError(`${path.basename(file)} is not valid JSON: ${(e as Error).message}`);
  }
}

export function validate(raw: unknown, where: string): Config {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new ConfigError(`${where} must be an object.`);
  const rules = (raw as Record<string, unknown>).rules;
  const ignore = (raw as Record<string, unknown>).ignore;
  const config: Config = {};
  if (rules !== undefined) {
    if (!rules || typeof rules !== 'object' || Array.isArray(rules))
      throw new ConfigError(`${where}.rules must be an object.`);
    for (const [id, v] of Object.entries(rules)) {
      if (!SETTINGS.includes(v as RuleSetting)) {
        throw new ConfigError(`${where}.rules["${id}"] must be one of ${SETTINGS.join(', ')}.`);
      }
    }
    config.rules = rules as Record<string, RuleSetting>;
  }
  if (ignore !== undefined) {
    if (!Array.isArray(ignore) || ignore.some((g) => typeof g !== 'string')) {
      throw new ConfigError(`${where}.ignore must be an array of glob strings.`);
    }
    config.ignore = ignore as string[];
  }
  return config;
}

/** The starter config `prodready init` writes. */
export function starterConfig(): string {
  return `${JSON.stringify(
    {
      $schema: 'https://raw.githubusercontent.com/techvaness/ProdReady-Cli/main/schema.json',
      rules: {},
      ignore: [],
    },
    null,
    2,
  )}\n`;
}
