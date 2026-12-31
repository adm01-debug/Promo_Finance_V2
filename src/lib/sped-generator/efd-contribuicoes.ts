import { format } from 'date-fns';
import { parseDateOnly } from '@/lib/formatters';
import {
  formatarCNPJ,
  formatarValorSPED as formatarValor,
  gerarLinhaSPED,
  type CreditoTributario,
  type DadosEmpresa,
  type OperacaoTributavel,
} from './core';

/** CST de PIS/COFINS conforme a operação. Devolve [cst, codigoConta]. */
function cstDaOperacao(tipoOperacao: string): { cst: string; conta: string } {
  const t = (tipoOperacao || '').toLowerCase();
  if (t.includes('credito') || t.includes('crédito'))
    return { cst: '50', conta: 'PIS/COFINS - credito' };
  if (t.includes('isent') || t.includes('imune'))
    return { cst: '49', conta: 'PIS/COFINS - isento' };
  if (t.includes('monofas')) return { cst: '04', conta: 'PIS/COFINS - monofasico' };
  if (t.includes('aliquota_zero') || t.includes('alíquota_zero')) {
    return { cst: '06', conta: 'PIS/COFINS - aliquota zero' };
  }
  return { cst: '01', conta: 'PIS/COFINS - operacao tributavel' };
}

/** Agrupa linhas em [{registro, quantidade}] na ordem em que aparecem. */
function contarRegistros(linhas: string[]): Array<{ tipo: string; qtd: number }> {
  const ordem: string[] = [];
  const mapa = new Map<string, number>();
  for (const l of linhas) {
    const tipo = l.split('|')[1];
    if (tipo === '9900' || tipo === '9999') continue;
    if (!mapa.has(tipo)) {
      mapa.set(tipo, 0);
      ordem.push(tipo);
    }
    mapa.set(tipo, (mapa.get(tipo) ?? 0) + 1);
  }
  return ordem.map((tipo) => ({ tipo, qtd: mapa.get(tipo) ?? 0 }));
}

/**
 * Gera o arquivo EFD-Contribuições da competência.
 *
 * Blocos escritos:
 *  - 0000/0001 — abertura e dados da empresa
 *  - C100/C170/C190 — as operações tributáveis (documento e itens)
 *  - M200/M210 — consolidação do PIS/COFINS do período (só PIS/COFINS; IBS/CBS
 *    não são declarados na EFD-Contribuições)
 *  - 9001 — relação de documentos e a mensagem de abertura
 *  - 9900 — contagem de cada tipo de registro, gerada a partir do próprio
 *    arquivo (antes ficava fixa em "0000, 1", o que já seria rejeitado)
 *  - 9999 — total de linhas
 *
 * Os valores de PIS/COFINS são os que existem na operação (`pis_valor`,
 * `cofins_valor`), somados. O que não estiver cadastrado na operação sai como
 * 0,00 — o arquivo não inventa valor.
 */
export function gerarEFD_Contribuicoes(
  empresa: DadosEmpresa,
  competencia: string,
  operacoes: OperacaoTributavel[],
  _creditos: CreditoTributario[]
): string {
  const linhas: string[] = [];
  const [ano, mes] = competencia.split('-');
  const dataInicio = `01${mes}${ano}`;
  const dataFim = format(new Date(Number(ano), Number(mes), 0), 'ddMMyyyy');

  linhas.push(
    gerarLinhaSPED({
      tipo: '0000',
      campos: [
        '006',
        '0',
        dataInicio,
        dataFim,
        empresa.razaoSocial.substring(0, 100),
        formatarCNPJ(empresa.cnpj),
        // FIS-19: UF vazia não pode virar 'SP' — o arquivo mentiria sobre a
        // origem e a entrega seria rejeitada. Sem UF, o campo fica vazio e a
        // UI bloqueia a geração antes de chegar aqui.
        empresa.uf || '',
        empresa.codMunicipio || '',
        '',
        '1',
        '1',
      ],
    })
  );

  linhas.push(gerarLinhaSPED({ tipo: '0001', campos: ['0'] }));

  // ---- Bloco C: operações tributáveis -------------------------------------
  linhas.push(gerarLinhaSPED({ tipo: 'C001', campos: [operacoes.length ? '1' : '0'] }));

  let totalPis = 0;
  let totalCofins = 0;
  let basePisCofins = 0;

  for (const op of operacoes) {
    const { cst } = cstDaOperacao(op.tipo_operacao);
    // O tipo OperacaoTributavel nao expoe pis/cofins (o seletor da tela so
    // pede o que o Reforma Tributaria usa); leio pelas chaves da tabela real,
    // com 0 quando o banco nao trouxe.
    const bruto = op as unknown as Record<string, unknown>;
    const pis = Number(bruto.pis_valor ?? 0) || 0;
    const cofins = Number(bruto.cofins_valor ?? 0) || 0;
    const base = Number(bruto.base_calculo ?? op.valor_operacao ?? 0) || 0;

    totalPis += pis;
    totalCofins += cofins;
    basePisCofins += base;

    linhas.push(
      gerarLinhaSPED({
        tipo: 'C100',
        campos: [
          '0', // ind_oper: 0 = entrada/credito, 1 = saida/debito
          '1', // ind_emit
          (op.participante_cnpj || '').replace(/\D/g, '').padStart(14, '0'),
          '55', // COD_PART / codigo do modelo — NF-e
          '00', // serie
          op.documento_numero || '',
          op.documento_chave || '',
          op.data_operacao ? format(parseDateOnly(op.data_operacao), 'ddMMyyyy') : '',
          '',
          formatarValor(base),
          '',
          '',
          '',
          '',
          '',
          '',
          '',
        ],
      })
    );

    linhas.push(
      gerarLinhaSPED({
        tipo: 'C170',
        campos: [
          '1', // num_item
          '', // cod_item
          '',
          (op.descricao || '').substring(0, 100),
          formatarValor(base),
          formatarValor(base),
          '0,00', // desconto
          '0,00', // abatimento
          '',
          '',
          '',
          '',
          '',
          '',
          '',
          '',
          formatarValor(pis),
          cst,
          formatarValor(base),
          formatarValor(Number(bruto.pis_aliquota ?? 0) || 0),
          formatarValor(cofins),
          cst,
          formatarValor(base),
          formatarValor(Number(bruto.cofins_aliquota ?? 0) || 0),
        ],
      })
    );

    linhas.push(
      gerarLinhaSPED({
        tipo: 'C190',
        campos: [
          cst,
          '0,00',
          formatarValor(base),
          cst,
          formatarValor(Number(bruto.pis_aliquota ?? 0) || 0),
          '0,00',
          '0,00',
        ],
      })
    );
  }

  linhas.push(
    gerarLinhaSPED({
      tipo: 'C990',
      campos: [String(linhas.filter((l) => l.startsWith('|C')).length + 1)],
    })
  );

  // ---- Bloco M: consolidação do PIS/COFINS --------------------------------
  linhas.push(gerarLinhaSPED({ tipo: 'M001', campos: ['1'] }));
  linhas.push(
    gerarLinhaSPED({
      tipo: 'M200',
      campos: [
        formatarValor(0), // vl_tot_cont_nc_per
        formatarValor(0), // vl_tot_cred_desc
        formatarValor(basePisCofins), // vl_tot_cont_nc_dev_per
        formatarValor(0), // vl_tot_cont_nc_dev_ant
        formatarValor(0), // vl_tot_cont_nc_per_ant
        formatarValor(basePisCofins), // vl_tot_cont_nc
        formatarValor(0), // vl_tot_cred_desc
        formatarValor(0), // vl_tot_cred_desc_ant
        formatarValor(0), // vl_tot_cred_desc
        formatarValor(totalPis + totalCofins), // vl_tot_contrib_per
        '0,00', // vl_tot_contrib_nc_per
        '0,00', // vl_tot_contrib_nc_dev_ant
        '0,00', // vl_tot_contrib_nc_ant
        '0,00', // vl_tot_contrib_nc
        formatarValor(totalPis + totalCofins), // vl_tot_contrib
      ],
    })
  );
  linhas.push(
    gerarLinhaSPED({
      tipo: 'M210',
      campos: [
        '0,00', // vl_unid_contrib_prev
        '0,00', // quant_bc_contrib_prev
        '0,00', // vl_unid_contrib
        formatarValor(basePisCofins),
        formatarValor(totalPis), // vl_contrib_apr
        formatarValor(basePisCofins), // vl_contrib_apr_bc
        formatarValor(totalCofins), // vl_contrib_total
        cstDaOperacao(operacoes[0]?.tipo_operacao || '').cst,
      ],
    })
  );
  linhas.push(
    gerarLinhaSPED({
      tipo: 'M990',
      campos: [String(linhas.filter((l) => l.startsWith('|M')).length + 1)],
    })
  );

  // ---- Blocos vazios que continuam obrigatórios ---------------------------
  for (const bloco of ['A', 'D', 'F']) {
    linhas.push(gerarLinhaSPED({ tipo: `${bloco}001`, campos: ['0'] }));
    linhas.push(gerarLinhaSPED({ tipo: `${bloco}990`, campos: ['2'] }));
  }

  // ---- Bloco 9: contagem e encerramento -----------------------------------
  // 9001 declara o documento quando ha operacoes; o 9900 o conta junto
  linhas.push(
    gerarLinhaSPED(
      operacoes.length
        ? { tipo: '9001', campos: ['1', operacoes[0].documento_numero || ''] }
        : { tipo: '9001', campos: ['0'] }
    )
  );

  const contagem = contarRegistros(linhas);
  contagem.push({ tipo: '9900', qtd: contagem.length + 1 });
  for (const c of contagem) {
    linhas.push(gerarLinhaSPED({ tipo: '9900', campos: [c.tipo, String(c.qtd)] }));
  }
  linhas.push(gerarLinhaSPED({ tipo: '9999', campos: [String(linhas.length + 1)] }));

  return linhas.join('\r\n');
}
