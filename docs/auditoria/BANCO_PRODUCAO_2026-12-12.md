# Banco de produção — o que foi realmente verificado

Acesso obtido em 2026-12-12 pelo **Session pooler** (`aws-1-us-east-1.pooler.supabase.com:6543`,
usuário `postgres.<project-ref>`, `sslmode=require`). A conexão direta
(`db.<project-ref>.supabase.co`) é **IPv6-only** e não é alcançável pelo ambiente de trabalho; a
Management API (`api.supabase.com`) devolve **403** para este token, então toda a evidência abaixo
vem de SQL direto no banco, não de metadados da API.

## Inventário

| Métrica                                                        | Valor           |
| -------------------------------------------------------------- | --------------- |
| Versão do servidor                                             | PostgreSQL 17.6 |
| Tabelas em `public`                                            | 293             |
| Funções em `public`                                            | 281             |
| Migrations aplicadas (`supabase_migrations.schema_migrations`) | 1231            |
| Jobs de `cron` ativos                                          | 46              |

## Segurança (RLS, GRANT, DEFINER)

| Verificação                                       | Resultado                                                                                                                                                    |
| ------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Tabelas `public` sem RLS habilitado               | **0**                                                                                                                                                        |
| Tabelas `public` com `SELECT` para `anon`         | **0**                                                                                                                                                        |
| Funções `SECURITY DEFINER` sem `search_path` fixo | **0**                                                                                                                                                        |
| Tabelas com RLS e nenhuma policy                  | 7 — barramento de eventos (`outbox`, `outbox_entregas`, `evento_destinos`, `evento_inbox`, `evento_inbox_erros`, `evento_publicacao_falha`, `webhook_nonce`) |
| Policies com `qual = true`                        | 34                                                                                                                                                           |
| Tabelas com coluna `empresa_id`                   | 153                                                                                                                                                          |
| Delas, com RLS que **não** cita `empresa_id`      | 8                                                                                                                                                            |

As 34 policies permissivas são todas legítimas: catálogos de referência fiscal (`catalogo_ncm`,
`catalogo_nbs`, `catalogo_cclasstrib`, `aliquotas_*`, `faixas_simples_nacional`, `protocolos_st*`,
`ufs`, `cnaes`, `ncms`, `estrategias_elisao*`) liberados para `authenticated`, e tabelas de
integração restritas a `service_role` (`bling_tokens`, `bitrix_oauth_tokens`, `integration_secrets`,
`cnpja_cache`, `integrity_alerts`, `bloqueios_duplicidade`, `ci_security_gate_events`).

As 8 tabelas com `empresa_id` cujo RLS não cita `empresa_id` **não vazam entre empresas**: todas são
isoladas por outro critério — `user_id = auth.uid()` (`expert_conversations`, `kpis_operacionais`,
`user_filter_presets`), `service_role` only (`bling_tokens`, `bitrix_oauth_tokens`), admin
(`scim_tokens`, `sso_role_mappings`) e `qual = false` para clientes (`integration_secrets`).

Existe um job `auditar-acessos-cross-tenant` rodando de hora em hora (`10 * * * *`), que cobre essa
classe de problema de forma contínua.

## Migrations: o que está e o que não está aplicado

- **Migrations do repositório pendentes em produção: 0.** O ledger tem todas as 1228 versões do
  `supabase/migrations/`.
- Drift de 3 versões antigas (`001`, `002`, `003`) aplicadas e sem arquivo correspondente no repo —
  bootstrap anterior ao sistema de migrations atual.
- **As migrations das PRs abertas NÃO estão aplicadas.** O ledger termina em `20261216090000`; as
  versões abaixo existem só nas branches e precisam do merge + `prod-migrate`:

| PR   | Versão                             | Conteúdo                                   |
| ---- | ---------------------------------- | ------------------------------------------ |
| #922 | `20261216100000`                   | snapshot diário de SLO                     |
| #955 | `20261216120000`                   | payload `pagamento.efetuado` ↔ contrato v1 |
| #906 | `20261217090000`, `20261217091000` | coluna `servico` + trigger de boleto órfão |
| #909 | `20261217100000`                   | `eventos_reenviar_janela`                  |
| #911 | `20261217110000`                   | view `evento_fila_saude`                   |
| #910 | `20261217120000`                   | policy de leitura dos alertas do vigia     |
| #917 | `20261217130000`                   | janela de vencimento por preferência       |
| #936 | `20261218100000`                   | cron de seeds fiscais                      |

## Consequência prática

A afirmação de que "o DDL dessas PRs já está aplicado em produção" **não se sustenta** — verificado
no ledger real. Mergear essas PRs é pré-requisito para o `prod-migrate` aplicar o lote.
