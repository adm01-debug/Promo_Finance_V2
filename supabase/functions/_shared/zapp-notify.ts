// Recado a colaborador da Promo Brindes sai pelo Zapp Web V2, nunca pelo Bitrix24.
// Decisao do dono (14/12/2026): o Bitrix24 sera descomissionado e a mensagem ao
// time passa a sair pela porta unica de mensagens do Zapp.
//
// Porto: `POST /functions/v1/external-send-message` do Zapp Web V2
// (`docs/integracoes/GATEWAY_MENSAGENS.md`), com `project`/`audience` e
// destinatario explicito. Este modulo nao sabe nada de WhatsApp: nao guarda
// token de instancia nem fala com a Evolution.
//
// Sem `ZAPP_MENSAGENS_URL`/`ZAPP_MENSAGENS_SECRET` o recado fica desligado em
// vez de tentar: a porta recusa tudo com segredo vazio (fail-closed), entao
// tentar daria erro certo em toda chamada.
export type ResultadoRecado = "enviado" | "desligado" | "erro";

export interface RecadoZapp {
  texto: string;
  /** Telefone (55+DDD+numero) ou JID de grupo (`...@g.us`). Sem ele, usa `ZAPP_MENSAGENS_TO`. */
  destino?: string;
  /** Chave de idempotencia da porta; repetir com a mesma chave nao reenvia. */
  requestId?: string;
  fetchImpl?: typeof fetch;
}

/** Um por sistema consumidor: o allowlist da porta no Zapp lista estes slugs. */
const PROJETO_ZAPP = "promo_finance";

/** 55 + DDD + numero (10 ou 11 digitos locais) = 12 ou 13 digitos. */
const NUMERO_ENTREGAVEL = /^[0-9]{12,15}$/;

/** Teto do texto aceito pela porta. */
const TEXTO_MAX = 4096;

const TIMEOUT_MS = 10_000;

export function destinoPadraoZapp(): string | undefined {
  const bruto = Deno.env.get("ZAPP_MENSAGENS_TO")?.trim();
  return bruto ? bruto : undefined;
}

/** Telefone vira `recipients`, grupo vira `group_jids`; qualquer outro texto nao e destino. */
export function destinoParaZapp(
  destino: string,
):
  | { audience: "collaborator" | "group"; corpo: Record<string, unknown> }
  | null {
  const limpo = destino.trim();
  if (limpo.endsWith("@g.us")) {
    return { audience: "group", corpo: { group_jids: [limpo] } };
  }
  const digitos = limpo.replace(/[^0-9]/g, "");
  if (NUMERO_ENTREGAVEL.test(digitos)) {
    return {
      audience: "collaborator",
      corpo: { recipients: [{ phone: digitos }] },
    };
  }
  return null;
}

/** A porta responde 200 mesmo quando nada foi entregue: o numero e que decide. */
function entregou(corpo: unknown): boolean {
  if (typeof corpo !== "object" || corpo === null) return false;
  const { delivered, duplicate } = corpo as {
    delivered?: unknown;
    duplicate?: unknown;
  };
  const entregues = typeof delivered === "number" ? delivered : 0;
  const repetidos = typeof duplicate === "number" ? duplicate : 0;
  return entregues > 0 || repetidos > 0;
}

export async function enviarRecadoZapp({
  texto,
  destino,
  requestId,
  fetchImpl,
}: RecadoZapp): Promise<ResultadoRecado> {
  const url = Deno.env.get("ZAPP_MENSAGENS_URL")?.trim();
  const segredo = Deno.env.get("ZAPP_MENSAGENS_SECRET")?.trim();
  const para = (destino ?? destinoPadraoZapp())?.trim();

  if (!url || !segredo || !para || !texto.trim()) return "desligado";

  const alvo = destinoParaZapp(para);
  if (!alvo) return "desligado";

  try {
    const res = await (fetchImpl ?? fetch)(url.replace(/\/+$/, ""), {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-cron-secret": segredo,
      },
      body: JSON.stringify({
        project: PROJETO_ZAPP,
        audience: alvo.audience,
        text: texto.slice(0, TEXTO_MAX),
        ...(requestId ? { request_id: requestId } : {}),
        ...alvo.corpo,
      }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });

    if (!res.ok) {
      // O corpo do erro nao interessa ao chamador, mas drena a conexao para o
      // runtime nao segurar o socket aberto.
      await res.text().catch(() => "");
      return "erro";
    }

    const corpo = await res.json().catch(() => null);
    return entregou(corpo) ? "enviado" : "erro";
  } catch {
    // Recado que falha nao pode derrubar a operacao financeira que o disparou.
    return "erro";
  }
}
