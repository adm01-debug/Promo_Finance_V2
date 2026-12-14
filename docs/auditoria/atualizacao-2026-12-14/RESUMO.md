---
title: Auditoria Promo_Finance_V2 — atualização 2026-12-14
gerado_por: Claude (sessão de orquestração), com 4 subagentes de levantamento read-only
fontes: docs/qa/03-ACHADOS.md, docs/qa/05-PROGRESSO.md, docs/PLANO_FRONTEND_190_ETAPAS_2026-11-22.md, docs/PLANO_UX_NAVEGACAO_200_ETAPAS_2026-11-22.md, GitHub (PRs/branches), Supabase (produção, read-only), Vercel
---

# O que falta a ser implementado — Promo_Finance_V2 (14/12/2026)

## Resumo executivo

A auditoria de **22/11/2026** não produziu um plano — produziu **três**, cobrindo juntos **632 etapas**:

| Plano | Prefixo | Etapas | Rastreio de status |
|---|---|---|---|
| `docs/qa/04-PLANO.md` (banco, RLS, regras de negócio, CI, integrações) | 001–242 | 242 | `docs/qa/05-PROGRESSO.md`, com retriagem real contra produção em **13/12** |
| `docs/PLANO_FRONTEND_190_ETAPAS_2026-11-22.md` | E-001–E-190 | 190 | só uma tabela de 12 linhas (reconferência pontual de 12/12, PR #915) |
| `docs/PLANO_UX_NAVEGACAO_200_ETAPAS_2026-11-22.md` | N-001–N-200 | 200 | só uma tabela de 9 linhas (mesma reconferência de 12/12) |

**O achado central desta atualização não é "falta código" — é "falta verificação".** O primeiro plano foi reconciliado de verdade (alguém rodou uma retriagem completa contra o banco de produção e confirmou, linha a linha, o que estava fechado). Os outros dois nunca passaram por isso: cada um tem só uma dúzia de etapas marcadas como "Feito" (11 de 190 e 9 de 200), e o próprio texto de ambos os documentos diz explicitamente que o resto "continua como plano" — não é um veredito de que está tudo por fazer, é a ausência de alguém ter checado. O padrão (PR #915 fechou 20 etapas com uma simples reconferência de código; a PR #1040, aberta agora, está fechando mais 2 da mesma forma) sugere que boa parte das 368 etapas sem marcação já está implementada — só não tem o carimbo.

**Itens em aberto nesta leitura** (confirmados abertos, ou sem confirmação de fechamento):
- Plano 1 (banco/RN/CI): **2** abertos, de 242.
- Plano 2 (frontend, E-XXX): **179** sem confirmação de fechamento, de 190 (8 P0 + 72 P1 + 98 P2/P3 não individualizadas + E-005 explicitamente pendente).
- Plano 3 (navegação/UX, N-XXX): **191** sem confirmação de fechamento, de 200 (8 P0 + 64 P1 + 112 P2/P3 não individualizadas, menos as 2 que a PR #1040 já está fechando).
- **+3 achados novos**, fora dos três planos, encontrados nesta atualização (deploy travado, bug de quorum de alçada, CI vermelho generalizado).

Total bruto: **~373 itens em aberto ou não confirmados**. Desses, **4 dependem diretamente de você** (ver seção seguinte); o resto são 368 etapas dos planos de frontend/navegação que precisam de uma retriagem como a que já foi feita para o plano 1 — trabalho de agente, não decisão sua.

Lista completa (295 linhas, todas as fontes) em [`itens.csv`](./itens.csv).

---

## O que mais pesa agora (ordem de impacto no negócio)

### 1. Deploy de produção travado — depende de você, agora
Todo deploy de produção na Vercel sai **`BLOCKED`** desde **14/12 02:14 UTC**. Produção está parada na versão de **13/12 23:59 UTC** (commit `2aec09d45`, PR #1015); o único commit mergeado depois disso (`786aad68d`, PR #1029 — só documentação) nunca chegou a buildar, nem um deploy de preview mais novo (branch da PR #1051). `get_project` mostra `"live": false` e proteção SSO ligada (`all_except_custom_domains`) — não é erro de código, é configuração de conta/projeto na Vercel. Minha própria conexão com o Vercel perdeu a autorização do time `juca1` ao tentar confirmar o motivo exato — só você resolve isso no painel.

### 2. Quorum de aprovação por alçada nunca funciona em faixa alta
Achado novo, fora dos 108 originais: a RPC `aprovar_solicitacao_pagamento()` usa `ORDER BY valor_minimo_aprovacao ASC LIMIT 1`, então **sempre pega a faixa de alçada mais baixa** — configurar quorum > 1 numa faixa de valor alto nunca teve efeito algum. PR **#1005** já está aberta corrigindo isso; CI vermelho; é DDL, então aguarda sua aprovação (regra 8 do AGENTS.md).

### 3. Lote de seed de 28/07 nunca resolvido — mesmo incidente em 2 tabelas
`ACH-INT-07`: 5 títulos de `contas_pagar`/`contas_receber` marcados pago/recebido sem `valor_pago` nem movimentação de caixa correspondente. As 10 linhas de `solicitacoes_aprovacao` (que eu tinha sinalizado antes) têm **o mesmo timestamp exato**, `2026-07-28T19:16:39`, com `entidade_id`/`conta_pagar_id` NULL nas 10 — tudo indica ser o mesmo lote de teste/seed. A etapa 133 do plano 1 já está em PR (**#807**), esperando você decidir: cancelar o lote ou preenchê-lo com dado real.

### 4. Secret que ninguém gerou faz o guard de CI rodar cego
`ACH-CI-02`, etapa 081: o `settings-guard` do CI (que detecta se alguém mudou branch protection sem avisar) precisa de um secret `SETTINGS_GUARD_TOKEN` — um PAT fine-grained que só você pode gerar. Sem ele, essa checagem nunca roda.

---

## Panorama de PRs abertas agora (24)

Todas as 24 PRs abertas têm **CI vermelho no commit mais recente, simultaneamente** — não investiguei se é uma causa comum (pode ser reflexo do bloqueio da Vercel acima, ou builds concorrentes demais) ou 24 causas independentes; isso ficou fora do escopo desta leitura. Uma delas (**#1027**) está em conflito de merge (já sendo absorvida pela #1050).

7 das 24 citam linguagem de achado/etapa da auditoria (#1049, #1048, #1047, #1046, #1045, #1043, #1038); as outras 17 são trabalho em paralelo sem relação direta com os 3 planos — exceto **#1040**, que reconfere 5 etapas P0 do plano de navegação (N-001 a N-005) contra produção e já encontrou 2 ainda não documentadas (N-002, N-005). **#653** está sinalizada (em `docs/qa/04-PLANO.md`) como risco de conflito para quem for mexer em `eslint.config.js` pela etapa E-180.

Nenhuma branch está abandonada: as 47 branches do repositório têm todas commit nas últimas ~20h.

---

## O que já está confirmado limpo

- **Schema vs baseline**: zero drift (`tables=293, views=19, indexes=881, functions=282, policies=616`, idêntico ao vivo e no `schema-counts.json`).
- **Drift de `clientes`** (que eu tinha deixado em aberto na atualização anterior): causa raiz já identificada e corrigida (etapas 003-005/043-044) — 7 policies ao vivo, coerentes.
- **ACH-RN-05** (alçada ignorada em ação de pagamento em massa): o risco real está fechado desde 29/11 por um trigger no banco (`trg_contas_pagar_alcada_aprovacao`) que rejeita qualquer `UPDATE` de status='pago' acima da alçada sem quorum — mesmo que o front-end (`useContasPagarLogic.ts`) ainda não valide antes de tentar.

---

## Decisões que só você pode tomar (resumo)

| # | O quê | Onde |
|---|---|---|
| 1 | Desbloquear o deploy na Vercel (configuração de conta/projeto) | Painel da Vercel, projeto `promo-finance-v2` |
| 2 | Aprovar a correção de quorum de alçada (DDL) | PR #1005 |
| 3 | Decidir o lote de seed de 28/07: cancelar ou preencher | PR #807 (etapa 133) |
| 4 | Gerar o PAT fine-grained `SETTINGS_GUARD_TOKEN` | Etapa 081, settings do GitHub |

---

## Limitações desta atualização (para quem continuar)

- As **98 etapas P2/P3** do plano de frontend e as **112 etapas P2/P3** do plano de navegação não foram abertas individualmente nesta rodada — só os P0/P1 (que são os de maior impacto) foram listados nominalmente no CSV. Uma retriagem completa, como a que existe para o plano 1 em `05-PROGRESSO.md`, ainda não existe para esses dois planos.
- As **4 "não verificável"** da leitura anterior dos 108 achados (`ACH-UI-03`, `ACH-HK-09`, `ACH-CI-11`, `ACH-TST-04`) foram resolvidas nesta atualização: todas seguem **abertas de verdade** (confirmado nos planos E-/N-, nenhuma tem marcação de conclusão).
- Não foi investigada a causa raiz do CI vermelho simultâneo nas 24 PRs abertas.
- Não foram lidos os planos arquivados (`docs/archive/`), os planos de migração (`docs/migracao/`) nem os 3 planos específicos de Receita Federal (`docs/receitafederal/`) — presumidos históricos/concluídos pela própria convenção de pasta, mas isso não foi confirmado nesta atualização.
