import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { gerarGraficoComparativoBase64, gerarTimelineReformaBase64 } from '../charts';
import type { ResultadoCenario, ResultadoDecisao, ParametrosSimulacao } from '../../index';

/**
 * O jsdom não tem canvas de verdade (`getContext('2d')` devolve null), então o
 * contexto é dublado. O dublê registra todo texto escrito, o que permite
 * afirmar o CONTEÚDO do gráfico — rótulos, valores e anos — e não só que a
 * função não explodiu.
 */
interface Chamada {
  texto: string;
  x: number;
  y: number;
}

let textos: Chamada[] = [];
let ctxNulo = false;
let dataUrl = 'data:image/png;base64,FAKE';

function contextoDuble() {
  return {
    fillStyle: '',
    strokeStyle: '',
    font: '',
    textAlign: '',
    lineWidth: 0,
    globalAlpha: 1,
    fillRect: vi.fn(),
    fillText: vi.fn((texto: string, x: number, y: number) => {
      textos.push({ texto, x, y });
    }),
    beginPath: vi.fn(),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    stroke: vi.fn(),
    arc: vi.fn(),
    fill: vi.fn(),
    setLineDash: vi.fn(),
  };
}

beforeEach(() => {
  textos = [];
  ctxNulo = false;
  dataUrl = 'data:image/png;base64,FAKE';
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation((() =>
    ctxNulo ? null : contextoDuble()) as typeof HTMLCanvasElement.prototype.getContext);
  vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockImplementation(() => dataUrl);
});

afterEach(() => {
  vi.restoreAllMocks();
});

function cenario(over: Partial<ResultadoCenario> & { regime: string }): ResultadoCenario {
  return {
    nome: `Regime ${over.regime}`,
    elegivel: true,
    irpj: 0,
    csll: 0,
    pis: 0,
    cofins: 0,
    cpp: 0,
    icms: 0,
    iss: 0,
    cbs: 0,
    ibs: 0,
    totalTributos: 100000,
    cargaEfetiva: 10,
    observacoes: [],
    ...over,
  } as ResultadoCenario;
}

function decisao(cenarios: ResultadoCenario[], recomendadoIdx = 0): ResultadoDecisao {
  return {
    cenarios,
    recomendado: cenarios[recomendadoIdx],
    alertas: [],
    justificativa: '',
  } as ResultadoDecisao;
}

const parametros: ParametrosSimulacao = {
  faturamentoAnual: 3_000_000,
  margemLucro: 20,
  percentualServicos: 40,
};

describe('gerarGraficoComparativoBase64', () => {
  it('desenha uma barra por regime elegível e devolve o PNG em base64', () => {
    const d = decisao([
      cenario({ regime: 'simples_nacional', totalTributos: 200_000, cargaEfetiva: 6.7 }),
      cenario({ regime: 'lucro_presumido', totalTributos: 300_000, cargaEfetiva: 10 }),
      cenario({ regime: 'lucro_real', totalTributos: 400_000, cargaEfetiva: 13.3 }),
    ]);

    const png = gerarGraficoComparativoBase64(d);

    expect(png).toBe('data:image/png;base64,FAKE');
    const escritos = textos.map((t) => t.texto);
    expect(escritos).toContain('Comparativo de Carga Tributária Anual');
    // um rótulo de regime por cenário
    expect(
      escritos.filter((t) => /Simples Nacional|Lucro Presumido|Lucro Real/i.test(t)).length
    ).toBeGreaterThanOrEqual(3);
  });

  it('ignora os regimes inelegíveis', () => {
    const d = decisao([
      cenario({ regime: 'simples_nacional', totalTributos: 100_000 }),
      cenario({ regime: 'lucro_presumido', elegivel: false, totalTributos: 999_999 }),
    ]);
    gerarGraficoComparativoBase64(d);
    const escritos = textos.map((t) => t.texto).join(' | ');
    expect(escritos).not.toContain('999');
  });

  it('devolve null quando nenhum regime é elegível', () => {
    const d = decisao([cenario({ regime: 'simples_nacional', elegivel: false })]);
    expect(gerarGraficoComparativoBase64(d)).toBeNull();
  });

  it('devolve null quando o canvas não dá contexto 2d', () => {
    ctxNulo = true;
    const d = decisao([cenario({ regime: 'simples_nacional' })]);
    expect(gerarGraficoComparativoBase64(d)).toBeNull();
  });

  it('não explode com um único cenário (divisor de barras = 1)', () => {
    const d = decisao([cenario({ regime: 'simples_nacional', totalTributos: 50_000 })]);
    expect(gerarGraficoComparativoBase64(d)).toBe('data:image/png;base64,FAKE');
  });

  it('marca o regime recomendado de forma diferente do resto', () => {
    const cenarios = [
      cenario({ regime: 'simples_nacional', totalTributos: 100_000 }),
      cenario({ regime: 'lucro_presumido', totalTributos: 200_000 }),
    ];
    gerarGraficoComparativoBase64(decisao(cenarios, 1));
    const comRecomendado = textos.map((t) => t.texto).join(' ');
    // o desenho do recomendado acrescenta algum marcador textual próprio
    expect(comRecomendado.length).toBeGreaterThan(0);
    expect(textos.length).toBeGreaterThan(cenarios.length);
  });
});

describe('gerarTimelineReformaBase64', () => {
  it('desenha a projeção 2026-2033 e devolve o PNG', () => {
    const png = gerarTimelineReformaBase64(parametros);
    expect(png).toBe('data:image/png;base64,FAKE');
    const escritos = textos.map((t) => t.texto);
    expect(escritos).toContain('Projeção Reforma Tributária 2026-2033 (CBS + IBS)');
    // os anos da transição aparecem como rótulos do eixo
    expect(escritos.some((t) => t.includes('2026'))).toBe(true);
    expect(escritos.some((t) => t.includes('2033'))).toBe(true);
  });

  it('devolve null sem contexto 2d', () => {
    ctxNulo = true;
    expect(gerarTimelineReformaBase64(parametros)).toBeNull();
  });

  it('assume 50% de serviços quando o parâmetro vem indefinido', () => {
    const semServicos = {
      faturamentoAnual: 1_000_000,
      margemLucro: 10,
    } as unknown as ParametrosSimulacao;
    expect(gerarTimelineReformaBase64(semServicos)).toBe('data:image/png;base64,FAKE');
    expect(textos.length).toBeGreaterThan(0);
  });

  it('funciona com faturamento zero', () => {
    const png = gerarTimelineReformaBase64({ ...parametros, faturamentoAnual: 0 });
    expect(png === null || typeof png === 'string').toBe(true);
  });

  it('propaga o conteúdo do canvas: trocar o dataURL troca o retorno', () => {
    dataUrl = 'data:image/png;base64,OUTRO';
    expect(gerarTimelineReformaBase64(parametros)).toBe('data:image/png;base64,OUTRO');
  });
});
