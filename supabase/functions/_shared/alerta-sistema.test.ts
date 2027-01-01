import { assertEquals } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import { fakeSupabase } from './testing/contract-harness.ts';
import { registrarAlertaPorEmail } from './alerta-sistema.ts';

const alerta = { tipo: 'ruptura', titulo: 'Caixa' };

Deno.test('alerta do sistema: um por destinatário com conta, sempre com dono', async () => {
  const banco = fakeSupabase({
    tabelas: {
      profiles: [
        { id: 'u-1', email: 'ana@teste.invalid' },
        { id: 'u-2', email: 'bia@teste.invalid' },
      ],
    },
  });
  // deno-lint-ignore no-explicit-any
  const erro = await registrarAlertaPorEmail(banco.client as any, ['ANA@teste.invalid'], alerta);
  assertEquals(erro, null);
  assertEquals(
    banco.tabelas.alertas.map((a) => a.user_id),
    ['u-1']
  );
});

Deno.test('alerta do sistema: destinatário sem conta não gera linha órfã', async () => {
  const banco = fakeSupabase({ tabelas: { profiles: [] } });
  // deno-lint-ignore no-explicit-any
  await registrarAlertaPorEmail(banco.client as any, ['cliente@fora.invalid'], alerta);
  assertEquals(banco.tabelas.alertas ?? [], []);
});
