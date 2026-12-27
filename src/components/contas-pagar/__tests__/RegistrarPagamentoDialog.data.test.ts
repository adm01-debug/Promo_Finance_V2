import { describe, expect, it } from 'vitest';
import { subDays, format } from 'date-fns';
import { todayISOLocal } from '@/lib/formatters';
import { pagamentoSchema } from '../RegistrarPagamentoDialog.helpers';

const ontem = format(subDays(new Date(`${todayISOLocal()}T12:00:00`), 1), 'yyyy-MM-dd');
const erro = (v: object) =>
  pagamentoSchema.safeParse({ valor_pago: 10, data_pagamento: ontem, ...v }).error?.issues[0]
    ?.message;

describe('pagamentoSchema: data anterior a hoje', () => {
  it('pede o motivo', () => {
    expect(erro({})).toBe('Diga por que a data é anterior a hoje.');
    expect(erro({ observacoes: '    ' })).toBe('Diga por que a data é anterior a hoje.');
    expect(erro({ observacoes: 'Saiu ontem no banco' })).toBeUndefined();
  });

  it('com a data de hoje, o motivo é livre', () => {
    expect(erro({ data_pagamento: todayISOLocal() })).toBeUndefined();
  });
});
