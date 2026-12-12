import { assertEquals, assertThrows } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import { montarTaskRow } from './create-task.ts';

Deno.test('create_task monta a linha com activity_id e deal_id inteiros', () => {
  assertEquals(montarTaskRow({ subject: 'Task via fluxo', activity_id: 9001, deal_id: 4321 }), {
    activity_type: 'task',
    subject: 'Task via fluxo',
    order_id: null,
    activity_id: 9001,
    deal_id: 4321,
  });
});

Deno.test('create_task aceita numeros em texto e cai no titulo quando nao ha subject', () => {
  assertEquals(
    montarTaskRow({
      title: 'Reprocessar',
      activity_id: '9001',
      deal_id: '4321',
      order_id: 'ord-1',
    }),
    {
      activity_type: 'task',
      subject: 'Reprocessar',
      order_id: 'ord-1',
      activity_id: 9001,
      deal_id: 4321,
    }
  );
});

Deno.test('create_task recusa deal_id ausente em vez de mandar undefined ao banco', () => {
  assertThrows(
    () => montarTaskRow({ subject: 'x', activity_id: 9001 }),
    Error,
    'deal_id inteiro e obrigatorio'
  );
  assertThrows(() => montarTaskRow({ subject: 'x', activity_id: 9001, deal_id: null }), Error);
  assertThrows(() => montarTaskRow({ subject: 'x', activity_id: 9001, deal_id: 'abc' }), Error);
});

Deno.test('create_task recusa activity_id ausente (coluna NOT NULL)', () => {
  assertThrows(
    () => montarTaskRow({ subject: 'x', deal_id: 4321 }),
    Error,
    'activity_id inteiro e obrigatorio'
  );
});
