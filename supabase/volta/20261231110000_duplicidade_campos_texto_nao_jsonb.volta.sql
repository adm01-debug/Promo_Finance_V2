--- Desfaz 20261231110000_duplicidade_campos_texto_nao_jsonb.sql
--- Volta ao texto anterior (jsonb_typeof), que aborta inserts de contas_pagar;
--- so use se souber que o ambiente realmente tem a coluna como jsonb.
do $fn$
declare
  v_def text;
  v_novo text;
begin
  select pg_get_functiondef(p.oid) into v_def
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and p.proname = 'avaliar_regras_duplicidade_pagar';
  if v_def is null or position('jsonb_typeof(c.campos_validacao)' in v_def) > 0 then
    return;
  end if;
  v_novo := replace(v_def,
    'CASE WHEN cardinality(c.campos_validacao) > 0',
    'CASE WHEN jsonb_typeof(c.campos_validacao) = ''array''');
  v_novo := replace(v_novo,
    'THEN c.campos_validacao',
    'THEN ARRAY(SELECT jsonb_array_elements_text(c.campos_validacao))');
  execute v_novo;
end
$fn$;
