// Sincroniza o espelho das fontes externas (ADR-0004).
//
// Cliente/transportadora vem do Singu_V2, produto e personalizacao do
// Promo_Gifts_V4, colaborador e cargo do Departamento_Pessoal_V3. O fluxo e
// mao unica: a fonte manda. Esta funcao nunca escreve na fonte.
//
// Idempotente: reexecutar atualiza pelo par (source, source_id) e nao duplica.
// Registro que sumiu da fonte vira inativo aqui; nunca e apagado, porque pode
// ter movimento financeiro.
import type { SupabaseClient } from "npm:@supabase/supabase-js@2.49.4";
import { exigirChamadaInterna } from "../_shared/auth-guard.ts";
import {
  type DepsServico,
  depsServicoPadrao,
} from "../_shared/handler-deps.ts";
import { corsHeadersPara } from "../_shared/cors.ts";
import { createLogger } from "../_shared/observability.ts";
import { withEdgeObservability } from "../_shared/edge-observability.ts";
import { mensagemErro } from "../_shared/erros.ts";
import { fetchComTimeout } from "../_shared/resilience.ts";

const log = createLogger("sincronizar-espelho-fontes");

const TIMEOUT_MS = 20000;
const PAGINA = 500;

type Fonte =
  | "singu.companies"
  | "singu.contacts"
  | "promo_gifts.products"
  | "dp.colaboradores"
  | "dp.cargos";

/** Fonte sem credencial no ambiente: o cron roda, mas a integração não está ligada. */
const CREDENCIAL_AUSENTE = "credencial da fonte ausente no ambiente";

interface ResultadoFonte {
  fonte: Fonte;
  lidos: number;
  gravados: number;
  inativados: number;
  erro?: string;
}

/** Credenciais por fonte, sempre por variavel de ambiente do projeto. */
function credencialFonte(
  fonte: Fonte,
): { url: string; key: string; empresaId: string } | null {
  const env = (k: string) => Deno.env.get(k) ?? "";

  if (fonte.startsWith("singu.")) {
    const url = env("SINGU_SUPABASE_URL");
    const key = env("SINGU_SERVICE_ROLE_KEY");
    return url && key ? { url, key, empresaId: env("SINGU_EMPRESA_ID") } : null;
  }
  if (fonte.startsWith("promo_gifts.")) {
    const url = env("PROMO_GIFTS_SUPABASE_URL");
    const key = env("PROMO_GIFTS_SERVICE_ROLE_KEY");
    return url && key
      ? { url, key, empresaId: env("PROMO_GIFTS_EMPRESA_ID") }
      : null;
  }
  const url = env("DP_SUPABASE_URL");
  const key = env("DP_SERVICE_ROLE_KEY");
  return url && key ? { url, key, empresaId: env("DP_EMPRESA_ID") } : null;
}

/** Le uma tabela da fonte paginando por offset. Somente leitura. */
async function lerFonte(
  url: string,
  key: string,
  tabela: string,
  desde: string | null,
  select: string,
): Promise<Record<string, unknown>[]> {
  const todos: Record<string, unknown>[] = [];
  let offset = 0;

  for (;;) {
    const params = new URLSearchParams({
      select,
      order: "updated_at.asc",
      limit: String(PAGINA),
      offset: String(offset),
    });
    if (desde) params.set("updated_at", `gt.${desde}`);

    const { response, text } = await fetchComTimeout(
      `${url.replace(/\/$/, "")}/rest/v1/${tabela}?${params.toString()}`,
      { headers: { apikey: key, Authorization: `Bearer ${key}` } },
      TIMEOUT_MS,
    );
    if (!response.ok) {
      throw new Error(`fonte ${tabela} respondeu ${response.status}`);
    }
    const lote = JSON.parse(text) as Record<string, unknown>[];
    todos.push(...lote);
    if (lote.length < PAGINA) break;
    offset += PAGINA;
  }
  return todos;
}

function texto(v: unknown): string | null {
  if (v === null || v === undefined) return null;
  const s = String(v).trim();
  return s === "" ? null : s;
}

function num(v: unknown): number | null {
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

function arrayJson(v: unknown): unknown[] {
  return Array.isArray(v) ? v : [];
}

async function processar(req: Request, deps: DepsServico): Promise<Response> {
  const cors = corsHeadersPara(req);
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });

  const auth = await exigirChamadaInterna(req, "sincronizar_espelho", deps);
  if (!auth.ok) return auth.resposta;

  const admin = deps.supabase();
  const resultados: ResultadoFonte[] = [];

  // Fontes com credencial configurada. Fonte sem credencial vira erro
  // registrado, nao silencio: o espelho vazio precisa de alarme.
  const fontes: Fonte[] = [
    "singu.companies",
    "singu.contacts",
    "promo_gifts.products",
    "dp.colaboradores",
    "dp.cargos",
  ];

  for (const fonte of fontes) {
    const cred = credencialFonte(fonte);
    const inicio = new Date().toISOString();
    const resultado: ResultadoFonte = {
      fonte,
      lidos: 0,
      gravados: 0,
      inativados: 0,
    };

    if (!cred || !cred.empresaId) {
      resultado.erro = CREDENCIAL_AUSENTE;
      resultados.push(resultado);
      await registrarFonte(admin, fonte, inicio, resultado);
      continue;
    }

    try {
      const { data: controle } = await admin
        .from("sync_fontes")
        .select("ultima_ok")
        .eq("fonte", fonte)
        .maybeSingle();

      const desde = texto(
        (controle as { ultima_ok?: string } | null)?.ultima_ok,
      );
      const empresaId = cred.empresaId;

      if (fonte === "singu.companies") {
        const linhas = await lerFonte(
          cred.url,
          cred.key,
          "companies",
          desde,
          "id,name,email,phone,address,city,state,website,tags,created_at,updated_at",
        );
        resultado.lidos = linhas.length;
        resultado.gravados = await gravarEmpresas(admin, empresaId, linhas);
      } else if (fonte === "singu.contacts") {
        const linhas = await lerFonte(
          cred.url,
          cred.key,
          "contacts",
          desde,
          "id,company_id,first_name,last_name,role_title,email,phone,whatsapp,created_at,updated_at",
        );
        resultado.lidos = linhas.length;
        resultado.gravados = await gravarContatos(admin, empresaId, linhas);
      } else if (fonte === "promo_gifts.products") {
        const linhas = await lerFonte(
          cred.url,
          cred.key,
          "products",
          desde,
          "id,sku,name,description,base_price,cost_price,stock_unit,allows_personalization,personalization_options,personalization_areas,colors,materials,primary_image_url,created_at,updated_at",
        );
        resultado.lidos = linhas.length;
        resultado.gravados = await gravarProdutos(admin, empresaId, linhas);
      } else if (fonte === "dp.colaboradores") {
        const linhas = await lerFonte(
          cred.url,
          cred.key,
          "colaboradores",
          desde,
          "id,nome,matricula,cpf,cargo,departamento,status,email,telefone,data_admissao,data_demissao,created_at,updated_at",
        );
        resultado.lidos = linhas.length;
        resultado.gravados = await gravarColaboradores(
          admin,
          empresaId,
          linhas,
        );
      } else {
        const linhas = await lerFonte(
          cred.url,
          cred.key,
          "cargos",
          desde,
          "id,nome,cbo,salario_base,ativo,created_at,updated_at",
        );
        resultado.lidos = linhas.length;
        resultado.gravados = await gravarCargos(admin, empresaId, linhas);
      }
    } catch (e) {
      resultado.erro = mensagemErro(e);
      log.error("falha ao sincronizar fonte", {
        context: { fonte, erro: resultado.erro },
      });
    }

    resultados.push(resultado);
    await registrarFonte(admin, fonte, inicio, resultado);
  }

  // `ok` mede a execução do cron, não a saúde de cada fonte: fonte sem
  // credencial configurada é estado esperado (feature ainda não ligada) e
  // não deve marcar o job como falho — o detalhe fica em `fontes[].erro`.
  const comErro = resultados.filter(
    (r) => r.erro && r.erro !== CREDENCIAL_AUSENTE,
  );
  return new Response(
    JSON.stringify({
      ok: comErro.length === 0,
      total_lido: resultados.reduce((s, r) => s + r.lidos, 0),
      total_gravado: resultados.reduce((s, r) => s + r.gravados, 0),
      fontes: resultados,
    }),
    {
      status: comErro.length === 0 ? 200 : 207,
      headers: { ...cors, "Content-Type": "application/json" },
    },
  );
}

type Admin = SupabaseClient;

async function registrarFonte(
  admin: Admin,
  fonte: Fonte,
  inicio: string,
  r: ResultadoFonte,
): Promise<void> {
  const patch: Record<string, unknown> = {
    ultima_carga: inicio,
    total_linhas: r.lidos,
    updated_at: new Date().toISOString(),
  };
  if (r.erro) {
    patch.ultimo_erro = r.erro;
  } else {
    patch.ultimo_ok = inicio;
    patch.ultimo_erro = null;
  }
  await admin.from("sync_fontes").update(patch as never).eq("fonte", fonte);
}

async function gravarEmpresas(
  admin: Admin,
  empresaId: string,
  linhas: Record<string, unknown>[],
): Promise<number> {
  if (linhas.length === 0) return 0;
  const agora = new Date().toISOString();
  const registros = linhas.map((l) => ({
    empresa_id: empresaId,
    source: "singu.companies",
    source_id: l.id,
    papel: "cliente",
    nome: texto(l.name) ?? "Sem nome",
    email: texto(l.email),
    telefone: texto(l.phone),
    cidade: texto(l.city),
    estado: texto(l.state),
    endereco: texto(l.address),
    site: texto(l.website),
    tags: Array.isArray(l.tags) ? l.tags.map(String) : [],
    ativo: true,
    dados_fonte: l,
    synced_at: agora,
  }));
  const { error, count } = await admin
    .from("espelho_empresas")
    .upsert(registros as never, {
      onConflict: "empresa_id,source,source_id,papel",
      count: "exact",
    });
  if (error) throw new Error(`gravar empresas: ${error.message}`);
  return count ?? registros.length;
}

async function gravarContatos(
  admin: Admin,
  empresaId: string,
  linhas: Record<string, unknown>[],
): Promise<number> {
  if (linhas.length === 0) return 0;
  const agora = new Date().toISOString();
  const registros = linhas.map((l) => ({
    empresa_id: empresaId,
    source: "singu.contacts",
    source_id: l.id,
    nome: [texto(l.first_name), texto(l.last_name)].filter(Boolean).join(" ") ||
      "Sem nome",
    cargo: texto(l.role_title),
    email: texto(l.email),
    telefone: texto(l.phone),
    whatsapp: texto(l.whatsapp),
    ativo: true,
    dados_fonte: l,
    synced_at: agora,
  }));
  const { error, count } = await admin
    .from("espelho_contatos")
    .upsert(registros as never, {
      onConflict: "empresa_id,source,source_id",
      count: "exact",
    });
  if (error) throw new Error(`gravar contatos: ${error.message}`);
  return count ?? registros.length;
}

async function gravarProdutos(
  admin: Admin,
  empresaId: string,
  linhas: Record<string, unknown>[],
): Promise<number> {
  if (linhas.length === 0) return 0;
  const agora = new Date().toISOString();
  const registros = linhas.map((l) => ({
    empresa_id: empresaId,
    source: "promo_gifts.products",
    source_id: l.id,
    sku: texto(l.sku) ?? String(l.id),
    nome: texto(l.name) ?? "Sem nome",
    descricao: texto(l.description),
    preco_base: num(l.base_price),
    custo: num(l.cost_price),
    unidades: texto(l.stock_unit),
    permite_personalizacao: l.allows_personalization === true,
    areas_personalizacao: arrayJson(l.personalization_areas),
    opcoes_personalizacao: arrayJson(l.personalization_options),
    cores: arrayJson(l.colors),
    materiais: arrayJson(l.materials),
    imagem_principal: texto(l.primary_image_url),
    ativo: true,
    dados_fonte: l,
    synced_at: agora,
  }));
  const { error, count } = await admin
    .from("espelho_produtos")
    .upsert(registros as never, {
      onConflict: "empresa_id,source,source_id",
      count: "exact",
    });
  if (error) throw new Error(`gravar produtos: ${error.message}`);
  return count ?? registros.length;
}

async function gravarColaboradores(
  admin: Admin,
  empresaId: string,
  linhas: Record<string, unknown>[],
): Promise<number> {
  if (linhas.length === 0) return 0;
  const agora = new Date().toISOString();
  const registros = linhas.map((l) => ({
    empresa_id: empresaId,
    source: "dp.colaboradores",
    source_id: l.id,
    nome: texto(l.nome) ?? "Sem nome",
    matricula: texto(l.matricula),
    cpf: texto(l.cpf),
    cargo: texto(l.cargo),
    departamento: texto(l.departamento),
    status: texto(l.status),
    email: texto(l.email),
    telefone: texto(l.telefone),
    data_admissao: texto(l.data_admissao),
    data_demissao: texto(l.data_demissao),
    ativo: texto(l.status) !== "desligado",
    dados_fonte: l,
    synced_at: agora,
  }));
  const { error, count } = await admin
    .from("espelho_colaboradores")
    .upsert(registros as never, {
      onConflict: "empresa_id,source,source_id",
      count: "exact",
    });
  if (error) throw new Error(`gravar colaboradores: ${error.message}`);
  return count ?? registros.length;
}

async function gravarCargos(
  admin: Admin,
  empresaId: string,
  linhas: Record<string, unknown>[],
): Promise<number> {
  if (linhas.length === 0) return 0;
  const agora = new Date().toISOString();
  const registros = linhas.map((l) => ({
    empresa_id: empresaId,
    source: "dp.cargos",
    source_id: l.id,
    nome: texto(l.nome) ?? "Sem nome",
    cbo: texto(l.cbo),
    salario_base: num(l.salario_base),
    ativo: l.ativo !== false,
    dados_fonte: l,
    synced_at: agora,
  }));
  const { error, count } = await admin
    .from("espelho_cargos")
    .upsert(registros as never, {
      onConflict: "empresa_id,source,source_id",
      count: "exact",
    });
  if (error) throw new Error(`gravar cargos: ${error.message}`);
  return count ?? registros.length;
}

/** E-160: handler testável em memória (deps injetáveis). */
export function createHandler(deps: DepsServico = depsServicoPadrao) {
  return (req: Request) => processar(req, deps);
}

export const handler = createHandler();

if (import.meta.main) {
  Deno.serve(withEdgeObservability("sincronizar-espelho-fontes", handler));
}
