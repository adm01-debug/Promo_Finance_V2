/**
 * Regras puras do painel "Saúde e segurança do banco".
 *
 * Os gates 25..35 (`gate_*` no Postgres) são o mesmo critério que o CI usa
 * (`scripts/integrity/*.sql`). Aqui ficam só as regras de apresentação:
 * severidade, recomendação, ordenação e comparação com a execução anterior.
 */

export type GateId = '25' | '27' | '29' | '30' | '31' | '32' | '33' | '34' | '35';

export type Severidade = 'critica' | 'alta' | 'media' | 'baixa';

/** Linha devolvida por `get_db_gate_findings(p_gate)`. */
export interface AchadoGate {
  gate: GateId;
  objeto: string;
  detalhe: string | null;
  extra: string | null;
  motivo: string | null;
}

export interface GateMeta {
  id: GateId;
  titulo: string;
  descricao: string;
  recomendacao: string;
}

export const GATES: readonly GateMeta[] = [
  {
    id: '25',
    titulo: 'Policies sem vínculo de empresa',
    descricao: 'Policy que só confere o papel (has_role) em tabela que tem empresa_id.',
    recomendacao:
      'Combinar o papel com empresa_acessivel(empresa_id) na policy, para o papel valer só dentro da empresa.',
  },
  {
    id: '27',
    titulo: 'Funções SECURITY DEFINER sem search_path',
    descricao: 'Função com privilégio elevado sem search_path fixo: sujeita a sequestro de schema.',
    recomendacao: 'Recriar a função com SET search_path = public, pg_catalog.',
  },
  {
    id: '29',
    titulo: 'Funções que leem tabelas de empresa sem filtro',
    descricao:
      'SECURITY DEFINER liberada a usuários logados que lê tabela com empresa_id sem checar a empresa.',
    recomendacao:
      'Filtrar por empresa_acessivel(empresa_id) dentro da função ou revogar o EXECUTE de authenticated.',
  },
  {
    id: '30',
    titulo: 'Views e matviews inseguras',
    descricao:
      'View sem security_invoker ignora a RLS das tabelas-base; matview exposta não tem RLS.',
    recomendacao:
      'ALTER VIEW ... SET (security_invoker = true); matview: revogar SELECT de anon/authenticated e expor por RPC com filtro de empresa.',
  },
  {
    id: '31',
    titulo: 'Tabelas com RLS por empresa sem índice',
    descricao:
      'Sem índice começando por empresa_id, cada consulta de uma empresa varre a tabela inteira.',
    recomendacao: 'Criar índice liderado por empresa_id (CREATE INDEX simples).',
  },
  {
    id: '32',
    titulo: 'Dados pessoais sem máscara',
    descricao: 'Coluna sensível (PII) exposta sem a máscara exigida pela LGPD.',
    recomendacao: 'Expor a coluna por view/RPC com máscara ou restringir o acesso à coluna.',
  },
  {
    id: '33',
    titulo: 'Índices redundantes',
    descricao:
      'Índice com as mesmas colunas de outro: custa escrita e espaço sem ganho de leitura.',
    recomendacao: 'Remover o índice redundante e manter o equivalente (DROP INDEX, em migration).',
  },
  {
    id: '34',
    titulo: 'Índices não utilizados',
    descricao: 'Índice sem uso no período observado (snapshots diários de pg_stat_user_indexes).',
    recomendacao:
      'Confirmar que não sustenta constraint nem rotina rara e, então, remover em migration.',
  },
  {
    id: '35',
    titulo: 'Tabelas temporais sem política de retenção',
    descricao: 'Tabela com coluna de data que cresce sem regra em retencao_politicas.',
    recomendacao:
      'Cadastrar a tabela em retencao_politicas (prazo em dias ou retenção indefinida explícita).',
  },
];

export const GATE_IDS: readonly GateId[] = GATES.map((g) => g.id);

export function metaDoGate(id: GateId): GateMeta {
  const meta = GATES.find((g) => g.id === id);
  if (!meta) throw new Error(`Gate desconhecido: ${id}`);
  return meta;
}

const PESO: Record<Severidade, number> = { critica: 4, alta: 3, media: 2, baixa: 1 };

export const ROTULO_SEVERIDADE: Record<Severidade, string> = {
  critica: 'Crítica',
  alta: 'Alta',
  media: 'Média',
  baixa: 'Baixa',
};

const COMANDOS_ESCRITA = ['INSERT', 'UPDATE', 'DELETE', 'ALL'];

/** Tamanho em KB lido de "N dias observados · X KB" (gate 34). */
export function lerTamanhoKb(extra: string | null): number | null {
  const m = extra?.match(/(\d+)\s*KB/i);
  return m ? Number(m[1]) : null;
}

/**
 * Severidade do achado. Vazamento entre empresas (25/29/30) pesa mais que
 * desempenho (31/33/34); policy que permite ESCRITA entre empresas é crítica.
 */
export function classificarSeveridade(achado: AchadoGate): Severidade {
  switch (achado.gate) {
    case '29':
    case '30':
      return 'critica';
    case '25': {
      const cmd = (achado.extra ?? '').split('·')[0].trim().toUpperCase();
      return COMANDOS_ESCRITA.includes(cmd) ? 'critica' : 'alta';
    }
    case '27':
    case '32':
      return 'alta';
    case '31':
    case '35':
      return 'media';
    case '34': {
      const kb = lerTamanhoKb(achado.extra);
      return kb !== null && kb >= 1024 ? 'media' : 'baixa';
    }
    case '33':
      return 'baixa';
  }
}

export function recomendacaoDoAchado(achado: AchadoGate): string {
  return metaDoGate(achado.gate).recomendacao;
}

/** Mais grave primeiro; empate por gate e depois por objeto/detalhe (pt-BR). */
export function ordenarAchados(achados: readonly AchadoGate[]): AchadoGate[] {
  return [...achados].sort((a, b) => {
    const d = PESO[classificarSeveridade(b)] - PESO[classificarSeveridade(a)];
    if (d !== 0) return d;
    if (a.gate !== b.gate) return Number(a.gate) - Number(b.gate);
    const o = a.objeto.localeCompare(b.objeto, 'pt-BR');
    if (o !== 0) return o;
    return (a.detalhe ?? '').localeCompare(b.detalhe ?? '', 'pt-BR');
  });
}

export function contarPorSeveridade(achados: readonly AchadoGate[]): Record<Severidade, number> {
  const total: Record<Severidade, number> = { critica: 0, alta: 0, media: 0, baixa: 0 };
  for (const a of achados) total[classificarSeveridade(a)] += 1;
  return total;
}

/** Resultado de um gate: achados ou o erro que impediu a execução. */
export interface ResultadoGate {
  gate: GateId;
  achados: AchadoGate[];
  erro: string | null;
}

/** Contagem por gate (null = o gate falhou e não foi contado). */
export type ContagemGates = Partial<Record<GateId, number | null>>;

export interface ExecucaoGates {
  executadoEm: string;
  contagens: ContagemGates;
}

export function contagemDosResultados(resultados: readonly ResultadoGate[]): ContagemGates {
  const contagens: ContagemGates = {};
  for (const r of resultados) contagens[r.gate] = r.erro ? null : r.achados.length;
  return contagens;
}

/** Diferença atual − anterior por gate; null quando um dos lados não foi medido. */
export function compararExecucoes(
  anterior: ExecucaoGates | null,
  atual: ContagemGates
): Partial<Record<GateId, number | null>> {
  const delta: Partial<Record<GateId, number | null>> = {};
  for (const id of GATE_IDS) {
    const a = anterior?.contagens[id];
    const b = atual[id];
    delta[id] = typeof a === 'number' && typeof b === 'number' ? b - a : null;
  }
  return delta;
}

export const CHAVE_HISTORICO_GATES = 'db-gates:ultima-execucao';

export function lerHistoricoGates(storage: Pick<Storage, 'getItem'>): ExecucaoGates | null {
  try {
    const bruto = storage.getItem(CHAVE_HISTORICO_GATES);
    if (!bruto) return null;
    const dado: unknown = JSON.parse(bruto);
    if (!dado || typeof dado !== 'object') return null;
    const { executadoEm, contagens } = dado as Partial<ExecucaoGates>;
    if (typeof executadoEm !== 'string' || !contagens || typeof contagens !== 'object') return null;
    return { executadoEm, contagens };
  } catch {
    return null;
  }
}

export function gravarHistoricoGates(
  storage: Pick<Storage, 'setItem'>,
  execucao: ExecucaoGates
): void {
  try {
    storage.setItem(CHAVE_HISTORICO_GATES, JSON.stringify(execucao));
  } catch {
    // Histórico é conveniência do cliente: cota cheia/storage bloqueado não pode quebrar o painel.
  }
}
