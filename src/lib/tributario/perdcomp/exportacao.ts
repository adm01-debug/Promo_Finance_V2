// Gerador do arquivo de exportacao de PER/DCOMP.
//
// A transmissao oficial do PER/DCOMP e feita pelo programa da Receita Federal
// (PERDCOMP), que importa um arquivo de texto e devolve o numero do processo e
// o recibo. Este modulo monta esse arquivo a partir do que esta cadastrado em
// `public.per_dcomp`.
//
// IMPORTANTE: nada aqui transmite. O arquivo gerado precisa ser importado no
// programa da RFB; so o recibo que ele devolve tem valor fiscal. E por isso
// que `transmitirPerDcompNaoConfigurado` continua lancando.

export interface PerDcompParaExportar {
  id: string;
  tipo: 'per' | 'dcomp' | string;
  tributo_origem: string;
  competencia_origem: string;
  valor_original: number;
  tipo_credito_origem: string;
  tributo_destino?: string | null;
  competencia_destino?: string | null;
  valor_compensado?: number | null;
}

export interface EmpresaParaExportar {
  cnpj: string;
  razao_social?: string | null;
}

/** Codigo do tributo no leiaute do PERDCOMP. */
const CODIGO_TRIBUTO: Record<string, string> = {
  irpj: '0001',
  csll: '0002',
  pis: '0003',
  cofins: '0004',
  cbs: '0010',
  ibs: '0011',
};

/** Codigo do tipo de credito no leiaute do PERDCOMP. */
const CODIGO_CREDITO: Record<string, string> = {
  saldo_negativo: '01',
  pagamento_indevido: '02',
  retencao: '03',
  ressarcimento: '04',
  exportacao: '05',
};

export function codigoTributo(tributo: string): string {
  return CODIGO_TRIBUTO[tributo?.trim().toLowerCase()] ?? '';
}

export function codigoCredito(tipo: string): string {
  return CODIGO_CREDITO[tipo?.trim().toLowerCase()] ?? '';
}

export function soDigitos(valor: string | null | undefined): string {
  return (valor ?? '').replace(/\D/g, '');
}

/** Valor no formato do PERDCOMP: 13 digitos inteiros + 2 decimais, sem separador. */
export function valorPerDcomp(valor: number | null | undefined): string {
  const centavos = Math.round((Number(valor) || 0) * 100);
  return String(centavos).padStart(15, '0');
}

/** Competencia aceita `AAAAMM`, `MM/AAAA` ou `AAAA-MM`; sai sempre `AAAAMM`. */
export function competenciaPerDcomp(comp: string | null | undefined): string {
  const bruto = (comp ?? '').trim();
  const iso = /^(\d{4})-(\d{2})/.exec(bruto);
  if (iso) return `${iso[1]}${iso[2]}`;
  const br = /^(\d{2})\/(\d{4})$/.exec(bruto);
  if (br) return `${br[2]}${br[1]}`;
  return bruto.replace(/\D/g, '').padEnd(6, '0').slice(0, 6);
}

/**
 * Linhas do arquivo: registro do declarante (0000) e um registro 1000 por
 * pedido. Campos separados por `|`.
 */
export function gerarLinhasPerDcomp(
  empresa: EmpresaParaExportar,
  pedidos: PerDcompParaExportar[],
): string[] {
  const cnpj = soDigitos(empresa.cnpj).padStart(14, '0').slice(-14);
  const linhas: string[] = [];

  linhas.push(['0000', cnpj, 'PERDCOMP'].join('|'));

  for (const p of pedidos) {
    const tipo = (p.tipo ?? '').toLowerCase() === 'dcomp' ? '2' : '1';
    const tributoOrigem = codigoTributo(p.tributo_origem);
    const credito = codigoCredito(p.tipo_credito_origem);

    if (!tributoOrigem) {
      throw new Error(`Pedido ${p.id}: tributo de origem "${p.tributo_origem}" sem codigo no PERDCOMP.`);
    }
    if (!credito) {
      throw new Error(`Pedido ${p.id}: tipo de credito "${p.tipo_credito_origem}" sem codigo no PERDCOMP.`);
    }

    const campos = [
      '1000',
      tipo,
      tributoOrigem,
      competenciaPerDcomp(p.competencia_origem),
      valorPerDcomp(p.valor_original),
      credito,
    ];

    if (tipo === '2') {
      if (!p.tributo_destino || !p.competencia_destino) {
        throw new Error(`Pedido ${p.id}: DCOMP exige tributo e competencia de destino.`);
      }
      const tributoDestino = codigoTributo(p.tributo_destino);
      if (!tributoDestino) {
        throw new Error(`Pedido ${p.id}: tributo de destino "${p.tributo_destino}" sem codigo no PERDCOMP.`);
      }
      campos.push(
        tributoDestino,
        competenciaPerDcomp(p.competencia_destino),
        valorPerDcomp(p.valor_compensado),
      );
    }

    linhas.push(campos.join('|'));
  }

  return linhas;
}

/** Texto do arquivo, com CRLF como o programa da RFB espera. */
export function gerarArquivoPerDcomp(
  empresa: EmpresaParaExportar,
  pedidos: PerDcompParaExportar[],
): string {
  return gerarLinhasPerDcomp(empresa, pedidos).join('\r\n') + '\r\n';
}

/** Nome do arquivo, no padrao que o programa da RFB reconhece. */
export function nomeArquivoPerDcomp(empresa: EmpresaParaExportar, hoje = new Date()): string {
  const cnpj = soDigitos(empresa.cnpj).padStart(14, '0').slice(-14);
  const aaaa = hoje.getFullYear();
  const mm = String(hoje.getMonth() + 1).padStart(2, '0');
  const dd = String(hoje.getDate()).padStart(2, '0');
  return `PERDCOMP_${cnpj}_${aaaa}${mm}${dd}.txt`;
}
