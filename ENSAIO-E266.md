# Ensaio E266 — chave do Singu sem titular não derruba a sincronização

Banco: descartável com a **estrutura real** do sistema, subido por
`_docs/ECOSSISTEMA-COORDENACAO/PROTECOES/copia-de-ensaio/banco-de-ensaio.sh Promo_Finance_V2`.
Conferência do copiador: `funcoes iguais por md5: 520 de 520` e
`donos como na producao: {'pg_database_owner': 1, 'postgres': 914}`.

## Causa

`public.fornecedor_chaves_pix.titular_documento` é `NOT NULL` e tem CHECK de formato
(`^[0-9]{11}$|^[0-9A-Z]{12}[0-9]{2}$`). Quando o Singu entrega a chave validada **sem
titular**, o `INSERT` dentro de `private.aplica_chave_pix_singu` estoura `23502` e
**o lote inteiro aborta** — inclusive a revogação das chaves bloqueadas do mesmo
fornecedor, que vem antes no mesmo comando.

## Casos

| # | Cenário | Antes da migration | Depois |
|---|---|---|---|
| A | Chave do Singu sem `titular_documento` | `ERROR: null value in column "titular_documento" ... violates not-null constraint` | `WARNING` nomeando chave e fornecedor, `retorno 0`, nada gravado, transação segue |
| B | Chave do Singu com titular válido | já gravava | `retorno 1`, linha `12345678900/validada/12345678900` |
| C | Chave local `validada` + Singu bloqueia a mesma chave | revogava | `validada` → `revogada`, motivo `Bloqueada no Singu: fraude` |
| D | Volta (`supabase/volta/...volta.sql`) | — | `titular_documento_valido` removida, `aplica_chave_pix_singu` de volta à definição de produção |
| E | Reaplicação após a volta | — | versão corrigida de volta em produção de ensaio |

## Escopo do efeito hoje

Não atinge ninguém em produção: `private.singu_chaves_pix` tem **0 linha**
(conferido por leitura em 29/12/2026). O defeito é latente — quebraria na primeira
chave real sem titular.

## Volta

`supabase/volta/20261229230000_e266_chave_sem_titular_nao_derruba_sincronizacao.volta.sql`.
Não cria, não apaga e não altera nenhuma tabela ou linha.
