/**
 * N-187 — o destino que vem numa notificação push é conferido contra as rotas
 * reais antes de navegar. O payload é montado fora do app (servidor → service
 * worker → aba), então mesma origem não basta.
 */
import { describe, expect, it } from 'vitest';
import { resolveSwNavTarget } from '../sw-nav';

const ORIGEM = 'https://promo-finance-v2.vercel.app';

describe('resolveSwNavTarget', () => {
  it('rota real: devolve path, query e hash', () => {
    expect(resolveSwNavTarget({ type: 'nav', url: '/contas-pagar' }, ORIGEM)).toBe('/contas-pagar');
    expect(
      resolveSwNavTarget({ type: 'nav', url: `${ORIGEM}/contas-pagar?highlight=abc#topo` }, ORIGEM)
    ).toBe('/contas-pagar?highlight=abc#topo');
  });

  it('rota com parâmetro também passa', () => {
    const alvo = resolveSwNavTarget({ type: 'nav', url: '/configuracoes/filtros-salvos' }, ORIGEM);
    expect(alvo).toBe('/configuracoes/filtros-salvos');
  });

  it('rota que não existe no app é recusada (N-187)', () => {
    expect(resolveSwNavTarget({ type: 'nav', url: '/rota-inventada' }, ORIGEM)).toBeNull();
    expect(resolveSwNavTarget({ type: 'nav', url: '/contas-pagar/../../etc' }, ORIGEM)).toBeNull();
  });

  it('a tela de login não é destino de notificação', () => {
    expect(resolveSwNavTarget({ type: 'nav', url: '/auth' }, ORIGEM)).toBeNull();
    expect(resolveSwNavTarget({ type: 'nav', url: '/reset-password' }, ORIGEM)).toBeNull();
  });

  it('outra origem é recusada', () => {
    expect(
      resolveSwNavTarget({ type: 'nav', url: 'https://exemplo.com/contas-pagar' }, ORIGEM)
    ).toBeNull();
  });

  it('mensagem que não é de navegação é ignorada', () => {
    expect(resolveSwNavTarget({ type: 'outro', url: '/contas-pagar' }, ORIGEM)).toBeNull();
    expect(resolveSwNavTarget({ type: 'nav', url: '' }, ORIGEM)).toBeNull();
    expect(resolveSwNavTarget({ type: 'nav', url: '   ' }, ORIGEM)).toBeNull();
    expect(resolveSwNavTarget({ type: 'nav' }, ORIGEM)).toBeNull();
    expect(resolveSwNavTarget(null, ORIGEM)).toBeNull();
    expect(resolveSwNavTarget('nav', ORIGEM)).toBeNull();
  });
});
