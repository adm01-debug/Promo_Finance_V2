# Auditoria de 20 dimensões — reconferência em 2026-12-13

Reconferência item a item das "lacunas não sensíveis" de
`docs/auditoria/AUDITORIA_TECNICA_20_DIMENSOES_2026-11-28.md` (retrato de `main` @ `9e700e1`) contra a
`main` de hoje (`ce681970d`) e contra a produção. O retrato de 28/11 é **fotografia, não fila de
trabalho**: boa parte do que ele apontou foi corrigido por outros agentes nas duas semanas seguintes.

Método: leitura do arquivo citado na `main` atual, `grep` de contagem no `src/**` e consulta real ao
pooler de produção. Cada linha traz o comando ou o `arquivo:linha` que sustenta o veredito.

## Placar

| Lacuna apontada em 28/11                                        | Veredito em 13/12         | Evidência                                                                                                                                                                                                                                                      |
| --------------------------------------------------------------- | ------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ARCHITECTURE.md` cita React 18/Vite 5 e a pasta `src/services` | **Corrigido nesta PR**    | eras `:4` e `:42`; hoje `package.json:118,176` = React 19.3 / Vite 8.3; `src/services` não existe — o acesso fica em `src/hooks` (309 arquivos) e 564 arquivos via `src/integrations/supabase/client.ts`                                                       |
| `EDGE_FUNCTIONS_CATALOG.md` lista 87 funções                    | **Corrigido nesta PR**    | o catálogo dizia 114 e `supabase/functions/` tem 123; regenerado a partir dos diretórios, sem inventar entrada                                                                                                                                                 |
| `ESTADO_ATUAL.md` com data de 16/08/2026                        | **Resolvido**             | o arquivo não existe mais em `docs/`                                                                                                                                                                                                                           |
| Versão de Node divergente entre os docs                         | **Corrigido nesta PR**    | `docs/DEPLOYMENT.md:5` dizia "Node.js 18+"; `package.json:189` = `>=22.12.0`                                                                                                                                                                                   |
| Ledger de migrations divergente / `prod-migrate` falharia       | **Refutado**              | 1244 versões em `supabase_migrations.schema_migrations` × 1244 arquivos em `supabase/migrations/`, zero divergência nos dois sentidos                                                                                                                          |
| Tela "Análise de Crédito (1ª venda)" depende de tabela ausente  | **Refutado**              | `src/hooks/useAnalisesCredito.ts` lê `analises_credito`, que existe em produção                                                                                                                                                                                |
| Leitor de boleto não trata o reinício do fator em 22/02/2025    | **Corrigido**             | `src/lib/barcode-parser.ts:166-186` implementa o ciclo de 9000 dias; `:302-306` trata os 48 dígitos de convênio; há teste em `src/lib/__tests__/barcode-parser.test.ts`                                                                                        |
| CNPJ alfanumérico (IN RFB 2229/2024) rejeitado                  | **Corrigido**             | `src/lib/brazilian-validators/cnpj.ts:9,29-32` limpa com `[^0-9A-Z]` e valida 12 posições alfanuméricas + 2 DVs                                                                                                                                                |
| Régua de cobrança sem execução automática                       | **Aberto**                | `regua_cobranca` em produção tem 2 linhas duplicadas ("Régua Padrão"), ambas `ativo=true`, `auto_executar=false`, `dias_gatilho` vazio; `execucoes_regua_cobranca` tem 0 linhas. O cron `executar-regua-cobranca-diaria` (12:00) roda verde e não dispara nada |
| "Job antigo e redundante falha todo dia"                        | **Resolvido**             | as 112 execuções registradas do cron estão `succeeded`; não há job duplicado ativo (lista de `cron.job`)                                                                                                                                                       |
| Dinheiro somado em float no front                               | **Aberto**                | 58 arquivos `.tsx` usam `toFixed(2)`; migrar para centavos é mudança transversal, não fix pontual                                                                                                                                                              |
| Listagens sem paginação server-side                             | **Aberto**                | 22 ocorrências de `.range(` contra 1340 de `.from(` em `src/**`                                                                                                                                                                                                |
| CI com `lint` em vez de `lint:strict`                           | **Corrigido**             | `.github/workflows/ci.yml:400-405` roda `lint:strict -- --max-warnings 512` (catraca)                                                                                                                                                                          |
| 105 `catch` vazios                                              | **Corrigido**             | `grep "catch {}"` em `src/**` = 1 ocorrência                                                                                                                                                                                                                   |
| 48 arquivos órfãos                                              | **Resolvido por triagem** | `docs/auditoria/ORFAOS_CLASSIFICADOS_2026-12-15.md` classifica cada um; os dois de negócio foram ligados (PRs #957/#958) e `EmpresaActionPicker` está em uso em `ContaPagarFormFields.tsx:85` e `ContaReceberFormFields.tsx:88`                                |
| 9 formatadores de moeda                                         | **Aberto**                | 45 definições/uso de `formatCurrency`/`formatarMoeda` em `src/**`                                                                                                                                                                                              |
| 18 de 29 E2E em quarentena                                      | **Parcialmente aberto**   | `e2e/` tem 25 specs, 8 marcações `skip` condicionadas a env; o CI roda só 3 (`playwright.critical.config.ts` → `auth/login`, `auth/admin-rbac`, `auth-visual`)                                                                                                 |
| Cobertura mínima de 66% sem ratchet                             | **Aberto**                | `vitest.config.ts:74-79` fixa 66/58/59/65 sem degrau automático                                                                                                                                                                                                |
| DR nunca ensaiado, staging não comprovado, zero feature flags   | **Não auditável aqui**    | exige Vercel/Supabase management API, que nega acesso nesta sessão                                                                                                                                                                                             |

## O que isso muda

Das 19 lacunas não sensíveis listadas em 28/11, **8 já estavam resolvidas** antes desta rodada (boleto,
CNPJ alfanumérico, `lint:strict`, `catch` vazios, órfãos, ledger, job redundante, `ESTADO_ATUAL`), **3
foram corrigidas nesta PR** (stack/`src/services`, catálogo de edges, Node) e **6 seguem abertas** — todas
de natureza transversal (centavos, paginação, formatador único, E2E no CI, ratchet de cobertura, régua de
cobrança). As três primeiras não têm correção pontual: são migração de padrão, não bug.

A única aberta com efeito imediato de negócio é a **régua de cobrança**: o motor está pronto, o cron roda
todo dia às 12:00 e não há nenhum disparo porque as réguas estão com `auto_executar=false` e sem dias de
gatilho. Isso é decisão de negócio (quais dias, quais canais, qual empresa), não correção de código.
