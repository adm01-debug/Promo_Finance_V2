# Matriz papel × rota × acesso a dados

Fonte de verdade derivada do código (atualizar quando mexer em `app_role`,
`ProtectedRoute` ou nas policies RLS). Detalhes do modelo de papéis e da
limitação tenant-agnóstica de `has_role()`: `docs/ADR-003-PAPEIS-POR-EMPRESA.md`.

## Papéis (`public.app_role`)

| Papel          | Definição                                                                                 | Escopo                        |
| -------------- | ----------------------------------------------------------------------------------------- | ------------------------------ |
| `admin`        | Administrador — **global** por construção (sem `empresa_id` em `user_roles`, ver ADR-003) | plataforma                    |
| `financeiro`   | Opera e aprova lançamentos, conciliação, cobrança                                         | empresa (via `user_empresas`) |
| `operacional`  | Cadastros e movimentações sem aprovação                                                   | empresa                       |
| `visualizador` | Somente leitura                                                                           | empresa                       |
| `contador`     | Acesso read-only do contador externo                                                      | empresa (proposto)            |

Papéis de organização (`OrgPapel`, não confundir com `app_role`): `RESPONSAVEL`,
`ADMIN`, `MEMBRO` — ver `src/hooks/useOrganizacoes.ts`.

## Rotas privilegiadas (`src/routes/*Routes.tsx` + `ProtectedRoute`)

As rotas do app exigem autenticação (`ProtectedRoute`); `requiredRoles` é usado
apenas nas 31 rotas abaixo (lidas de `src/routes/*Routes.tsx`; o teste
`src/routes/__tests__/matriz-papeis.contract.test.ts` falha se esta tabela
divergir do código). Papel fora da lista recebe o cartão "Acesso restrito".

| Rota                              | `requiredRoles`       | Arquivo                |
| --------------------------------- | --------------------- | ----------------------- |
| `/usuarios`                       | `admin`               | `adminRoutes.tsx`      |
| `/audit-logs`                     | `admin`               | `adminRoutes.tsx`      |
| `/seguranca`                      | `admin`               | `adminRoutes.tsx`      |
| `/integracoes`                    | `admin`               | `adminRoutes.tsx`      |
| `/audit-sso-profile-sync`         | `admin`               | `adminRoutes.tsx`      |
| `/admin/erros-frontend`           | `admin`               | `adminRoutes.tsx`      |
| `/admin/telemetria`               | `admin`               | `adminRoutes.tsx`      |
| `/admin/edge-health`              | `admin`               | `adminRoutes.tsx`      |
| `/admin/system-health`            | `admin`               | `adminRoutes.tsx`      |
| `/admin/sre`                      | `admin`               | `adminRoutes.tsx`      |
| `/admin/bloat-monitor`            | `admin`               | `adminRoutes.tsx`      |
| `/admin/barramento`               | `admin`               | `adminRoutes.tsx`      |
| `/admin/sso`                      | `admin`               | `adminRoutes.tsx`      |
| `/admin/sso-jit-events`           | `admin`               | `adminRoutes.tsx`      |
| `/admin/scim-audit`               | `admin`               | `adminRoutes.tsx`      |
| `/admin/sso-events`               | `admin`               | `adminRoutes.tsx`      |
| `/admin/compliance`               | `admin`               | `adminRoutes.tsx`      |
| `/admin/filtros-compartilhados`   | `admin`               | `adminRoutes.tsx`      |
| `/admin/api`                      | `admin`               | `adminRoutes.tsx`      |
| `/admin/campos-customizados`      | `admin`               | `adminRoutes.tsx`      |
| `/admin/alcada-pagamento`         | `admin`               | `adminRoutes.tsx`      |
| `/admin/insights-ia`              | `admin`, `financeiro` | `adminRoutes.tsx`      |
| `/admin/insights-ia/anomalia/:id` | `admin`, `financeiro` | `adminRoutes.tsx`      |
| `/admin/auditoria-ia`             | `admin`, `financeiro` | `adminRoutes.tsx`      |
| `/aprovacoes`                     | `admin`, `financeiro` | `financeiroRoutes.tsx` |
| `/pagamentos-recorrentes`         | `admin`, `financeiro` | `financeiroRoutes.tsx` |
| `/asaas`                          | `admin`, `financeiro` | `financeiroRoutes.tsx` |
| `/bling`                          | `admin`, `financeiro` | `financeiroRoutes.tsx` |
| `/tesouraria`                     | `admin`, `financeiro` | `financeiroRoutes.tsx` |
| `/clientes/analise-credito`       | `admin`, `financeiro` | `financeiroRoutes.tsx` |
| `/devolucoes-sinal`               | `admin`, `financeiro` | `financeiroRoutes.tsx` |
| `/contabilidade`                  | `admin`, `financeiro` | `contabilRoutes.tsx`   |

Todas as demais rotas (`/contas-pagar`, `/conciliacao`, `/configuracoes`, …) exigem só
autenticação; a autorização fina fica com RLS + `user_empresas`.
`CentroPrivacidadeLGPD` fica nesse grupo, mas as ações sensíveis
(exportação/exclusão) reavaliam o papel. As rotas de E-030 (`/usuarios`,
`/audit-logs`, `/seguranca`, `/integracoes`, `/aprovacoes`,
`/pagamentos-recorrentes`, `/asaas`, `/bling`, `/tesouraria`) têm E2E de RBAC
negativo em `e2e/auth/admin-rbac.e2e.ts` (roda só com
`E2E_NONADMIN_EMAIL`/`E2E_NONADMIN_PASSWORD`).

> **Roda no CI.** O passo "E2E crítico obrigatório" de `.github/workflows/ci.yml`
> recebe `E2E_NONADMIN_EMAIL`/`E2E_NONADMIN_PASSWORD` além de `E2E_USER_*`, então
> o bloco das 9 rotas roda como gate (E-030 fechado). Sem os secrets no
> environment o bloco é pulado (`testInfo.skip`) e o gate volta a ficar sem
> cobertura automatizada.

## Edge Functions — padrão de autorização

| Guard                                              | Função                      | Uso                                                                      |
| --------------------------------------------------- | ---------------------------- | -------------------------------------------------------------------------- |
| `exigirUsuarioAutenticado`                         | JWT válido                  | Todas as funções de usuário                                              |
| `exigirVinculoEmpresa` / `exigirUsuarioComEmpresa` | JWT + `user_empresas` ativa | Funções escopo-empresa (~31 chamam `user_empresas`)                      |
| `has_role('admin')`                                | Papel global                | ~17 funções — desvio global conhecido (ADR-003)                          |
| `x-cron-secret` / `x-internal-secret`              | Segredo compartilhado       | Jobs internos (`*_dispatcher`, réguas, sync)                             |
| `x-mcp-secret`                                     | Segredo MCP                 | `mcp-query`                                                              |
| `webhook-auth`                                     | Assinatura por provedor     | `asaas-webhook`, `bling-webhook`, `bitrix24-webhook`, `whatsapp-webhook` |

## Tabelas sensíveis → controle real

O controle de alcance de dados é **RLS + `user_empresas`**, não `has_role`
(tenant-agnóstico). Grupos críticos:

| Grupo           | Tabelas (exemplos)                                                         | Controle                                          |
| --------------- | --------------------------------------------------------------------------- | ---------------------------------------------------- |
| Financeiro      | `lancamentos`, `contas_pagar`, `contas_receber`, `movimentacoes_bancarias` | RLS por `empresa_id`                              |
| Fiscal/SEFAZ    | `nfe_documentos`, `sped_*`, `obrigacoes_fiscais`                           | RLS por `empresa_id`                              |
| Identidade      | `profiles`, `user_roles`, `user_empresas`, `user_sessions`                 | RLS por `user_id`/`empresa_id`                    |
| Credenciais     | `asaas_config`, `bling_config`, `certificados_*`                           | service_role só em backend; nunca via client anon |
| Observabilidade | `edge_function_logs`, `frontend_error_logs`, `audit_logs`                  | Leitura `admin` via RPC `SECURITY DEFINER`        |

## Regra de ouro (reafirmando ADR-003)

1. `has_role()` decide **capacidade** (o que pode fazer), nunca **alcance**
   (de qual empresa). Alcance é `user_empresas` + RLS.
2. Toda função nova com escopo de empresa passa por
   `exigirVinculoEmpresa(userId, empresaId, req)` — já tipado no `auth-guard`.
