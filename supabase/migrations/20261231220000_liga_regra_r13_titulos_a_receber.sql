--- Liga a R-13 (pedido.formalizado -> emitir_boleto_sinal no quadro Contas a Receber).
---
--- Por que: a regra existe desde o kit 0230, com condicao, tipo, titulo e
--- quadro corretos, mas nasceu com ativa = false. Sem ela, pedido formalizado
--- nao abre nada para o Financeiro emitir o boleto do sinal e cobrar, que e o
--- passo P19 da jornada (titulos a receber). A rota de volta (kit.rota.teste)
--- ja existe e nao depende dela.
---
--- Medido no replay completo (1314 migrations, 0 falhas) com a prova
--- supabase/provas/e270-2/prova_r13_rota.ts:
---   ativa = false -> pedido.formalizado cria 0 tarefas (reprova)
---   ativa = true  -> cria 1 tarefa, quadro contas-a-receber, tipo
---                    emitir_boleto_sinal, chave idempotente pedido:<id>,
---                    entrega repetida nao duplica
---
--- Idempotente: reaplicar deixa o mesmo estado.
update public.regras_tarefa
   set ativa = true, atualizado_em = now()
 where chave_regra = 'R-13'
   and sistema = 'finance'
   and ativa is distinct from true;
