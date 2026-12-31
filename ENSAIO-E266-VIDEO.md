# ENSAIO — E266 (ressalva do Comex na #1497): chave sem video nao derruba o lote

Data: 2026-12-30
Banco de ensaio: `e266video` (porta 32929), subido com
`PROTECOES/copia-de-ensaio/banco-de-ensaio.sh Promo_Finance_V2 e266video 3` —
estrutura real da producao, sem dado. Conferencia: **525 de 525 funcoes com md5 igual**.

## O defeito

A guarda de `20261229230000` (a #1497) so testa `private.titular_documento_valido`.
O CHECK `fornecedor_chaves_pix_validacao_completa` exige, para `status='validada'`,
**video + validada_por + validada_em**. Logo, chave com titular valido e **sem video**
passa pela guarda e estoura **23514** — o lote inteiro aborta, e nem a revogacao das
chaves antigas do fornecedor fica gravada. Foi exatamente a ressalva do Comex.

## Antes da correcao (estado da main)

| Caso | Situacao da chave no Singu | retorno | chaves vinculadas | erro |
|---|---|---|---|---|
| A | titular + video | 1 | 1 | sem erro |
| ** B ** | **titular, sem video (`''`)** | **NULL** | **0** | **23514 — lote abortado** |
| ** B2 ** | **titular, video NULL** | **NULL** | **0** | **23514 — lote abortado** |
| C | sem titular | 0 | 0 | sem erro (a #1497) |
| **E** | lote com chave antiga vinculada + chave nova sem video | NULL | 0 | **23514, e a revogacao da antiga (1) foi DESFEITA** |

## Depois da correcao

| Caso | Situacao da chave no Singu | retorno | chaves vinculadas | erro |
|---|---|---|---|---|
| A | titular + video | 1 | 1 | sem erro (nao regrediu) |
| B | titular, sem video | 0 | 0 | sem erro + WARNING nomeando chave e fornecedor |
| B2 | titular, video NULL | 0 | 0 | sem erro + WARNING |
| C | sem titular | 0 | 0 | sem erro + WARNING (a #1497 continua) |
| **E** | **antiga vinculada + nova sem video** | **0** | **0** | **sem erro; revogadas=1 — a revogacao da antiga PERMANECE** |
| F1 | lote so com chave sem video | 0 | 0 | sem erro |
| F2 | lote so com chave sem titular e sem video | 0 | 0 | sem erro |

O caso **E** e o que prova o requisito da regra: falha de aviso nunca derruba o fato.
A chave incompleta fica de fora do vinculo e o resto do lote (inclusive a revogacao)
segue gravado.

## Volta

`supabase/volta/20261230030000_e266_chave_sem_video_nao_derruba_sincronizacao.volta.sql`

| Passo | Resultado |
|---|---|
| 1a volta | `rc=0`, `private.chave_pix_singu_vinculavel` removida (0 restos) |
| volta repetida | recusa limpo: `aplica_chave_pix_singu nao esta com a guarda de 20261230030000 - nada a desfazer` |
| reaplicacao | `rc=0`; casos B/F1 voltam a nao derrubar o lote |
| volta final | `rc=0`, 0 restos |

Definicao de `private.aplica_chave_pix_singu` depois da volta:
`md5 = 570b7a4768d45f988d9d0c5af27f286a` — **identica** ao estado anterior a correcao.

## Desenho da correcao

Nova funcao `private.chave_pix_singu_vinculavel(titular, video, validada_por, validada_em)`
que **espelha o CHECK** (titular valido + video nao vazio + validada_por + validada_em).
A guarda de `aplica_chave_pix_singu` passa a chama-la. A troca e feita por `replace` sobre
`pg_get_functiondef` com duas travas: aborta se a funcao nao existir e aborta se o texto
esperado nao estiver la — nunca sobrescreve cegamente.

## Como aplicar

```bash
psql "$URL_ADMIN" -v ON_ERROR_STOP=1 -f \
  supabase/migrations/20261230030000_e266_chave_sem_video_nao_derruba_sincronizacao.sql
```

Aplicar **depois** de `20261229230000` (a #1497), que ja esta na main.