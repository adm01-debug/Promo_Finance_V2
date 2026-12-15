import { z } from '../_shared/zod.ts';

/**
 * Contrato da Edge Function `observabilidade-banco` (E-162).
 *
 * Painel de observabilidade do banco: as RPCs `capture_pg_stat_statements_baseline`,
 * `run_observability_rpc` e `gate_34_indices_nao_utilizados` só têm EXECUTE para
 * `service_role` (migration E09), e `indices_uso_excecoes` só tem policy de SELECT.
 * Por isso a escrita/execução passa por aqui, depois do guard de admin.
 */

/**
 * Subconjunto do `_allowed` de `public.run_observability_rpc` que roda sem argumentos (e espelha
 * `FUNCOES_RPC_PERMITIDAS` no front). `capture_pg_stat_statements_baseline(p_label text)` fica
 * de fora: a SQL chama `SELECT public.<fn>()` e falharia; use a ação `capturar_baseline`.
 */
export const FUNCOES_RPC_PERMITIDAS = [
  'monitor_table_bloat',
  'snapshot_table_bloat',
  'refresh_performance_alerts_weekly',
  'sefaz_run_observability_checks',
  'capture_slow_queries',
] as const;

const RotuloBaseline = z
  .string()
  .trim()
  .min(3)
  .max(64)
  .regex(/^[\p{L}\p{N} _.:\-/]+$/u, 'Use apenas letras, números, espaço e . _ : - /');

export const CapturarBaselineSchema = z
  .object({ acao: z.literal('capturar_baseline'), label: RotuloBaseline })
  .strict();

export const ListarBaselinesSchema = z.object({ acao: z.literal('listar_baselines') }).strict();

export const ExecutarRpcSchema = z
  .object({ acao: z.literal('executar_rpc'), funcao: z.enum(FUNCOES_RPC_PERMITIDAS) })
  .strict();

export const GateIndicesSchema = z
  .object({
    acao: z.literal('gate_indices'),
    min_dias: z.number().int().min(1).max(365).default(30),
  })
  .strict();

export const RegistrarExcecaoSchema = z
  .object({
    acao: z.literal('registrar_excecao'),
    index_name: z
      .string()
      .trim()
      .regex(/^[a-z_][a-z0-9_$]{0,62}$/, 'Nome de índice inválido'),
    motivo: z.string().trim().min(3).max(120),
    justificativa: z.string().trim().min(10).max(1000),
  })
  .strict();

/** Contrato da função (E-162). */
export const RequestSchema = z.discriminatedUnion('acao', [
  CapturarBaselineSchema,
  ListarBaselinesSchema,
  ExecutarRpcSchema,
  GateIndicesSchema,
  RegistrarExcecaoSchema,
]);

export type Requisicao = z.infer<typeof RequestSchema>;
