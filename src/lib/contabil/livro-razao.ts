/**
 * Livro Razão por conta (`fn_livro_razao`) — regras puras.
 *
 * O Postgres devolve os movimentos da conta no período já ordenados; aqui o
 * saldo corrente é recalculado a partir do saldo anterior (que a função não
 * considera) e dos débitos/créditos de cada linha, de modo determinístico.
 * Convenção de sinal: saldo = débitos - créditos (positivo = devedor).
 */
import { round2 } from './balancete-utils';

export interface MovimentoRazaoBruto {
  data_lancamento: string;
  descricao: string | null;
  tipo: string | null;
  valor: number | string | null;
}

export type NaturezaSaldo = 'D' | 'C' | '';

export interface LinhaRazao {
  data: string;
  historico: string;
  debito: number;
  credito: number;
  /** Saldo corrente líquido (D-C) após a linha. */
  saldo: number;
}

export interface TotaisRazao {
  saldoAnterior: number;
  debitos: number;
  creditos: number;
  saldoFinal: number;
  movimentos: number;
  /** Linhas descartadas por valor não finito ou tipo diferente de débito/crédito. */
  linhasInvalidas: number;
}

export interface LivroRazaoCalculado {
  linhas: LinhaRazao[];
  totais: TotaisRazao;
}

/** Natureza do saldo líquido: D (devedor), C (credor) ou vazio (zerado). */
export function naturezaSaldo(saldo: number): NaturezaSaldo {
  const v = round2(Number(saldo) || 0);
  if (v > 0) return 'D';
  if (v < 0) return 'C';
  return '';
}

/** "1.234,56 D" / "1.234,56 C" / "0,00" — saldo em módulo com a natureza. */
export function formatarSaldoDC(saldo: number): string {
  const v = round2(Number(saldo) || 0);
  const abs = Math.abs(v).toLocaleString('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  const nat = naturezaSaldo(v);
  return nat ? `${abs} ${nat}` : abs;
}

/**
 * Monta as linhas do razão com saldo corrente e os totais do período.
 * Movimentos com valor não finito/negativo ou tipo desconhecido não entram no
 * saldo e são contados em `linhasInvalidas` (nunca viram zero calado).
 */
export function calcularLivroRazao(
  saldoAnterior: number,
  movimentos: readonly MovimentoRazaoBruto[]
): LivroRazaoCalculado {
  const inicial = Number.isFinite(Number(saldoAnterior)) ? round2(Number(saldoAnterior)) : 0;
  let saldo = inicial;
  let debitos = 0;
  let creditos = 0;
  let invalidas = 0;
  const linhas: LinhaRazao[] = [];

  for (const m of movimentos) {
    const valor = Number(m.valor);
    const tipo = (m.tipo ?? '').toLowerCase();
    const ehDebito = tipo === 'debito' || tipo === 'd';
    const ehCredito = tipo === 'credito' || tipo === 'c';
    if (m.valor === null || !Number.isFinite(valor) || valor < 0 || (!ehDebito && !ehCredito)) {
      invalidas += 1;
      continue;
    }
    const debito = ehDebito ? valor : 0;
    const credito = ehCredito ? valor : 0;
    debitos += debito;
    creditos += credito;
    saldo = round2(saldo + debito - credito);
    linhas.push({
      data: m.data_lancamento,
      historico: m.descricao ?? '',
      debito,
      credito,
      saldo,
    });
  }

  return {
    linhas,
    totais: {
      saldoAnterior: inicial,
      debitos: round2(debitos),
      creditos: round2(creditos),
      saldoFinal: saldo,
      movimentos: linhas.length,
      linhasInvalidas: invalidas,
    },
  };
}

const dec = (v: number) => v.toFixed(2).replace('.', ',');
const csvCell = (v: string | number): string => `"${String(v).replace(/"/g, '""')}"`;
const dataBR = (iso: string) => {
  const [a, m, d] = iso.split('-');
  return a && m && d ? `${d}/${m}/${a}` : iso;
};

export interface CabecalhoRazao {
  empresa: string;
  cnpj: string;
  conta: string;
  dataInicio: string;
  dataFim: string;
}

/** Conteúdo do CSV (separador `;`, decimal com vírgula) com cabeçalho e totais. */
export function montarCsvLivroRazao(
  cab: CabecalhoRazao,
  { linhas, totais }: LivroRazaoCalculado
): string {
  const out: string[] = [
    csvCell('LIVRO RAZÃO'),
    csvCell(`Empresa: ${cab.empresa || '—'}`),
    csvCell(`CNPJ: ${cab.cnpj || '—'}`),
    csvCell(`Conta: ${cab.conta}`),
    csvCell(`Período: ${dataBR(cab.dataInicio)} a ${dataBR(cab.dataFim)}`),
    '',
    ['Data', 'Histórico', 'Débito', 'Crédito', 'Saldo', 'D/C'].map(csvCell).join(';'),
    [
      '',
      'Saldo anterior',
      '',
      '',
      dec(Math.abs(totais.saldoAnterior)),
      naturezaSaldo(totais.saldoAnterior),
    ]
      .map(csvCell)
      .join(';'),
  ];
  for (const l of linhas) {
    out.push(
      [
        dataBR(l.data),
        l.historico,
        dec(l.debito),
        dec(l.credito),
        dec(Math.abs(l.saldo)),
        naturezaSaldo(l.saldo),
      ]
        .map(csvCell)
        .join(';')
    );
  }
  out.push('');
  out.push(
    [
      '',
      'TOTAIS DO PERÍODO',
      dec(totais.debitos),
      dec(totais.creditos),
      dec(Math.abs(totais.saldoFinal)),
      naturezaSaldo(totais.saldoFinal),
    ]
      .map(csvCell)
      .join(';')
  );
  return out.join('\n');
}

/** Nome do arquivo CSV: livro-razao_<codigo>_<ini>_a_<fim>.csv */
export function nomeArquivoLivroRazao(
  codigoConta: string,
  dataInicio: string,
  dataFim: string
): string {
  const cod = codigoConta.replace(/[^0-9A-Za-z.-]/g, '').replace(/\./g, '-') || 'conta';
  return `livro-razao_${cod}_${dataInicio}_a_${dataFim}.csv`;
}

/** Valida o período: ambas as datas ISO e início <= fim. */
export function periodoRazaoValido(dataInicio: string, dataFim: string): boolean {
  const iso = /^\d{4}-\d{2}-\d{2}$/;
  return iso.test(dataInicio) && iso.test(dataFim) && dataInicio <= dataFim;
}

const escHtml = (v: string): string =>
  v
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const moedaBR = (v: number): string =>
  v.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** Documento HTML autônomo (A4 paisagem) do Livro Razão, pronto para impressão. */
export function montarHtmlImpressaoLivroRazao(
  cab: CabecalhoRazao,
  { linhas, totais }: LivroRazaoCalculado
): string {
  const celula = (v: string, cls = '') => `<td${cls ? ` class="${cls}"` : ''}>${escHtml(v)}</td>`;
  const corpo = linhas
    .map(
      (l) =>
        `<tr>${celula(dataBR(l.data))}${celula(l.historico)}${celula(l.debito ? moedaBR(l.debito) : '', 'n')}${celula(l.credito ? moedaBR(l.credito) : '', 'n')}${celula(formatarSaldoDC(l.saldo), 'n')}</tr>`
    )
    .join('');
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Livro Razão</title>
<style>
@page{size:A4 landscape;margin:12mm}
body{font-family:Arial,sans-serif;font-size:11px;color:#111}
h1{font-size:16px;margin:0 0 4px}p{margin:2px 0}
table{width:100%;border-collapse:collapse;margin-top:10px}
th,td{border:1px solid #999;padding:3px 6px;text-align:left}
th{background:#eee}td.n,th.n{text-align:right;white-space:nowrap}
tfoot td{font-weight:bold;background:#f5f5f5}
</style></head><body>
<h1>Livro Razão</h1>
<p><b>Empresa:</b> ${escHtml(cab.empresa || '—')} &nbsp; <b>CNPJ:</b> ${escHtml(cab.cnpj || '—')}</p>
<p><b>Conta:</b> ${escHtml(cab.conta)}</p>
<p><b>Período:</b> ${dataBR(cab.dataInicio)} a ${dataBR(cab.dataFim)}</p>
<table><thead><tr><th>Data</th><th>Histórico</th><th class="n">Débito</th><th class="n">Crédito</th><th class="n">Saldo</th></tr></thead>
<tbody><tr>${celula('')}${celula('Saldo anterior')}${celula('')}${celula('')}${celula(formatarSaldoDC(totais.saldoAnterior), 'n')}</tr>${corpo}</tbody>
<tfoot><tr>${celula('')}${celula('Totais do período')}${celula(moedaBR(totais.debitos), 'n')}${celula(moedaBR(totais.creditos), 'n')}${celula(formatarSaldoDC(totais.saldoFinal), 'n')}</tr></tfoot></table>
</body></html>`;
}
