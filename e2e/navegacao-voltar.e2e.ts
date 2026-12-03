import { test, expect, type Page } from '@playwright/test';

/**
 * N-162 — Voltar semântico (src/hooks/useSmartBack.ts):
 * - com entrada in-app anterior, volta por navigate(-1) e restaura a URL exata
 *   (filtros na querystring inclusos);
 * - em entrada direta por link, sobe para a rota-pai com REPLACE: o histórico
 *   não cresce e o próximo Voltar não oscila filho↔pai;
 * - Alt+← faz o mesmo caminho do botão.
 *
 * Sessão vem do storageState do projeto (e2e/auth/auth.setup.ts); sem
 * credenciais o setup grava storage vazio e estes cenários pulam.
 */
const hasAuth = !!process.env.E2E_USER_EMAIL && !!process.env.E2E_USER_PASSWORD;

const FILHO = '/tributario/calculadora';
const PAI = /\/tributario$/;

/** Voltar visível: breadcrumbs no desktop, MobileHeader/breadcrumbs no mobile. */
function botaoVoltar(page: Page) {
  return page.locator('button[aria-label^="Voltar para"]:visible').first();
}

function tamanhoHistorico(page: Page) {
  return page.evaluate(() => window.history.length);
}

test.describe('Navegação · Voltar semântico', () => {
  test.skip(!hasAuth, 'E2E_USER_EMAIL/PASSWORD ausentes — cenários exigem sessão.');

  test('in-app: Voltar restaura a tela anterior com o filtro da URL', async ({ page }) => {
    await page.goto(`${FILHO}?origem=e2e-voltar`);
    await expect(botaoVoltar(page)).toBeVisible({ timeout: 15_000 });
    const urlOrigem = page.url();
    expect(urlOrigem).toContain('origem=e2e-voltar');

    // Navegação in-app (push) pelo link da trilha.
    await page
      .locator('nav[aria-label="Trilha de navegação"] a[href="/tributario"]:visible')
      .first()
      .click();
    await expect(page).toHaveURL(PAI);

    const voltar = botaoVoltar(page);
    await expect(voltar).toHaveAttribute('aria-label', 'Voltar para Calculadora Tributária');
    await voltar.click();

    await expect(page).toHaveURL(urlOrigem);
  });

  // Cada teste abre página nova: o goto abaixo é entrada direta (sem pilha in-app).
  test('entrada direta: Voltar sobe para a rota-pai sem empilhar histórico', async ({
    page: aba,
  }) => {
    await aba.goto(FILHO);
    const voltar = botaoVoltar(aba);
    await expect(voltar).toBeVisible({ timeout: 15_000 });
    await expect(voltar).toHaveAttribute('aria-label', 'Voltar para Tributário');
    const antes = await tamanhoHistorico(aba);

    await voltar.click();

    await expect(aba).toHaveURL(PAI);
    // REPLACE: a entrada do filho foi trocada pela do pai, não empilhada.
    expect(await tamanhoHistorico(aba)).toBe(antes);
    // O histórico do navegador não leva de volta ao filho (sem loop filho↔pai).
    await aba.goBack();
    expect(aba.url()).not.toContain(FILHO);
  });

  test('Alt+← faz o mesmo Voltar do botão', async ({ page: aba }) => {
    await aba.goto(FILHO);
    await expect(botaoVoltar(aba)).toBeVisible({ timeout: 15_000 });
    const antes = await tamanhoHistorico(aba);

    // O atalho é ignorado com foco em campo de texto.
    await aba.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
    await aba.keyboard.press('Alt+ArrowLeft');

    await expect(aba).toHaveURL(PAI);
    expect(await tamanhoHistorico(aba)).toBe(antes);
  });
});
