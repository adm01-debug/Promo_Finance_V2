# Ensaio da correcao da #1494 (laudo do Comex)

Commit base: origin/main 0615a52e6 + migration 20261229204500 corrigida.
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

4. **Volta fora de migrations**: `supabase/volta/20261229204500_....volta.sql`.
   Aplicar -> voltar (tabela=f, coluna=f, funcao=f, gatilho=f) -> reaplicar (tudo=t)
   -> ensaio A de novo, 0 erros.

## Idempotencia
Migration aplicada 2x seguidas: rc=0 nas duas.
