/** Shared detection patterns. Extend these lists to teach prodready about more tools. */

export const SRC_EXT = new Set([
  '.ts',
  '.tsx',
  '.js',
  '.jsx',
  '.mjs',
  '.cjs',
  '.php',
  '.py',
  '.go',
  '.vue',
  '.svelte',
  '.rb',
  '.java',
  '.kt',
]);

/** File names that are tests. */
export const TEST_FILE_RE = /(\.test\.|\.spec\.|Test\.php$|_test\.(py|go)$|^test_.*\.py$|\.e2e\.|\.cy\.)/;

/** Folder segments that hold tests. Matched against `/dir/`. */
export const TEST_DIR_RE = /\/(tests?|__tests__|e2e)\//;

/** Source-looking files that are really config or tooling. */
export const NOT_SRC_RE = /(\.d\.ts$|\.config\.|\.min\.js$|^vite-env|eslint|prettier|tailwind|postcss)/;

/** Commands that run a test suite in CI. */
export const TEST_CMD_RE = new RegExp(
  [
    'npm (run )?test',
    'pnpm (run )?test',
    'yarn test',
    'bun (run )?test',
    'npx vitest',
    'vitest run',
    'jest',
    'artisan test',
    'phpunit',
    'vendor/bin/pest',
    'pytest',
    'go test',
    'cargo test',
    'turbo (run )?test',
    'playwright test',
    'npm run check',
    'pnpm (run )?check',
    'npm run ci',
  ].join('|'),
  'i',
);

export const ERROR_TRACKERS = [
  '@sentry/',
  'sentry/sentry-laravel',
  'sentry/sentry',
  'sentry-sdk',
  '@bugsnag/',
  'bugsnag/',
  'rollbar',
  'honeybadger',
  '@datadog/browser',
  'dd-trace',
  'newrelic',
  '@highlight-run',
  'posthog-node',
  '@opentelemetry/',
  'getsentry/sentry-go',
];

export const LOGGERS = ['pino', 'winston', 'bunyan', 'loglevel', 'consola', 'structlog', 'monolog'];

export const E2E_MARKERS = [
  'playwright.config',
  'cypress.config',
  'cypress.json',
  '.detoxrc',
  'detox.config',
  '.maestro',
  'wdio.conf',
];

export const HEALTH_RE =
  /(['"]\/(api\/)?(v\d\/)?(health|healthz|healthcheck|status|ping|up|ready|readyz|livez)['"]|health\s*:\s*['"]\/up['"])/;

/** Units with these names are shared libraries, not deployed apps. */
export const LIBRARY_UNIT_RE =
  /(^|\/)(shared|ui|types|config|configs|utils|common|core|lib|eslint[\w-]*|tsconfig[\w-]*|db|database|prisma|schema|icons|tokens)$/;
