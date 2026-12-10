export const CANAIS_REGUA = ['email', 'whatsapp', 'sms', 'telefone'] as const;
export type CanalRegua = (typeof CANAIS_REGUA)[number];

export interface TemplateCobranca {
  assunto: string | null;
  corpo: string;
}

export interface DadosMensagem {
  cliente: string;
  valor: string;
  vencimento: string;
}

/** Variáveis publicadas no catálogo da tela de templates. */
export function aplicarVariaveis(texto: string, dados: DadosMensagem): string {
  return texto
    .replaceAll('{{cliente}}', dados.cliente)
    .replaceAll('{{nome_cliente}}', dados.cliente)
    .replaceAll('{{valor}}', dados.valor)
    .replaceAll('{{vencimento}}', dados.vencimento)
    .replaceAll('{{data_vencimento}}', dados.vencimento);
}

export function normalizarDiasGatilho(valor: unknown): number[] {
  if (!Array.isArray(valor)) return [];
  return [
    ...new Set(
      valor
        .filter((item): item is number => Number.isInteger(item))
        .filter((item) => item >= -365 && item <= 365)
    ),
  ].sort((a, b) => a - b);
}

export function normalizarCanais(valor: unknown): CanalRegua[] {
  if (!Array.isArray(valor)) return [];
  const permitidos = new Set<string>(CANAIS_REGUA);
  return [
    ...new Set(
      valor
        .filter((item): item is string => typeof item === 'string')
        .map((item) => item.trim().toLowerCase())
        .filter((item): item is CanalRegua => permitidos.has(item))
    ),
  ];
}

export function dataAlvoUtc(agora: Date, diasDesdeVencimento: number): string {
  const alvo = new Date(
    Date.UTC(agora.getUTCFullYear(), agora.getUTCMonth(), agora.getUTCDate() - diasDesdeVencimento)
  );
  return alvo.toISOString().slice(0, 10);
}

/** Um disparo a executar: em `dia` (desde o vencimento), por `canal`, com a `etapa` como rótulo. */
export interface DisparoPlanejado {
  dia: number;
  canal: CanalRegua;
  etapa: string;
  /** Template fixado pela etapa (`regua_cobranca_etapas.template_id`); `null` = resolver por etapa/canal. */
  template: TemplateCobranca | null;
}

export interface ReguaPlanejavel {
  nome: string;
  etapa: string | null;
  dias_gatilho: unknown;
  canais: unknown;
  /** Embed PostgREST de `regua_cobranca_etapas(... templates_cobranca(...))`. */
  regua_cobranca_etapas?: unknown;
}

interface EtapaLida {
  dia: number;
  ordem: number;
  canal: CanalRegua;
  template: TemplateCobranca;
}

const ehRegistro = (valor: unknown): valor is Record<string, unknown> =>
  typeof valor === 'object' && valor !== null && !Array.isArray(valor);

function lerEtapa(linha: unknown): EtapaLida | null {
  if (!ehRegistro(linha) || linha.ativo !== true) return null;
  const dia = linha.dias_offset;
  if (!Number.isInteger(dia) || (dia as number) < -365 || (dia as number) > 365) return null;
  const bruto = Array.isArray(linha.templates_cobranca)
    ? linha.templates_cobranca[0]
    : linha.templates_cobranca;
  if (!ehRegistro(bruto) || bruto.ativo !== true || typeof bruto.corpo !== 'string') return null;
  const [canal] = normalizarCanais([bruto.canal]);
  if (!canal) return null;
  return {
    dia: dia as number,
    ordem: Number.isFinite(linha.ordem) ? (linha.ordem as number) : 0,
    canal,
    template: {
      assunto: typeof bruto.assunto === 'string' ? bruto.assunto : null,
      corpo: bruto.corpo,
    },
  };
}

export const rotuloDia = (dia: number) => (dia > 0 ? `D+${dia}` : dia < 0 ? `D${dia}` : 'D0');

/**
 * Plano de disparos de uma régua.
 *
 * Régua COM linhas em `regua_cobranca_etapas`: o plano vem só das etapas ativas
 * (dias_offset + template/canal da etapa); `dias_gatilho` e `canais` da régua deixam
 * de valer. Etapa inativa, ou com template inativo/inválido, não dispara, e uma régua
 * com todas as etapas desligadas não envia nada (foi o que o usuário pediu).
 * Régua SEM etapas: comportamento legado (cada dia de `dias_gatilho` x cada canal, com o
 * template resolvido por etapa/canal).
 * Repetição de (dia, canal) é descartada (ficaria com a mesma chave de idempotência).
 */
export function planejarDisparos(regua: ReguaPlanejavel): DisparoPlanejado[] {
  const base = regua.etapa || regua.nome;
  const linhas = Array.isArray(regua.regua_cobranca_etapas) ? regua.regua_cobranca_etapas : [];

  if (linhas.length === 0) {
    const canais = normalizarCanais(regua.canais);
    return normalizarDiasGatilho(regua.dias_gatilho).flatMap((dia) =>
      canais.map((canal) => ({ dia, canal, etapa: base, template: null }))
    );
  }

  const etapas = linhas
    .map(lerEtapa)
    .filter((e): e is EtapaLida => e !== null)
    .sort((a, b) => a.ordem - b.ordem || a.dia - b.dia);
  const vistos = new Set<string>();
  const plano: DisparoPlanejado[] = [];
  for (const e of etapas) {
    const chave = `${e.dia}|${e.canal}`;
    if (vistos.has(chave)) continue;
    vistos.add(chave);
    plano.push({
      dia: e.dia,
      canal: e.canal,
      etapa: `${base} ${rotuloDia(e.dia)}`,
      template: e.template,
    });
  }
  return plano;
}

/** Dias distintos do plano, em ordem crescente (uma leitura de contas por dia). */
export function diasDoPlano(plano: readonly DisparoPlanejado[]): number[] {
  return [...new Set(plano.map((d) => d.dia))].sort((a, b) => a - b);
}
