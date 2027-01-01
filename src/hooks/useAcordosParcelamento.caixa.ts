import { supabase } from '@/integrations/supabase/client';
import { supabaseDyn } from '@/lib/supabase-dynamic';
import { mustSucceed } from '@/lib/supabase-write';
import { valueToCents, centsToValue } from '@/lib/currency';

/**
 * Divide `totalCents` proporcionalmente ao saldo de cada conta. Cada cota é
 * arredondada para baixo e limitada ao saldo, para a soma nunca passar do que
 * foi pago; o resíduo completa quem ainda tem saldo. O que sobrar além de todo
 * o saldo é juro do acordo e fica na última conta — descartá-lo faria o caixa
 * registrar menos do que entrou.
 */
export function ratearPeloSaldo(saldosCents: number[], totalCents: number): number[] {
  const somaSaldos = saldosCents.reduce((s, v) => s + v, 0);
  const cotas = saldosCents.map((saldo) =>
    somaSaldos > 0 ? Math.min(Math.floor((totalCents * saldo) / somaSaldos), saldo) : 0
  );
  let falta = totalCents - cotas.reduce((s, v) => s + v, 0);
  for (let i = 0; i < cotas.length && falta > 0; i++) {
    const extra = Math.min(saldosCents[i] - cotas[i], falta);
    cotas[i] += extra;
    falta -= extra;
  }
  if (falta > 0) cotas[cotas.length - 1] += falta;
  return cotas;
}

/**
 * Lança a parcela paga no caixa, rateada entre as contas do acordo, pela mesma
 * rotina das outras baixas: o banco deriva `valor_recebido` das movimentações.
 *
 * Pode ser repetida: a referência da parcela identifica o que já foi lançado
 * numa tentativa que parou no meio, e só o restante é distribuído.
 */
export async function lancarParcelaNoCaixa(params: {
  parcelaId: string;
  contasIds: string[];
  valorPago: number;
  data: string;
  observacoes: string;
}): Promise<void> {
  const refOrigem = `acordo:parcela:${params.parcelaId}`;

  const lancadas = await mustSucceed(
    supabase
      .from('movimentacoes')
      .select('conta_receber_id, valor')
      .eq('ref_origem', refOrigem)
      .is('deleted_at', null),
    'conferir o que já foi lançado desta parcela'
  );
  const restanteCents =
    valueToCents(params.valorPago) - lancadas.reduce((s, m) => s + valueToCents(m.valor), 0);
  if (restanteCents === 0 && lancadas.length > 0) return;

  const contas = await mustSucceed(
    supabase
      .from('contas_receber')
      .select('id, valor, valor_recebido, status')
      .in('id', params.contasIds),
    'ler as contas vinculadas ao acordo'
  );
  // Conta que não volta do select (exclusão ou RLS) tem saldo desconhecido:
  // ratear só entre as presentes jogaria nelas o dinheiro das outras.
  if (contas.length !== params.contasIds.length) {
    throw new Error('Uma ou mais contas vinculadas ao acordo não foram encontradas.');
  }

  const jaLancadas = new Set(lancadas.map((m) => m.conta_receber_id));
  const elegiveis = contas.filter((c) => c.status === 'em_acordo' && !jaLancadas.has(c.id));
  if (restanteCents <= 0 || elegiveis.length === 0) {
    throw new Error('Nenhuma conta do acordo pode receber o valor desta parcela.');
  }

  const cotas = ratearPeloSaldo(
    elegiveis.map((c) => Math.max(valueToCents(c.valor) - valueToCents(c.valor_recebido ?? 0), 0)),
    restanteCents
  );

  // Uma por vez: se uma falhar, as seguintes não são lançadas e a repetição
  // redistribui exatamente o que faltou.
  for (const [i, conta] of elegiveis.entries()) {
    if (cotas[i] === 0) continue;
    const { error } = await supabaseDyn.rpc('registrar_recebimento_titulo', {
      p_conta_receber_id: conta.id,
      p_valor: centsToValue(cotas[i]),
      p_data: params.data,
      p_observacoes: params.observacoes,
      p_ref_origem: refOrigem,
    });
    if (error) throw new Error(error.message);
  }
}
