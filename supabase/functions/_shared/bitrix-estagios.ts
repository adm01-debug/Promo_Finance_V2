// Etapa do Bitrix24 usada quando um título muda para um status interno.
//
// Função pura (sem APIs do Deno): é testada pelo vitest em
// src/lib/bitrix/__tests__/bitrix-estagios-edge.test.ts. Lê o mapeamento de
// `bitrix24_stage_mappings` (etapa Bitrix -> status interno, coluna ainda
// chamada `lalamove_status`). Havendo mais de uma etapa para o mesmo status,
// vale a mais antiga: o resultado não muda de uma execução para outra.

export interface LinhaMapeamentoEtapa {
  bitrix_stage_id: string | null;
  lalamove_status: string | null;
  created_at?: string | null;
}

export function resolverEstagioParaStatus(
  mapeamentos: readonly LinhaMapeamentoEtapa[] | null | undefined,
  status: string,
  padrao: string
): string {
  const candidatas = (mapeamentos ?? [])
    .filter(
      (m) =>
        (m.lalamove_status ?? '').trim().toLowerCase() === status &&
        (m.bitrix_stage_id ?? '').trim() !== ''
    )
    .sort((a, b) => (a.created_at ?? '').localeCompare(b.created_at ?? ''));
  return candidatas.length > 0 ? (candidatas[0].bitrix_stage_id as string).trim() : padrao;
}
