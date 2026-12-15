import { test, expect, type Page } from '@playwright/test';

// Sessão vem do storageState do projeto (e2e/auth/auth.setup.ts); sem
// credenciais o setup grava storage vazio e os cenários autenticados pulam.
const hasAuth = !!process.env.E2E_USER_EMAIL && !!process.env.E2E_USER_PASSWORD;

// "/" é rota protegida: sem sessão o ProtectedRoute leva a /auth?redirect=...
const INICIO_URL = hasAuth ? /^https?:\/\/[^/]+\/$/ : /\/auth\?redirect=/;

async function expectFora404NoApp(page: Page, baseURL: string | undefined) {
  await expect(page.getByRole('heading', { name: 'Página não encontrada' })).toBeHidden();
  expect(new URL(page.url()).origin).toBe(new URL(baseURL ?? 'http://localhost:8080').origin);
}

test.describe('Freight Quest - Error States & Validation', () => {
  test.describe('autenticado', () => {
    test.skip(!hasAuth, 'E2E_USER_EMAIL/PASSWORD ausentes — cenário exige sessão.');

    test('should show validation errors on invalid form submission', async ({ page }) => {
      await page.goto('/contas-receber');
      await page.click('button:has-text("Novo Lançamento")');

      // Submit empty form
      await page.click('button:has-text("Salvar")');

      // Check for required field errors (adjusting based on actual UI)
      const errorMessages = page.locator('.text-red-500, .text-destructive');
      await expect(errorMessages.first()).toBeVisible();
    });

    test('should handle network errors gracefully', async ({ page }) => {
      // Intercept API calls and fail them
      await page.route('**/functions/v1/**', (route) => route.abort('failed'));

      await page.goto('/dashboard');
      // Check if an error toast or message appears
      await expect(page.locator('text=erro|falha|error|failed').first()).toBeVisible();
    });
  });

  // A rota "*" é pública (src/App.tsx): os casos de 404 rodam com ou sem sessão.
  test.describe('404', () => {
    test('should handle 404 page correctly', async ({ page, baseURL }) => {
      await page.goto('/página-que-não-existe');
      await expect(page.getByText('404', { exact: true })).toBeVisible();
      await expect(page.getByRole('heading', { name: 'Página não encontrada' })).toBeVisible();

      await page.getByRole('link', { name: 'Ir para o Dashboard' }).click();
      await expect(page).toHaveURL(INICIO_URL);
      await expectFora404NoApp(page, baseURL);
    });

    // N-005/N-161: entrada direta no 404 (aba nova, sem histórico in-app).
    // O Voltar (useSmartBack) sobe para a rota-pai com replace — não pode
    // fazer history.back() para about:blank nem para fora do app.
    test('Voltar do 404 em entrada direta permanece no app', async ({ context, baseURL }) => {
      const aba = await context.newPage();
      await aba.goto('/rota-inexistente-n161');
      await expect(aba.getByRole('heading', { name: 'Página não encontrada' })).toBeVisible();

      await aba.getByRole('button', { name: 'Voltar para Dashboard' }).click();

      await expect(aba).toHaveURL(INICIO_URL);
      expect(aba.url()).not.toBe('about:blank');
      await expectFora404NoApp(aba, baseURL);
      await aba.close();
    });
  });
});
