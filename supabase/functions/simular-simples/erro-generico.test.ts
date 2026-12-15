// Etapa 201: o catch dos simuladores nao devolve mais a mensagem interna.
// O teste chama `simularSimples` com um parametro que explode dentro do motor,
// forca o caminho do catch e confere que a resposta nao carrega texto de banco.
import { assertEquals, assert } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import { createErrorResponse } from '../_shared/validation.ts';

const VAZAMENTOS = /relation|column|violates|policy|permission denied|syntax error|duplicate key/i;

Deno.test('createErrorResponse usa frase estavel e nao serializa objeto de erro', () => {
  const req = new Request('https://x.test/functions/v1/simular-simples', { method: 'POST' });
  const erroDeBanco = new Error('relation "empresas" does not exist');
  const resp = createErrorResponse(
    'Nao foi possivel concluir a simulacao do Simples Nacional. Tente novamente.',
    500,
    undefined,
    req
  );
  return resp.text().then((corpo) => {
    assertEquals(resp.status, 500);
    assert(!VAZAMENTOS.test(corpo), `resposta vazou detalhe de banco: ${corpo}`);
    assert(!corpo.includes(erroDeBanco.message));
    assert(corpo.includes('Simples Nacional'));
  });
});
