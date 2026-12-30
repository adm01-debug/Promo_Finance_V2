--- Desfaz 20261231100000_liga_regra_r13_titulos_a_receber.sql
update public.regras_tarefa
   set ativa = false, atualizado_em = now()
 where chave_regra = 'R-13'
   and sistema = 'finance';
