import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { gerarRelatorioPdfExecutivo, baixarRelatorioPdf } from '../executivo';
import type { OpcoesRelatorio } from '../shared';
import type { ResultadoCenario, ResultadoDecisao, ParametrosSimulacao } from '../../index';

const autoTable = vi.fn();
const save = vi.fn();
let doc: FakeJsPDF;

/** Dublê de jsPDF que registra texto, páginas e imagens — o suficiente para
 *  afirmar o conteúdo do relatório sem renderizar PDF de verdade. */
class FakeJsPDF {
  textos: { texto: string; x: number; y: number }[] = [];
  imagens: { dados: string; formato: string; w: number; h: number }[] = [];
  paginas = 1;
  lastAutoTable = { finalY: 60 };
  internal = { pageSize: { getWidth: () => 210, getHeight: () => 297 } };
  save = save;
  setFillColor = vi.fn();
  setTextColor = vi.fn();
  setDrawColor = vi.fn();
  setFont = vi.fn();
  setFontSize = vi.fn();
  rect = vi.fn();
  roundedRect = vi.fn();
  setLineWidth = vi.fn();
  line = vi.fn();
  // O jsPDF real quebra o texto em linhas; o dublê devolve uma linha por
  // parágrafo, o bastante para o relatório escrever a justificativa.
  splitTextToSize = vi.fn((texto: string) => (texto ? texto.split('\n') : ['']));
  getTextWidth = vi.fn((texto: string) => texto.length * 2);
  getNumberOfPages = () => this.paginas;
  setPage = vi.fn();
  addPage = vi.fn(() => {
    this.paginas += 1;
  });
  addImage = vi.fn(
    (dados: string, formato: string, _x: number, _y: number, w: number, h: number) => {
      this.imagens.push({ dados, formato, w, h });
    }
  );
  text = vi.fn((texto: unknown, x: number, y: number) => {
    this.textos.push({ texto: String(texto), x, y });
  });
}

/** Construtor que registra a última instância criada, sem aliasar `this`. */
function novoDoc() {
  doc = new FakeJsPDF();
  return doc;
}

vi.mock('@/lib/jspdf-lazy', () => ({
  carregarJsPDF: async () => ({
    jsPDF: novoDoc as unknown as typeof import('jspdf').default,
    autoTable,
  }),
}));

const graficoComparativo = vi.fn(() => 'data:image/png;base64,BAR');
const timelineReforma = vi.fn(() => 'data:image/png;base64,TL');
vi.mock('../charts', () => ({
  gerarGraficoComparativoBase64: () => graficoComparativo(),
  gerarTimelineReformaBase64: () => timelineReforma(),
}));

function cenario(over: Partial<ResultadoCenario> & { regime: string }): ResultadoCenario {
  return {
    nome: `Regime ${over.regime}`,
    elegivel: true,
    irpj: 1,
    csll: 1,
    pis: 1,
    cofins: 1,
    cpp: 1,
    icms: 1,
    iss: 1,
    cbs: 0,
    ibs: 0,
    totalTributos: 100_000,
    cargaEfetiva: 10,
    observacoes: [],
    ...over,
  } as ResultadoCenario;
}

const parametros: ParametrosSimulacao = {
  faturamentoAnual: 3_000_000,
  margemLucro: 20,
  percentualServicos: 40,
  folhaAnual: 500_000,
  comprasComCredito: 100_000,
  despesasOperacionais: 250_000,
};

function decisao(over: Partial<ResultadoDecisao> = {}): ResultadoDecisao {
  const cenarios = [
    cenario({ regime: 'simples_nacional', totalTributos: 200_000, cargaEfetiva: 6.67 }),
    cenario({ regime: 'lucro_presumido', totalTributos: 300_000, cargaEfetiva: 10 }),
  ];
  return {
    cenarios,
    recomendado: cenarios[0],
    alertas: [],
    justificativa: 'Simples é o menor custo.',
    ...over,
  } as ResultadoDecisao;
}

const base: OpcoesRelatorio = {
  empresaNome: 'Promo Brindes Ltda',
  cnpj: '12345678000199',
  parametros,
  decisao: decisao(),
};

const todosOsTextos = () => doc.textos.map((t) => t.texto).join('\n');

beforeEach(() => {
  autoTable.mockClear();
  save.mockClear();
  graficoComparativo.mockClear().mockReturnValue('data:image/png;base64,BAR');
  timelineReforma.mockClear().mockReturnValue('data:image/png;base64,TL');
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('gerarRelatorioPdfExecutivo — capa', () => {
  it('traz título, nome da empresa, CNPJ formatado e regime recomendado', async () => {
    await gerarRelatorioPdfExecutivo(base);
    const t = todosOsTextos();
    expect(t).toContain('RELATÓRIO EXECUTIVO TRIBUTÁRIO');
    expect(t).toContain('Análise de Regime');
    expect(t).toContain('Promo Brindes Ltda');
    expect(t).toContain('CNPJ: 12.345.678/0001-99');
    expect(t).toContain('REGIME RECOMENDADO');
  });

  it('omite a linha de CNPJ quando ele não é informado', async () => {
    await gerarRelatorioPdfExecutivo({ ...base, cnpj: undefined });
    expect(todosOsTextos()).not.toContain('CNPJ:');
  });

  it('mostra a economia anual só quando é positiva', async () => {
    await gerarRelatorioPdfExecutivo({
      ...base,
      decisao: decisao({ economiaAnualVsAtual: 45_000 }),
    });
    expect(todosOsTextos()).toMatch(/Economia:.*45/);

    await gerarRelatorioPdfExecutivo({ ...base, decisao: decisao({ economiaAnualVsAtual: 0 }) });
    expect(todosOsTextos()).not.toContain('Economia:');

    await gerarRelatorioPdfExecutivo({
      ...base,
      decisao: decisao({ economiaAnualVsAtual: -10_000 }),
    });
    expect(todosOsTextos()).not.toContain('Economia:');
  });

  it('cai no código do regime quando ele não tem nome mapeado', async () => {
    // O motor de simulação só produz os três regimes da união, mas o gerador
    // do PDF aceita qualquer código e cai nele quando não há nome mapeado.
    const exotico = cenario({
      regime: 'regime-novo' as ResultadoCenario['regime'],
      totalTributos: 1,
    });
    await gerarRelatorioPdfExecutivo({
      ...base,
      decisao: decisao({ cenarios: [exotico], recomendado: exotico }),
    });
    expect(todosOsTextos()).toContain('regime-novo');
  });
});

describe('gerarRelatorioPdfExecutivo — parâmetros e seções', () => {
  it('lista os seis parâmetros analisados', async () => {
    await gerarRelatorioPdfExecutivo(base);
    const t = todosOsTextos();
    expect(t).toContain('2. Parâmetros Analisados');
    expect(t).toMatch(/Faturamento Anual:/);
    expect(t).toMatch(/Folha de Pagamento:/);
    expect(t).toContain('Margem de Lucro: 20%');
    expect(t).toContain('Mix de Serviços: 40%');
    expect(t).toMatch(/Compras com Crédito:/);
    expect(t).toMatch(/Despesas Operacionais:/);
  });

  it('preenche com zero os parâmetros opcionais ausentes', async () => {
    await gerarRelatorioPdfExecutivo({
      ...base,
      parametros: { faturamentoAnual: 1_000, margemLucro: 5, percentualServicos: 0 },
    });
    const t = todosOsTextos();
    expect(t).toMatch(/Folha de Pagamento: R\$\s?0/);
    expect(t).toMatch(/Compras com Crédito: R\$\s?0/);
    expect(t).toMatch(/Despesas Operacionais: R\$\s?0/);
  });

  it('embute o gráfico comparativo e a tabela por regime', async () => {
    await gerarRelatorioPdfExecutivo(base);
    expect(doc.imagens.some((i) => i.dados === 'data:image/png;base64,BAR')).toBe(true);
    expect(todosOsTextos()).toContain('3. Comparativo Visual');
    expect(todosOsTextos()).toContain('4. Detalhamento por Regime');
    const corpo = autoTable.mock.calls[0][1].body as unknown[][];
    expect(corpo).toHaveLength(2);
  });

  it('pula a seção visual quando o gráfico não pode ser gerado', async () => {
    graficoComparativo.mockReturnValue(null as unknown as string);
    await gerarRelatorioPdfExecutivo(base);
    expect(todosOsTextos()).not.toContain('3. Comparativo Visual');
    expect(doc.imagens.some((i) => i.dados === 'data:image/png;base64,BAR')).toBe(false);
    // a tabela por regime continua
    expect(todosOsTextos()).toContain('4. Detalhamento por Regime');
  });
});

describe('gerarRelatorioPdfExecutivo — alertas', () => {
  it('escreve cada alerta quando existem', async () => {
    await gerarRelatorioPdfExecutivo({
      ...base,
      decisao: decisao({ alertas: ['Sublimite estadual excedido', 'Fator R abaixo de 28%'] }),
    });
    const t = todosOsTextos();
    expect(t).toContain('Sublimite estadual excedido');
    expect(t).toContain('Fator R abaixo de 28%');
  });

  it('não cria a seção quando a lista está vazia', async () => {
    const antes = autoTable.mock.calls.length;
    await gerarRelatorioPdfExecutivo({ ...base, decisao: decisao({ alertas: [] }) });
    expect(autoTable.mock.calls.length).toBeGreaterThanOrEqual(antes);
    expect(todosOsTextos()).not.toContain('Fator R');
  });
});

describe('gerarRelatorioPdfExecutivo — elisão', () => {
  const elisao = {
    total_oportunidades: 3,
    total_aplicaveis: 2,
    economia_total_estimada: 120_000,
    oportunidades: [
      {
        estrategia: 'jcp',
        nome: 'JCP',
        aplicavel: true,
        economia_estimada: 80_000,
        economia_min: 60_000,
        economia_max: 90_000,
        base_legal: 'Lei 9.249/95 art. 9º',
        risco: 'baixo',
        justificativa: '',
        proximos_passos: [],
      },
      {
        estrategia: 'pat',
        nome: 'PAT',
        aplicavel: true,
        economia_estimada: 40_000,
        economia_min: 30_000,
        economia_max: 50_000,
        base_legal: 'Lei 6.321/76',
        risco: 'medio',
        justificativa: '',
        proximos_passos: [],
      },
      {
        estrategia: 'drawback',
        nome: 'DRAWBACK',
        aplicavel: false,
        economia_estimada: 0,
        economia_min: 0,
        economia_max: 0,
        base_legal: 'DL 37/66',
        risco: 'alto',
        justificativa: '',
        proximos_passos: [],
      },
    ],
  } as unknown as OpcoesRelatorio['elisao'];

  it('tabula só as oportunidades aplicáveis, com risco em maiúscula', async () => {
    await gerarRelatorioPdfExecutivo({ ...base, elisao });
    const chamada = autoTable.mock.calls.find(
      (c) => (c[1].head as string[][])[0][0] === 'Estratégia'
    )!;
    const corpo = chamada[1].body as string[][];
    expect(corpo.map((l) => l[0])).toEqual(['JCP', 'PAT']);
    expect(corpo.map((l) => l[1])).toEqual(['BAIXO', 'MEDIO']);
    expect(corpo[0][3]).toBe('Lei 9.249/95 art. 9º');
    expect(todosOsTextos()).toContain('2 estratégia(s) aplicável(eis)');
  });

  it('não cria a seção sem elisão ou com zero aplicáveis', async () => {
    const semSecao = (c: typeof autoTable.mock.calls) =>
      c.every((x) => (x[1].head as string[][] | undefined)?.[0]?.[0] !== 'Estratégia');

    autoTable.mockClear();
    await gerarRelatorioPdfExecutivo(base);
    expect(semSecao(autoTable.mock.calls)).toBe(true);

    autoTable.mockClear();
    await gerarRelatorioPdfExecutivo({
      ...base,
      elisao: { ...elisao!, total_aplicaveis: 0 },
    });
    expect(semSecao(autoTable.mock.calls)).toBe(true);
  });
});

describe('gerarRelatorioPdfExecutivo — timeline da reforma', () => {
  it('acrescenta a página de timeline por padrão', async () => {
    await gerarRelatorioPdfExecutivo(base);
    expect(timelineReforma).toHaveBeenCalled();
    expect(doc.imagens.some((i) => i.dados === 'data:image/png;base64,TL')).toBe(true);
  });

  it('não gera a timeline quando projetarReformaTimeline é false', async () => {
    await gerarRelatorioPdfExecutivo({ ...base, projetarReformaTimeline: false });
    expect(timelineReforma).not.toHaveBeenCalled();
    expect(doc.imagens.some((i) => i.dados === 'data:image/png;base64,TL')).toBe(false);
  });

  it('gera a timeline quando o campo vem true explicitamente', async () => {
    await gerarRelatorioPdfExecutivo({ ...base, projetarReformaTimeline: true });
    expect(timelineReforma).toHaveBeenCalled();
  });

  it('segue sem a página quando o canvas não devolve imagem', async () => {
    timelineReforma.mockReturnValue(null as unknown as string);
    await gerarRelatorioPdfExecutivo(base);
    expect(doc.imagens.some((i) => i.dados === 'data:image/png;base64,TL')).toBe(false);
  });
});

describe('baixarRelatorioPdf', () => {
  it('salva com nome derivado da empresa e a data de hoje', async () => {
    await baixarRelatorioPdf(base);
    expect(save).toHaveBeenCalledTimes(1);
    const nome = save.mock.calls[0][0] as string;
    expect(nome).toMatch(/^relatorio-tributario-promo-brindes-ltda-\d{4}-\d{2}-\d{2}\.pdf$/);
  });

  it('normaliza acento, símbolo e espaço no slug e corta em 40 caracteres', async () => {
    await baixarRelatorioPdf({
      ...base,
      empresaNome: 'Açaí & Cia — Comércio de Brindes Promocionais do Brasil S/A',
    });
    const nome = save.mock.calls[0][0] as string;
    const slug = nome.replace('relatorio-tributario-', '').replace(/-\d{4}-\d{2}-\d{2}\.pdf$/, '');
    expect(slug.length).toBeLessThanOrEqual(40);
    expect(slug).toMatch(/^[a-z0-9-]+$/);
  });
});
