// ============================================
// Edge Function: entrar
// Login por e-mail e senha com a espera após erro contada no servidor.
// PÚBLICA — é chamada antes do login.
//
// A tentativa é contada antes de conferir a senha e desfeita se o serviço de login não
// responder. A contagem é por conta e endereço, e o endereço só vale quando vem do proxy
// (`cf-connecting-ip`): os outros cabeçalhos o visitante consegue escrever. Sem ele, a
// senha é conferida e ninguém espera.
// ============================================
import { problem } from '../_shared/http-errors.ts';
import { validateContract } from '../_shared/contract-validator.ts';
import { corsHeadersPara } from '../_shared/cors.ts';
import { checkRateLimit, rateLimitResponse } from '../_shared/rate-limit.ts';
import { withEdgeObservability } from '../_shared/edge-observability.ts';
import { type DepsServico, depsServicoPadrao } from '../_shared/handler-deps.ts';
import { RequestSchema } from './schema.ts';

type Etapa = 'inicio' | 'errada' | 'certa' | 'desfaz';

const esperando = (req: Request, segundos: number) => {
  const min = Math.ceil(segundos / 60);
  return problem(
    req,
    'RATE_LIMITED',
    `Muitas tentativas com senha incorreta. Tente de novo em ${min} ${min === 1 ? 'minuto' : 'minutos'}.`,
    undefined,
    { espera_segundos: segundos }
  );
};

async function processar(req: Request, deps: DepsServico): Promise<Response> {
  const cors = corsHeadersPara(req);
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return problem(req, 'METHOD_NOT_ALLOWED', 'Use POST.');

  const admin = deps.supabase();
  const ip = req.headers.get('cf-connecting-ip')?.trim() || null;
  if (ip) {
    const limite = await checkRateLimit(admin, {
      endpoint: 'entrar',
      ip,
      limit: 60,
      windowSeconds: 60,
      failureMode: 'open',
    });
    if (!limite.allowed) return rateLimitResponse(limite, cors);
  }

  const validacao = await validateContract(RequestSchema, await req.json().catch(() => ({})), req);
  if (!validacao.success) return validacao.response;
  const { email, password } = validacao.data;

  const url = deps.env('SUPABASE_URL');
  const chave = deps.env('SUPABASE_ANON_KEY');
  if (!url || !chave) return problem(req, 'SECRET_MISSING', 'Login indisponível.');

  // Falha da contagem não impede ninguém de entrar.
  const marcar = async (etapa: Etapa): Promise<number> => {
    if (!ip) return 0;
    const { data, error } = await admin.rpc('tentativa_de_entrada', {
      p_email: email,
      p_ip: ip,
      p_etapa: etapa,
    });
    if (error) console.error('[entrar] contagem falhou:', etapa, error.message);
    return error ? 0 : Number(data ?? 0);
  };

  const espera = await marcar('inicio');
  if (espera > 0) return esperando(req, espera);

  let resposta: Response;
  try {
    resposta = await fetch(`${url}/auth/v1/token?grant_type=password`, {
      method: 'POST',
      headers: { apikey: chave, 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });
  } catch {
    await marcar('desfaz');
    return problem(req, 'UPSTREAM_ERROR', 'Login indisponível.');
  }
  const corpo = await resposta.json().catch(() => ({}));

  if (resposta.ok && corpo.access_token && corpo.refresh_token) {
    await marcar('certa');
    return new Response(
      JSON.stringify({ access_token: corpo.access_token, refresh_token: corpo.refresh_token }),
      { status: 200, headers: { ...cors, 'Content-Type': 'application/json' } }
    );
  }
  if (corpo.error_code === 'invalid_credentials') {
    const ficou = await marcar('errada');
    if (ficou > 0) return esperando(req, ficou);
    return problem(req, 'UNAUTHORIZED', 'Email ou senha incorretos');
  }
  await marcar('desfaz');
  if (corpo.error_code === 'email_not_confirmed') {
    return problem(req, 'FORBIDDEN', 'Email não confirmado. Verifique sua caixa de entrada.');
  }
  return problem(req, 'UPSTREAM_ERROR', 'Login indisponível.');
}

export function createHandler(deps: DepsServico = depsServicoPadrao) {
  return (req: Request) => processar(req, deps);
}
export const handler = createHandler();

if (import.meta.main) {
  Deno.serve(withEdgeObservability('entrar', handler));
}
