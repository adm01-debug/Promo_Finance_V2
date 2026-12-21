-- =============================================================================
-- Quadros do Financeiro no motor promo-tarefas (plano 100 E075; plano 200 B5-01,
-- B5-07 e B5-10). Só dados de configuração: nenhuma tabela, GRANT ou policy nova
-- (vêm de 20261222200000_promo_tarefas.sql, cópia sem divergência do kit 0.17.1).
--
-- Reaplicável: quadro pelo (sistema, slug) único, coluna pelo (quadro, nome) e
-- motivo pelo índice único do kit. Reaplicar não duplica nada e não desfaz o que
-- a TI ajustar depois (nome, limite, ativo): só cria o que falta.
--
-- Time: os três quadros são do mesmo time (TAREFAS-KANBAN-CALENDARIO.md §1, linha
-- "Financeiro: três quadros"). `time_id` é o id do departamento no DP V3, porque
-- é ele que os eventos colaborador.* gravam em acesso_usuario.departamento_id
-- (contratos do kit: ids.dp_departamento_id) e é por ele que a RLS mostra o quadro
-- (tarefas_pode_ver_quadro). DP V3, public.departamentos, nome = 'Financeiro'
-- (SELECT de 13/12/2026): 575892c4-6f82-49a7-a725-82614d9737ea.
--
-- Colunas e status, do plano 200 (status do motor: backlog, todo, doing,
-- waiting, done, cancelled; "aguardando" = waiting, "a_fazer" = todo):
--   Contas a Pagar  (B5-01): Futuras / aguardando gatilho (backlog) -> Pedidos de
--     pagamento (backlog) -> Aguardando aprovação (waiting) -> Pagar (doing) ->
--     Bloqueado: motivo (waiting) -> Pago (done) -> Cancelado (cancelled)
--   Contas a Receber (B5-07): Analisar crédito (todo) -> Cobrar sinal (todo) ->
--     Aguardando pagamento (waiting) -> Inadimplente (waiting) -> Recebido (done)
--     -> Cancelado (cancelled)
--   Faturamento (B5-10): Faturar (todo) -> Pendência de validação (waiting) ->
--     Emitindo NF (doing) -> NF emitida (done) -> Cancelada (cancelled)
--
-- Motivos de cancelamento (lista fechada, A-04): Contas a Pagar usa a lista da
-- recusa de pagamento da DD-43 (MANUAL-ECOSSISTEMA-PROMO-BRINDES.md:3737:
-- "risco de duplicidade, informação inconsistente, já pago, outro"). Contas a
-- Receber e Faturamento não têm lista no plano: ficam com a lista padrão do kit
-- até o dono dar os nomes.
--
-- Regras (pagamento.solicitado, triagem.ok, pedido.completo, aviso.financeiro.boleto)
-- NÃO entram aqui: o responsável por papel (A-08) e a alçada por valor (A-27) ainda
-- não existem no kit, e a tarefas-inbox do Finance não está publicada.
-- =============================================================================

insert into public.tarefa_quadros (sistema, time_id, nome, tipo, slug, posicao)
values
  ('finance', '575892c4-6f82-49a7-a725-82614d9737ea', 'Contas a Pagar',   'time', 'contas-a-pagar',   0),
  ('finance', '575892c4-6f82-49a7-a725-82614d9737ea', 'Contas a Receber', 'time', 'contas-a-receber', 1),
  ('finance', '575892c4-6f82-49a7-a725-82614d9737ea', 'Faturamento',      'time', 'faturamento',      2)
on conflict (sistema, slug) where slug is not null do nothing;

insert into public.tarefa_colunas (quadro_id, nome, status, posicao)
select q.id, c.nome, c.status, c.posicao
  from (values
    ('contas-a-pagar',   'Futuras / aguardando gatilho', 'backlog',   0),
    ('contas-a-pagar',   'Pedidos de pagamento',         'backlog',   1),
    ('contas-a-pagar',   'Aguardando aprovação',         'waiting',   2),
    ('contas-a-pagar',   'Pagar',                        'doing',     3),
    ('contas-a-pagar',   'Bloqueado: motivo',            'waiting',   4),
    ('contas-a-pagar',   'Pago',                         'done',      5),
    ('contas-a-pagar',   'Cancelado',                    'cancelled', 6),
    ('contas-a-receber', 'Analisar crédito',             'todo',      0),
    ('contas-a-receber', 'Cobrar sinal',                 'todo',      1),
    ('contas-a-receber', 'Aguardando pagamento',         'waiting',   2),
    ('contas-a-receber', 'Inadimplente',                 'waiting',   3),
    ('contas-a-receber', 'Recebido',                     'done',      4),
    ('contas-a-receber', 'Cancelado',                    'cancelled', 5),
    ('faturamento',      'Faturar',                      'todo',      0),
    ('faturamento',      'Pendência de validação',       'waiting',   1),
    ('faturamento',      'Emitindo NF',                  'doing',     2),
    ('faturamento',      'NF emitida',                   'done',      3),
    ('faturamento',      'Cancelada',                    'cancelled', 4)
  ) as c(slug, nome, status, posicao)
  join public.tarefa_quadros q on q.sistema = 'finance' and q.slug = c.slug
 where not exists (select 1 from public.tarefa_colunas x
                    where x.quadro_id = q.id and lower(btrim(x.nome)) = lower(btrim(c.nome)));

insert into public.tarefa_motivos_cancelamento (quadro_id, motivo, posicao)
select q.id, m.motivo, m.posicao
  from (values
    ('Risco de duplicidade',     0),
    ('Informação inconsistente', 1),
    ('Já pago',                  2),
    ('Outro',                    3)
  ) as m(motivo, posicao)
  join public.tarefa_quadros q on q.sistema = 'finance' and q.slug = 'contas-a-pagar'
on conflict do nothing;
