import { assertEquals } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import { chaveIdempotencia, montarTaskRow } from './create-task.ts';

Deno.test('create_task monta tarefa nativa com a chave de idempotencia da entrega', () => {
  assertEquals(montarTaskRow({ subject: 'Task via fluxo', deal_id: 4321 }, 'exec-1'), {
    sistema: 'finance',
    tipo: 'n8n_task',
    titulo: 'Task via fluxo',
    descricao: 'Negocio Bitrix (deal_id): 4321',
    time_id: 'finance',
    status: 'todo',
    prioridade: 'medium',
    etiquetas: ['n8n'],
    origem_evento: 'n8n.callback',
    conclusao: 'manual',
    chave_idempotencia: 'n8n-callback:exec-1',
  });
});

Deno.test('create_task aceita title, prioridade e order_id e cai no titulo padrao', () => {
  assertEquals(
    montarTaskRow(
      {
        title: 'Reprocessar',
        priority: 'urgent',
        order_id: 'PED-1001',
        description: 'Cliente pediu retorno',
        deal_id: '4321',
      },
      'exec-2'
    ),
    {
      sistema: 'finance',
      tipo: 'n8n_task',
      titulo: 'Reprocessar',
      descricao: 'Cliente pediu retorno\nPedido: PED-1001\nNegocio Bitrix (deal_id): 4321',
      time_id: 'finance',
      status: 'todo',
      prioridade: 'urgent',
      etiquetas: ['n8n'],
      origem_evento: 'n8n.callback',
      conclusao: 'manual',
      chave_idempotencia: 'n8n-callback:exec-2',
    }
  );
  assertEquals(montarTaskRow({}, 'exec-3').titulo, 'Tarefa via n8n');
  assertEquals(montarTaskRow({ priority: 'invalida' }, 'exec-4').prioridade, 'medium');
});

Deno.test(
  'create_task sem deal_id ou com deal_id invalido nao quebra e nao inventa vinculo',
  () => {
    assertEquals(montarTaskRow({ subject: 'x' }, 'exec-5').descricao, null);
    assertEquals(montarTaskRow({ subject: 'x', deal_id: 'abc' }, 'exec-6').descricao, null);
    assertEquals(montarTaskRow({ subject: 'x', deal_id: 0 }, 'exec-7').descricao, null);
  }
);

Deno.test('chave de idempotencia e estavel por externalId', () => {
  assertEquals(chaveIdempotencia('abc'), chaveIdempotencia('abc'));
  assertEquals(chaveIdempotencia('abc') === chaveIdempotencia('def'), false);
});
