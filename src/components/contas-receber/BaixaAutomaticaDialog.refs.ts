/**
 * Identidade de um crédito do extrato para o checkpoint de importação (N-131).
 *
 * O parser não garante referência estável entre leituras, então a ref é
 * derivada dos campos que o banco publica. Extraído do dialog para poder ser
 * testado e reusado sem arrastar o componente inteiro.
 */
import { toISOLocal } from '@/lib/formatters';
import type { TransacaoOFX } from '@/lib/ofx-parser';

/**
 * Identidade estável do crédito para o checkpoint (N-131): o id do parser
 * muda a cada leitura. Crédito já liquidado numa execução anterior do mesmo
 * arquivo não pode voltar ao lote — o título dele já saiu das candidatas e
 * o crédito viraria divergência ou quitaria outro título.
 */
export const refCredito = (t: TransacaoOFX) =>
  `${t.numeroReferencia ?? ''}|${toISOLocal(t.data)}|${t.valor}|${t.descricao.slice(0, 30)}`;

/**
 * Refs únicas dentro do arquivo: sem FITID (CSV), dois créditos do mesmo
 * dia, valor e descrição teriam a mesma ref e o segundo seria pulado como
 * "já baixado". A n-ésima ocorrência no arquivo desempata — reler o mesmo
 * arquivo dá a mesma ordem.
 */
export const refsDoArquivo = (transacoes: TransacaoOFX[]) => {
  const vistas = new Map<string, number>();
  const refs = new Map<TransacaoOFX, string>();
  for (const t of transacoes) {
    const base = refCredito(t);
    const n = (vistas.get(base) ?? 0) + 1;
    vistas.set(base, n);
    refs.set(t, `${base}#${n}`);
  }
  return refs;
};
