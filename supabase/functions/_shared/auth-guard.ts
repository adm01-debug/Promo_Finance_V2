/**
 * auth-guard.ts — porteiro único das Edge Functions.
 *
 * Contexto do problema que este módulo resolve:
 * as funções deste projeto rodam com `verify_jwt = false` (padrão do Lovable Cloud,
 * exigido pelo sistema de signing keys). Isso significa que a plataforma NÃO valida
 * ninguém por nós: qualquer requisição anônima da internet chega ao `serve()`.
 * Como muitas dessas funções instanciam o client com `SUPABASE_SERVICE_ROLE_KEY`,
 * a ausência de checagem em código transforma a função num bypass completo de RLS.
 *
 * Existem exatamente dois tipos legítimos de chamador, e cada um tem um guard:
 *
 *  1. Usuário logado no app  → `exigirUsuario(req)`
 *     Valida o JWT do header Authorization contra o Auth e devolve o user id.
 *
 *  2. Automação interna (pg_cron, triggers de banco, outra Edge Function)
 *     → `exigirChamadaInterna(req, chave)`
 *     Aceita o service role key OU um segredo rotacionável guardado em
 *     `integration_secrets` (tabela server-only) enviado em `x-cron-secret`.
 *
 * Nunca use o anon key como credencial de automação: ele é público por
 * definição (vai no bundle do frontend), então autenticar cron com anon key é
 * equivalente a não autenticar nada.
 */

import {
  createClient,
  type SupabaseClient,
} from "npm:@supabase/supabase-js@2.49.4";
import { corsHeadersPara } from "./cors.ts";

/** Headers CORS por requisição — ecoa o Origin permitido (allowlist em cors.ts). */
export function corsHeadersComSegredoPara(
  req: Request,
): Record<string, string> {
  return corsHeadersPara(req);
}

/**
 * @deprecated Mantido para compatibilidade — preferir `corsHeadersComSegredoPara(req)`,
 * que ecoa o Origin permitido da requisição.
 */
export const corsHeadersComSegredo: Record<string, string> = corsHeadersPara(
  new Request("https://edge.internal/"),
);

function respostaErro(
  req: Request | null | undefined,
  status: number,
  code: string,
  message: string,
): Response {
  const headers = req ? corsHeadersComSegredoPara(req) : corsHeadersComSegredo;
  return new Response(JSON.stringify({ error: code, message }), {
    status,
    headers: { ...headers, "Content-Type": "application/json" },
  });
}

function extrairBearer(req: Request): string | null {
  const raw = req.headers.get("Authorization") ??
    req.headers.get("authorization");
  if (!raw) return null;
  const [scheme, ...resto] = raw.trim().split(/\s+/);
  if (scheme.toLowerCase() !== "bearer") return null;
  const token = resto.join("");
  return token.length > 0 ? token : null;
}

/**
 * Comparação de segredos em tempo constante-ish sobre o comprimento do
 * candidato. Não protege contra oracle de tamanho — e não precisa: os segredos
 * aqui têm tamanho fixo conhecido.
 *
 * Exportada para reuso por webhooks/funções que hoje comparam segredos com
 * `!==` (short-circuit, vazamento de timing) — ver E-020.
 */
export function segredosIguais(
  a: string | null | undefined,
  b: string | null | undefined,
): boolean {
  if (!a || !b || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export interface UsuarioAutenticado {
  userId: string;
  email: string | null;
  /** Token cru — útil para criar um client que respeita a RLS do usuário. */
  token: string;
  /** Client já vinculado ao usuário: toda query passa pela RLS dele. */
  clientDoUsuario: SupabaseClient;
}

export type ResultadoGuard<T> = { ok: true; dados: T } | {
  ok: false;
  resposta: Response;
};

/**
 * Exige um usuário autenticado do app.
 *
 * Importante: validamos o token contra o serviço de Auth em vez de apenas
 * decodificar o JWT. Decodificar sem verificar assinatura aceitaria qualquer
 * token forjado — um erro comum e fatal nesse tipo de função.
 */
export async function exigirUsuario(
  req: Request,
): Promise<ResultadoGuard<UsuarioAutenticado>> {
  const token = extrairBearer(req);
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
  const url = Deno.env.get("SUPABASE_URL") ?? "";

  // O anon key também chega como Bearer quando o usuário está deslogado.
  // Tratamos isso como "sem sessão" e não como tentativa de fraude.
  if (!token || segredosIguais(token, anonKey)) {
    return {
      ok: false,
      resposta: respostaErro(
        req,
        401,
        "nao_autenticado",
        "Sessão ausente ou inválida.",
      ),
    };
  }

  const client = createClient(url, anonKey, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data, error } = await client.auth.getUser();
  if (error || !data?.user) {
    return {
      ok: false,
      resposta: respostaErro(
        req,
        401,
        "nao_autenticado",
        "Sessão ausente ou inválida.",
      ),
    };
  }

  return {
    ok: true,
    dados: {
      userId: data.user.id,
      email: data.user.email ?? null,
      token,
      clientDoUsuario: client,
    },
  };
}

/**
 * Decodifica o payload do JWT já validado pelo Auth (seguro porque
 * `exigirUsuario` verificou a assinatura contra o serviço antes).
 */
function payloadJwt(token: string): Record<string, unknown> | null {
  try {
    const parte = token.split(".")[1];
    if (!parte) return null;
    return JSON.parse(
      atob(parte.replace(/-/g, "+").replace(/_/g, "/")),
    ) as Record<string, unknown>;
  } catch {
    return null;
  }
}

/**
 * MFA para admin — opt-in via env `MFA_ADMIN_ENFORCED=true`.
 * Quando ligado, sessões `aal1` (só senha) são rejeitadas em rotas de admin;
 * o usuário precisa completar o desafio TOTP (`aal2`). Sem a env, o
 * comportamento atual se mantém — ligar antes de todos os admins terem TOTP
 * cadastrado trancaria o acesso.
 */
export function mfaAdminInsuficiente(
  papeis: readonly string[],
  token: string,
): boolean {
  if (Deno.env.get("MFA_ADMIN_ENFORCED") !== "true") return false;
  if (!papeis.includes("admin")) return false;
  const aal = payloadJwt(token)?.["aal"];
  return aal !== "aal2";
}

/**
 * Exige um papel específico (RBAC) além da autenticação.
 * Usa a função `has_role` do banco — a fonte de verdade — em vez de qualquer
 * claim vinda do cliente, que é manipulável.
 */
export async function exigirPapel(
  req: Request,
  papeis: readonly string[],
): Promise<ResultadoGuard<UsuarioAutenticado>> {
  const auth = await exigirUsuario(req);
  if (!auth.ok) return auth;

  if (mfaAdminInsuficiente(papeis, auth.dados.token)) {
    return {
      ok: false,
      resposta: respostaErro(
        req,
        403,
        "mfa_requerido",
        "Esta operação exige segundo fator (TOTP) ativo na sessão.",
      ),
    };
  }

  const admin = clientDeServico();
  const { data, error } = await admin
    .from("user_roles")
    .select("role, expires_at")
    .eq("user_id", auth.dados.userId)
    .eq("is_active", true);

  if (error) {
    return {
      ok: false,
      resposta: respostaErro(
        req,
        500,
        "erro_autorizacao",
        "Falha ao validar permissões.",
      ),
    };
  }

  const agora = Date.now();
  const possui = (data ?? []).some(
    (linha: { role: string; expires_at?: string | null }) => {
      if (!papeis.includes(linha.role)) return false;
      if (!linha.expires_at) return true;
      const expiraEm = Date.parse(linha.expires_at);
      return Number.isFinite(expiraEm) && expiraEm > agora;
    },
  );
  if (!possui) {
    return {
      ok: false,
      resposta: respostaErro(
        req,
        403,
        "sem_permissao",
        "Permissão insuficiente para esta operação.",
      ),
    };
  }

  return auth;
}

/** Client com service role — só deve ser criado DEPOIS de um guard aprovar a chamada. */
export function clientDeServico(): SupabaseClient {
  return createClient(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
    { auth: { persistSession: false, autoRefreshToken: false } },
  );
}

const cacheSegredos = new Map<string, { valor: string; expiraEm: number }>();
const TTL_SEGREDO_MS = 60_000;

async function segredoInterno(
  chave: string,
  getEnv: (nome: string) => string | undefined = (nome) => Deno.env.get(nome),
  deps?: {
    supabase: () => SupabaseClient;
    env: (nome: string) => string | undefined;
  },
): Promise<string | null> {
  const agora = Date.now();
  const emCache = cacheSegredos.get(chave);
  if (emCache && emCache.expiraEm > agora) return emCache.valor;

  // Fallback por variável de ambiente antes do banco: permite operar mesmo se
  // a tabela estiver indisponível.
  const doAmbiente = getEnv(`INTERNAL_SECRET_${chave.toUpperCase()}`);
  if (doAmbiente) {
    cacheSegredos.set(chave, {
      valor: doAmbiente,
      expiraEm: agora + TTL_SEGREDO_MS,
    });
    return doAmbiente;
  }

  const { data, error } =
    await (deps?.supabase ? deps.supabase() : clientDeServico())
      .from("integration_secrets")
      .select("valor")
      .eq("chave", chave)
      .maybeSingle();

  if (error || !data?.valor) return null;
  cacheSegredos.set(chave, {
    valor: data.valor,
    expiraEm: agora + TTL_SEGREDO_MS,
  });
  return data.valor;
}

export interface ChamadaInterna {
  /** Como o chamador provou ser interno. Útil para auditoria. */
  origem: "service_role" | "segredo_cron";
}

/**
 * Exige que a chamada venha de automação interna confiável.
 *
 * `chaveSegredo` é o nome da linha em `integration_secrets` (ex.: `conformidade_cron`).
 * Se a chave não existir no banco nem no ambiente, a função FALHA FECHADA (401):
 * um segredo ausente jamais deve virar "acesso liberado".
 */
export async function exigirChamadaInterna(
  req: Request,
  chaveSegredo = "internal_jobs",
  deps?: {
    supabase: () => SupabaseClient;
    env: (nome: string) => string | undefined;
  },
): Promise<ResultadoGuard<ChamadaInterna>> {
  const getEnv = deps?.env ?? ((nome: string) => Deno.env.get(nome));
  const serviceKey = getEnv("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  const bearer = extrairBearer(req);
  const apikey = req.headers.get("apikey");

  if (
    serviceKey &&
    (segredosIguais(bearer, serviceKey) || segredosIguais(apikey, serviceKey))
  ) {
    return { ok: true, dados: { origem: "service_role" } };
  }

  const enviado = req.headers.get("x-cron-secret") ??
    req.headers.get("x-internal-secret");
  if (enviado) {
    const esperado = await segredoInterno(chaveSegredo, getEnv, deps);
    if (esperado && segredosIguais(enviado, esperado)) {
      return { ok: true, dados: { origem: "segredo_cron" } };
    }
  }

  return {
    ok: false,
    resposta: respostaErro(
      req,
      401,
      "chamada_nao_autorizada",
      "Endpoint restrito a automações internas.",
    ),
  };
}

/**
 * Aceita QUALQUER um dos dois chamadores legítimos: automação interna ou
 * usuário logado. Para funções que o app dispara sob demanda e o cron também.
 */
export async function exigirInternaOuUsuario(
  req: Request,
  chaveSegredo = "internal_jobs",
): Promise<
  ResultadoGuard<{ origem: "interna" | "usuario"; userId: string | null }>
> {
  const interna = await exigirChamadaInterna(req, chaveSegredo);
  if (interna.ok) {
    return { ok: true, dados: { origem: "interna", userId: null } };
  }

  const usuario = await exigirUsuario(req);
  if (usuario.ok) {
    return {
      ok: true,
      dados: { origem: "usuario", userId: usuario.dados.userId },
    };
  }

  return { ok: false, resposta: usuario.resposta };
}

/**
 * Preâmbulo completo das funções disparadas por cron OU usuário com papel:
 * valida interna/usuário, monta o client de serviço e, quando o chamador é
 * usuário, exige um dos papéis aceitos. Devolve o client pronto para uso.
 */
export async function exigirInternaOuUsuarioComPapel(
  req: Request,
  papeis: readonly string[],
  mensagemPapel: string,
): Promise<
  ResultadoGuard<
    {
      supabase: SupabaseClient;
      origem: "interna" | "usuario";
      userId: string | null;
    }
  >
> {
  const guard = await exigirInternaOuUsuario(req);
  if (!guard.ok) return { ok: false, resposta: guard.resposta };

  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  );

  if (guard.dados.origem === "usuario" && guard.dados.userId) {
    const acesso = await exigirAlgumPapel(
      supabase,
      req,
      guard.dados.userId,
      papeis,
      mensagemPapel,
    );
    if (acesso) return { ok: false, resposta: acesso };
  }

  return {
    ok: true,
    dados: { supabase, origem: guard.dados.origem, userId: guard.dados.userId },
  };
}

// ---------------------------------------------------------------------------
// Escopo de empresa (tenant)
// ---------------------------------------------------------------------------
//
// Por que este helper existe:
//
// `has_role()` é tenant-agnóstico — consulta apenas (user_id, role, is_active),
// sem qualquer noção de empresa. Portanto `has_role(user,'admin')` prova que o
// usuário é admin em *alguma* empresa, nunca que ele é admin **daquela** empresa
// cujo `empresa_id` chegou no corpo da requisição. Confiar em `has_role` sozinho
// para autorizar uma operação sobre `body.empresa_id` é um IDOR de tenant.
//
// `user_empresas` é o único vínculo real usuário↔empresa. Toda função que aceite
// `empresa_id` vindo do cliente precisa passar por aqui antes de tocar em dados.

/** Empresas às quais o usuário está ativamente vinculado. */
export async function empresasDoUsuario(
  userId: string,
): Promise<string[] | null> {
  const admin = clientDeServico();
  const { data, error } = await admin
    .from("user_empresas")
    .select("empresa_id")
    .eq("user_id", userId)
    .eq("ativo", true);

  if (error) return null;
  return (data ?? [])
    .map((linha: { empresa_id: string | null }) => linha.empresa_id)
    .filter((id: string | null): id is string => Boolean(id));
}

/**
 * Exige que o usuário esteja vinculado à empresa informada.
 *
 * Quando `empresaId` vem nulo/ausente, resolve o escopo a partir do vínculo:
 * usuário de uma única empresa recebe essa empresa; usuário multi-empresa
 * precisa declarar qual — omitir vira erro, nunca "todas".
 *
 * Devolve sempre o `empresaId` **validado**, que é o que o chamador deve usar
 * dali em diante (jamais o valor cru do corpo).
 */
export async function exigirVinculoEmpresa(
  userId: string,
  empresaId: string | null | undefined,
  req?: Request,
): Promise<ResultadoGuard<{ empresaId: string; empresaIds: string[] }>> {
  const vinculadas = await empresasDoUsuario(userId);

  if (vinculadas === null) {
    return {
      ok: false,
      resposta: respostaErro(
        req,
        500,
        "erro_autorizacao",
        "Falha ao validar vínculo de empresa.",
      ),
    };
  }

  if (vinculadas.length === 0) {
    return {
      ok: false,
      resposta: respostaErro(
        req,
        403,
        "sem_empresa",
        "Usuário não está vinculado a nenhuma empresa.",
      ),
    };
  }

  if (!empresaId) {
    if (vinculadas.length === 1) {
      return {
        ok: true,
        dados: { empresaId: vinculadas[0], empresaIds: vinculadas },
      };
    }
    return {
      ok: false,
      resposta: respostaErro(
        req,
        400,
        "empresa_obrigatoria",
        "Informe empresa_id: o usuário está vinculado a mais de uma empresa.",
      ),
    };
  }

  if (!vinculadas.includes(empresaId)) {
    // Mesma resposta de "não vinculado" para empresa inexistente e para empresa
    // de terceiro: não confirmamos a existência de tenants alheios.
    return {
      ok: false,
      resposta: respostaErro(
        req,
        403,
        "sem_permissao_empresa",
        "Sem permissão para esta empresa.",
      ),
    };
  }

  return { ok: true, dados: { empresaId, empresaIds: vinculadas } };
}

/**
 * Guard de escopo para jobs/automações acionados por usuário: admin pode
 * rodar para todas as empresas; não-admin precisa informar empresa_id e ter
 * vínculo ativo com ela. Retorna a resposta de erro (403) ou null.
 */
export async function exigirAdminOuVinculo(
  supabase: SupabaseClient,
  req: Request,
  userId: string,
  empresaId: string | null | undefined,
): Promise<Response | null> {
  const cors = corsHeadersPara(req);
  // Consulta direta em vez de has_role: a RPC vigente só filtra is_active e
  // manteria como admin uma atribuição com expires_at já vencido.
  const { data: adminRows, error: adminErr } = await supabase
    .from("user_roles")
    .select("expires_at")
    .eq("user_id", userId)
    .eq("role", "admin")
    .eq("is_active", true);
  if (adminErr) throw adminErr;
  const isAdmin = (adminRows ?? []).some(
    (linha: { expires_at?: string | null }) => {
      if (!linha.expires_at) return true;
      const expiraEm = Date.parse(linha.expires_at);
      return Number.isFinite(expiraEm) && expiraEm > Date.now();
    },
  );
  if (isAdmin) {
    const token = extrairBearer(req);
    if (token && mfaAdminInsuficiente(["admin"], token)) {
      return new Response(
        JSON.stringify({
          error: "mfa_requerido",
          message: "Esta operação exige segundo fator (TOTP) ativo na sessão.",
        }),
        {
          status: 403,
          headers: { ...cors, "Content-Type": "application/json" },
        },
      );
    }
    return null;
  }
  if (!empresaId) {
    return new Response(
      JSON.stringify({
        error: "Apenas admin pode rodar para todas as empresas",
      }),
      { status: 403, headers: { ...cors, "Content-Type": "application/json" } },
    );
  }
  const { data: vinculo } = await supabase
    .from("user_empresas")
    .select("id")
    .eq("user_id", userId)
    .eq("empresa_id", empresaId)
    .eq("ativo", true)
    .maybeSingle();
  if (!vinculo) {
    return new Response(
      JSON.stringify({ error: "Sem permissão para esta empresa" }),
      {
        status: 403,
        headers: { ...cors, "Content-Type": "application/json" },
      },
    );
  }
  return null;
}

/**
 * Exige que o usuário possua ao menos um dos papéis em `user_roles` — para
 * fluxos já autenticados (`guard.dados.origem === 'usuario'`) que consultam
 * papéis com o client de serviço. Retorna a resposta de erro (403) ou null.
 */
export async function exigirAlgumPapel(
  supabase: SupabaseClient,
  req: Request,
  userId: string,
  papeis: readonly string[],
  mensagem = "Permissão insuficiente para esta operação",
): Promise<Response | null> {
  const { data: roles, error } = await supabase
    .from("user_roles")
    .select("role, expires_at")
    .eq("user_id", userId)
    .eq("is_active", true);
  if (error) throw error;
  const agora = Date.now();
  const efetivos = (roles ?? [])
    .filter((linha: { role: string; expires_at?: string | null }) => {
      if (!papeis.includes(linha.role)) return false;
      if (!linha.expires_at) return true;
      const expiraEm = Date.parse(linha.expires_at);
      return Number.isFinite(expiraEm) && expiraEm > agora;
    })
    .map((linha: { role: string }) => linha.role);
  if (efetivos.length > 0) {
    const token = extrairBearer(req);
    // A verificação olha os papéis EFETIVOS do usuário, não a lista aceita:
    // quem só tem 'financeiro' não pode ser barrado pelo MFA de admin quando
    // o chamador passa ['admin', 'financeiro'].
    if (token && mfaAdminInsuficiente(efetivos, token)) {
      return new Response(
        JSON.stringify({
          error: "mfa_requerido",
          message: "Esta operação exige segundo fator (TOTP) ativo na sessão.",
        }),
        {
          status: 403,
          headers: {
            ...corsHeadersPara(req),
            "Content-Type": "application/json",
          },
        },
      );
    }
    return null;
  }
  return new Response(JSON.stringify({ error: mensagem }), {
    status: 403,
    headers: { ...corsHeadersPara(req), "Content-Type": "application/json" },
  });
}

/**
 * Atalho para o caso mais comum: exige usuário autenticado **e** vínculo com a
 * empresa alvo, devolvendo tudo junto.
 */
export async function exigirUsuarioComEmpresa(
  req: Request,
  empresaId: string | null | undefined,
): Promise<
  ResultadoGuard<
    UsuarioAutenticado & { empresaId: string; empresaIds: string[] }
  >
> {
  const auth = await exigirUsuario(req);
  if (!auth.ok) return auth;

  const escopo = await exigirVinculoEmpresa(auth.dados.userId, empresaId, req);
  if (!escopo.ok) return escopo;

  return { ok: true, dados: { ...auth.dados, ...escopo.dados } };
}
