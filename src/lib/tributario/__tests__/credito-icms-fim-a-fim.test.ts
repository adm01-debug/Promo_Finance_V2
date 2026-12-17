/**
 * Ponte cadastro -> candidata -> motor: o saldo credor de ICMS digitado no
 * formulario da empresa precisa chegar ao alerta do motor de recomendacao.
 */
import { describe, expect, it } from 'vitest';
import type { EmpresaCadastrada } from '../empresa-candidata';
import { empresasParaCandidatas } from '../empresa-candidata';
import { recomendarEmpresa, type ContextoOperacao } from '../recomendar-empresa';

const cadastro: EmpresaCadastrada = {
  id: 'emp-cred',
  razao_social: 'Promo Brindes LTDA',
  regime_tributario: 'lucro_real',
  ativo: true,
  credito_icms: 48_000,
};

const ctx: ContextoOperacao = { tipo: 'compra_produto', valor: 100_000 };

describe('credito_icms fim a fim', () => {
  it('saldo acima de R$ 10.000 gera o alerta de credito acumulado', () => {
    const { candidatas } = empresasParaCandidatas([cadastro]);
    const [rec] = recomendarEmpresa(candidatas, ctx);
    expect(rec.alertas.join(' ')).toMatch(/Cr.dito ICMS acumulado alto/);
  });

  it('nunca informado nao gera alerta de credito', () => {
    const { candidatas } = empresasParaCandidatas([
      { ...cadastro, credito_icms: null },
    ]);
    const [rec] = recomendarEmpresa(candidatas, ctx);
    expect(rec.alertas.join(' ')).not.toMatch(/Cr.dito ICMS acumulado alto/);
  });

  it('saldo abaixo do piso de R$ 10.000 nao gera alerta', () => {
    const { candidatas } = empresasParaCandidatas([
      { ...cadastro, credito_icms: 9_999 },
    ]);
    const [rec] = recomendarEmpresa(candidatas, ctx);
    expect(rec.alertas.join(' ')).not.toMatch(/Cr.dito ICMS acumulado alto/);
  });
});
