--- Conserta avaliar_regras_duplicidade_pagar: campos_validacao e text[], nao jsonb.
---
--- Causa: a funcao foi escrita supondo que configuracoes_duplicidade.campos_validacao
--- era jsonb ("no ambiente real" / migration 20260518173107), mas a coluna e
--- text[] em todo o replay (1315 migrations). Resultado: jsonb_typeof(text[])
--- nao existe e TODO insert/update em contas_pagar do legado aborta com
--- "function jsonb_typeof(text[]) does not exist" -- o financeiro nao grava
--- conta a pagar nenhuma quando a empresa tem configuracao de duplicidade.
---
--- Detectado pela prova de execucao real supabase/tests/sql/
--- e266_bloqueio_vale_pela_chave.test.sql, que insere conta a pagar de verdade.
---
--- Corrige sem inventar tipo: le a coluna como text[] direto, que e o tipo
--- que a coluna tem no replay e na producao (mesmo schema das migrations).
--- Idempotente; aborta se a funcao nao estiver onde se espera.
do $fn$
declare
  v_def text;
  v_novo text;
begin
  select pg_get_functiondef(p.oid) into v_def
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public'
     and p.proname = 'avaliar_regras_duplicidade_pagar';

  if v_def is null then
    raise exception 'avaliar_regras_duplicidade_pagar nao encontrada';
  end if;
  if position('jsonb_typeof(c.campos_validacao)' in v_def) = 0 then
    raise notice 'duplicidade: nada a fazer (funcao ja corrigida)';
    return;
  end if;

  v_novo := replace(v_def,
    'CASE WHEN jsonb_typeof(c.campos_validacao) = ''array''',
    'CASE WHEN cardinality(c.campos_validacao) > 0');
  v_novo := replace(v_novo,
    'THEN ARRAY(SELECT jsonb_array_elements_text(c.campos_validacao))',
    'THEN c.campos_validacao');
  if position('jsonb_typeof(c.campos_validacao)' in v_novo) > 0 then
    raise exception 'duplicidade: substituicao nao aplicou (ancora mudou)';
  end if;
  execute v_novo;
end
$fn$;
