// HOOK: IMPORTAÇÃO XML NF-e
// Upload em lote de XMLs para lançar créditos

import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { logger } from '@/lib/logger';
import { ALIQUOTAS_TRANSICAO } from '@/types/reforma-tributaria';
import { toISOLocal } from '@/lib/formatters';
import { mustSucceed } from '@/lib/supabase-write';
import {
  parseItemIbscbs,
  parseItemIs,
  parseIbscbsTotais,
  type NFeIbscbsGrupo,
  type NFeIsGrupo,
  type NFeIbscbsTotais,
} from '@/lib/nfe/parse-ibscbs';

export interface NFeParsed {
  chaveAcesso: string;
  numero: string;
  serie: string;
  dataEmissao: Date;
  cnpjEmitente: string;
  nomeEmitente: string;
  cnpjDestinatario: string;
  valorTotal: number;
  valorProdutos: number;
  valorServicos: number;
  baseCalculoICMS: number;
  valorICMS: number;
  baseCalculoIPI?: number;
  valorIPI?: number;
  valorPIS?: number;
  valorCOFINS?: number;
  cfop: string;
  naturezaOperacao: string;
  itens: NFeItem[];
  /** Grupo IBS/CBS/IS por item (etapa 41): presente quando o XML traz o grupo. */
  ibscbs?: NFeIbscbsTotais;
  status: 'pendente' | 'importado' | 'erro';
  mensagemErro?: string;
}

export interface NFeItem {
  codigo: string;
  descricao: string;
  ncm: string;
  cfop: string;
  quantidade: number;
  valorUnitario: number;
  valorTotal: number;
  valorICMS?: number;
  valorIPI?: number;
  valorPIS?: number;
  valorCOFINS?: number;
  /** Grupo IBS/CBS do item (etapa 41). */
  ibscbs?: NFeIbscbsGrupo;
  /** Grupo IS do item (etapa 41). */
  is?: NFeIsGrupo;
}

export interface ResultadoImportacao {
  total: number;
  sucesso: number;
  erros: number;
  creditosGerados: {
    cbs: number;
    ibs: number;
    total: number;
  };
  nfesProcessadas: NFeParsed[];
}

export function useImportacaoXMLNFe(empresaId: string) {
  const queryClient = useQueryClient();
  const [arquivos, setArquivos] = useState<File[]>([]);
  const [nfesParsed, setNfesParsed] = useState<NFeParsed[]>([]);
  const [isProcessando, setIsProcessando] = useState(false);
  const [progresso, setProgresso] = useState(0);

  // Parser de XML NF-e
  const parseXML = (xmlContent: string): NFeParsed | null => {
    try {
      const parser = new DOMParser();
      const doc = parser.parseFromString(xmlContent, 'text/xml');

      const nfe = doc.querySelector('NFe, nfeProc');
      if (!nfe) {
        throw new Error('XML não é uma NF-e válida');
      }

      const infNFe = doc.querySelector('infNFe');
      const ide = doc.querySelector('ide');
      const emit = doc.querySelector('emit');
      const dest = doc.querySelector('dest');
      const total = doc.querySelector('total ICMSTot');

      const chaveAcesso = infNFe?.getAttribute('Id')?.replace('NFe', '') || '';
      const numero = ide?.querySelector('nNF')?.textContent || '';
      const serie = ide?.querySelector('serie')?.textContent || '';
      const dataEmissao = new Date(ide?.querySelector('dhEmi')?.textContent || '');
      const cnpjEmitente = emit?.querySelector('CNPJ')?.textContent || '';
      const nomeEmitente = emit?.querySelector('xNome')?.textContent || '';
      const cnpjDestinatario = dest?.querySelector('CNPJ')?.textContent || '';

      const valorTotal = parseFloat(total?.querySelector('vNF')?.textContent || '0');
      const valorProdutos = parseFloat(total?.querySelector('vProd')?.textContent || '0');
      const baseCalculoICMS = parseFloat(total?.querySelector('vBC')?.textContent || '0');
      const valorICMS = parseFloat(total?.querySelector('vICMS')?.textContent || '0');
      const valorPIS = parseFloat(total?.querySelector('vPIS')?.textContent || '0');
      const valorCOFINS = parseFloat(total?.querySelector('vCOFINS')?.textContent || '0');

      const itensXML = doc.querySelectorAll('det');
      const itens: NFeItem[] = Array.from(itensXML).map((item) => {
        const ibscbs = parseItemIbscbs(item);
        const is = parseItemIs(item);
        const nfeItem: NFeItem = {
          codigo: item.querySelector('prod cProd')?.textContent || '',
          descricao: item.querySelector('prod xProd')?.textContent || '',
          ncm: item.querySelector('prod NCM')?.textContent || '',
          cfop: item.querySelector('prod CFOP')?.textContent || '',
          quantidade: parseFloat(item.querySelector('prod qCom')?.textContent || '0'),
          valorUnitario: parseFloat(item.querySelector('prod vUnCom')?.textContent || '0'),
          valorTotal: parseFloat(item.querySelector('prod vProd')?.textContent || '0'),
          valorICMS: parseFloat(item.querySelector('imposto ICMS vICMS')?.textContent || '0'),
          valorPIS: parseFloat(item.querySelector('imposto PIS vPIS')?.textContent || '0'),
          valorCOFINS: parseFloat(item.querySelector('imposto COFINS vCOFINS')?.textContent || '0'),
        };
        if (ibscbs) nfeItem.ibscbs = ibscbs;
        if (is) nfeItem.is = is;
        return nfeItem;
      });

      const ibscbsTotais = infNFe ? parseIbscbsTotais(infNFe) : undefined;

      const cfop = itens[0]?.cfop || '';
      const naturezaOperacao = ide?.querySelector('natOp')?.textContent || '';

      return {
        chaveAcesso,
        numero,
        serie,
        dataEmissao,
        cnpjEmitente,
        nomeEmitente,
        cnpjDestinatario,
        valorTotal,
        valorProdutos,
        valorServicos: 0,
        baseCalculoICMS,
        valorICMS,
        valorPIS,
        valorCOFINS,
        cfop,
        naturezaOperacao,
        itens,
        ibscbs: ibscbsTotais,
        status: 'pendente',
      };
    } catch (error: unknown) {
      logger.error('Erro ao parsear XML:', error);
      return null;
    }
  };

  // Processar arquivos selecionados
  const processarArquivos = async (files: FileList | File[]) => {
    setIsProcessando(true);
    setProgresso(0);
    const fileArray = Array.from(files);
    setArquivos(fileArray);

    const nfes: NFeParsed[] = [];

    for (let i = 0; i < fileArray.length; i++) {
      const file = fileArray[i];
      try {
        const content = await file.text();
        const nfe = parseXML(content);

        if (nfe) {
          nfes.push(nfe);
        } else {
          nfes.push({
            chaveAcesso: '',
            numero: file.name,
            serie: '',
            dataEmissao: new Date(),
            cnpjEmitente: '',
            nomeEmitente: '',
            cnpjDestinatario: '',
            valorTotal: 0,
            valorProdutos: 0,
            valorServicos: 0,
            baseCalculoICMS: 0,
            valorICMS: 0,
            cfop: '',
            naturezaOperacao: '',
            itens: [],
            status: 'erro',
            mensagemErro: 'Erro ao processar arquivo XML',
          });
        }
      } catch {
        nfes.push({
          chaveAcesso: '',
          numero: file.name,
          serie: '',
          dataEmissao: new Date(),
          cnpjEmitente: '',
          nomeEmitente: '',
          cnpjDestinatario: '',
          valorTotal: 0,
          valorProdutos: 0,
          valorServicos: 0,
          baseCalculoICMS: 0,
          valorICMS: 0,
          cfop: '',
          naturezaOperacao: '',
          itens: [],
          status: 'erro',
          mensagemErro: 'Arquivo inválido',
        });
      }

      setProgresso(((i + 1) / fileArray.length) * 100);
    }

    setNfesParsed(nfes);
    setIsProcessando(false);

    const sucessos = nfes.filter((n) => n.status === 'pendente').length;
    toast.success(`${sucessos} de ${nfes.length} XMLs processados com sucesso`);
  };

  // Importar NF-es para o banco
  const importarNFes = useMutation({
    mutationFn: async (): Promise<ResultadoImportacao> => {
      const { data: userData } = await supabase.auth.getUser();
      if (!userData.user) throw new Error('Usuário não autenticado');

      const ano = new Date().getFullYear();
      const aliquotas = ALIQUOTAS_TRANSICAO.find((a) => a.ano === ano) || ALIQUOTAS_TRANSICAO[0];

      let sucesso = 0;
      let erros = 0;
      let totalCBS = 0;
      let totalIBS = 0;
      const processadas = [...nfesParsed];

      for (let i = 0; i < processadas.length; i++) {
        const nfe = processadas[i];
        if (nfe.status === 'erro') {
          erros++;
          continue;
        }

        try {
          // Etapa 43: o crédito vem do que a nota destacou (`total/IBSCBSTot`),
          // não de uma estimativa pelo ano corrente. `new Date().getFullYear()`
          // usava o ano do relógio: reimportar em janeiro uma nota de dezembro
          // creditava pela alíquota do ano novo, e o valor nunca batia com o
          // documento fiscal. Só quando o XML realmente não traz o grupo
          // (nota anterior a 2026) a estimativa entra — e marcada como
          // `estimado`, para não se confundir com crédito apurado.
          //
          // `parseIbscbsTotais` sempre devolve um objeto (com campos
          // `undefined` quando o grupo não existe), então a presença do grupo é
          // o valor numérico, não a existência do objeto.
          const vCBS = nfe.ibscbs?.vCBS;
          const vIBS = nfe.ibscbs?.vIBS;
          const temGrupo = vCBS !== undefined || vIBS !== undefined;
          const cbsCalculado = vCBS ?? (temGrupo ? 0 : nfe.valorProdutos * (aliquotas.cbs / 100));
          const ibsCalculado = vIBS ?? (temGrupo ? 0 : nfe.valorProdutos * (aliquotas.ibs / 100));

          const competencia = `${nfe.dataEmissao.getFullYear()}-${String(nfe.dataEmissao.getMonth() + 1).padStart(2, '0')}`;

          // Nota e créditos numa transação só. Antes eram duas requisições, e
          // o PostgREST abre uma transação por requisição: se o insert dos
          // créditos falhasse, a nota já estava gravada e `chave_acesso` é
          // UNIQUE — a reimportação batia em 23505 e a nota ficava sem crédito
          // para sempre. Havia um delete compensatório para isso, que por sua
          // vez também podia falhar. Com a função, falhar no crédito desfaz a
          // nota pelo próprio ROLLBACK: não existe estado intermediário a
          // compensar, nem mensagem de "remova manualmente".
          //
          // A função valida cada chave do payload contra
          // `information_schema.columns` e levanta
          // `colunas_inexistentes_em_notas_fiscais` — deriva de schema falha
          // alto em vez de descartar o campo em silêncio.
          const creditos: Array<{
            tipo_tributo: string;
            valor_credito: number;
            saldo_disponivel: number;
            data_origem: string;
            competencia_origem: string;
            status: string;
            origem: 'xml_destacado' | 'estimado';
            efeito_tributario: boolean;
            ano_fato_gerador: number;
          }> = [];

          // `data_origem` é DATE. `toISOString()` convertia para UTC: uma nota
          // emitida à noite no fim do mês virava o dia 1º do mês seguinte,
          // divergindo do `competencia_origem` logo acima, que usa os getters
          // locais.
          const creditoBase = {
            data_origem: toISOLocal(nfe.dataEmissao),
            competencia_origem: competencia,
            status: 'disponivel',
            origem: (temGrupo ? 'xml_destacado' : 'estimado') as 'xml_destacado' | 'estimado',
            efeito_tributario: temGrupo,
            ano_fato_gerador: nfe.dataEmissao.getFullYear(),
          };

          if (cbsCalculado > 0) {
            creditos.push({
              ...creditoBase,
              tipo_tributo: 'CBS',
              valor_credito: cbsCalculado,
              saldo_disponivel: cbsCalculado,
            });
          }

          if (ibsCalculado > 0) {
            creditos.push({
              ...creditoBase,
              tipo_tributo: 'IBS',
              valor_credito: ibsCalculado,
              saldo_disponivel: ibsCalculado,
            });
          }

          await mustSucceed(
            supabase.rpc('registrar_nfe_com_creditos', {
              p_empresa_id: empresaId,
              p_nota: {
                numero: nfe.numero,
                serie: nfe.serie || '1',
                cliente_nome: nfe.nomeEmitente,
                cliente_cnpj: nfe.cnpjEmitente,
                data_emissao: toISOLocal(nfe.dataEmissao),
                valor_total: nfe.valorTotal,
                valor_produtos: nfe.valorProdutos,
                valor_icms: nfe.valorICMS,
                chave_acesso: nfe.chaveAcesso,
                natureza_operacao: nfe.naturezaOperacao || 'Compra para comercialização',
                status: 'autorizada',
                created_by: userData.user.id,
              },
              p_creditos: creditos,
            }),
            `registrar a nota ${nfe.numero} e seus créditos de CBS/IBS`
          );

          // Os totais só sobem depois do crédito confirmado. Antes, o
          // incremento acontecia mesmo com o insert falhando em silêncio: o
          // resumo da importação anunciava crédito que não existia no banco.
          totalCBS += cbsCalculado;
          totalIBS += ibsCalculado;

          processadas[i] = { ...nfe, status: 'importado' };
          sucesso++;
        } catch (error: unknown) {
          processadas[i] = { ...nfe, status: 'erro', mensagemErro: (error as Error).message };
          erros++;
        }
      }

      setNfesParsed(processadas);

      return {
        total: processadas.length,
        sucesso,
        erros,
        creditosGerados: {
          cbs: totalCBS,
          ibs: totalIBS,
          total: totalCBS + totalIBS,
        },
        nfesProcessadas: processadas,
      };
    },
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: ['notas-fiscais'] });
      queryClient.invalidateQueries({ queryKey: ['creditos-tributarios'] });
      toast.success(
        `${result.sucesso} NF-e importadas. Créditos: R$ ${result.creditosGerados.total.toFixed(2)}`
      );
    },
    onError: (error: Error) => {
      toast.error('Erro na importação: ' + error.message);
    },
  });

  const limparArquivos = () => {
    setArquivos([]);
    setNfesParsed([]);
    setProgresso(0);
  };

  const removerNFe = (chaveAcesso: string) => {
    setNfesParsed((prev) => prev.filter((n) => n.chaveAcesso !== chaveAcesso));
  };

  return {
    arquivos,
    nfesParsed,
    isProcessando,
    progresso,
    processarArquivos,
    importarNFes,
    limparArquivos,
    removerNFe,
  };
}

export default useImportacaoXMLNFe;
