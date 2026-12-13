import {
  assert,
  assertEquals,
} from "https://deno.land/std@0.224.0/assert/mod.ts";
import { createHandler, type DepsDispatcher } from "./index.ts";

const BASE = "http://localhost/functions/v1/gerar-alertas-dispatcher";

interface Espiao {
  guardas: Request[];
  fetches: Array<{ url: string; init?: RequestInit }>;
}

function depsFake(
  opcoes: { guardaOk?: boolean; respostaDownstream?: Response } = {},
): {
  deps: DepsDispatcher;
  espiao: Espiao;
} {
  const espiao: Espiao = { guardas: [], fetches: [] };
  const { guardaOk = true } = opcoes;
  return {
    espiao,
    deps: {
      exigirChamadaInterna: (req) => {
        espiao.guardas.push(req);
        return Promise.resolve(
          guardaOk ? { ok: true } : {
            ok: false,
            resposta: new Response("restrito", { status: 401 }),
          },
        );
      },
      env: (
        nome,
      ) => (nome === "SUPABASE_URL" ? "https://db.exemplo" : "anon-key"),
      fetch: (entrada, init) => {
        espiao.fetches.push({ url: String(entrada), init });
        return Promise.resolve(
          opcoes.respostaDownstream ??
            new Response('{"gerados":3}', { status: 200 }),
        );
      },
    },
  };
}

Deno.test("OPTIONS responde sem exigir origem interna", async () => {
  const { deps, espiao } = depsFake({ guardaOk: false });
  const resp = await createHandler(deps)(
    new Request(BASE, { method: "OPTIONS" }),
  );
  assertEquals(resp.status, 200);
  assertEquals(espiao.guardas.length, 0);
});

Deno.test("sem prova de origem interna a chamada morre em 401 e nada é despachado", async () => {
  const { deps, espiao } = depsFake({ guardaOk: false });
  const resp = await createHandler(deps)(
    new Request(
      `${BASE}?tipo=tributario`,
      { method: "POST", body: "{}" } as RequestInit,
    ),
  );
  assertEquals(resp.status, 401);
  assertEquals(espiao.guardas.length, 1);
  assertEquals(espiao.fetches.length, 0);
});

Deno.test("tipo fora do mapa reprova antes de qualquer fan-out", async () => {
  const { deps, espiao } = depsFake();
  const resp = await createHandler(deps)(
    new Request(`${BASE}?tipo=inexistente`, { method: "POST" }),
  );
  assert(resp.status >= 400);
  assertEquals(espiao.fetches.length, 0);
});

Deno.test("despacha para a função do tipo, preservando Authorization do chamador", async () => {
  const { deps, espiao } = depsFake({
    respostaDownstream: new Response("ok", { status: 202 }),
  });
  const resp = await createHandler(deps)(
    new Request(`${BASE}?tipo=preditivo`, {
      method: "POST",
      headers: {
        Authorization: "Bearer token-do-cron",
        "x-cron-secret": "s3gr3d0",
      },
      body: '{"empresa_id":"e1"}',
    }),
  );
  assertEquals(resp.status, 202);
  assertEquals(await resp.text(), "ok");
  assertEquals(espiao.fetches.length, 1);
  assertEquals(
    espiao.fetches[0].url,
    "https://db.exemplo/functions/v1/analise-preditiva",
  );
  const headers = new Headers(espiao.fetches[0].init?.headers);
  assertEquals(headers.get("Authorization"), "Bearer token-do-cron");
  assertEquals(headers.get("apikey"), "anon-key");
  assertEquals(espiao.fetches[0].init?.body, '{"empresa_id":"e1"}');
});

Deno.test("GET sem corpo continua sendo despachado (contrato de corpo vazio)", async () => {
  const { deps, espiao } = depsFake();
  const resp = await createHandler(deps)(
    new Request(`${BASE}?tipo=health-score`, { method: "GET" }),
  );
  assertEquals(resp.status, 200);
  assertEquals(
    espiao.fetches[0].url,
    "https://db.exemplo/functions/v1/calcular-health-score-operacional",
  );
});
