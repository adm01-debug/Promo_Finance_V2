import { defineConfig, devices } from '@playwright/test';

// Etapa 67: fuso fixo para reproduzir o que o usuário brasileiro vê.
// Datas DATE puras ("2026-09-13") são interpretadas como meia-noite UTC;
// em UTC-3 isso exibe o dia anterior — bug invisível sem fuso explícito.
process.env.TZ = 'America/Sao_Paulo';

const baseURL = process.env.E2E_BASE_URL || 'http://localhost:8080';
const chromiumExecutablePath =
  process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || process.env.CHROMIUM_EXECUTABLE_PATH;
const chromiumLaunchOptions = chromiumExecutablePath
  ? { launchOptions: { executablePath: chromiumExecutablePath } }
  : {};

export default defineConfig({
  testDir: './e2e',
  testMatch: ['**/auth/login.e2e.ts', '**/auth/admin-rbac.e2e.ts', '**/visual-theme.e2e.ts'],
  // Cobertura declarada por ARQUIVO, nunca por título: `grepInvert` recortava
  // testes dentro de um arquivo que continuava contando como coberto, então o
  // bloco saía do gate e da quarentena ao mesmo tempo (etapas 086-089).
  // O RBAC negativo bloqueia merge (088); a regressão visual autenticada virou
  // spec própria e roda na quarentena (089).
  testIgnore: [
    '**/auth/auth.setup.ts',
    '**/auth/logout-real.e2e.ts',
    '**/visual-theme-autenticado.e2e.ts',
  ],
  fullyParallel: false,
  workers: 1,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  reporter: [['list']],
  use: {
    baseURL,
    // Etapa 62: trace on-first-retry permite debug pós-falha sem overhead em runs normais.
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
    video: 'off',
    actionTimeout: 10000,
    navigationTimeout: 30000,
    storageState: { cookies: [], origins: [] },
  },
  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        ...chromiumLaunchOptions,
      },
    },
  ],
  webServer: {
    command: 'npm run dev',
    url: baseURL,
    reuseExistingServer: !process.env.CI,
    timeout: 120 * 1000,
  },
  timeout: 30 * 1000,
  expect: {
    timeout: 5000,
  },
  outputDir: 'test-results/critical',
});
