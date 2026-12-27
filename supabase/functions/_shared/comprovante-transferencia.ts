// RB-012: comprovante OFICIAL do PIX a fornecedor + evento `pagamento.efetuado`.
//
// Chamado pelas edges `asaas-webhook` (TRANSFER_DONE) e `asaas-proxy`
// (`sincronizar_transferencia`). Só age quando o banco confirmou (status DONE
// na transferência E no retorno do Asaas), baixa o comprovante do Asaas, guarda
// no bucket privado, gera o link assinado e chama a RPC
// `registrar_comprovante_pagamento_pix`, que publica UM evento por parcela na
// outbox do kit de eventos. Contrato do evento: docs/contratos/pagamento-efetuado.md.
import type { SupabaseClient } from 'npm:@supabase/supabase-js@2.49.4';
import { detectarTipo } from './magic-bytes.ts';

export const BUCKET_COMPROVANTES = 'comprovantes-financeiro';
/** Validade do link assinado entregue ao Supply (o Supply baixa e guarda o arquivo). */
export const VALIDADE_LINK_SEGUNDOS = 7 * 24 * 3600;
const TAMANHO_MAXIMO_BYTES = 10 * 1024 * 1024;
const TIMEOUT_MS = 15_000;
const ASAAS_API = 'https://api.asaas.com/v3';

const EXTENSAO: Record<string, { mime: string; ext: string }> = {
  pdf: { mime: 'application/pdf', ext: 'pdf' },
  png: { mime: 'image/png', ext: 'png' },
  jpeg: { mime: 'image/jpeg', ext: 'jpg' },
};

export type ResultadoComprovante =
  | { ok: true; emitido: boolean; motivo?: string; evento_id?: string }
  /** `retentavel`: tentar de novo pode resolver (rede, Asaas, storage). Senão precisa de gente. */
  | { ok: false; retentavel: boolean; motivo: string };

export interface OpcoesComprovante {
  /** Chave do Asaas: com ela o Finance confere o status e a data efetiva no retorno do banco. */
  apiKey?: string;
  /** Só anuncia o pagamento depois de confirmar com o Asaas. */
  exigirConsulta?: boolean;
  /** Retorno de `GET /transfers/{id}` que o chamador já tem (evita a segunda consulta). */
  consultaAsaas?: Record<string, unknown> | null;
  fetchFn?: typeof fetch;
  agora?: () => Date;
}

interface Transferencia {
  id: string;
  asaas_id: string | null;
  status: string | null;
  empresa_id: string | null;
  conta_pagar_id: string | null;
  transaction_receipt_url: string | null;
  comprovante_storage_path: string | null;
  comprovante_sha256: string | null;
  comprovante_mime: string | null;
  comprovante_tamanho_bytes: number | null;
  pagamento_efetuado_evento_id: string | null;
}

const falha = (retentavel: boolean, motivo: string): ResultadoComprovante => ({
  ok: false,
  retentavel,
  motivo,
});

/** Só links do próprio Asaas (https): o endereço vem de payload externo e de coluna editável. */
export function urlDoAsaas(valor: string | null | undefined): URL | null {
  if (!valor) return null;
  try {
    const url = new URL(valor);
    if (url.protocol !== 'https:') return null;
    const host = url.hostname.toLowerCase();
    return host === 'asaas.com' || host.endsWith('.asaas.com') ? url : null;
  } catch {
    return null;
  }
}

async function sha256Hex(bytes: Uint8Array<ArrayBuffer>): Promise<string> {
  const h = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
  return Array.from(h, (b) => b.toString(16).padStart(2, '0')).join('');
}

async function consultarTransferencia(
  asaasId: string,
  apiKey: string,
  fetchFn: typeof fetch
): Promise<Record<string, unknown> | null> {
  const r = await fetchFn(`${ASAAS_API}/transfers/${encodeURIComponent(asaasId)}`, {
    headers: { access_token: apiKey, 'Content-Type': 'application/json' },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!r.ok) return null;
  return (await r.json()) as Record<string, unknown>;
}

export async function confirmarComprovantePix(
  supabase: SupabaseClient,
  alvo: { id?: string; asaasId?: string },
  opcoes: OpcoesComprovante = {}
): Promise<ResultadoComprovante> {
  const fetchFn = opcoes.fetchFn ?? fetch;
  const agora = opcoes.agora ?? (() => new Date());

  let consulta = supabase
    .from('asaas_transfers')
    .select(
      'id, asaas_id, status, empresa_id, conta_pagar_id, transaction_receipt_url, comprovante_storage_path, comprovante_sha256, comprovante_mime, comprovante_tamanho_bytes, pagamento_efetuado_evento_id'
    );
  consulta = alvo.id ? consulta.eq('id', alvo.id) : consulta.eq('asaas_id', alvo.asaasId ?? '');
  const { data: linha, error: erroLinha } = await consulta.maybeSingle();
  if (erroLinha) return falha(true, `select asaas_transfers: ${erroLinha.message}`);
  const t = linha as Transferencia | null;
  if (!t) return falha(false, 'transferencia_inexistente');

  // 1. O banco confirmou? Sem DONE não há pagamento a anunciar.
  if (t.status !== 'DONE') return { ok: true, emitido: false, motivo: 'nao_confirmada' };
  if (t.pagamento_efetuado_evento_id) {
    return {
      ok: true,
      emitido: false,
      motivo: 'ja_emitido',
      evento_id: t.pagamento_efetuado_evento_id,
    };
  }
  if (!t.conta_pagar_id) return { ok: true, emitido: false, motivo: 'sem_pedido_supply' };

  // 2. Só parcela pedida pelo Supply gera comprovante/evento (não baixa arquivo à toa).
  const { data: parcela, error: erroParcela } = await supabase
    .from('pagamento_solicitado_parcelas')
    .select('id')
    .eq('conta_pagar_id', t.conta_pagar_id)
    .maybeSingle();
  if (erroParcela)
    return falha(true, `select pagamento_solicitado_parcelas: ${erroParcela.message}`);
  if (!parcela) return { ok: true, emitido: false, motivo: 'sem_pedido_supply' };

  let caminho = t.comprovante_storage_path;
  let mime = t.comprovante_mime;
  let tamanho = t.comprovante_tamanho_bytes;
  let sha256 = t.comprovante_sha256;
  let dataPagamento: string | undefined;

  // 3. Retorno do banco/Asaas: status e data efetiva (e o link do comprovante, se faltar).
  let info = opcoes.consultaAsaas ?? null;
  // Sem a conta da empresa não dá para confirmar com o Asaas: volta à fila, não anuncia.
  if (!info && opcoes.exigirConsulta && !opcoes.apiKey) {
    return falha(true, 'empresa_sem_conta_asaas');
  }
  if (!info && opcoes.apiKey && t.asaas_id) {
    try {
      info = await consultarTransferencia(t.asaas_id, opcoes.apiKey, fetchFn);
    } catch (e) {
      return falha(true, `consulta ao Asaas: ${(e as Error).message}`);
    }
    if (!info) return falha(true, 'consulta ao Asaas sem resposta válida');
  }
  if (info && typeof info.status === 'string' && info.status !== 'DONE') {
    return { ok: true, emitido: false, motivo: 'asaas_nao_confirma' };
  }
  const efetiva = info && typeof info.effectiveDate === 'string' ? info.effectiveDate : '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(efetiva)) dataPagamento = efetiva;

  // 4. Comprovante oficial: baixa, confere o tipo, guarda no bucket privado.
  if (!caminho) {
    if (!t.empresa_id) return falha(false, 'transferencia_sem_empresa');
    const linkBruto =
      (info && typeof info.transactionReceiptUrl === 'string'
        ? info.transactionReceiptUrl
        : null) ?? t.transaction_receipt_url;
    if (!linkBruto) return falha(true, 'sem_url_comprovante');
    const link = urlDoAsaas(linkBruto);
    if (!link) return falha(false, 'url_comprovante_fora_do_asaas');

    let bytes: Uint8Array<ArrayBuffer>;
    try {
      const r = await fetchFn(link.toString(), { signal: AbortSignal.timeout(TIMEOUT_MS) });
      if (!r.ok) return falha(true, `download do comprovante: HTTP ${r.status}`);
      bytes = new Uint8Array(await r.arrayBuffer());
    } catch (e) {
      return falha(true, `download do comprovante: ${(e as Error).message}`);
    }
    if (bytes.length === 0 || bytes.length > TAMANHO_MAXIMO_BYTES) {
      return falha(false, 'comprovante_vazio_ou_grande_demais');
    }
    const tipo = EXTENSAO[detectarTipo(bytes.subarray(0, 64))];
    if (!tipo) return falha(false, 'comprovante_nao_e_pdf_nem_imagem');

    caminho = `${t.empresa_id}/pagamentos/${t.conta_pagar_id}/${t.id}.${tipo.ext}`;
    mime = tipo.mime;
    tamanho = bytes.length;
    sha256 = await sha256Hex(bytes);
    const { error: erroUpload } = await supabase.storage
      .from(BUCKET_COMPROVANTES)
      .upload(caminho, bytes, { contentType: tipo.mime, upsert: true });
    if (erroUpload) return falha(true, `upload do comprovante: ${erroUpload.message}`);
  }
  if (!caminho || !mime || !tamanho || !sha256)
    return falha(false, 'comprovante_guardado_incompleto');

  // 5. Link assinado para o Supply baixar + RPC que publica o evento (uma vez por parcela).
  const { data: assinado, error: erroLink } = await supabase.storage
    .from(BUCKET_COMPROVANTES)
    .createSignedUrl(caminho, VALIDADE_LINK_SEGUNDOS);
  if (erroLink || !assinado?.signedUrl) {
    return falha(true, `link assinado: ${erroLink?.message ?? 'sem URL'}`);
  }
  const expiraEm = new Date(agora().getTime() + VALIDADE_LINK_SEGUNDOS * 1000).toISOString();

  const { data: retorno, error: erroRpc } = await supabase.rpc(
    'registrar_comprovante_pagamento_pix',
    {
      p_transferencia_id: t.id,
      p_caminho: caminho,
      p_mime: mime,
      p_tamanho_bytes: tamanho,
      p_sha256: sha256,
      p_url_assinada: assinado.signedUrl,
      p_url_expira_em: expiraEm,
      p_data_pagamento: dataPagamento ?? null,
    }
  );
  if (erroRpc) return falha(true, `registrar_comprovante_pagamento_pix: ${erroRpc.message}`);
  const r = (retorno ?? {}) as { emitido?: boolean; motivo?: string; evento_id?: string };
  return { ok: true, emitido: r.emitido === true, motivo: r.motivo, evento_id: r.evento_id };
}
