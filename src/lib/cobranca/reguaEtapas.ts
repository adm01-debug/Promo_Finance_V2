/**
 * Regras de negócio das etapas da régua de cobrança (`regua_cobranca_etapas`).
 *
 * Convenção do deslocamento (`dias_offset`): é o número de dias DESDE o vencimento,
 * o mesmo contrato do executor (`dataAlvoUtc` em `executar-regua-cobranca/domain.ts`):
 *   - negativo → antes do vencimento (-3 = três dias antes);
 *   - 0        → no dia do vencimento;
 *   - positivo → depois do vencimento (7 = sete dias de atraso).
 *
 * Tudo aqui é função pura (sem rede, sem relógio implícito) para ser testável.
 */

export const DIAS_OFFSET_MIN = -365;
export const DIAS_OFFSET_MAX = 365;

export interface EtapaRegua {
  id: string;
  regua_id: string;
  template_id: string;
  dias_offset: number;
  ordem: number;
  ativo: boolean;
}

/** Rascunho de etapa (formulário): campos ainda podem estar vazios/inválidos. */
export interface EtapaRascunho {
  id?: string;
  template_id: string | null | undefined;
  dias_offset: number | null | undefined;
  ordem: number;
  ativo: boolean;
}

export interface TemplateRegua {
  id: string;
  nome: string;
  canal: string;
  ativo: boolean;
  assunto?: string | null;
  corpo?: string | null;
}

export type CodigoProblema =
  | 'template_obrigatorio'
  | 'template_inexistente'
  | 'template_inativo'
  | 'offset_invalido'
  | 'offset_fora_da_faixa'
  | 'offset_duplicado'
  | 'ordem_duplicada'
  | 'ordem_fora_da_cronologia';

export interface ProblemaEtapa {
  codigo: CodigoProblema;
  severidade: 'erro' | 'aviso';
  mensagem: string;
  /** Posição (0-based) da etapa no vetor recebido. */
  indice: number;
}

export interface ResultadoValidacao {
  valido: boolean;
  erros: ProblemaEtapa[];
  avisos: ProblemaEtapa[];
}

const ehInteiro = (n: unknown): n is number => typeof n === 'number' && Number.isInteger(n);

/** Campo de texto do formulário -> deslocamento (`null` quando vazio; `NaN` se não for número). */
export const offsetDoTexto = (texto: string): number | null =>
  texto.trim() === '' ? null : Number(texto);

/** Texto humano do deslocamento: "3 dias antes", "No dia do vencimento", "1 dia depois". */
export function descreverOffset(offset: number): string {
  if (offset === 0) return 'No dia do vencimento';
  const abs = Math.abs(offset);
  const unidade = abs === 1 ? 'dia' : 'dias';
  return `${abs} ${unidade} ${offset < 0 ? 'antes' : 'depois'}`;
}

/** Soma `dias` a uma data ISO (`YYYY-MM-DD`) em UTC, sem depender do fuso do navegador. */
export function somarDias(dataIso: string, dias: number): string {
  const [ano, mes, dia] = dataIso.split('-').map(Number);
  const base = new Date(Date.UTC(ano, mes - 1, dia + dias));
  return base.toISOString().slice(0, 10);
}

/** Data de hoje em UTC (`YYYY-MM-DD`): é o "hoje" do executor da régua. */
export function hojeUtcIso(agora: Date = new Date()): string {
  return agora.toISOString().slice(0, 10);
}

/**
 * Valida o conjunto de etapas de UMA régua.
 *
 * Erros (impedem salvar):
 *  - template obrigatório, existente e da mesma empresa (o vetor `templates` já vem filtrado);
 *  - deslocamento inteiro entre -365 e 365;
 *  - mesmo deslocamento duas vezes para o mesmo canal entre etapas ativas (o cliente
 *    receberia a mesma cobrança duplicada no mesmo dia);
 *  - `ordem` repetida.
 * Avisos (não impedem):
 *  - template inativo (o executor não tem o que enviar);
 *  - `ordem` que contradiz a cronologia dos deslocamentos.
 */
export function validarEtapasRegua(
  etapas: readonly EtapaRascunho[],
  templates: readonly TemplateRegua[]
): ResultadoValidacao {
  const problemas: ProblemaEtapa[] = [];
  const porTemplate = new Map(templates.map((t) => [t.id, t]));
  const add = (
    indice: number,
    codigo: CodigoProblema,
    severidade: 'erro' | 'aviso',
    mensagem: string
  ) => problemas.push({ indice, codigo, severidade, mensagem });

  etapas.forEach((etapa, i) => {
    const template = etapa.template_id ? porTemplate.get(etapa.template_id) : undefined;
    if (!etapa.template_id) {
      add(i, 'template_obrigatorio', 'erro', 'Escolha o template de mensagem da etapa.');
    } else if (!template) {
      add(i, 'template_inexistente', 'erro', 'O template escolhido não existe para esta empresa.');
    } else if (!template.ativo && etapa.ativo) {
      add(
        i,
        'template_inativo',
        'aviso',
        `O template "${template.nome}" está inativo: a etapa não enviará nada até reativá-lo.`
      );
    }

    if (!ehInteiro(etapa.dias_offset)) {
      add(i, 'offset_invalido', 'erro', 'Informe o deslocamento em dias (número inteiro).');
    } else if (etapa.dias_offset < DIAS_OFFSET_MIN || etapa.dias_offset > DIAS_OFFSET_MAX) {
      add(
        i,
        'offset_fora_da_faixa',
        'erro',
        `O deslocamento deve ficar entre ${DIAS_OFFSET_MIN} e ${DIAS_OFFSET_MAX} dias.`
      );
    }
  });

  // Duplicidades: offset+canal (somente etapas ativas) e ordem.
  const vistosOffset = new Map<string, number>();
  const vistosOrdem = new Map<number, number>();
  etapas.forEach((etapa, i) => {
    if (vistosOrdem.has(etapa.ordem)) {
      add(i, 'ordem_duplicada', 'erro', `A ordem ${etapa.ordem} já é usada por outra etapa.`);
    } else {
      vistosOrdem.set(etapa.ordem, i);
    }

    if (!etapa.ativo || !ehInteiro(etapa.dias_offset) || !etapa.template_id) return;
    const canal = porTemplate.get(etapa.template_id)?.canal;
    if (!canal) return;
    const chave = `${etapa.dias_offset}|${canal}`;
    if (vistosOffset.has(chave)) {
      add(
        i,
        'offset_duplicado',
        'erro',
        `Já existe etapa ativa em "${descreverOffset(etapa.dias_offset)}" no canal ${canal}.`
      );
    } else {
      vistosOffset.set(chave, i);
    }
  });

  // A ordem deve acompanhar o tempo: etapa de ordem maior não pode disparar antes.
  const cronologicas = etapas
    .map((etapa, indice) => ({ etapa, indice }))
    .filter(({ etapa }) => ehInteiro(etapa.dias_offset))
    .sort((a, b) => a.etapa.ordem - b.etapa.ordem);
  for (let k = 1; k < cronologicas.length; k += 1) {
    const anterior = cronologicas[k - 1];
    const atual = cronologicas[k];
    if ((atual.etapa.dias_offset as number) < (anterior.etapa.dias_offset as number)) {
      add(
        atual.indice,
        'ordem_fora_da_cronologia',
        'aviso',
        'A ordem desta etapa contradiz a cronologia (ela dispara antes de uma etapa de ordem menor).'
      );
    }
  }

  const erros = problemas.filter((p) => p.severidade === 'erro');
  const avisos = problemas.filter((p) => p.severidade === 'aviso');
  return { valido: erros.length === 0, erros, avisos };
}

/** Próxima `ordem` livre (1-based) para uma etapa nova. */
export function proximaOrdem(etapas: readonly { ordem: number }[]): number {
  return etapas.reduce((max, e) => Math.max(max, e.ordem), 0) + 1;
}

export interface MudancaOrdem {
  id: string;
  ordem: number;
}

/**
 * Move a etapa `id` uma posição para cima/baixo e devolve as `ordem` que mudaram.
 * A sequência é renormalizada para 1..n (ordens repetidas ou com buracos, como as
 * legadas, são consertadas no primeiro movimento). Lista vazia quando nada muda.
 */
export function reordenarEtapa(
  etapas: readonly Pick<EtapaRegua, 'id' | 'ordem'>[],
  id: string,
  direcao: 'cima' | 'baixo'
): MudancaOrdem[] {
  const ordenadas = [...etapas].sort((a, b) => a.ordem - b.ordem || a.id.localeCompare(b.id));
  const pos = ordenadas.findIndex((e) => e.id === id);
  if (pos < 0) return [];
  const alvo = direcao === 'cima' ? pos - 1 : pos + 1;
  if (alvo < 0 || alvo >= ordenadas.length) return [];
  [ordenadas[pos], ordenadas[alvo]] = [ordenadas[alvo], ordenadas[pos]];
  const original = new Map(etapas.map((e) => [e.id, e.ordem]));
  return ordenadas
    .map((e, i) => ({ id: e.id, ordem: i + 1 }))
    .filter((m) => original.get(m.id) !== m.ordem);
}

export interface ItemLinhaDoTempo {
  etapaId: string;
  ordem: number;
  /** Data em que a etapa dispara para um título com o vencimento informado. */
  data: string;
  offset: number;
  rotulo: string;
  canal: string | null;
  templateNome: string | null;
  ativo: boolean;
  /** Etapa ativa cujo template está inativo/ausente: não enviará nada. */
  semEnvio: boolean;
}

/**
 * Linha do tempo da régua para um vencimento de exemplo: uma entrada por etapa, em
 * ordem cronológica (empate pela `ordem`). Etapas inativas aparecem marcadas.
 */
export function montarLinhaDoTempo(
  etapas: readonly EtapaRegua[],
  templates: readonly TemplateRegua[],
  vencimento: string
): ItemLinhaDoTempo[] {
  const porTemplate = new Map(templates.map((t) => [t.id, t]));
  return etapas
    .map((etapa) => {
      const template = porTemplate.get(etapa.template_id);
      return {
        etapaId: etapa.id,
        ordem: etapa.ordem,
        data: somarDias(vencimento, etapa.dias_offset),
        offset: etapa.dias_offset,
        rotulo: descreverOffset(etapa.dias_offset),
        canal: template?.canal ?? null,
        templateNome: template?.nome ?? null,
        ativo: etapa.ativo,
        semEnvio: etapa.ativo && (!template || !template.ativo),
      };
    })
    .sort((a, b) => a.data.localeCompare(b.data) || a.ordem - b.ordem);
}

/** Vencimento que um título precisa ter HOJE para a etapa disparar hoje. */
export function vencimentoAlvoHoje(hoje: string, offset: number): string {
  return somarDias(hoje, -offset);
}

/** O título (pelo vencimento) está na janela de disparo de hoje da etapa? */
export function contaNaJanelaHoje(vencimentoConta: string, hoje: string, offset: number): boolean {
  return vencimentoConta === vencimentoAlvoHoje(hoje, offset);
}

export interface DadosMensagemRegua {
  cliente: string;
  valor: string;
  vencimento: string;
}

/**
 * Mesmas variáveis do executor (`aplicarVariaveis` em `executar-regua-cobranca/domain.ts`).
 * Um teste garante a paridade entre as duas implementações.
 */
export function renderizarMensagem(texto: string, dados: DadosMensagemRegua): string {
  const trocas: Array<[string, string]> = [
    ['{{cliente}}', dados.cliente],
    ['{{nome_cliente}}', dados.cliente],
    ['{{valor}}', dados.valor],
    ['{{vencimento}}', dados.vencimento],
    ['{{data_vencimento}}', dados.vencimento],
  ];
  return trocas.reduce((acc, [chave, valor]) => acc.split(chave).join(valor), texto);
}

export const EVENTO_ETAPA_SIMULADA = 'regua_etapa_simulada';

export interface EntradaSimulacao {
  etapa: Pick<EtapaRegua, 'id' | 'regua_id' | 'dias_offset' | 'ordem'>;
  template: Pick<TemplateRegua, 'id' | 'nome' | 'canal' | 'corpo' | 'assunto'>;
  conta: {
    id: string;
    valor: number;
    data_vencimento: string;
    cliente?: { nome?: string | null; email?: string | null; telefone?: string | null } | null;
  };
  hoje: string;
}

export interface EventoSimulacao {
  contaId: string;
  evento: string;
  mensagem: string;
  canal: string;
  destinatario: string | null;
  metadata: Record<string, string | number | boolean | null>;
}

const formatarMoeda = (valor: number) =>
  valor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

export const formatarDataBr = (iso: string) => {
  const [ano, mes, dia] = iso.split('-');
  return `${dia}/${mes}/${ano}`;
};

/**
 * Monta o evento de histórico da ação manual "disparar etapa agora" em SIMULAÇÃO:
 * renderiza a mensagem exatamente como o executor faria, mas nada é enviado.
 * O destinatário é o contato do cliente conforme o canal (e-mail ou telefone).
 */
export function montarEventoSimulacao(entrada: EntradaSimulacao): EventoSimulacao {
  const { etapa, template, conta, hoje } = entrada;
  const cliente = conta.cliente ?? null;
  const mensagem = renderizarMensagem(template.corpo?.trim() || '', {
    cliente: cliente?.nome ?? 'cliente',
    valor: formatarMoeda(conta.valor),
    vencimento: formatarDataBr(conta.data_vencimento),
  });
  const destinatario =
    template.canal === 'email'
      ? (cliente?.email ?? null)
      : template.canal === 'whatsapp'
        ? (cliente?.telefone ?? null)
        : null;
  return {
    contaId: conta.id,
    evento: EVENTO_ETAPA_SIMULADA,
    mensagem,
    canal: template.canal,
    destinatario,
    metadata: {
      simulacao: true,
      regua_id: etapa.regua_id,
      etapa_id: etapa.id,
      template_id: template.id,
      dias_offset: etapa.dias_offset,
      ordem: etapa.ordem,
      data_simulada: hoje,
      na_janela_de_hoje: contaNaJanelaHoje(conta.data_vencimento, hoje, etapa.dias_offset),
    },
  };
}
