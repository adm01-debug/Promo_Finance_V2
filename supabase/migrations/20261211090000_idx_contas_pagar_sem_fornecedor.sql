-- Etapa 145 (ACH-INT-03) -- trava anti-duplicata de conta a pagar SEM
-- fornecedor cadastrado.
--
-- O estado real: 20260508195923 a4a04123 declarou
-- `idx_contas_pagar_name_prevent_duplicates` DENTRO de um `DO $$ IF EXISTS
-- (coluna fornecedor_nome) $$` e a migration registrou sucesso sem o indice
-- existir (medido em producao 2026-12-01: nenhum objeto com esse nome em
-- pg_indexes). O unico UNIQUE anti-duplicata vivo em contas_pagar e
-- `idx_contas_pagar_prevent_duplicates`, cujo predicado exige
-- `fornecedor_id IS NOT NULL` -- o complemento exato do caso que falta. Uma
-- conta a pagar de fornecedor identificado so por nome entrava duas vezes.
--
-- A declaracao original tambem estava errada para este sistema: sem
-- `empresa_id` na chave, duas empresas com o mesmo nome de fornecedor, valor,
-- vencimento e documento colidiriam (AGENTS secao 4). A chave daqui em diante
-- comeca por empresa_id, e a limpeza particiona por ele.
--
-- Complementar, nunca substituto: o predicado `fornecedor_id IS NULL` e o
-- predicado `fornecedor_id IS NOT NULL` do indice existente sao mutuamente
-- exclusivos, entao os dois convivem sem recusar escrita legitima.
--
-- NULLS NOT DISTINCT: `empresa_id` aceita NULL (a coluna foi criada sem NOT
-- NULL) e UNIQUE trata NULL como distinto; sem a clausula, duas contas
-- identicas escritas por service_role/SQL administrativo, sem empresa, passariam
-- pelo indice. `empresa_id` e a unica coluna da chave que aceita NULL: valor e
-- data_vencimento sao NOT NULL, e fornecedor_id/numero_documento ja sao
-- excluidos pelo predicado. PG >= 15 (producao roda 17.6).
--
-- Nenhum DELETE: se aparecer duplicata, a copia mais nova e cancelada (o
-- predicado ja exclui 'cancelado'), mesmo metodo do arquivo de referencia
-- 20261117232000. Sem CONCURRENTLY, pelo gateway transacional (AGENTS secao 4).
-- Idempotente: DROP INDEX IF EXISTS antes do CREATE.

DROP INDEX IF EXISTS public.idx_contas_pagar_name_prevent_duplicates;

CREATE UNIQUE INDEX IF NOT EXISTS idx_contas_pagar_name_prevent_duplicates
  ON public.contas_pagar (empresa_id, fornecedor_nome, valor, data_vencimento, numero_documento)
  NULLS NOT DISTINCT
  WHERE (status::text <> 'cancelado'::text AND fornecedor_id IS NULL AND numero_documento IS NOT NULL);

COMMENT ON INDEX public.idx_contas_pagar_name_prevent_duplicates IS
  'Etapa 145: recusa duplicata de conta a pagar cujo fornecedor so existe por '
  'nome (fornecedor_id NULL). Complementar a idx_contas_pagar_prevent_duplicates '
  '(mesmo par, fornecedor_id NOT NULL). empresa_id na chave = nao colide entre '
  'empresas. NULLS NOT DISTINCT = empresa_id NULL nao escapa do indice.';
