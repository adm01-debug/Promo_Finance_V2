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
import { createLogger } from '../_shared/observability.ts';
import { corsHeadersPara } from '../_shared/cors.ts';
import { getRequestId } from '../_shared/correlation.ts';
import { withEdgeObservability, segundoPlano } from '../_shared/edge-observability.ts';
import { mensagemErro } from '../_shared/erros.ts';
import { problem } from '../_shared/http-errors.ts';
import { mascararCnpj, semQuebraDeLinha } from '../_shared/bitrix-ip.ts';
import { enviarRecadoZapp, type ResultadoRecado } from '../_shared/zapp-notify.ts';
import { RequestSchema, type Corpo, type CorpoRegistro } from './schema.ts';

const URL_SB = Deno.env.get('SUPABASE_URL')!;
const ANON = Deno.env.get('SUPABASE_ANON_KEY')!;
const SERVICE = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

// Mesmo alias de sync-aliquota-referencia: `ReturnType<typeof createClient>`
// colapsa o generico e recusa o cliente real do Deno.
type Supa = SupabaseClient<any, any, any>;

/** Três partes separadas por ponto: a anon key do projeto também passa, por isso a checagem acima. */
const JWT_VALIDO = /^[^.\s]+\.[^.\s]+\.[^.\s]+$/;

/** Prefixo estável por tipo: sem ele, uma correção de título duplicaria o fato. */
function chavePadrao(c: Corpo): string {
  const prefixo = `${c.tipo}:${c.empresaId}:`;
  // chave_unica e UNIQUE global: chave enviada por um tenant so pode valer
  // dentro do proprio tenant, senao colidiria com a de outro.
  if (c.chaveUnica?.startsWith(prefixo)) return c.chaveUnica;
  if (c.chaveUnica) return `${prefixo}${c.chaveUnica}`;
  // Sem origemId a analise tributaria manda so o periodo. Sem ele aqui, todas as
  // analises da mesma empresa cairiam em `sem-origem`, sobrescrevendo-se e
  // suprimindo o aviso ao time (que so sai na primeira criacao).
  const periodo = c.dados?.periodo;
  const sufixoPeriodo = typeof periodo === 'string' && periodo.trim() ? `:${periodo.trim()}` : '';
  return `${prefixo}${c.origemId ?? 'sem-origem'}${sufixoPeriodo}`;
}

/** Valor numérico que veio dentro de `dados` (o jsonb chega como desconhecido). */
function numero(v: unknown): number | null {
  return typeof v === 'number' && Number.isFinite(v) ? v : null;
}

function dinheiro(v: number): string {
  return v.toLocaleString('pt-BR', { maximumFractionDigits: 0 });
}

/**
 * Textos que antes iam como comentário no Deal do Bitrix24 e, desde 14/12/2026,
 * saem pelo Zapp Web V2. São o único recado que o time recebia — por isso a
 * formatação é copiada da edge antiga, não reinventada.
 */
export function textoDoFato(c: CorpoRegistro): string | null {
  const d = c.dados ?? {};

  if (c.tipo === 'tributario.analise') {
    const periodo = semQuebraDeLinha(String(d.periodo ?? ''));
    const regime = semQuebraDeLinha(String(d.regimeRecomendado ?? ''));
    const empresa = semQuebraDeLinha(String(d.empresaNome ?? ''));
    const economia = numero(d.economiaAnual) ?? c.valor ?? 0;
    const economiaTxt =
      economia > 0
        ? `Economia anual estimada: R$ ${dinheiro(economia)}`
        : 'Sem economia adicional vs. regime atual';
    const pdf = typeof d.signedUrl === 'string' && d.signedUrl ? `\n\nPDF: ${d.signedUrl}` : '';
    return `*Análise Tributária — ${periodo}*\n\nEmpresa: ${empresa}\nRegime recomendado: ${regime}\n${economiaTxt}${pdf}`;
  }

  if (c.tipo === 'sped.gerado') {
    const status = String(d.status ?? '');
    const statusLabel =
      status === 'bloqueado'
        ? '🔴 BLOQUEADO'
        : status === 'transmitido'
          ? '✅ TRANSMITIDO'
          : '🟢 GERADO';
    const linhas = [
      `Geracao SPED ${semQuebraDeLinha(String(d.tipo ?? ''))} ${d.anoCalendario ?? ''}`,
      `Empresa: ${semQuebraDeLinha(String(d.empresaNome ?? ''))} (${mascararCnpj(String(d.cnpj ?? ''))})`,
      `Status: ${statusLabel}`,
      `Erros: ${numero(d.totalErros) ?? 0} · Avisos: ${numero(d.totalAvisos) ?? 0}`,
    ];
    if (typeof d.totalLinhas === 'number') linhas.push(`Linhas: ${d.totalLinhas}`);
    if (typeof d.totalLancamentos === 'number') linhas.push(`Lançamentos: ${d.totalLancamentos}`);
    if (typeof d.hashSha256 === 'string' && d.hashSha256)
      linhas.push(`Hash SHA-256: ${d.hashSha256.slice(0, 16)}…`);
    return linhas.join('\n');
  }

  if (c.tipo === 'boleto.enviado') {
    const valor = numero(c.valor);
    const link = typeof d.link === 'string' && d.link ? d.link : null;
    return [
      '*BOLETO GERADO*',
      `Número: ${d.numero ?? ''}`,
      `Valor: R$ ${valor === null ? '' : valor.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`,
      `Vencimento: ${d.vencimento ?? ''}`,
      `Linha digitável: ${d.linha_digitavel ?? ''}`,
      link ? `Boleto: ${link}` : null,
    ]
      .filter(Boolean)
      .join('\n');
  }

  // Anomalia e elisão não mandavam recado ao time: já aparecem na tela.
  return null;
}

/** `audit_logs` local que a edge antiga mantinha para a geração de SPED. */
async function auditarSped(admin: Supa, c: CorpoRegistro, registroId: string): Promise<void> {
  if (c.tipo !== 'sped.gerado') return;
  const d = c.dados ?? {};
  try {
    await admin.from('audit_logs').insert({
      action: 'OTHER',
      table_name: 'sped_contabil_arquivos',
      record_id: typeof d.arquivoId === 'string' ? d.arquivoId : null,
      new_data: {
        tipo: d.tipo ?? null,
        ano: d.anoCalendario ?? null,
        status: d.status ?? null,
        erros: d.totalErros ?? null,
        avisos: d.totalAvisos ?? null,
        // Antes era o id do deal; agora aponta para o fato correspondente.
        registro_operacional_id: registroId,
      },
      details: `Registro operacional: log de geração SPED ${d.tipo ?? ''} ${d.anoCalendario ?? ''} (${d.status ?? ''})`,
    });
  } catch {
    // Trilha de auditoria é best-effort: o fato em `registro_operacional` já vale.
  }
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
  // Defesa em profundidade: esta funcao grava com service_role e cria vinculo
  // sozinha, entao aceitar a anon key aqui permitiria abrir registro em
  // qualquer empresa. O gateway ja recusa token sem assinatura, mas a checagem
  // fica no codigo porque o gateway nao e o dominio.
  if (auth === `Bearer ${ANON}`) {
    return { erro: problem(req, 'UNAUTHORIZED', 'Unauthorized') };
  }
  const jwt = auth.replace('Bearer ', '');
  if (!JWT_VALIDO.test(jwt)) {
    return { erro: problem(req, 'UNAUTHORIZED', 'Unauthorized') };
  }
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

  // Recado ao time: só na primeira gravação do fato. Reenvio idempotente não
  // pode mandar a mesma mensagem duas vezes para o grupo.
  let recado: ResultadoRecado | null = null;
  if (c.publicar !== false) {
    const texto = criado ? textoDoFato(c) : null;
    if (texto) {
      recado = await enviarRecadoZapp({ texto, requestId: chave });
      if (recado !== 'enviado') {
        logger.warn('recado_nao_entregue', { context: { registroId, resultado: recado } });
      }
    }
    await auditarSped(admin, c, registroId);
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
    context: { registroId, criado, tipo: c.tipo, eventoId, recado },
  });

  const urlInterna = `/registro-operacional?registro=${registroId}`;

  return new Response(
    JSON.stringify({
      success: true,
      // Compatibilidade: os consumidores antigos liam dealId/dealUrl/canal.
      dealId: registroId,
      dealUrl: urlInterna,
      canal: 'registro_interno',
      registroId,
      registroUrl: urlInterna,
      criado,
      eventoId,
      recado,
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
    const parsed = RequestSchema.safeParse(bruto);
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
