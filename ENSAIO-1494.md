# Ensaio da correcao da #1494 (laudo do Comex)

Commit base: origin/main 0615a52e6 + migration 20261229235000 corrigida.
Banco: pg-descartavel `fin-e016` (127.0.0.1:32817), copia do schema real.

## O que o laudo pediu -> o que foi verificado

1. **Aviso nao pode derrubar o fato** (defeito grave: sem destino, o gatilho estourava
   `invalid input syntax for type uuid: "sem_destino_ativo"` e a NF nao gravava).
   Corrigido: `v_saiu` agora e `text`, convertido para uuid so quando casar com uuid.
   Ensaio A (nenhum destino ativo): UPDATE para `autorizada` -> rc=0, NF existe=1,
   `evento_publicacao_falha` com motivo `sem_destino`=1, marca nula, vinculo sem evento.

2. **Chave de repeticao por pedido**. Nova coluna `nota_fiscal_pedidos.evento_id`;
   chave unica ja era `nf.autorizada:<nf>:<pedido>` e a guarda deixou de olhar
   `notas_fiscais.nf_autorizada_evento_id`.
   Ensaio B (2 pedidos na mesma NF, com destino ativo): eventos=2, vinculos marcados=2,
   entregas=2. Repetir a transicao `autorizada -> cancelada -> autorizada`: 0 evento novo.

3. **RLS multiempresa**. Policy trocada para `public.empresa_acessivel(n.empresa_id)`.
   Ensaio C: membro ativo de 2 empresas sem papel global -> ve 2 NFs e 2 vinculos
   (antes: 0). Dono das empresas sem `user_empresas` -> 0 vinculos (nao vaza).
   `authenticated` = SELECT apenas; `anon` = negado.

4. **Volta fora de migrations**: `supabase/volta/20261229235000_....volta.sql`.
   Aplicar -> voltar (tabela=f, coluna=f, funcao=f, gatilho=f) -> reaplicar (tudo=t)
   -> ensaio A de novo, 0 erros.

## Idempotencia
Migration aplicada 2x seguidas: rc=0 nas duas.

---

## Correção do laudo do Comex (nivel 3)

Defeito apontado: o gatilho só escutava `notas_fiscais` (`after insert or update of status`), mas o vínculo com o pedido chega **depois** quando a NF já nasce `autorizada` (NF importada). Nesse caminho o `nf.autorizada` nunca saía.

Causa: a publicação morava dentro do gatilho da NF e dependia de já existir linha em `nota_fiscal_pedidos` no instante do INSERT/UPDATE de status.

Correção:
1. A publicação por vínculo virou `private.notas_fiscais_publica_nf_autorizada_do_vinculo(nota_fiscal_id, champions_pedido_id)` — só age se a NF está `autorizada` e o vínculo ainda não tem `evento_id`.
2. O gatilho da NF passa a chamar essa função por vínculo.
3. Novo gatilho `nota_fiscal_pedidos_publica_para_nf_autorizada` em `nota_fiscal_pedidos` (`after insert or update of champions_pedido_id, nota_fiscal_id`) publica para a NF já autorizada.

Ensaio no banco de estrutura real (`fin-nf`, 520/520 funções md5 iguais a produção), todos dentro de transação com rollback no fim:

| Caso | Antes | Depois |
|---|---|---|
| A. NF nasce `autorizada`, vínculo criado depois | 0 evento | **1 evento**, chave `nf.autorizada:<nf>:PED-9001`, vínculo e NF marcados |
| A'. UPDATE no vínculo depois (sem mudar pedido) | — | continua **1** evento |
| B. NF `rascunho` → vínculo → `autorizada` | 1 evento | 1 evento |
| C. Dois pedidos na mesma NF, ambos depois | — | 2 eventos, 2 vínculos marcados |
| D. `autorizada` → `cancelada` → `autorizada` | não duplicava | continua 1 evento |
| E. Sem destino ativo | NF grava, falha registrada | igual: NF `autorizada`, 1 linha em `evento_publicacao_falha` |

Volta: remove os 3 gatilhos/funções, a tabela e a coluna; 0 restos. Reaplicar a migration devolve tudo (`rc=0` nas 2 vezes, idempotente).

O aviso nunca derruba o fato: `eventos_publicar` devolve `sem_destino_ativo` e a NF grava; o erro fica registrado em `evento_publicacao_falha`.
