import { describe, it, expect } from 'vitest';
import {
  postergarDiaUtil,
  enesimoDiaUtil,
  ultimoDiaUtil,
  calcularPrazo,
  chaveItem,
  gerarCalendario,
  calcularMultaAtraso,
  competenciasAoRedor,
  exportarCalendarioCsv,
} from '../calendario';
import { OBRIGACOES, MARCOS_RT, buscarObrigacao } from '../catalogo';
import { isDiaUtil } from '../../darf/tabelas';
import type { ItemCalendario, Obrigacao } from '../types';

const iso = (d: Date) => d.toISOString().slice(0, 10);

describe('postergarDiaUtil', () => {
  it('não mexe em data que já é dia útil', () => {
    const base = new Date(Date.UTC(2026, 0, 5)); // segunda-feira
    expect(isDiaUtil(base)).toBe(true);
    expect(iso(postergarDiaUtil(base))).toBe('2026-01-05');
  });

  it('empurra sábado e domingo para o próximo dia útil', () => {
    const sabado = new Date(Date.UTC(2026, 0, 3));
    const domingo = new Date(Date.UTC(2026, 0, 4));
    expect(iso(postergarDiaUtil(sabado))).toBe('2026-01-05');
    expect(iso(postergarDiaUtil(domingo))).toBe('2026-01-05');
  });

  it('não altera a data recebida (devolve cópia)', () => {
    const sabado = new Date(Date.UTC(2026, 0, 3));
    postergarDiaUtil(sabado);
    expect(iso(sabado)).toBe('2026-01-03');
  });

  it('o resultado é sempre dia útil', () => {
    for (let dia = 1; dia <= 31; dia += 1) {
      const d = postergarDiaUtil(new Date(Date.UTC(2026, 0, dia)));
      expect(isDiaUtil(d)).toBe(true);
    }
  });
});

describe('enesimoDiaUtil', () => {
  it('devolve o primeiro dia útil do mês', () => {
    // 01/01/2026 é feriado; o 1º dia útil cai depois
    const primeiro = enesimoDiaUtil(2026, 1, 1);
    expect(isDiaUtil(primeiro)).toBe(true);
    expect(iso(primeiro).startsWith('2026-01')).toBe(true);
  });

  it('a sequência é crescente e só tem dias úteis', () => {
    const datas = [1, 2, 3, 5, 10].map((n) => enesimoDiaUtil(2026, 3, n));
    datas.forEach((d) => expect(isDiaUtil(d)).toBe(true));
    for (let i = 1; i < datas.length; i += 1) {
      expect(datas[i].getTime()).toBeGreaterThan(datas[i - 1].getTime());
    }
  });

  it('recusa n menor que 1', () => {
    expect(() => enesimoDiaUtil(2026, 1, 0)).toThrow(/inválido/);
    expect(() => enesimoDiaUtil(2026, 1, -3)).toThrow(/inválido/);
  });

  it('n além do mês continua contando no mês seguinte (a contagem não é truncada)', () => {
    // 40º dia útil contado a partir de 01/02/2026 cai em março — a função não
    // para no fim do mês, e isso está documentado aqui para não mudar sem teste.
    expect(iso(enesimoDiaUtil(2026, 2, 40))).toBe('2026-03-31');
  });

  it('n absurdo esgota a guarda e cai no último dia útil do mês pedido', () => {
    expect(iso(enesimoDiaUtil(2026, 2, 100))).toBe(iso(ultimoDiaUtil(2026, 2)));
  });

  it('atravessa o ano corretamente (dezembro)', () => {
    const d = enesimoDiaUtil(2026, 12, 1);
    expect(iso(d).startsWith('2026-12')).toBe(true);
  });
});

describe('ultimoDiaUtil', () => {
  it('devolve o último dia útil, antecipando quando o fim do mês cai em fim de semana', () => {
    const d = ultimoDiaUtil(2026, 1);
    expect(isDiaUtil(d)).toBe(true);
    expect(iso(d).startsWith('2026-01')).toBe(true);
    expect(Number(iso(d).slice(8))).toBeGreaterThanOrEqual(26);
  });

  it('respeita fevereiro de ano comum e de ano bissexto', () => {
    expect(iso(ultimoDiaUtil(2026, 2)).startsWith('2026-02')).toBe(true);
    expect(iso(ultimoDiaUtil(2028, 2)).startsWith('2028-02')).toBe(true);
  });
});

describe('calcularPrazo', () => {
  const obrig = (id: string) => buscarObrigacao(id)!;

  it('mensal com enésimo dia útil cai no mês seguinte conforme mesesApos', () => {
    const prazo = calcularPrazo(obrig('efd_contribuicoes'), '2026-01');
    // regra: 10º dia útil, 2 meses após a competência → março/2026
    expect(prazo.startsWith('2026-03')).toBe(true);
  });

  it('atravessa o ano quando mesesApos passa de dezembro', () => {
    const prazo = calcularPrazo(obrig('efd_contribuicoes'), '2026-12');
    expect(prazo.startsWith('2027-02')).toBe(true);
  });

  it('anual usa o exercício seguinte', () => {
    const ecd = obrig('ecd');
    const prazo = calcularPrazo(ecd, '2026');
    expect(prazo.startsWith('2027-')).toBe(true);
  });

  it('anual recusa competência sem ano válido', () => {
    expect(() => calcularPrazo(obrig('ecd'), 'sem-ano')).toThrow(/Exercício inválido/);
  });

  it('marco de data fixa devolve a própria data', () => {
    const marco = MARCOS_RT.find((m) => m.regra.tipo === 'data_fixa')!;
    expect(calcularPrazo(marco as Obrigacao, '2026-01')).toBe(
      (marco.regra as { data: string }).data
    );
  });

  it('dia fixo é limitado ao último dia do mês-alvo', () => {
    const base: Obrigacao = {
      ...obrig('darf_das'),
      regra: { tipo: 'dia_fixo', dia: 31, mesesApos: 0 },
      ajuste: 'antecipa',
    } as Obrigacao;
    // fevereiro de 2026 tem 28 dias: o dia 31 é truncado
    const prazo = calcularPrazo(base, '2026-02');
    expect(prazo.startsWith('2026-02')).toBe(true);
    expect(Number(prazo.slice(8))).toBeLessThanOrEqual(28);
  });

  it('o ajuste muda o lado para onde a data escorrega', () => {
    const posterga: Obrigacao = {
      ...obrig('darf_das'),
      regra: { tipo: 'dia_fixo', dia: 3, mesesApos: 0 },
      ajuste: 'posterga',
    } as Obrigacao;
    const antecipa: Obrigacao = { ...posterga, ajuste: 'antecipa' } as Obrigacao;
    // 03/01/2026 é sábado
    expect(calcularPrazo(posterga, '2026-01')).toBe('2026-01-05');
    expect(calcularPrazo(antecipa, '2026-01')).toBe('2026-01-02');
  });

  it('último dia útil como regra cai no fim do mês-alvo', () => {
    const o: Obrigacao = {
      ...obrig('darf_das'),
      regra: { tipo: 'ultimo_dia_util', mesesApos: 1 },
    } as Obrigacao;
    const prazo = calcularPrazo(o, '2026-01');
    expect(prazo).toBe(iso(ultimoDiaUtil(2026, 2)));
  });
});

describe('chaveItem', () => {
  it('monta a chave canônica', () => {
    expect(chaveItem('ecd', '2026')).toBe('ecd:2026');
    expect(chaveItem('efd_contribuicoes', '2026-01')).toBe('efd_contribuicoes:2026-01');
  });
});

describe('gerarCalendario', () => {
  const hoje = '2026-03-10';

  it('ignora competência em formato inválido', () => {
    const itens = gerarCalendario({ competencias: ['2026', 'xx', ''], regime: 'todos', hoje });
    // nenhuma competência mensal válida → só os marcos de data fixa
    expect(itens.every((i) => /^\d{4}-\d{2}$/.test(i.competencia))).toBe(true);
    expect(itens.every((i) => MARCOS_RT.some((m) => m.id === i.obrigacaoId))).toBe(true);
  });

  it('respeita o regime da empresa', () => {
    const todos = gerarCalendario({ competencias: ['2026-01'], regime: 'todos', hoje });
    const simples = gerarCalendario({ competencias: ['2026-01'], regime: 'simples', hoje });
    expect(simples.length).toBeLessThan(todos.length);
    const ids = new Set(simples.map((i) => i.obrigacaoId));
    for (const id of ids) {
      const o = OBRIGACOES.find((x) => x.id === id);
      if (o) {
        expect(o.regimes.includes('todos') || o.regimes.includes('simples')).toBe(true);
      }
    }
  });

  it('`somente` restringe a lista às obrigações pedidas', () => {
    const itens = gerarCalendario({
      competencias: ['2026-01', '2026-02'],
      regime: 'todos',
      hoje,
      somente: ['efd_contribuicoes'],
    });
    expect(itens).toHaveLength(2);
    expect(new Set(itens.map((i) => i.obrigacaoId))).toEqual(new Set(['efd_contribuicoes']));
  });

  it('obrigação anual aparece uma vez por exercício, mesmo com 12 competências', () => {
    const competencias = Array.from(
      { length: 12 },
      (_, i) => `2026-${String(i + 1).padStart(2, '0')}`
    );
    const itens = gerarCalendario({ competencias, regime: 'todos', hoje, somente: ['ecd'] });
    expect(itens).toHaveLength(1);
    expect(itens[0].competencia).toBe('2026');
  });

  it('classifica a situação por distância até o prazo', () => {
    const itens = gerarCalendario({
      competencias: ['2025-11', '2026-01'],
      regime: 'todos',
      hoje: '2026-03-10',
      somente: ['efd_contribuicoes'],
    });
    const situacoes = new Set(itens.map((i) => i.situacao));
    expect(itens.length).toBeGreaterThanOrEqual(2);
    expect(
      [...situacoes].every((s) => ['vencida', 'vence_hoje', 'proxima', 'futura'].includes(s))
    ).toBe(true);
    // a competência mais antiga vence antes da mais nova
    const ordenado = [...itens].sort((a, b) => (a.prazo < b.prazo ? -1 : 1));
    expect(ordenado[0].prazo <= ordenado[1].prazo).toBe(true);
  });

  it('marca como entregue o que está no conjunto de chaves', () => {
    const entregues = new Set(['efd_contribuicoes:2026-01']);
    const itens = gerarCalendario({
      competencias: ['2026-01'],
      regime: 'todos',
      hoje,
      entregues,
      somente: ['efd_contribuicoes'],
    });
    expect(itens[0].situacao).toBe('entregue');
  });

  it('vem ordenado por prazo e, no empate, por nome', () => {
    const itens = gerarCalendario({
      competencias: ['2026-01', '2026-02'],
      regime: 'todos',
      hoje,
    });
    for (let i = 1; i < itens.length; i += 1) {
      const a = itens[i - 1];
      const b = itens[i];
      if (a.prazo === b.prazo) expect(a.nome.localeCompare(b.nome)).toBeLessThanOrEqual(0);
      else expect(a.prazo < b.prazo).toBe(true);
    }
  });

  it('não emite obrigação fora da janela de vigência', () => {
    const comVigencia = OBRIGACOES.find((o) => o.vigencia_inicio);
    if (!comVigencia) return;
    const mesInicio = comVigencia.vigencia_inicio!.slice(0, 7);
    const antes = `${Number(mesInicio.slice(0, 4)) - 2}-01`;
    const itens = gerarCalendario({
      competencias: [antes],
      regime: 'todos',
      hoje,
      somente: [comVigencia.id],
    });
    expect(itens).toHaveLength(0);
  });

  it('inclui os marcos regulatórios de data fixa com a competência derivada do prazo', () => {
    const marco = MARCOS_RT.find((m) => m.regra.tipo === 'data_fixa')!;
    const itens = gerarCalendario({
      competencias: ['2026-01'],
      regime: 'todos',
      hoje,
      somente: [marco.id],
    });
    expect(itens).toHaveLength(1);
    expect(itens[0].prazo).toBe((marco.regra as { data: string }).data);
    expect(itens[0].competencia).toBe(itens[0].prazo.slice(0, 7));
  });
});

describe('calcularMultaAtraso', () => {
  it('recusa obrigação desconhecida', () => {
    expect(() =>
      calcularMultaAtraso({
        obrigacaoId: 'nao_existe',
        prazo: '2026-01-10',
        dataEntrega: '2026-02-10',
      })
    ).toThrow(/Obrigação desconhecida/);
  });

  it('entrega em dia (ou antes) não gera multa', () => {
    for (const dataEntrega of ['2026-03-13', '2026-03-01']) {
      const r = calcularMultaAtraso({
        obrigacaoId: 'efd_contribuicoes',
        prazo: '2026-03-13',
        dataEntrega,
      });
      expect(r).toEqual({
        diasAtraso: 0,
        mesesAtraso: 0,
        percentual: 0,
        valorCalculado: 0,
        valorDevido: 0,
        aplicouPiso: false,
        aplicouTeto: false,
      });
    }
  });

  it('conta mês ou fração de atraso', () => {
    const umDia = calcularMultaAtraso({
      obrigacaoId: 'efd_contribuicoes',
      prazo: '2026-03-13',
      dataEntrega: '2026-03-14',
      baseCalculo: 1_000_000,
    });
    expect(umDia.diasAtraso).toBe(1);
    expect(umDia.mesesAtraso).toBe(1);

    const doisMeses = calcularMultaAtraso({
      obrigacaoId: 'efd_contribuicoes',
      prazo: '2026-03-13',
      dataEntrega: '2026-05-13',
      baseCalculo: 1_000_000,
    });
    expect(doisMeses.mesesAtraso).toBe(3);
  });

  it('aplica o piso quando o cálculo fica abaixo da multa mínima', () => {
    const o = buscarObrigacao('efd_contribuicoes')!;
    const r = calcularMultaAtraso({
      obrigacaoId: 'efd_contribuicoes',
      prazo: '2026-03-13',
      dataEntrega: '2026-03-20',
      baseCalculo: 1,
    });
    expect(r.aplicouPiso).toBe(true);
    expect(r.valorDevido).toBe(o.multaMinima);
  });

  it('aplica o teto percentual em atraso longo', () => {
    const o = buscarObrigacao('efd_contribuicoes')!;
    const r = calcularMultaAtraso({
      obrigacaoId: 'efd_contribuicoes',
      prazo: '2026-01-01',
      dataEntrega: '2030-01-01',
      baseCalculo: 10_000_000,
    });
    expect(r.aplicouTeto).toBe(true);
    expect(r.percentual).toBe(o.multaTeto);
    expect(r.valorCalculado).toBe(Math.round(10_000_000 * o.multaTeto * 100) / 100);
  });

  it('base de cálculo ausente ou negativa é tratada como zero (cai no piso)', () => {
    const o = buscarObrigacao('efd_contribuicoes')!;
    for (const baseCalculo of [undefined, -5000]) {
      const r = calcularMultaAtraso({
        obrigacaoId: 'efd_contribuicoes',
        prazo: '2026-03-13',
        dataEntrega: '2026-04-13',
        baseCalculo,
      });
      expect(r.valorCalculado).toBe(0);
      expect(r.aplicouPiso).toBe(true);
      expect(r.valorDevido).toBe(o.multaMinima);
    }
  });

  it('obrigação de multa fixa devolve a mínima, sem percentual', () => {
    const fixa = OBRIGACOES.find((o) => o.baseMulta === 'fixa' || o.multaMensal === 0);
    if (!fixa) return;
    const r = calcularMultaAtraso({
      obrigacaoId: fixa.id,
      prazo: '2026-03-13',
      dataEntrega: '2026-04-13',
      baseCalculo: 1_000_000,
    });
    expect(r.percentual).toBe(0);
    expect(r.aplicouTeto).toBe(false);
    expect(r.aplicouPiso).toBe(true);
    expect(r.valorDevido).toBe(fixa.multaMinima);
  });

  it('data inválida não quebra: diasAtraso cai para 0', () => {
    const r = calcularMultaAtraso({
      obrigacaoId: 'efd_contribuicoes',
      prazo: 'data-ruim',
      dataEntrega: '2026-04-13',
    });
    expect(r.diasAtraso).toBe(0);
  });
});

describe('competenciasAoRedor', () => {
  it('monta a janela pedida, incluindo a base', () => {
    expect(competenciasAoRedor('2026-03', 2, 1)).toEqual([
      '2026-01',
      '2026-02',
      '2026-03',
      '2026-04',
    ]);
  });

  it('atravessa a virada de ano nos dois sentidos', () => {
    expect(competenciasAoRedor('2026-01', 2, 0)).toEqual(['2025-11', '2025-12', '2026-01']);
    expect(competenciasAoRedor('2026-12', 0, 2)).toEqual(['2026-12', '2027-01', '2027-02']);
  });

  it('janela de tamanho zero devolve só a base', () => {
    expect(competenciasAoRedor('2026-06', 0, 0)).toEqual(['2026-06']);
  });
});

describe('exportarCalendarioCsv', () => {
  const item = (over: Partial<ItemCalendario> = {}): ItemCalendario =>
    ({
      obrigacaoId: 'efd_contribuicoes',
      nome: 'EFD-Contribuições',
      orgao: 'RFB',
      competencia: '2026-01',
      prazo: '2026-03-13',
      situacao: 'futura',
      diasRestantes: 3,
      baseLegal: 'IN RFB 1.252/2012, art. 7º',
      ...over,
    }) as ItemCalendario;

  it('tem cabeçalho fixo e uma linha por item', () => {
    const csv = exportarCalendarioCsv([item(), item({ competencia: '2026-02' })]);
    const linhas = csv.split('\n');
    expect(linhas[0]).toBe('obrigacao;orgao;competencia;prazo;situacao;dias_restantes;base_legal');
    expect(linhas).toHaveLength(3);
    expect(linhas[1]).toContain('EFD-Contribuições;RFB;2026-01;2026-03-13;futura;3;');
  });

  it('troca ponto e vírgula do conteúdo por vírgula para não quebrar colunas', () => {
    const csv = exportarCalendarioCsv([item({ nome: 'Nome; com ponto e vírgula' })]);
    expect(csv.split('\n')[1].startsWith('Nome, com ponto e vírgula;')).toBe(true);
    expect(csv.split('\n')[1].split(';')).toHaveLength(7);
  });

  it('lista vazia devolve só o cabeçalho', () => {
    expect(exportarCalendarioCsv([]).split('\n')).toHaveLength(1);
  });
});
