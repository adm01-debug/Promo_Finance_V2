/**
 * observabilidade-banco — operações de admin do painel de observabilidade do banco.
 *
 * Por que existe: `capture_pg_stat_statements_baseline`, `run_observability_rpc` e
 * `gate_34_indices_nao_utilizados` têm EXECUTE só para `service_role` (migration
 * E09) e `indices_uso_excecoes` só tem policy de SELECT. O navegador, mesmo de um
 * admin, não consegue chamá-las; esta função valida o papel `admin` no servidor
 * (`exigirPapel`) e só então usa o service role.
 *
 * Ações (corpo `{ acao, ... }`, contrato em `schema.ts`):
 *  - capturar_baseline   → capture_pg_stat_statements_baseline(label)
 *  - listar_baselines    → capturas existentes (label, captured_at, linhas)
 *  - executar_rpc        → run_observability_rpc(funcao) (lista permitida no SQL)
 *  - gate_indices        → gate_34_indices_nao_utilizados(min_dias), já sem exceções
 *  - registrar_excecao   → insere em indices_uso_excecoes
 *
 * A comparação com o estado atual (`compare_pg_stat_baseline`) NÃO passa aqui:
 * ela se autoriza por `auth.uid()` e devolve vazio para o service role.
 */
import { clientDeServico, exigirPapel } from '../_shared/auth-guard.ts';
import type { ResultadoGuard, UsuarioAutenticado } from '../_shared/auth-guard.ts';
import { jsonComCors, respostaPreflight } from '../_shared/cors.ts';
import { withEdgeObservability } from '../_shared/edge-observability.ts';
import { erros, problem } from '../_shared/http-errors.ts';
import { createLogger } from '../_shared/observability.ts';
import { validatePayload } from '../_shared/validation.ts';
import { RequestSchema } from './schema.ts';

const log = createLogger('observabilidade-banco');

/** Máximo de capturas devolvidas em `listar_baselines`. */
const LIMITE_BASELINES = 20;

export interface ErroBanco {
  code?: string;
  message?: string;
}

export interface ResultadoBanco<T> {
  data: T | null;
  error: ErroBanco | null;
}

export interface BaselineResumo {
  label: string;
  captured_at: string;
  linhas: number;
}

export interface IndiceNaoUtilizado {
  tabela: string;
  indice: string;
  dias_observados: number;
  tamanho_kb: number;
}

export interface RepositorioObservabilidade {
  capturarBaseline(
    label: string
  ): Promise<ResultadoBanco<Array<{ captured_rows: number; label: string; captured_at: string }>>>;
  listarBaselines(limite: number): Promise<ResultadoBanco<BaselineResumo[]>>;
  executarRpc(funcao: string): Promise<ResultadoBanco<null>>;
  gateIndices(minDias: number): Promise<ResultadoBanco<IndiceNaoUtilizado[]>>;
  indiceObservado(nome: string): Promise<ResultadoBanco<boolean>>;
  registrarExcecao(linha: {
    index_name: string;
    motivo: string;
    justificativa: string;
    criado_por: string;
  }): Promise<ResultadoBanco<null>>;
}

export interface DependenciasObservabilidade {
  exigirPapel: (
    req: Request,
    papeis: readonly string[]
  ) => Promise<ResultadoGuard<UsuarioAutenticado>>;
  repositorio: () => RepositorioObservabilidade;
}

/** Repositório real: service role, só criado depois do guard aprovar. */
export function repositorioReal(): RepositorioObservabilidade {
  const db = clientDeServico();
  return {
    async capturarBaseline(label) {
      const { data, error } = await db.rpc('capture_pg_stat_statements_baseline', {
        p_label: label,
      });
      return { data: (data as never) ?? null, error };
    },

    async listarBaselines(limite) {
      // Uma captura = várias centenas de linhas com o mesmo (label, captured_at);
      // pular de captura em captura evita o teto de 1000 linhas do PostgREST.
      const capturas: BaselineResumo[] = [];
      // Função com retorno explícito: quebra a inferência circular entre
      // `antesDe` (atribuído dentro do laço) e o resultado da consulta (TS7022).
      const ultimaCaptura = async (
        corte: string | null
      ): Promise<{
        data: Array<{ label: string; captured_at: string }> | null;
        error: ErroBanco | null;
      }> => {
        const base = db.from('pg_stat_statements_baseline').select('label, captured_at');
        return await (corte ? base.lt('captured_at', corte) : base)
          .order('captured_at', { ascending: false })
          .limit(1);
      };
      let antesDe: string | null = null;
      while (capturas.length < limite) {
        const { data: topo, error } = await ultimaCaptura(antesDe);
        if (error) return { data: null, error };
        const ultima: { label: string; captured_at: string } | undefined = topo?.[0];
        if (!ultima) break;

        const { count, error: erroContagem } = await db
          .from('pg_stat_statements_baseline')
          .select('id', { count: 'exact', head: true })
          .eq('label', ultima.label)
          .eq('captured_at', ultima.captured_at);
        if (erroContagem) return { data: null, error: erroContagem };

        capturas.push({
          label: ultima.label,
          captured_at: ultima.captured_at,
          linhas: count ?? 0,
        });
        antesDe = ultima.captured_at;
      }
      return { data: capturas, error: null };
    },

    async executarRpc(funcao) {
      const { error } = await db.rpc('run_observability_rpc', { _function_name: funcao });
      return { data: null, error };
    },

    async gateIndices(minDias) {
      const { data, error } = await db.rpc('gate_34_indices_nao_utilizados', {
        _min_dias: minDias,
      });
      return { data: (data as IndiceNaoUtilizado[] | null) ?? null, error };
    },

    async indiceObservado(nome) {
      const { data, error } = await db
        .from('index_usage_snapshots')
        .select('index_name')
        .eq('index_name', nome)
        .limit(1);
      return { data: (data?.length ?? 0) > 0, error };
    },

    async registrarExcecao(linha) {
      const { error } = await db.from('indices_uso_excecoes').insert(linha);
      return { data: null, error };
    },
  };
}

function falhaBanco(req: Request, contexto: string, erro: ErroBanco): Response {
  log.error(`${contexto} falhou`, { error_message: erro.message, context: { code: erro.code } });
  const sqlstate = erro.code ? ` (SQLSTATE ${erro.code})` : '';
  return problem(req, 'UPSTREAM_ERROR', `${contexto} falhou${sqlstate}.`);
}

export function createHandler(
  deps: DependenciasObservabilidade
): (req: Request) => Promise<Response> {
  return async (req: Request): Promise<Response> => {
    if (req.method === 'OPTIONS') return respostaPreflight(req);
    if (req.method !== 'POST') return erros.metodoNaoPermitido(req, 'POST');

    const auth = await deps.exigirPapel(req, ['admin']);
    if (!auth.ok) return auth.resposta;

    const corpo = await req.json().catch(() => null);
    if (corpo === null) return erros.jsonInvalido(req);
    const validacao = validatePayload(RequestSchema, corpo, 'observabilidade-banco', req);
    if (!validacao.success) return validacao.response;
    const pedido = validacao.data;

    const repo = deps.repositorio();

    switch (pedido.acao) {
      case 'capturar_baseline': {
        const { data, error } = await repo.capturarBaseline(pedido.label);
        if (error) return falhaBanco(req, 'A captura da baseline', error);
        const captura = data?.[0];
        return jsonComCors(
          {
            label: captura?.label ?? pedido.label,
            captured_at: captura?.captured_at ?? null,
            captured_rows: Number(captura?.captured_rows ?? 0),
          },
          200,
          req
        );
      }

      case 'listar_baselines': {
        const { data, error } = await repo.listarBaselines(LIMITE_BASELINES);
        if (error) return falhaBanco(req, 'A listagem de baselines', error);
        return jsonComCors({ baselines: data ?? [] }, 200, req);
      }

      case 'executar_rpc': {
        const { error } = await repo.executarRpc(pedido.funcao);
        if (error) return falhaBanco(req, `A execução de ${pedido.funcao}`, error);
        return jsonComCors({ funcao: pedido.funcao, executada: true }, 200, req);
      }

      case 'gate_indices': {
        const minDias = pedido.min_dias ?? 30;
        const { data, error } = await repo.gateIndices(minDias);
        if (error) return falhaBanco(req, 'O gate de índices não utilizados', error);
        return jsonComCors({ min_dias: minDias, indices: data ?? [] }, 200, req);
      }

      case 'registrar_excecao': {
        // Só aceita índice que o gate conhece (há snapshot diário dele): barra
        // erro de digitação que viraria exceção "fantasma".
        const observado = await repo.indiceObservado(pedido.index_name);
        if (observado.error) return falhaBanco(req, 'A conferência do índice', observado.error);
        if (!observado.data) {
          return problem(
            req,
            'UNPROCESSABLE',
            'Índice sem histórico de uso (index_usage_snapshots): confira o nome.'
          );
        }
        const { error } = await repo.registrarExcecao({
          index_name: pedido.index_name,
          motivo: pedido.motivo,
          justificativa: pedido.justificativa,
          criado_por: auth.dados.userId,
        });
        if (error?.code === '23505') {
          return problem(req, 'CONFLICT', 'Este índice já tem uma exceção registrada.');
        }
        if (error) return falhaBanco(req, 'O registro da exceção', error);
        return jsonComCors({ index_name: pedido.index_name, registrada: true }, 201, req);
      }
    }
  };
}

export const handler = createHandler({ exigirPapel, repositorio: repositorioReal });

if (import.meta.main) {
  Deno.serve(withEdgeObservability('observabilidade-banco', handler));
}
