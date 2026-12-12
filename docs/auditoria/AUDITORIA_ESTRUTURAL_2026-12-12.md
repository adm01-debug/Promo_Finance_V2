# Auditoria estrutural do sistema — 2026-12-12

Escopo: provar, com comando reproduzível, que **nenhum trabalho de outro agente ficou órfão**
em `main`. Tudo abaixo foi executado contra `origin/main`, não contra suposição.

## 1. Edge functions — 123 no repo, 0 órfãs

Para cada uma das 123 funções em `supabase/functions/` (ignorando `_shared`), contei referências em
quatro escopos: `src/**` (front), `supabase/migrations/**` (cron e `net.http_post`), `.github/**`
(workflows) e `supabase/functions/**` (chamada por outra função, excluindo o próprio diretório).

Resultado: **0 funções com zero referências**. As 65 que não são chamadas direto pelo front
(`asaas-webhook`, `sefaz-dfe-dispatcher`, `eventos-despachante`, `processar-fila-cobrancas`…) são
chamadas por cron, webhook ou por outra função — desenho correto, não código morto.

## 2. Telas — 259 arquivos em `src/pages`, 0 órfãos

Cruzei cada arquivo `.tsx` de `src/pages/` contra referências em todo `src/**`. Os 34 arquivos sem
referência externa são **todos** arquivos de teste (`*.test.tsx`) — nenhuma página ou componente de UI
está fora do router.

## 3. Componentes de negócio órfãos — 9 encontrados, classificados

Documento dedicado: `docs/auditoria/ORFAOS_CLASSIFICADOS_2026-12-15.md` (PR #959). Dos 9, **1 era perda real e foi
ligado**: `EmpresaActionPicker` (assistente de CNPJ com recomendação tributária) — integrado em
despesa, receita e boleto pela PR #962. Os outros 8 são implementação superada por equivalente melhor
ou fluxo bloqueado de propósito, cada um com evidência `arquivo:linha`.

## 4. Branches remotas sem PR aberta — 9, nenhuma com trabalho perdido

| Branch | Commits ahead | Situação |
|---|---|---|
| `claude/fix-whatsapp-config-honesta-261215-0900` | 1 | blob `f342ae79…` idêntico ao da PR **#956** — preservado |
| `claude/fix-pagamento-efetuado-contrato-261211-2226` | 3 | migration blob `068cf7e0…` idêntica à da PR **#955** — preservado |
| `claude/fix-pagamento-efetuado-contrato-261213-0010` | 1 | mesmo blob `068cf7e0…` da **#955** — duplicata exata |
| `claude/docs-banco-producao-real-261215-2350` | 1 | este documento + auditoria do banco |
| `contexto` (1024), `inventario` (36), `automation/estado-real` (1) | — | branches de automação (`[skip ci]`), regeneram relatório a cada execução |
| `computador_local`, `origin` | 0 | ponteiros sem conteúdo próprio |

A comparação foi por **blob SHA do arquivo**, não por nome de branch ou título de commit: as duas
branches de pagamento têm o mesmo objeto Git (`068cf7e0…`), logo o conteúdo é byte a byte igual.

## 5. Banco de produção

Detalhe completo em `docs/auditoria/BANCO_PRODUCAO_2026-12-12.md`, com consulta real ao pooler:

- 293 tabelas em `public`, **0 sem RLS**, **0 com `SELECT` para `anon`**.
- **0** funções `SECURITY DEFINER` sem `search_path`.
- 34 policies com predicado `true`, todas legítimas (tabelas de referência pública a usuário autenticado).
- 7 tabelas deny-by-default (infra de eventos/webhooks), sem policy alguma por desenho.
- Ledger `supabase_migrations.schema_migrations`: 1231 aplicadas, **0 pendentes**.

## 6. Conclusão

Não existe função de backend, tela, componente de negócio ou branch com trabalho inédito fora de `main`
que não esteja endereçado por uma PR aberta ou por este repositório de documentos. O que ainda não está
em produção está **bloqueado por gate** (DDL/migration da regra 8), não perdido.
