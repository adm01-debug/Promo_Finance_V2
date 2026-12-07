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
  testMatch: ['**/auth/login.e2e.ts', '**/auth/admin-rbac.e2e.ts', '**/auth-visual.e2e.ts'],
  testIgnore: ['**/auth/auth.setup.ts', '**/auth/logout-real.e2e.ts'],
  // Etapa 89: a regressão visual autenticada virou spec própria
  // (visual-theme-autenticado.e2e.ts) e o login visual saiu do arquivo
  // compartilhado para auth-visual.e2e.ts. Sem exclusão por título: o gate
  // crítico deixa de esconder caso por configuração.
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
