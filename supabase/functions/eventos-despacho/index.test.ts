// Testes do despachante da outbox. O que importa aqui é a porta de leitura de
// segredo: `evento_destinos.segredo_env` vem do banco, e um nome fora do prefixo
// do kit daria à rota o poder de ler qualquer variável da edge.
import { assertEquals } from 'jsr:@std/assert@1';
import { segredoDoDestino } from './index.ts';

Deno.test('segredoDoDestino lê a variável do kit', () => {
  Deno.env.set('PROMO_EVENTOS_TAREFAS', 'segredo-do-destino');
  assertEquals(segredoDoDestino('PROMO_EVENTOS_TAREFAS'), 'segredo-do-destino');
});

Deno.test('segredoDoDestino recusa nome fora do prefixo PROMO_EVENTOS_', () => {
  Deno.env.set('SUPABASE_SERVICE_ROLE_KEY', 'nao-pode-sair-daqui');
  Deno.env.set('OUTRO_SEGREDO', 'nao-pode-sair-daqui');
  for (const nome of ['SUPABASE_SERVICE_ROLE_KEY', 'OUTRO_SEGREDO', 'promo_eventos_x', 'PROMO_EVENTOS', '']) {
    assertEquals(segredoDoDestino(nome), undefined, `deixou ler ${nome}`);
  }
});

Deno.test('segredoDoDestino devolve undefined quando a variável do kit não está no ambiente', () => {
  Deno.env.delete('PROMO_EVENTOS_AUSENTE');
  assertEquals(segredoDoDestino('PROMO_EVENTOS_AUSENTE'), undefined);
});
