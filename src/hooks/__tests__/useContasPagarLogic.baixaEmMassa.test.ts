import { describe, it, expect } from 'vitest';
import {
  separarBaixaEmMassa,
  montarAprovacaoStatusMap,
  type RequerAprovacao,
} from '@/hooks/useContasPagarLogic.calculos';
import { exigeAprovacao } from '@/lib/alcadaPagamento';

/**
 * Regressão: "Marcar como pago" em massa gravava status 'pago' em todos os
 * títulos selecionados, ignorando a alçada que o RegistrarPagamentoDialog
 * exige (aprovacaoBloqueada). O lote agora passa pela mesma regra da lista
 * (calcularStatusAprovacao / getApprovalStatus) e pula o que não pode pagar.
 */

// Alçada ativa de 5.000 (faixa ativa mais baixa em produção).
const requerAprovacao: RequerAprovacao = ({ valor }) => valor >= 5000;

const conta = (
  id: string,
  over: Partial<{ valor: number; status: string | null; aprovado_por: string | null }> = {}
) => ({ id, valor: 1000, status: 'pendente', aprovado_por: null, ...over });

describe('separarBaixaEmMassa — alçada no "Marcar como pago" em massa', () => {
  it('pula título acima da alçada sem aprovação', () => {
    const r = separarBaixaEmMassa(
      [conta('alto', { valor: 8000 }), conta('baixo', { valor: 1000 })],
      new Map(),
      requerAprovacao
    );
    expect(r.elegiveis).toEqual(['baixo']);
    expect(r.puladasAprovacao).toEqual(['alto']);
    expect(r.puladasStatus).toEqual([]);
  });

  it('pula conta de fornecedor sem aprovação, de qualquer valor', () => {
    const daEmpresa: RequerAprovacao = (c) =>
      exigeAprovacao(c, { ativo: true, valor_minimo_aprovacao: 5000 });
    const r = separarBaixaEmMassa(
      [{ ...conta('fornecedor', { valor: 50 }), fornecedor_id: 'f1' }, conta('sem-fornecedor')],
      new Map(),
      daEmpresa
    );
    expect(r.elegiveis).toEqual(['sem-fornecedor']);
    expect(r.puladasAprovacao).toEqual(['fornecedor']);
  });

  it('título acima da alçada com solicitação aprovada passa', () => {
    const mapa = montarAprovacaoStatusMap([{ conta_pagar_id: 'alto', status: 'aprovado' }]);
    const r = separarBaixaEmMassa([conta('alto', { valor: 8000 })], mapa, requerAprovacao);
    expect(r.elegiveis).toEqual(['alto']);
    expect(r.puladasAprovacao).toEqual([]);
  });

  it('solicitação pendente ou rejeitada mais recente revoga aprovado_por legado', () => {
    // lista DESC por solicitado_em: a primeira de cada conta é a mais recente
    const mapa = montarAprovacaoStatusMap([
      { conta_pagar_id: 'pend', status: 'pendente' },
      { conta_pagar_id: 'rej', status: 'rejeitado' },
      { conta_pagar_id: 'rej', status: 'aprovado' },
    ]);
    const r = separarBaixaEmMassa(
      [
        conta('pend', { valor: 8000, aprovado_por: 'u1' }),
        conta('rej', { valor: 8000, aprovado_por: 'u1' }),
      ],
      mapa,
      requerAprovacao
    );
    expect(r.elegiveis).toEqual([]);
    expect(r.puladasAprovacao).toEqual(['pend', 'rej']);
  });

  it('pula título pago ou cancelado (fora do aberto), mesmo abaixo da alçada', () => {
    const r = separarBaixaEmMassa(
      [
        conta('pago', { status: 'pago' }),
        conta('canc', { status: 'cancelado' }),
        conta('nulo', { status: null }),
        conta('venc', { status: 'vencido' }),
        conta('parc', { status: 'parcial' }),
      ],
      new Map(),
      requerAprovacao
    );
    expect(r.elegiveis).toEqual(['venc', 'parc']);
    expect(r.puladasStatus).toEqual(['pago', 'canc', 'nulo']);
    expect(r.puladasAprovacao).toEqual([]);
  });

  it('alçada desligada (sem config ativa) não pula título por valor', () => {
    const r = separarBaixaEmMassa([conta('alto', { valor: 8000 })], new Map(), () => false);
    expect(r.elegiveis).toEqual(['alto']);
  });
});
