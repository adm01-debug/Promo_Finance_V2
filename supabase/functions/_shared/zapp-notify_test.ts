import { assertEquals } from "jsr:@std/assert@1";
import { destinoParaZapp, enviarRecadoZapp } from "./zapp-notify.ts";

type Chamada = { url: string; init: RequestInit };

const URL_PORTA = "https://zapp.example/functions/v1/external-send-message";

function preparar(env: Record<string, string | undefined>) {
  const nomes = [
    "ZAPP_MENSAGENS_URL",
    "ZAPP_MENSAGENS_SECRET",
    "ZAPP_MENSAGENS_TO",
  ];
  const antes = new Map(nomes.map((n) => [n, Deno.env.get(n)]));
  for (const n of nomes) {
    const v = env[n];
    if (v === undefined) Deno.env.delete(n);
    else Deno.env.set(n, v);
  }
  return () => {
    for (const [n, v] of antes) {
      if (v === undefined) Deno.env.delete(n);
      else Deno.env.set(n, v);
    }
  };
}

const BASE = {
  ZAPP_MENSAGENS_URL: URL_PORTA,
  ZAPP_MENSAGENS_SECRET: "segredo-do-zapp-bem-longo",
  ZAPP_MENSAGENS_TO: "5511999999999",
};

function resposta(status: number, corpo = "{}"): Response {
  return new Response(corpo, {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

const ENTREGUE = '{"ok":true,"delivered":1,"failed":0,"duplicate":0}';

function coletor(
  chamadas: Chamada[],
  status = 200,
  corpo = ENTREGUE,
): typeof fetch {
  return ((url: string, init: RequestInit) => {
    chamadas.push({ url, init });
    return Promise.resolve(resposta(status, corpo));
  }) as unknown as typeof fetch;
}

function semChamar(chamadas: Chamada[]): typeof fetch {
  return ((url: string, init: RequestInit) => {
    chamadas.push({ url, init });
    return Promise.resolve(resposta(200, ENTREGUE));
  }) as unknown as typeof fetch;
}

Deno.test("sem URL o recado fica desligado e nao chama o Zapp", async () => {
  const restaurar = preparar({ ...BASE, ZAPP_MENSAGENS_URL: undefined });
  const chamadas: Chamada[] = [];
  try {
    assertEquals(
      await enviarRecadoZapp({ texto: "oi", fetchImpl: semChamar(chamadas) }),
      "desligado",
    );
    assertEquals(chamadas.length, 0);
  } finally {
    restaurar();
  }
});

Deno.test("sem segredo o recado fica desligado e nao chama o Zapp", async () => {
  const restaurar = preparar({ ...BASE, ZAPP_MENSAGENS_SECRET: undefined });
  const chamadas: Chamada[] = [];
  try {
    assertEquals(
      await enviarRecadoZapp({ texto: "oi", fetchImpl: semChamar(chamadas) }),
      "desligado",
    );
    assertEquals(chamadas.length, 0);
  } finally {
    restaurar();
  }
});

Deno.test("sem destino (nem padrao nem explicito) o recado fica desligado", async () => {
  const restaurar = preparar({ ...BASE, ZAPP_MENSAGENS_TO: undefined });
  const chamadas: Chamada[] = [];
  try {
    assertEquals(
      await enviarRecadoZapp({ texto: "oi", fetchImpl: semChamar(chamadas) }),
      "desligado",
    );
    assertEquals(chamadas.length, 0);
  } finally {
    restaurar();
  }
});

Deno.test("texto vazio nao vira request", async () => {
  const restaurar = preparar(BASE);
  const chamadas: Chamada[] = [];
  try {
    assertEquals(
      await enviarRecadoZapp({ texto: "   ", fetchImpl: semChamar(chamadas) }),
      "desligado",
    );
    assertEquals(chamadas.length, 0);
  } finally {
    restaurar();
  }
});

Deno.test("destino que nao e telefone nem grupo fica desligado", async () => {
  const restaurar = preparar(BASE);
  const chamadas: Chamada[] = [];
  try {
    assertEquals(
      await enviarRecadoZapp({
        texto: "oi",
        destino: "equipe",
        fetchImpl: semChamar(chamadas),
      }),
      "desligado",
    );
    assertEquals(chamadas.length, 0);
  } finally {
    restaurar();
  }
});

Deno.test("telefone vira recipients no contrato da porta unica", async () => {
  const restaurar = preparar(BASE);
  const chamadas: Chamada[] = [];
  try {
    const r = await enviarRecadoZapp({
      texto: "*Analise Tributaria* - PDF: https://x/y.pdf",
      requestId: "tributario:1",
      fetchImpl: coletor(chamadas),
    });
    assertEquals(r, "enviado");
    assertEquals(chamadas.length, 1);
    assertEquals(chamadas[0].url, URL_PORTA);
    assertEquals(chamadas[0].init.method, "POST");
    const headers = chamadas[0].init.headers as Record<string, string>;
    assertEquals(headers["x-cron-secret"], "segredo-do-zapp-bem-longo");
    assertEquals(headers["Content-Type"], "application/json");
    assertEquals(JSON.parse(String(chamadas[0].init.body)), {
      project: "promo_finance",
      audience: "collaborator",
      text: "*Analise Tributaria* - PDF: https://x/y.pdf",
      request_id: "tributario:1",
      recipients: [{ phone: "5511999999999" }],
    });
  } finally {
    restaurar();
  }
});

Deno.test("destino explicito vence o padrao e grupo vira group_jids", async () => {
  const restaurar = preparar(BASE);
  const chamadas: Chamada[] = [];
  try {
    await enviarRecadoZapp({
      texto: "oi",
      destino: "120363000000000000@g.us",
      fetchImpl: coletor(chamadas),
    });
    assertEquals(JSON.parse(String(chamadas[0].init.body)), {
      project: "promo_finance",
      audience: "group",
      text: "oi",
      group_jids: ["120363000000000000@g.us"],
    });
  } finally {
    restaurar();
  }
});

Deno.test("telefone com mascara e normalizado para digitos", () => {
  assertEquals(destinoParaZapp("+55 (11) 99999-9999"), {
    audience: "collaborator",
    corpo: { recipients: [{ phone: "5511999999999" }] },
  });
  assertEquals(destinoParaZapp("551"), null);
});

Deno.test("barra final da URL nao aparece no endpoint chamado", async () => {
  const restaurar = preparar({ ...BASE, ZAPP_MENSAGENS_URL: `${URL_PORTA}//` });
  const chamadas: Chamada[] = [];
  try {
    await enviarRecadoZapp({ texto: "oi", fetchImpl: coletor(chamadas) });
    assertEquals(chamadas[0].url, URL_PORTA);
  } finally {
    restaurar();
  }
});

Deno.test("5xx do Zapp (ex.: project_not_allowed) vira erro sem lancar", async () => {
  const restaurar = preparar(BASE);
  try {
    const r = await enviarRecadoZapp({
      texto: "oi",
      fetchImpl: coletor([], 403, '{"ok":false,"error":"project_not_allowed"}'),
    });
    assertEquals(r, "erro");
  } finally {
    restaurar();
  }
});

Deno.test("200 sem entrega (delivered=0) vira erro", async () => {
  const restaurar = preparar(BASE);
  try {
    const r = await enviarRecadoZapp({
      texto: "oi",
      fetchImpl: coletor(
        [],
        200,
        '{"ok":false,"delivered":0,"failed":1,"duplicate":0}',
      ),
    });
    assertEquals(r, "erro");
  } finally {
    restaurar();
  }
});

Deno.test("200 sem corpo util vira erro", async () => {
  const restaurar = preparar(BASE);
  try {
    const r = await enviarRecadoZapp({
      texto: "oi",
      fetchImpl: coletor([], 200, "nao-e-json"),
    });
    assertEquals(r, "erro");
  } finally {
    restaurar();
  }
});

Deno.test("200 com duplicate=1 conta como entregue (retry idempotente)", async () => {
  const restaurar = preparar(BASE);
  try {
    const r = await enviarRecadoZapp({
      texto: "oi",
      requestId: "tributario:2",
      fetchImpl: coletor(
        [],
        200,
        '{"ok":true,"delivered":0,"failed":0,"duplicate":1}',
      ),
    });
    assertEquals(r, "enviado");
  } finally {
    restaurar();
  }
});

Deno.test("queda de rede vira erro sem lancar", async () => {
  const restaurar = preparar(BASE);
  try {
    const r = await enviarRecadoZapp({
      texto: "oi",
      fetchImpl: (() =>
        Promise.reject(
          new TypeError("fetch failed"),
        )) as unknown as typeof fetch,
    });
    assertEquals(r, "erro");
  } finally {
    restaurar();
  }
});
