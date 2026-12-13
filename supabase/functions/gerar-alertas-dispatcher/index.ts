// deno-lint-ignore-file
// Edge Function: gerar-alertas-dispatcher
// Sprint 4.3 — auditoria sênior: consolida alertas em um único endpoint com
// dispatch por tipo (?tipo=financeiro|tributario|preditivo|health-score).
//
// Compatibilidade retroativa: mantém as funções antigas em produção; este
// dispatcher permite migração gradual e adição de novos tipos sem novo deploy.

import {} from "../_shared/cors.ts";
import { createLogger } from "../_shared/logger.ts";
import {
  correlationResponseHeaders,
  getRequestId,
} from "../_shared/correlation.ts";
import { z } from "../_shared/zod.ts";
import { createValidationErrorResponse } from "../_shared/contract-response.ts";
import { corsHeadersPara } from "../_shared/cors.ts";
import { withEdgeObservability } from "../_shared/edge-observability.ts";
import { problem } from "../_shared/http-errors.ts";
import { exigirChamadaInterna } from "../_shared/auth-guard.ts";

const ALERT_TYPES = [
  "financeiro",
  "tributario",
  "preditivo",
  "health-score",
] as const;
type AlertType = (typeof ALERT_TYPES)[number];

const FUNCTION_MAP: Record<AlertType, string> = {
  financeiro: "gerar-alertas",
  tributario: "gerar-alertas-tributarios",
  preditivo: "analise-preditiva",
  "health-score": "calcular-health-score-operacional",
};
const ForwardedBodySchema = z.string().max(1_000_000);

/** Dependências injetáveis do handler (E-160) — teste roda em memória. */
export interface DepsDispatcher {
  exigirChamadaInterna: (
    req: Request,
  ) => Promise<{ ok: boolean; resposta?: Response }>;
  env: (nome: string) => string | undefined;
  fetch: typeof fetch;
}

const depsPadrao: DepsDispatcher = {
  exigirChamadaInterna: (req) => exigirChamadaInterna(req),
  env: (nome) => Deno.env.get(nome),
  fetch: (entrada, init) => fetch(entrada, init),
};

export function createHandler(deps: DepsDispatcher = depsPadrao) {
  return (req: Request) => processar(req, deps);
}

async function processar(
  req: Request,
  deps: DepsDispatcher,
): Promise<Response> {
  const corsHeaders = corsHeadersPara(req);
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  // Sete dos oito endpoints de alerta já exigem origem interna; este dispatcher
  // era o único aberto (verify_jwt = false e nada verificando o chamador), então
  // qualquer pessoa podia acionar a geração de alertas em nome da plataforma.
  // Nenhum chamador em produção: 0 jobs em cron.job e 0 linhas em net._http_response
  // citam este nome, e nenhum arquivo de src/ o invoca.
  const guard = await deps.exigirChamadaInterna(req);
  if (!guard.ok) return guard.resposta!;

  const requestId = getRequestId(req);
  const logger = createLogger("gerar-alertas-dispatcher", requestId);
  const headers = {
    ...corsHeaders,
    ...correlationResponseHeaders(requestId),
    "Content-Type": "application/json",
  };

  try {
    const url = new URL(req.url);
    const tipo = (url.searchParams.get("tipo") || "financeiro")
      .toLowerCase() as AlertType;

    if (!ALERT_TYPES.includes(tipo)) {
      logger.warn("tipo inválido", { tipo });
      return problem(
        req,
        "VALIDATION_ERROR",
        "tipo inválido",
        undefined,
        { allowed: ALERT_TYPES },
        undefined,
        headers,
      );
    }

    const targetFunction = FUNCTION_MAP[tipo];
    const supabaseUrl = deps.env("SUPABASE_URL")!;
    const authHeader = req.headers.get("Authorization") || "";
    const body = req.method === "GET" ? null : await req.text();
    const parsedBody = ForwardedBodySchema.safeParse(body ?? "");
    if (!parsedBody.success) {
      return createValidationErrorResponse(parsedBody.error, headers);
    }

    logger.info("dispatching", { tipo, target: targetFunction });

    const resp = await deps.fetch(
      `${supabaseUrl}/functions/v1/${targetFunction}`,
      {
        method: req.method,
        headers: {
          "Content-Type": "application/json",
          Authorization: authHeader,
          "x-request-id": requestId,
          apikey: deps.env("SUPABASE_ANON_KEY") || "",
        },
        body,
      },
    );

    const data = await resp.text();
    logger.info("dispatched", { tipo, status: resp.status });

    return new Response(data, { headers, status: resp.status });
  } catch (err) {
    logger.error("dispatch failed", { error: (err as Error).message });
    return problem(
      req,
      "INTERNAL",
      "Erro interno ao despachar os alertas.",
      undefined,
      { request_id: requestId },
      undefined,
      headers,
    );
  }
}

if (import.meta.main) {
  Deno.serve(
    withEdgeObservability("gerar-alertas-dispatcher", createHandler()),
  );
}
