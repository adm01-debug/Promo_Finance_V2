// ============================================
// Edge Function: portal-cliente
// Link p?blico do cliente final (token opaco) ? somente leitura
// P?BLICA ? verify_jwt=false: o cliente n?o tem conta no sistema; o token da URL
// ? a credencial. As policies de `portal_cliente_tokens` s?o financeiro/admin
// (migration 20261102000000), ent?o o navegador n?o l? nem o token nem as contas:
// tudo passa por aqui com service_role.
// ============================================
import { createLogger } from '../_shared/observability.ts';
import { validateContract } from '../_shared/contract-validator.ts';
import { corsHeadersPara } from '../_shared/cors.ts';
import { problem } from '../_shared/http-errors.ts';
import { excedeuRateLimitAuth, ipDaRequisicao } from '../_shared/rate-limit-auth.ts';
import { getRequestId } from '../_shared/correlation.ts';
import { withEdgeObservability } from '../_shared/edge-observability.ts';
import { type DepsServico, depsServicoPadrao } from '../_shared/handler-deps.ts';
import { PortalTokenSchema } from './schema.ts';

/** Status que fecham a conta: n?o aparecem como pend?ncia no portal. */
const STATUS_ENCERRADOS = ['recebido', 'pago', 'cancelado', 'baixado'];

export interface ContaPortal {
  id: string;
  descricao: string;
  valor: number;
  dataVencimento: string;
  status: string;
  vencida: boolean;
  numeroDocumento: string | null;
  linkBoleto: string | null;
  chavePix: string | null;
  parcela: string | null;
}

export interface TotaisPortal {
  aberto: number;
  vencido: number;
  quantidade: number;
}

interface TokenRow {
  id: string;
  cliente_id: string | null;
  ativo: boolean | null;
  expires_at: string | null;
}

interface ClienteRow {
  id: string;
  nome: string | null;
  razao_social: string | null;
  cnpj_cpf: string | null;
  email: string | null;
  empresa_id: string | null;
}

export interface ContaRow {
  id: string;
  descricao: string | null;
  valor: number | string | null;
  valor_final: number | string | null;
  data_vencimento: string | null;
  status: string | null;
  numero_documento: string | null;
  link_boleto: string | null;
  chave_pix: string | null;
  parcela_atual: number | null;
  numero_parcela_atual: number | null;
  total_parcelas: number | null;
  empresa_id?: string | null;
}

function json(body: unknown, status = 200, headers: Record<string, string>): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...headers, 'content-type': 'application/json' },
  });
}

/** `ip_address` ? `inet` em produ??o: texto fora do formato derruba o insert. */
export function ipValido(valor: string | null | undefined): string | null {
  if (!valor) return null;
  const v = valor.trim();
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(v)) return v;
  if (/^[0-9a-f:]+$/i.test(v) && v.includes(':')) return v;
  return null;
}

/** Conta em aberto = status n?o encerrado e n?o exclu?da. */
export function contaAberta(status: string | null): boolean {
  const s = (status ?? '').trim().toLowerCase();
  return !STATUS_ENCERRADOS.includes(s);
}

function numero(valor: number | string | null): number {
  if (typeof valor === 'number') return Number.isFinite(valor) ? valor : 0;
  const n = Number.parseFloat(valor ?? '');
  return Number.isFinite(n) ? n : 0;
}

function parcela(atual: number | null, total: number | null): string | null {
  if (!total || total <= 1) return null;
  return `${atual ?? 1}/${total}`;
}

/**
 * Separa o que o cliente deve ver do que j? foi pago e fecha os totais.
 * Puro de prop?sito: o teste cobre os limites sem banco.
 */
export function resumirContas(
  rows: ContaRow[],
  hoje: Date = new Date(),
  empresaId: string | null = null
): { contas: ContaPortal[]; totais: TotaisPortal } {
  const inicioDoDia = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate()).getTime();
  const contas: ContaPortal[] = [];
  let aberto = 0;
  let vencido = 0;

  for (const row of rows) {
    if (!contaAberta(row.status)) continue;
    // Conta sem empresa (legado) continua visível; empresa diferente, não.
    if (empresaId && row.empresa_id && row.empresa_id !== empresaId) continue;
    const valor = numero(row.valor_final) || numero(row.valor);
    const venc = row.data_vencimento ?? '';
    const dataVenc = venc ? new Date(`${venc.slice(0, 10)}T00:00:00`).getTime() : Number.NaN;
    const vencida = Number.isFinite(dataVenc) && dataVenc < inicioDoDia;
    aberto += valor;
    if (vencida) vencido += valor;
    contas.push({
      id: row.id,
      descricao: row.descricao ?? 'Conta a receber',
      valor,
      dataVencimento: venc.slice(0, 10),
      status: (row.status ?? 'pendente').toLowerCase(),
      vencida,
      numeroDocumento: row.numero_documento,
      linkBoleto: row.link_boleto,
      chavePix: row.chave_pix,
      parcela: parcela(row.numero_parcela_atual ?? row.parcela_atual, row.total_parcelas),
    });
  }

  contas.sort((a, b) => (a.dataVencimento || '9999').localeCompare(b.dataVencimento || '9999'));

  return {
    contas,
    totais: {
      aberto: Math.round(aberto * 100) / 100,
      vencido: Math.round(vencido * 100) / 100,
      quantidade: contas.length,
    },
  };
}

async function processar(req: Request, deps: DepsServico): Promise<Response> {
  const corsHeaders = corsHeadersPara(req);

  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }
  if (req.method !== 'POST') {
    return problem(req, 'METHOD_NOT_ALLOWED', 'M?todo n?o permitido');
  }

  const log = createLogger('portal-cliente', getRequestId(req));

  // Rota p?blica: limita tentativas por IP antes de tocar o banco.
  const excedido = await excedeuRateLimitAuth(deps.supabase(), req, corsHeaders, {
    endpoint: 'portal-cliente',
    limit: 60,
  });
  if (excedido) return excedido;

  try {
    const bruto = await req.json().catch(() => ({}));
    const validado = await validateContract(PortalTokenSchema, bruto, req);
    if (!validado.success) return validado.response;
    const token = validado.data.token.trim();

    const banco = deps.supabase();

    const { data: tokenData, error: tokenErro } = await banco
      .from('portal_cliente_tokens')
      .select('id, cliente_id, ativo, expires_at')
      .eq('token', token)
      .maybeSingle();
    if (tokenErro) {
      log.error('falha_ao_buscar_token', { error_message: tokenErro.message });
      return problem(req, 'INTERNAL', 'N?o foi poss?vel validar o link agora');
    }
    const tokenRow = tokenData as TokenRow | null;
    if (!tokenRow) return problem(req, 'NOT_FOUND', 'Link inv?lido');
    if (tokenRow.ativo === false) return problem(req, 'FORBIDDEN', 'Link desativado');
    if (tokenRow.expires_at && new Date(tokenRow.expires_at).getTime() < Date.now()) {
      return problem(req, 'FORBIDDEN', 'Link expirado');
    }
    if (!tokenRow.cliente_id) return problem(req, 'NOT_FOUND', 'Link sem cliente vinculado');

    const { data: clienteData, error: clienteErro } = await banco
      .from('clientes')
      .select('id, nome, razao_social, cnpj_cpf, email, empresa_id')
      .eq('id', tokenRow.cliente_id)
      .maybeSingle();
    if (clienteErro) {
      log.error('falha_ao_buscar_cliente', { error_message: clienteErro.message });
      return problem(req, 'INTERNAL', 'N?o foi poss?vel carregar os dados agora');
    }
    const cliente = clienteData as ClienteRow | null;
    if (!cliente) return problem(req, 'NOT_FOUND', 'Cliente n?o encontrado');

    const consulta = banco
      .from('contas_receber')
      .select(
        'id, descricao, valor, valor_final, data_vencimento, status, numero_documento, link_boleto, chave_pix, parcela_atual, numero_parcela_atual, total_parcelas, empresa_id'
      )
      .eq('cliente_id', cliente.id)
      .is('deleted_at', null)
      .limit(500);
    const { data: contasData, error: contasErro } = await consulta;
    if (contasErro) {
      log.error('falha_ao_buscar_contas', { error_message: contasErro.message });
      return problem(req, 'INTERNAL', 'N?o foi poss?vel carregar as contas agora');
    }

    const { contas, totais } = resumirContas(
      (contasData ?? []) as ContaRow[],
      new Date(),
      cliente.empresa_id
    );

    const { error: acessoErro } = await banco.from('portal_cliente_acessos').insert({
      token_id: tokenRow.id,
      cliente_id: cliente.id,
      acao: 'visualizacao',
      ip_address: ipValido(ipDaRequisicao(req)),
      user_agent: (req.headers.get('user-agent') ?? '').slice(0, 500) || null,
    });
    if (acessoErro) {
      // Trilha de auditoria ? desej?vel, n?o bloqueia o cliente ver a fatura.
      log.warn('falha_ao_registrar_acesso', { error_message: acessoErro.message });
    }

    const { error: ultimoErro } = await banco
      .from('portal_cliente_tokens')
      .update({ ultimo_acesso: new Date().toISOString() })
      .eq('id', tokenRow.id);
    if (ultimoErro) {
      log.warn('falha_ao_atualizar_ultimo_acesso', { error_message: ultimoErro.message });
    }

    return json(
      {
        success: true,
        cliente: {
          nome: cliente.nome ?? cliente.razao_social ?? 'Cliente',
          documento: cliente.cnpj_cpf,
          email: cliente.email,
        },
        contas,
        totais,
        geradoEm: new Date().toISOString(),
      },
      200,
      corsHeaders
    );
  } catch (erro) {
    log.error('erro_inesperado', {
      error_message: erro instanceof Error ? erro.message : String(erro),
    });
    return problem(req, 'INTERNAL', 'Erro inesperado ao abrir o portal');
  }
}

export function createHandler(deps: DepsServico = depsServicoPadrao) {
  return (req: Request) => processar(req, deps);
}

export const handler = createHandler();

if (import.meta.main) Deno.serve(withEdgeObservability('portal-cliente', handler));
