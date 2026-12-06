-- Etapa 034 de docs/qa/04-PLANO.md -- achado ACH-DB-10.
--
-- O Postgres nao cria indice do lado filho de uma foreign key. Sem indice,
-- cada DELETE/UPDATE no pai varre a tabela filha inteira, e a checagem da FK
-- vira Seq Scan -- com tabela grande isso trava a exclusao de um cliente ou de
-- um usuario.
--
-- A medicao da etapa 034 listou cinco colunas. Cinco das que estavam na lista
-- original ja tinham recebido indice em migrations posteriores; restam estas
-- duas, conferidas contra producao cruzando pg_constraint (contype='f') com
-- pg_index pela PRIMEIRA coluna do indice:
--
--   analises_credito.cliente_id   -> clientes   (analises_credito_cliente_id_fkey)
--   pedidos_compra.aprovado_por   -> auth.users (pedidos_compra_aprovado_por_fkey)
--
-- Sem CONCURRENTLY: o gateway do Supabase recusa. As duas tabelas sao pequenas
-- hoje, o lock e desprezivel.
--
-- Idempotente: IF NOT EXISTS, para o caso de a coluna ja ter indice parcial
-- criado a mao em algum ambiente.

CREATE INDEX IF NOT EXISTS idx_analises_credito_cliente_id
  ON public.analises_credito (cliente_id);

CREATE INDEX IF NOT EXISTS idx_pedidos_compra_aprovado_por
  ON public.pedidos_compra (aprovado_por);

COMMENT ON INDEX public.idx_analises_credito_cliente_id IS
  'FK analises_credito.cliente_id -> clientes: sem indice o DELETE/UPDATE no pai varria a filha (etapa 034, ACH-DB-10).';
COMMENT ON INDEX public.idx_pedidos_compra_aprovado_por IS
  'FK pedidos_compra.aprovado_por -> auth.users: sem indice o DELETE/UPDATE no pai varria a filha (etapa 034, ACH-DB-10).';
