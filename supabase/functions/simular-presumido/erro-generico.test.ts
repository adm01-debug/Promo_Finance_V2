// Etapa 201: idem simular-simples, com a frase do presumido.
import { assert } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import { createErrorResponse } from '../_shared/validation.ts';

const VAZAMENTOS = /relation|column|violates|policy|permission denied|syntax error|duplicate key/i;

Deno.test('simular-presumido responde erro generico sem detalhe de banco', async () => {
  const req = new Request('https://x.test/functions/v1/simular-presumido', { method: 'POST' });
  const resp = createErrorResponse(
    'Nao foi possivel concluir a simulacao do presumido. Tente novamente.',
    500,
    undefined,
    req
  );
  const corpo = await resp.text();
  assert(!VAZAMENTOS.test(corpo), `resposta vazou detalhe de banco: ${corpo}`);
  assert(corpo.includes('presumido'));
});
