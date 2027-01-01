import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Separator } from '@/components/ui/separator';
import { Textarea } from '@/components/ui/textarea';
import { Plus, XCircle, AlertTriangle, Package, User } from 'lucide-react';
import { formatCurrency, todayISOLocal } from '@/lib/formatters';
import { useEmpresas } from '@/hooks/useFinancialData';
import { useCatalogoCclasstrib } from '@/hooks/useCatalogoCclasstrib';
import { useProdutoCclasstribPadrao } from '@/hooks/useProdutoCclasstribPadrao';
import { calcularGrupoIbscbs, resolverCclassTribPadrao } from '@/lib/nfe/grupo-ibscbs-item';
import { calcularBaseCalculo } from '@/lib/reforma-tributaria/base-calculo';
import { adaptarItem, preValidarIbscbs } from '@/lib/nfe/pre-validar-ibscbs';
import { crtDoRegime, totaisDaNota } from '@/lib/nfe/pre-validacao-nota';
import { totalizarTributos } from '@/lib/reforma-tributaria/totalizar';
import { PreValidacaoIbscbs } from './PreValidacaoIbscbs';
import {
  cclasstribManualAposTroca,
  ncmAposTrocaDeCodigo,
} from '@/lib/tributario/produtos/cclasstrib-padrao';
import { resolverNaturezaOperacaoVenda } from '@/lib/tributario/natureza-operacao';
import { UFS } from '@/lib/tributario/icms/tabelas';
import { toast } from 'sonner';
import { NotaFiscal, ItemNFe } from './nfe-types';

/** Ano do cronograma usado na estimativa local do grupo IBS/CBS. */
const ANO_REFERENCIA = new Date().getFullYear();

type CampoBase = 'vFrete' | 'vSeg' | 'vOutro' | 'vDesc' | 'vICMS' | 'vFCP' | 'vPIS' | 'vCOFINS';

/** Valores do item que somam ou descontam da base do IBS/CBS. PIS/COFINS só existem até 2026. */
const CAMPOS_BASE: ReadonlyArray<{ campo: CampoBase; rotulo: string }> = [
  { campo: 'vFrete', rotulo: 'Frete' },
  { campo: 'vSeg', rotulo: 'Seguro' },
  { campo: 'vOutro', rotulo: 'Outras Despesas' },
  { campo: 'vDesc', rotulo: 'Desconto' },
  { campo: 'vICMS', rotulo: 'ICMS' },
  { campo: 'vFCP', rotulo: 'FCP' },
  ...(ANO_REFERENCIA <= 2026
    ? ([
        { campo: 'vPIS', rotulo: 'PIS' },
        { campo: 'vCOFINS', rotulo: 'COFINS' },
      ] as const)
    : []),
];

interface NovaNFeFormProps {
  onClose: () => void;
  onSuccess: (nota: NotaFiscal) => void;
}

/** Par CST + cClassTrib escolhido para o item (padrao do produto, NCM ou manual). */
interface EnquadramentoItem {
  cst: string;
  cclasstrib: string;
}

export function NovaNFeForm({ onClose }: NovaNFeFormProps) {
  const { data: empresas = [] } = useEmpresas();
  const { opcoes, codigos, carregando, indisponivel } = useCatalogoCclasstrib();
  const { porCodigo: padraoPorCodigo } = useProdutoCclasstribPadrao();

  const [formData, setFormData] = useState({
    destinatarioNome: '',
    destinatarioCnpj: '',
    destinatarioEndereco: '',
    destinatarioUf: '',
    naturezaOperacao: 'Venda de Mercadoria',
    empresa: '',
    observacoes: '',
  });

  const [itens, setItens] = useState<ItemNFe[]>([
    {
      codigo: '',
      descricao: '',
      ncm: '',
      cfop: '5102',
      unidade: 'UN',
      quantidade: 1,
      valorUnitario: 0,
      valorTotal: 0,
    },
  ]);

  const addItem = () => {
    setItens([
      ...itens,
      {
        codigo: '',
        descricao: '',
        ncm: '',
        cfop: '5102',
        unidade: 'UN',
        quantidade: 1,
        valorUnitario: 0,
        valorTotal: 0,
      },
    ]);
  };

  const removeItem = (index: number) => {
    if (itens.length > 1) setItens(itens.filter((_, i) => i !== index));
  };

  /**
   * Base oficial do grupo IBS/CBS (art. 12 da LC 214/2025): item + frete, seguro e
   * outras despesas, menos desconto, ICMS, FCP e (em 2026) PIS/COFINS.
   */
  const calcularBaseItem = (item: ItemNFe) => {
    const { baseRG, avisos } = calcularBaseCalculo(
      { ...item, vProd: item.valorTotal },
      ANO_REFERENCIA
    );
    return {
      baseRG,
      avisos:
        item.valorTotal > 0 && item.vICMS === undefined
          ? [...avisos, 'ICMS não informado: a base do IBS/CBS pode estar acima do correto.']
          : avisos,
    };
  };

  /**
   * Recalcula o grupo IBS/CBS do item a partir do enquadramento escolhido.
   *
   * O par CST + cClassTrib e uma decisao fiscal (padrao do produto, regra por NCM
   * ou escolha manual) e sobrevive sem o catalogo da RFB: sem a linha oficial
   * nada e calculado, e nenhuma aliquota e estimada.
   */
  const comGrupo = (item: ItemNFe, enquadramento?: EnquadramentoItem | null): ItemNFe => {
    const linha = enquadramento
      ? opcoes.find((opcao) => opcao.cclasstrib === enquadramento.cclasstrib)
      : undefined;
    const grupo = linha
      ? calcularGrupoIbscbs(calcularBaseItem(item).baseRG, linha, ANO_REFERENCIA)
      : null;
    return {
      ...item,
      cClassTrib: enquadramento ? (linha?.cclasstrib ?? enquadramento.cclasstrib) : undefined,
      cstIbsCbs: enquadramento ? (linha?.cst ?? enquadramento.cst) || undefined : undefined,
      vBCIbsCbs: grupo?.vBC,
      pCBS: grupo?.pCBS,
      vCBS: grupo?.vCBS,
      pIBSUF: grupo?.pIBSUF,
      vIBSUF: grupo?.vIBSUF,
      pIBSMun: grupo?.pIBSMun,
      vIBSMun: grupo?.vIBSMun,
      vIBS: grupo?.vIBS,
    };
  };

  const enquadramentoDoCodigo = (codigo?: string | null): EnquadramentoItem | null => {
    if (!codigo) return null;
    const linha = opcoes.find((opcao) => opcao.cclasstrib === codigo);
    return { cst: linha?.cst ?? '', cclasstrib: linha?.cclasstrib ?? codigo };
  };

  const enquadramentoDoItem = (item: ItemNFe): EnquadramentoItem | null =>
    item.cClassTrib ? { cst: item.cstIbsCbs ?? '', cclasstrib: item.cClassTrib } : null;

  /**
   * Enquadramento do item depois de uma edicao. Trocar de produto descarta o
   * padrao herdado do produto anterior e preserva a escolha manual; informar o
   * NCM so decide quando o item ainda nao tem codigo escolhido.
   */
  const enquadramentoApos = (
    anterior: ItemNFe,
    campo: keyof ItemNFe,
    valor: string | number
  ): EnquadramentoItem | null => {
    if (campo === 'codigo') {
      const padrao = padraoPorCodigo(String(valor));
      if (padrao) return { cst: padrao.cst, cclasstrib: padrao.cclasstrib };
      // Sem padrao no SKU novo: a escolha manual do operador continua valendo.
      // So o padrao herdado do SKU anterior sai de cena, e a regra por NCM
      // assume o lugar dele.
      if (
        cclasstribManualAposTroca(padraoPorCodigo, {
          codigoAnterior: anterior.codigo,
          cclasstribAtual: anterior.cClassTrib,
        })
      ) {
        return enquadramentoDoItem(anterior);
      }
      return enquadramentoDoCodigo(resolverCclassTribPadrao(anterior.ncm, undefined, codigos));
    }
    if (campo === 'ncm') {
      const integral = resolverCclassTribPadrao(String(valor), anterior.cClassTrib, codigos);
      return integral ? enquadramentoDoCodigo(integral) : enquadramentoDoItem(anterior);
    }
    return enquadramentoDoItem(anterior);
  };

  const selecionarCclassTrib = (index: number, codigo: string) => {
    setItens(
      itens.map((item, i) => (i === index ? comGrupo(item, enquadramentoDoCodigo(codigo)) : item))
    );
  };

  const updateItem = (index: number, field: keyof ItemNFe, value: string | number) => {
    const newItens = [...itens];
    const anterior = newItens[index];
    newItens[index] = { ...anterior, [field]: value };
    if (field === 'quantidade' || field === 'valorUnitario') {
      newItens[index].valorTotal = newItens[index].quantidade * newItens[index].valorUnitario;
    }
    // Etapa 86: o padrao do produto traz o NCM junto, para nao exigir redigitar.
    // O NCM herdado do produto anterior nao sobrevive a troca de SKU.
    if (field === 'codigo') {
      newItens[index].ncm = ncmAposTrocaDeCodigo(padraoPorCodigo, {
        codigoAnterior: anterior.codigo,
        ncmAtual: anterior.ncm,
        codigoNovo: String(value),
      });
    }
    newItens[index] = comGrupo(newItens[index], enquadramentoApos(anterior, field, value));
    setItens(newItens);
  };

  const updateValorBase = (index: number, campo: CampoBase, texto: string) => {
    const valor = Number.parseFloat(texto);
    setItens(
      itens.map((item, i) =>
        i === index
          ? comGrupo(
              { ...item, [campo]: Number.isNaN(valor) ? undefined : valor },
              enquadramentoDoItem(item)
            )
          : item
      )
    );
  };

  const totalProdutos = itens.reduce((acc, item) => acc + item.valorTotal, 0);
  // NT 2025.002 / rejeicao 1091: vTotalTributos = soma item a item de CBS + IBS
  // (split UF/Municipio quando o item traz) + IS. Somar aliquotas sobre a base
  // agregada diverge por arredondamento.
  const totalTributos = totalizarTributos(
    itens.map((item) => ({
      valorCBS: item.vCBS ?? 0,
      valorIBS: item.vIBS ?? 0,
      valorIBSUF: item.vIBSUF,
      valorIBSMun: item.vIBSMun,
    }))
  );
  // Item com enquadramento sem linha no catalogo da RFB entra no total como zero:
  // enquanto existir, o total de IBS/CBS e parcial.
  const itensSemReferencia = itens.filter(
    (item) => item.cClassTrib && !opcoes.some((opcao) => opcao.cclasstrib === item.cClassTrib)
  ).length;
  const avisosBase = Array.from(new Set(itens.flatMap((item) => calcularBaseItem(item).avisos)));

  /** Achados da pré-validação IBS/CBS do contexto atual (etapa 54 do plano RT/RFB). */
  const empresaEmitente = empresas.find((emp) => emp.id === formData.empresa);

  /**
   * Natureza da operação e CFOP vêm das duas UFs (`lib/tributario/natureza-operacao`):
   * mesma UF = venda dentro do estado (5102), UF diferente = fora do estado (6102).
   * Sem as duas UFs não há como decidir e o CFOP anterior é preservado — nada de valor fixo.
   */
  const naturezaVenda = resolverNaturezaOperacaoVenda({
    ufEmitente: empresaEmitente?.estado,
    ufDestinatario: formData.destinatarioUf,
  });

  useEffect(() => {
    if (!naturezaVenda) return;
    setFormData((anterior) =>
      anterior.naturezaOperacao === naturezaVenda.natureza
        ? anterior
        : { ...anterior, naturezaOperacao: naturezaVenda.natureza }
    );
    setItens((anteriores) =>
      anteriores.every((item) => item.cfop === naturezaVenda.cfop)
        ? anteriores
        : anteriores.map((item) => ({ ...item, cfop: naturezaVenda.cfop }))
    );
  }, [naturezaVenda?.cfop, naturezaVenda?.natureza]);

  const preValidacao = preValidarIbscbs({
    crt: crtDoRegime(empresaEmitente?.regime_tributario),
    dataEmissao: todayISOLocal(),
    itens: itens.map((item, indice) => adaptarItem({ ...item, nItem: indice + 1 })),
    totais: totaisDaNota(itens),
    cclasstribVigentes: codigos,
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    toast.error(
      'Emissão indisponível: a integração SEFAZ ainda precisa ser homologada e confirmar protocolo real.'
    );
  };

  return (
    // Sem rolagem própria (E-131): quem rola é o DialogContent (max-h-[90vh]),
    // então o DialogHeader sticky e a barra de ações sticky ficam visíveis. Na barra,
    // margem negativa + padding (-mb-6 pb-6 / sm:-mb-10 sm:pb-10) mantém a altura e
    // cobre o padding inferior do DialogContent, sem conteúdo aparecendo por baixo.
    <form onSubmit={handleSubmit} className="space-y-6 p-1">
      <div className="flex gap-2 rounded-md border border-warning/40 bg-warning/10 p-3 text-sm text-muted-foreground">
        <AlertTriangle className="h-4 w-4 shrink-0 text-warning" />
        Esta tela não transmite NF-e até que a integração SEFAZ esteja homologada. Nenhum protocolo
        será simulado.
      </div>

      <PreValidacaoIbscbs achados={preValidacao.achados} />

      <div className="space-y-4">
        <h4 className="font-medium flex items-center gap-2">
          <User className="h-4 w-4" /> Destinatário
        </h4>
        <div className="grid grid-cols-2 gap-4">
          <div className="col-span-2">
            <Label htmlFor="destinatarioNome">Razão Social / Nome</Label>
            <Input
              id="destinatarioNome"
              value={formData.destinatarioNome}
              onChange={(e) => setFormData({ ...formData, destinatarioNome: e.target.value })}
              placeholder="Nome do destinatário"
              required
            />
          </div>
          <div>
            <Label htmlFor="destinatarioCnpj">CNPJ/CPF</Label>
            <Input
              id="destinatarioCnpj"
              value={formData.destinatarioCnpj}
              onChange={(e) => setFormData({ ...formData, destinatarioCnpj: e.target.value })}
              placeholder="00.000.000/0000-00"
              required
            />
          </div>
          <div>
            <Label htmlFor="empresa">Empresa Emitente</Label>
            <Select
              value={formData.empresa}
              onValueChange={(value) => setFormData({ ...formData, empresa: value })}
            >
              <SelectTrigger id="empresa">
                <SelectValue placeholder="Selecione" />
              </SelectTrigger>
              <SelectContent>
                {empresas.map((emp) => (
                  <SelectItem key={emp.id} value={emp.id}>
                    {emp.razao_social}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="col-span-2">
            <Label htmlFor="destinatarioEndereco">Endereço Completo</Label>
            <Input
              id="destinatarioEndereco"
              value={formData.destinatarioEndereco}
              onChange={(e) => setFormData({ ...formData, destinatarioEndereco: e.target.value })}
              placeholder="Rua, número, bairro, cidade/UF"
              required
            />
          </div>
          <div>
            <Label htmlFor="destinatarioUf">UF do Destinatário</Label>
            <Select
              value={formData.destinatarioUf}
              onValueChange={(value) => setFormData({ ...formData, destinatarioUf: value })}
            >
              <SelectTrigger id="destinatarioUf">
                <SelectValue placeholder="Selecione" />
              </SelectTrigger>
              <SelectContent>
                {UFS.map((uf) => (
                  <SelectItem key={uf} value={uf}>
                    {uf}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="flex items-end">
            <p className="text-xs text-muted-foreground">
              {naturezaVenda
                ? `CFOP ${naturezaVenda.cfop} — venda ${naturezaVenda.dentroDoEstado ? 'dentro' : 'fora'} do estado (${naturezaVenda.ufEmitente} → ${naturezaVenda.ufDestinatario})`
                : 'Escolha a empresa emitente e a UF do destinatario para resolver o CFOP.'}
            </p>
          </div>
        </div>
      </div>

      <Separator />

      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h4 className="font-medium flex items-center gap-2">
            <Package className="h-4 w-4" /> Itens da NF-e
          </h4>
          <Button type="button" variant="outline" size="sm" onClick={addItem} className="gap-1">
            <Plus className="h-3 w-3" /> Adicionar Item
          </Button>
        </div>

        {itens.map((item, index) => (
          <div key={index} className="border rounded-lg p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-muted-foreground">Item {index + 1}</span>
              {itens.length > 1 && (
                <Button
                  aria-label="Remover item"
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => removeItem(index)}
                >
                  <XCircle className="h-4 w-4 text-destructive" />
                </Button>
              )}
            </div>
            <div className="grid grid-cols-4 gap-3">
              <div>
                <Label>Código</Label>
                <Input
                  aria-label="Código"
                  value={item.codigo}
                  onChange={(e) => updateItem(index, 'codigo', e.target.value)}
                  placeholder="SKU"
                />
              </div>
              <div className="col-span-3">
                <Label>Descrição</Label>
                <Input
                  aria-label="Descrição"
                  value={item.descricao}
                  onChange={(e) => updateItem(index, 'descricao', e.target.value)}
                  placeholder="Descrição do produto"
                  required
                />
              </div>
              <div>
                <Label>NCM</Label>
                <Input
                  aria-label="NCM"
                  value={item.ncm}
                  onChange={(e) => updateItem(index, 'ncm', e.target.value)}
                  placeholder="00000000"
                />
              </div>
              <div>
                <Label htmlFor={`quantidade-${index}`}>Quantidade</Label>
                <Input
                  id={`quantidade-${index}`}
                  type="number"
                  min="1"
                  value={item.quantidade}
                  onChange={(e) =>
                    updateItem(index, 'quantidade', parseInt(e.target.value, 10) || 0)
                  }
                />
              </div>
              <div>
                <Label htmlFor={`valor-unitario-${index}`}>Valor Unitário</Label>
                <Input
                  id={`valor-unitario-${index}`}
                  type="number"
                  step="0.01"
                  min="0"
                  value={item.valorUnitario}
                  onChange={(e) =>
                    updateItem(index, 'valorUnitario', Number.parseFloat(e.target.value) || 0)
                  }
                />
              </div>
              <div>
                <Label>Total</Label>
                <Input
                  aria-label="Total"
                  value={formatCurrency(item.valorTotal)}
                  disabled
                  className="bg-muted"
                />
              </div>
            </div>

            <div className="grid grid-cols-4 gap-3">
              {CAMPOS_BASE.map(({ campo, rotulo }) => (
                <div key={campo}>
                  <Label htmlFor={`${campo}-${index}`}>{rotulo}</Label>
                  <Input
                    id={`${campo}-${index}`}
                    type="number"
                    step="0.01"
                    min="0"
                    value={item[campo] ?? ''}
                    onChange={(e) => updateValorBase(index, campo, e.target.value)}
                    placeholder="0,00"
                  />
                </div>
              ))}
              <div className="col-span-2">
                <Label htmlFor={`base-ibs-cbs-${index}`}>Base do IBS/CBS</Label>
                <Input
                  id={`base-ibs-cbs-${index}`}
                  value={formatCurrency(calcularBaseItem(item).baseRG)}
                  disabled
                  className="bg-muted"
                />
              </div>
              <p className="col-span-4 text-xs text-muted-foreground">
                Frete, seguro e outras despesas somam na base; desconto e tributos saem dela. Na
                venda para outro estado, some ao ICMS e ao FCP a parte devida ao estado de destino.
              </p>
            </div>

            <div className="grid grid-cols-4 gap-3">
              <div className="col-span-2">
                <Label>cClassTrib (LC 214/2025)</Label>
                <Select
                  value={item.cClassTrib ?? ''}
                  onValueChange={(codigo) => selecionarCclassTrib(index, codigo)}
                  disabled={carregando || opcoes.length === 0}
                >
                  <SelectTrigger aria-label="cClassTrib (LC 214/2025)">
                    <SelectValue
                      placeholder={carregando ? 'Carregando...' : 'Selecione o codigo'}
                    />
                  </SelectTrigger>
                  <SelectContent>
                    {item.cClassTrib && !opcoes.some((o) => o.cclasstrib === item.cClassTrib) && (
                      <SelectItem value={item.cClassTrib}>
                        {item.cClassTrib} (cadastro do produto)
                      </SelectItem>
                    )}
                    {opcoes.map((opcao) => (
                      <SelectItem key={opcao.cclasstrib} value={opcao.cclasstrib}>
                        {opcao.cclasstrib} — {opcao.descricao}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>CST IBS/CBS</Label>
                <Input
                  aria-label="CST IBS/CBS"
                  value={item.cstIbsCbs ?? ''}
                  disabled
                  className="bg-muted"
                  placeholder="—"
                />
              </div>
              <div>
                <Label htmlFor={`cbs-ibs-${index}`}>CBS + IBS</Label>
                <Input
                  id={`cbs-ibs-${index}`}
                  value={formatCurrency((item.vCBS ?? 0) + (item.vIBS ?? 0))}
                  disabled
                  className="bg-muted"
                />
              </div>
            </div>

            {item.cClassTrib && !opcoes.some((o) => o.cclasstrib === item.cClassTrib) && (
              <p className="text-xs text-muted-foreground">
                Enquadramento {item.cstIbsCbs}/{item.cClassTrib} vem do cadastro do produto e nao
                tem referencia no catalogo da RFB: os valores de IBS/CBS ficam pendentes, sem
                estimativa.
              </p>
            )}
          </div>
        ))}

        {indisponivel && (
          <p className="text-xs text-muted-foreground">
            Catalogo oficial de cClassTrib indisponivel: o codigo fica bloqueado ate a carga da RFB
            rodar.
          </p>
        )}

        <div className="flex justify-end gap-8">
          <div className="text-right">
            <span className="text-sm text-muted-foreground">Total dos Produtos:</span>
            <p className="text-xl font-bold text-primary">{formatCurrency(totalProdutos)}</p>
          </div>
          <div className="text-right">
            <span className="text-sm text-muted-foreground">
              CBS + IBS dos itens ({ANO_REFERENCIA}):
            </span>
            <p className="text-xl font-bold">{formatCurrency(totalTributos.totalGeral)}</p>
            {totalTributos.totalGeral > 0 && (
              <p className="text-xs text-muted-foreground">
                IBS UF {formatCurrency(totalTributos.totalIBSUF)} · IBS Mun{' '}
                {formatCurrency(totalTributos.totalIBSMun)} · CBS{' '}
                {formatCurrency(totalTributos.totalCBS)}
              </p>
            )}
            {itensSemReferencia > 0 && (
              <p className="text-xs text-warning">
                Parcial: {itensSemReferencia} {itensSemReferencia === 1 ? 'item sem' : 'itens sem'}{' '}
                referencia no catalogo da RFB.
              </p>
            )}
          </div>
        </div>

        {avisosBase.length > 0 && (
          <div className="space-y-1 text-xs text-muted-foreground">
            {avisosBase.map((aviso) => (
              <p key={aviso} className="flex gap-2">
                <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-warning" />
                {aviso}
              </p>
            ))}
          </div>
        )}
      </div>

      <Separator />

      <div>
        <Label htmlFor="observacoes">Informações Adicionais</Label>
        <Textarea
          id="observacoes"
          value={formData.observacoes}
          onChange={(e) => setFormData({ ...formData, observacoes: e.target.value })}
          placeholder="Observações, informações complementares..."
          rows={3}
        />
      </div>

      <div className="sticky -bottom-6 z-10 -mb-6 flex gap-2 bg-background/95 pb-6 pt-4 backdrop-blur-xl sm:-bottom-10 sm:-mb-10 sm:pb-10">
        <Button type="submit" className="flex-1 gap-2" disabled>
          <AlertTriangle className="h-4 w-4" /> Emissão indisponível
        </Button>
        <Button type="button" variant="outline" onClick={onClose}>
          Cancelar
        </Button>
      </div>
    </form>
  );
}
