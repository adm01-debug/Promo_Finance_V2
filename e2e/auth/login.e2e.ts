import { expect, test } from '@playwright/test';

const EMPTY_STORAGE = { cookies: [], origins: [] };
const HAS_E2E_CREDENTIALS = Boolean(process.env.E2E_USER_EMAIL && process.env.E2E_USER_PASSWORD);

test.use({ storageState: EMPTY_STORAGE });

test.describe('Autenticação', () => {
  test.describe('Login', () => {
    test.beforeEach(async ({ page }) => {
      await page.goto('/auth');
    });

    test('exibe o formulário atual de acesso', async ({ page }) => {
      await expect(page.locator('#login-email')).toBeVisible();
      await expect(page.locator('#login-password')).toBeVisible();
      await expect(page.getByRole('button', { name: 'Acessar Plataforma' })).toBeVisible();
    });

    test('valida campos vazios sem chamar o backend', async ({ page }) => {
      await page.getByRole('button', { name: 'Acessar Plataforma' }).click();

      await expect(page.getByText('Email inválido')).toBeVisible();
      await expect(page.getByText('Senha deve ter no mínimo 8 caracteres')).toBeVisible();
    });

    test('login aceita senha legada sem exigir regra de cadastro', async ({ page }) => {
      await page.locator('#login-email').fill('usuario@example.com');
      await page.locator('#login-password').fill('SenhaSemEspecial123');
      await page.getByRole('button', { name: 'Acessar Plataforma' }).click();

      await expect(page.getByText('Senha deve conter caractere especial')).toBeHidden();
    });

    test('alterna a visibilidade da senha', async ({ page }) => {
      const password = page.locator('#login-password');
      await password.fill('MinhaSenha@123');
      await expect(password).toHaveAttribute('type', 'password');

      await page.getByRole('button', { name: 'Mostrar senha' }).click();
      await expect(password).toHaveAttribute('type', 'text');

      await page.getByRole('button', { name: 'Esconder senha' }).click();
      await expect(password).toHaveAttribute('type', 'password');
    });

    test('autentica no ambiente canônico e sai de /auth', async ({ page }, testInfo) => {
      testInfo.skip(!HAS_E2E_CREDENTIALS, 'Credenciais E2E não configuradas');

      let authRequestObserved = false;
      page.on('request', (request) => {
        if (/\/(auth\/v1\/token|functions\/v1\/entrar)$/.test(new URL(request.url()).pathname)) {
          authRequestObserved = true;
        }
      });

      await page.locator('#login-email').fill(process.env.E2E_USER_EMAIL!);
      await page.locator('#login-password').fill(process.env.E2E_USER_PASSWORD!);
      await page.getByRole('button', { name: 'Acessar Plataforma' }).click();

      try {
        await expect(page).not.toHaveURL(/\/auth(?:\?|$)/, { timeout: 20_000 });
      } catch (error) {
        const feedback = await page
          .locator('[data-sonner-toast], [role="alert"]')
          .allTextContents();
        console.error('Diagnóstico seguro do login E2E', {
          authRequestObserved,
          feedback,
        });
        throw error;
      }
    });
  });

  // Sistema interno: conta nova só nasce por convite de admin. A tela de
  // login não pode voltar a oferecer autocadastro.
  test.describe('Sem autocadastro', () => {
    test('não oferece aba, formulário nem botão de criar conta', async ({ page }) => {
      await page.goto('/auth');
      await expect(page.locator('#login-email')).toBeVisible();

      await expect(page.getByRole('tab', { name: /Criar Conta/i })).toHaveCount(0);
      await expect(page.getByRole('button', { name: /Criar Conta/i })).toHaveCount(0);
      await expect(page.locator('#register-name')).toHaveCount(0);
      await expect(page.locator('#register-email')).toHaveCount(0);
      await expect(page.locator('#register-password')).toHaveCount(0);
    });
  });

  test.describe('Recuperação de senha', () => {
    test.beforeEach(async ({ page }) => {
      await page.goto('/auth');
      await page.getByRole('button', { name: 'Esqueci minha senha' }).click();
    });

    test('abre o formulário dentro da rota /auth', async ({ page }) => {
      await expect(page.getByRole('heading', { name: 'Recuperar Senha' })).toBeVisible();
      await expect(page.locator('#forgot-email')).toBeVisible();
      await expect(page.getByRole('button', { name: 'Solicitar Recuperação' })).toBeVisible();
      await expect(page).toHaveURL(/\/auth$/);
    });

    test('valida email vazio', async ({ page }) => {
      await page.getByRole('button', { name: 'Solicitar Recuperação' }).click();
      await expect(page.getByText('Email inválido')).toBeVisible();
    });

    test('confirma uma solicitação aceita pelo backend', async ({ page }) => {
      await page.route('**/rest/v1/password_reset_requests*', (route) =>
        route.fulfill({ status: 201, contentType: 'application/json', body: '[]' })
      );

      await page.locator('#forgot-email').fill('usuario@example.com');
      await page.getByRole('button', { name: 'Solicitar Recuperação' }).click();

      await expect(page.getByRole('heading', { name: 'Solicitação Enviada!' })).toBeVisible();
      await expect(page.getByRole('button', { name: 'Voltar ao Login' })).toBeVisible();
    });

    test('volta ao formulário de acesso', async ({ page }) => {
      await page.getByRole('button', { name: 'Voltar ao Login' }).click();
      await expect(page.locator('#login-email')).toBeVisible();
      await expect(page).toHaveURL(/\/auth$/);
    });
  });

  test.describe('Rotas protegidas', () => {
    const protectedRoutes = [
      '/dashboard',
      '/contas-pagar',
      '/contas-receber',
      '/clientes',
      '/fornecedores',
      '/relatorios',
      '/configuracoes',
    ];

    for (const route of protectedRoutes) {
      test(`${route} redireciona visitantes para /auth`, async ({ page }) => {
        await page.goto(route);
        // ProtectedRoute preserva o destino em ?redirect= pra voltar lá
        // depois do login (redirectPosLogin() em Auth.hooks.ts valida isso).
        await expect(page).toHaveURL(/\/auth\?redirect=/, { timeout: 10_000 });
        const url = new URL(page.url());
        expect(url.searchParams.get('redirect')).toBe(route);
        await expect(page.locator('#login-email')).toBeVisible();
      });
    }
  });
});
