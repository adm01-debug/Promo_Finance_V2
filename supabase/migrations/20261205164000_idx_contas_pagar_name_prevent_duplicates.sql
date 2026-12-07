-- Cria idx_contas_pagar_name_prevent_duplicates: a trava anti-duplicata de conta
-- a pagar SEM fornecedor cadastrado (etapa 145, ACH-INT-03).
--
-- A declaração original está em
-- 20260508195923_a4a04123-2b62-4b91-bcb8-2ac636ee6ef1.sql:12-19, dentro de um
-- DO/IF EXISTS. Medição de 05/12/2026 contra produção: a coluna fornecedor_nome
-- existe (0 de 20 linhas preenchidas) e o índice NÃO existe. A condição do IF era
-- verdadeira, então o CREATE UNIQUE INDEX falhou silenciosamente e a migration
-- registrou sucesso. Mesmo vazamento da etapa 144.
--
-- O único UNIQUE anti-duplicata vivo em contas_pagar é
-- idx_contas_pagar_prevent_duplicates, com predicado fornecedor_id IS NOT NULL.
-- Este é o COMPLEMENTO: predicados mutuamente exclusivos por fornecedor_id.
--
-- A chave corrige dois defeitos da declaração original:
--  (a) empresa_id como primeira coluna — sem isso, a obrigação legítima de um
--      segundo CNPJ com o mesmo fornecedor/valor/vencimento/documento seria
--      recusada com 23505;
--  (b) NULLS NOT DISTINCT — contas_pagar.empresa_id aceita NULL e sem a cláusula
--      duas linhas com empresa_id NULL passariam pelo índice.
--
-- Medição antes do DDL: 0 duplicatas na chave abaixo, logo nada é cancelado aqui.
-- Se um dia houver, a limpeza é UPDATE ... status='cancelado' (nunca DELETE em
-- tabela financeira) e o predicado já exclui cancelado.
--
-- `CREATE INDEX` simples, sem CONCURRENTLY (AGENTS.md §4). IF NOT EXISTS,
-- logo idempotente.

CREATE UNIQUE INDEX IF NOT EXISTS idx_contas_pagar_name_prevent_duplicates
  ON public.contas_pagar USING btree (
    empresa_id, fornecedor_nome, valor, data_vencimento, numero_documento
  ) NULLS NOT DISTINCT
  WHERE (status <> 'cancelado' AND fornecedor_id IS NULL AND numero_documento IS NOT NULL);
