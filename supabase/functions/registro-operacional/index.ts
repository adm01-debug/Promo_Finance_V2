// Edge Function: registro-operacional
//
// Substituto nativo do Bitrix24 no Finance. Onde o produto registrava um Deal
// (PDF tributário, SPED ECF/ECD) ou uma Tarefa (anomalia revisada) no Bitrix,
// agora grava um FATO em `registro_operacional` — dentro do próprio sistema —
// e publica no barramento de eventos (RB-004) para os demais sistemas da malha.
//
// Por que existe: o Bitrix24 nunca foi conectado neste sistema (0 linhas em
// todas as tabelas `bitrix%*`). As edges antigas (`enviar-bitrix24-tributario`,
// `log-sped-bitrix24`, `sincronizar-anomalia-bitrix24`) respondiam "sucesso"
// sem que NADA ficasse registrado. Este é o registro que não se perde.
//
// Contrato de resposta preservado para os consumidores que já existem
// (`usePdfTributario`, `useSpedContabil`, `useSincronizarAnomaliaBitrix`):
//   { success, dealId, dealUrl, canal, registroId, registroUrl }
// `canal` passa a ser 'registro_interno' (era 'bitrix24').
//
// Ações aceitas em `action` (default `registrar`):
//   registrar  — cria (ou reaproveita, por chave única) o fato
//   consultar  — devolve o fato e sua timeline
import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2.49.4';
import { z } from 'https://deno.land/x/zod@v3.22.4/mod.ts';
import { createLogger } from '../_shared/observability.ts';
import { corsHeadersPara } from '../_shared/cors.ts';
import { getRequestId } from '../_shared/correlation.ts';
import { withEdgeObservability, segundoPlano } from '../_shared/edge-observability.ts';
import { mensagemErro } from '../_shared/erros.ts';
import { problem } from '../_shared/http-errors.ts';

const URL_SB = Deno.env.get('SUPABASE_URL')!;
const ANON = Deno.env.get('SUPABASE_ANON_KEY')!;
const SERVICE = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

// Mesmo alias de sync-aliquota-referencia: `ReturnType<typeof createClient>`
// colapsa o generico e recusa o cliente real do Deno.
type Supa = SupabaseClient<any, any, any>;

const TIPOS = [
  'tributario.analise',
  'sped.gerado',
  'anomalia.revisada',
  'boleto.enviado',
  'elisao.tarefa',
] as const;

const CorpoSchema = z.object({
  action: z.enum(['registrar', 'consultar']).optional(),
  tipo: z.enum(TIPOS).optional(),
  empresaId: z.string().uuid(),
  titulo: z.string().min(1).max(300).optional(),
  resumo: z.string().max(4000).nullable().optional(),
  status: z.enum(['aberto', 'em_andamento', 'concluido', 'cancelado']).optional(),
  prioridade: z.enum(['baixa', 'media', 'alta', 'urgente']).optional(),
  origemTabela: z.string().max(80).nullable().optional(),
  origemId: z.string().uuid().nullable().optional(),
  valor: z.number().finite().nullable().optional(),
  dados: z.record(z.unknown()).optional(),
  responsavelId: z.string().uuid().nullable().optional(),
  // Mesma chave + mesmo fato = mesmo registro (reprocessar não duplica).
  chaveUnica: z.string().max(200).optional(),
  // Publica no barramento (default true). Alguns fatos são só registro local.
  publicar: z.boolean().optional(),
  registroId: z.string().uuid().optional(),
});

type Corpo = z.infer<typeof CorpoSchema>;
type CorpoRegistro = Corpo & { tipo: NonNullable<Corpo['tipo']>; titulo: string };

/** Prefixo estável por tipo: sem ele, uma correção de título duplicaria o fato. */
function chavePadrao(c: Corpo): string {
  if (c.chaveUnica) return c.chaveUnica;
  const alvo = c.origemId ?? 'sem-origem';
  return `${c.tipo}:${c.empresaId}:${alvo}`;
}

async function autorizar(
  req: Request,
  admin: Supa,
  empresaId: string
): Promise<{ userId: string } | { erro: Response }> {
  const auth = req.headers.get('Authorization') ?? '';
  if (!auth.startsWith('Bearer ')) {
    return { erro: problem(req, 'UNAUTHORIZED', 'Unauthorized') };
  }
  const jwt = auth.replace('Bearer ', '');
  const comoUsuario = createClient(URL_SB, ANON, {
    global: { headers: { Authorization: auth } },
  });
  const { data: claims, error } = await comoUsuario.auth.getClaims(jwt);
  // Exigir `sub`: a anon key também é um JWT válido, mas não tem subject.
  const userId = (claims?.claims as { sub?: string } | undefined)?.sub;
  if (error || !userId) {
    return { erro: problem(req, 'UNAUTHORIZED', 'Unauthorized') };
  }
  const { data: vinculo } = await admin
    .from('user_empresas')
    .select('empresa_id')
    .eq('user_id', userId)
    .eq('empresa_id', empresaId)
    .eq('ativo', true)
    .maybeSingle();
  if (!vinculo) {
    return { erro: problem(req, 'FORBIDDEN', 'Acesso negado a esta empresa') };
  }
  return { userId };
}

async function registrar(
  req: Request,
  admin: Supa,
  logger: ReturnType<typeof createLogger>,
  c: CorpoRegistro,
  userId: string
): Promise<Response> {
  const chave = chavePadrao(c);

  // Idempotência: mesmo fato reenviado devolve o registro que já existe e
  // apenas acrescenta a linha na timeline (não cria outro).
  const { data: existente } = await admin
    .from('registro_operacional')
    .select('id, status')
    .eq('chave_unica', chave)
    .eq('empresa_id', c.empresaId)
    .maybeSingle();

  let registroId: string;
  let criado = false;

  if (existente?.id) {
    registroId = existente.id as string;
    // Só sobrescreve o que veio no payload: reenvio parcial não apaga o que já
    // estava registrado (o chamador antigo manda só o status e o texto).
    const patch: Record<string, unknown> = {};
    if (c.titulo !== undefined) patch.titulo = c.titulo;
    if (c.resumo !== undefined) patch.resumo = c.resumo;
    if (c.status !== undefined) {
      patch.status = c.status;
      patch.concluido_em = c.status === 'concluido' ? new Date().toISOString() : null;
    }
    if (c.prioridade !== undefined) patch.prioridade = c.prioridade;
    if (c.dados !== undefined) patch.dados = c.dados;
    if (c.valor !== undefined) patch.valor = c.valor;
    if (c.responsavelId !== undefined) patch.responsavel_id = c.responsavelId;
    if (Object.keys(patch).length > 0) {
      await admin.from('registro_operacional').update(patch).eq('id', registroId);
    }
    await admin.from('registro_operacional_eventos').insert({
      registro_id: registroId,
      tipo: 'atualizado',
      mensagem: c.resumo ?? 'Fato atualizado',
      dados: { origem: 'registro-operacional' },
      autor_id: userId,
    });
  } else {
    const { data: novo, error } = await admin
      .from('registro_operacional')
      .insert({
        empresa_id: c.empresaId,
        tipo: c.tipo,
        titulo: c.titulo,
        resumo: c.resumo ?? null,
        status: c.status ?? 'aberto',
        prioridade: c.prioridade ?? 'media',
        origem_tabela: c.origemTabela ?? null,
        origem_id: c.origemId ?? null,
        valor: c.valor ?? null,
        dados: c.dados ?? {},
        responsavel_id: c.responsavelId ?? null,
        criado_por: userId,
        chave_unica: chave,
        concluido_em: c.status === 'concluido' ? new Date().toISOString() : null,
      })
      .select('id')
      .single();
    if (error || !novo) throw error ?? new Error('registro_nao_criado');
    registroId = novo.id as string;
    criado = true;
    await admin.from('registro_operacional_eventos').insert({
      registro_id: registroId,
      tipo: 'criado',
      mensagem: c.resumo ?? c.titulo,
      dados: { origem: 'registro-operacional', tipo: c.tipo },
      autor_id: userId,
    });
  }

  // Barramento: o fato vira evento para quem consome (sem acoplamento direto).
  // Falha de barramento não derruba o registro — e a função SQL já tolera
  // ambiente sem barramento.
  let eventoId: string | null = null;
  if (c.publicar !== false) {
    const { data: ev, error: evErr } = await admin.rpc('registro_operacional_publicar', {
      p_tipo: c.tipo,
      p_origem: 'finance',
      p_ids: {
        empresa_id: c.empresaId,
        registro_id: registroId,
        ...(c.origemId ? { [`${c.origemTabela ?? 'origem'}_id`]: c.origemId } : {}),
      },
      p_dados: {
        titulo: c.titulo,
        resumo: c.resumo ?? null,
        status: c.status ?? 'aberto',
        prioridade: c.prioridade ?? 'media',
        valor: c.valor ?? null,
        ...(c.dados ?? {}),
      },
      p_chave_unica: chave,
    });
    if (evErr) {
      // Não invalida o registro: só fica registrado que a propagação falhou.
      logger.warn('barramento_falhou', {
        error_message: mensagemErro(evErr),
        context: { registroId, tipo: c.tipo },
      });
      await admin.from('registro_operacional_eventos').insert({
        registro_id: registroId,
        tipo: 'barramento_falhou',
        mensagem: mensagemErro(evErr).slice(0, 500),
        dados: {},
        autor_id: userId,
      });
    } else {
      eventoId = (ev as string) ?? null;
    }
  }

  logger.info('registro_operacional_ok', {
    context: { registroId, criado, tipo: c.tipo, eventoId },
  });

  return new Response(
    JSON.stringify({
      success: true,
      // Compatibilidade: os consumidores antigos liam dealId/dealUrl/canal.
      dealId: registroId,
      dealUrl: `/registro-operacional/${registroId}`,
      canal: 'registro_interno',
      registroId,
      registroUrl: `/registro-operacional/${registroId}`,
      criado,
      eventoId,
    }),
    { status: 200, headers: { ...corsHeadersPara(req), 'Content-Type': 'application/json' } }
  );
}

async function consultar(
  req: Request,
  admin: Supa,
  registroId: string,
  empresaId: string
): Promise<Response> {
  const { data: registro, error } = await admin
    .from('registro_operacional')
    .select('*')
    .eq('id', registroId)
    // Filtra pela empresa autorizada: sem isso um membro da empresa A leria
    // registro da empresa B só trocando o registroId (cliente é service_role).
    .eq('empresa_id', empresaId)
    .maybeSingle();
  if (error) throw error;
  if (!registro) return problem(req, 'NOT_FOUND', 'Registro não encontrado');
  const { data: eventos } = await admin
    .from('registro_operacional_eventos')
    .select('id, tipo, mensagem, dados, autor_id, criado_em')
    .eq('registro_id', registroId)
    .order('criado_em', { ascending: true });
  return new Response(JSON.stringify({ success: true, registro, eventos: eventos ?? [] }), {
    status: 200,
    headers: { ...corsHeadersPara(req), 'Content-Type': 'application/json' },
  });
}

// Handler exportado para teste: `import.meta.main` fica falso quando o modulo
// e importado, entao o servidor nao sobe dentro do teste.
export const handler = withEdgeObservability('registro-operacional', async (req) => {
  const cors = corsHeadersPara(req);
  if (req.method === 'OPTIONS') return new Response(null, { headers: cors });

  const logger = createLogger('registro-operacional', getRequestId(req));
  const admin = createClient(URL_SB, SERVICE ?? ANON);

  try {
    if (req.method !== 'POST') {
      return problem(req, 'METHOD_NOT_ALLOWED', 'Método não permitido');
    }
    const bruto = await req.json().catch(() => null);
    const parsed = CorpoSchema.safeParse(bruto);
    if (!parsed.success) {
      return problem(req, 'VALIDATION_ERROR', 'Payload inválido');
    }
    const corpo = parsed.data;

    const autz = await autorizar(req, admin, corpo.empresaId);
    if ('erro' in autz) return autz.erro;

    if (corpo.action === 'consultar') {
      if (!corpo.registroId) {
        return problem(req, 'VALIDATION_ERROR', 'registroId obrigatório para consultar');
      }
      return await consultar(req, admin, corpo.registroId, corpo.empresaId);
    }

    if (!corpo.tipo || !corpo.titulo) {
      return problem(req, 'VALIDATION_ERROR', 'tipo e titulo são obrigatórios para registrar');
    }

    return await registrar(req, admin, logger, corpo as CorpoRegistro, autz.userId);
  } catch (err) {
    const msg = mensagemErro(err);
    logger.error('fn_failure', { error_message: msg, status_code: 500 });
    await segundoPlano(logger.flush());
    // Detalhe fica no log; ao cliente vai mensagem genérica sem internals.
    return problem(req, 'INTERNAL', 'Erro ao registrar o fato');
  }
});

if (import.meta.main) Deno.serve(handler);
