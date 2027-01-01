// Máscara do que sai das funções de servidor para o Sentry (serviço externo).
//
// GUARD: nenhuma informação de pessoa sai do sistema (decisão do dono, 25/12/2026).
// Todo envio ao Sentry passa por `limparEvento` imediatamente antes de serializar.
// Os padrões são os mesmos de `src/lib/sentryPrivacidade.ts` (telas), mais o IP.
//
// Limite conhecido: a máscara reconhece formato. Nome de pessoa em texto livre não
// tem formato; por isso mensagem de erro não deve carregar nome.

// CNPJ: mesma regra de `src/lib/sentryPrivacidade.ts` (telas). O log de logger e
// console-persist já trocava CNPJ formatado por [CNPJ]; sem esta linha a troca
// pelo mascarador único deixaria o CNPJ passar (o padrão de CPF não o cobre).
const CNPJ = /\b\d{2}\.?\d{3}\.?\d{3}\/?\d{4}-?\d{2}\b/g;

// Fronteira de número: antes aceitava só "\b", que não separa dígito de letra
// (em `inicio52998224725` o CPF passava). Agora não pode vir dígito colado.
// Chave de acesso da NF-e (44 dígitos colados) fica fora: não é dado de pessoa.
const CPF = /(?<!\d)\d{3}\.?\d{3}\.?\d{3}-?\d{2}(?!\d)/g;
const TELEFONE_BR = /(?<!\d)\+?\b55[\s.-]?\(?[1-9]\d\)?[\s.-]?9?\d{4}[\s.-]?\d{4}(?!\d)/g;
const TELEFONE = /(?<!\d)(?:\+?55\s?)?\(?\b[1-9]\d\)?[\s.-]?9?\d{4}[\s.-]?\d{4}(?!\d)/g;

const UUID = /\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi;

// Segredo de integração no formato chave: prefixo com um dos acrônimos de
// credencial (sk_live_, pk_test_, rk_live_, whsec_, ak_live_, tok_live_...)
// e sufixo longo alfanumérico, com ou sem hífen. Sem regra dessas, uma chave
// copiada para a mensagem de erro chegava legível ao Sentry e ao log.
const CHAVE_CREDENCIAL =
  /\b(?:sk|pk|rk|ak|tok|whs?ec|chave|key)_(?:live|test|prod|dev)_[0-9a-z_-]{16,}/gi;

const PADROES: Array<[RegExp, string]> = [
  [/Failing row contains \([\s\S]*\)/g, 'Failing row contains ([valor])'],
  [
    /(\/storage\/v1\/(?:object|render\/image)\/(?:(?:upload\/sign|sign|public|authenticated)\/)?[^/\s?#]+\/)[^\s?#"')]+/g,
    '$1[arquivo]',
  ],
  [/eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}/g, '[token]'],
  [/\bBearer\s+[A-Za-z0-9._~+/-]{8,}=*/gi, 'Bearer [token]'],
  [/[A-Za-z0-9._%+-]{1,64}@[A-Za-z0-9.-]{1,253}\.[A-Za-z]{2,24}/g, '[email]'],
  [/\)=\([^)]{1,200}\)/g, ')=([valor])'],
  [/\b(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|1?\d?\d)\b/g, '[ip]'],
  [/\b(?:[0-9a-f]{1,4}:){4,7}[0-9a-f]{1,4}\b/gi, '[ip]'],
  [/\b(?:[0-9a-f]{1,4}:){2,6}:(?:[0-9a-f]{1,4}(?::[0-9a-f]{1,4}){0,4}\b)?/gi, '[ip]'],
  [CPF, '[cpf]'],
  [TELEFONE_BR, '[telefone]'],
  [TELEFONE, '[telefone]'],
  [CHAVE_CREDENCIAL, '[token]'],
  [CNPJ, '[cnpj]'],
  [/[?&#][\w.%-]{1,60}=[^\s"<>]*/g, ''],
];

/** Troca e-mail, CPF, telefone, token e IP por marcadores. Identificador (UUID) fica. */
/** Valores de env que parecem credencial (KEY/SECRET/TOKEN/PASSWORD) também saem. */
function segredosDoAmbiente(): string[] {
  try {
    return Object.entries(Deno.env.toObject())
      .filter(([k, v]) => /(KEY|SECRET|TOKEN|PASSWORD)/.test(k) && v.length >= 8)
      .map(([, v]) => v);
  } catch {
    return [];
  }
}

/**
 * Máscara de texto livre com os segredos do ambiente além dos padrões.
 * É a mesma porta para o Sentry (`limparEvento`) e para `edge_function_logs`
 * (observability e console-persist): um CPF cru, telefone ou chave saem pelos
 * mesmos marcadores em qualquer um dos destinos.
 */
export function mascararTextoLivro(texto: string): string {
  let out = mascararTexto(texto);
  for (const segredo of segredosDoAmbiente()) out = out.split(segredo).join('[REDACTED]');
  return out;
}

export function mascararTexto(texto: string): string {
  const ids: string[] = [];
  let saida = texto.replace(UUID, (id) => `\uE000${ids.push(id) - 1}\uE000`);
  for (const [padrao, marcador] of PADROES) saida = saida.replace(padrao, marcador);
  return saida.replace(/\uE000(\d+)\uE000/g, (_, i) => ids[Number(i)] ?? '');
}

const CHAVES_SECRETAS = /token|senha|password|passwd|secret|authorization|cookie|api[-_]?key/i;
// Campo que guarda dado de pessoa: o valor sai, qualquer que seja o formato.
const CHAVES_DE_PESSOA =
  /^(nome|name|full_?name|nome_?completo|razao_?social|e-?mail|cpf|rg|pis|telefone|phone|celular|whatsapp|endereco|address|salario|salary|pix|chave_?pix|conta|agencia|data_?nascimento|ip|ip_?address|client_?ip|x-forwarded-for|x-real-ip)$|_(nome|email|cpf|telefone|salario)$/i;

const PROFUNDIDADE_MAXIMA = 8;

/** Aplica a máscara em todo texto de um valor; fundo demais é cortado. */
export function mascararValor(valor: unknown, profundidade = 0, comSegredos = false): unknown {
  const texto = comSegredos ? mascararTextoLivro : mascararTexto;
  if (typeof valor === 'string') return texto(valor);
  if (valor === null || typeof valor !== 'object') return valor;
  if (profundidade >= PROFUNDIDADE_MAXIMA) return '[cortado]';
  if (Array.isArray(valor)) {
    return valor.map((item) => mascararValor(item, profundidade + 1, comSegredos));
  }
  if (valor instanceof Error) return { name: valor.name, message: texto(valor.message) };
  const saida: Record<string, unknown> = {};
  for (const [chave, item] of Object.entries(valor as Record<string, unknown>)) {
    saida[chave] =
      CHAVES_SECRETAS.test(chave) || CHAVES_DE_PESSOA.test(chave)
        ? '[oculto]'
        : mascararValor(item, profundidade + 1, comSegredos);
  }
  return saida;
}

const PARTES_COM_TEXTO = ['message', 'exception', 'extra', 'tags', 'contexts', 'breadcrumbs'];

/**
 * Limpa um evento antes do envio: máscara nos textos, do usuário só o identificador
 * interno e nada da requisição.
 */
export function limparEvento(evento: object): Record<string, unknown> {
  const saida: Record<string, unknown> = { ...(evento as Record<string, unknown>) };
  for (const parte of PARTES_COM_TEXTO) {
    if (saida[parte] !== undefined) saida[parte] = mascararValor(saida[parte], 0, true);
  }
  if (saida.user !== undefined) {
    const id = (saida.user as { id?: unknown } | null)?.id;
    saida.user = typeof id === 'string' ? { id: mascararTexto(id) } : undefined;
  }
  delete saida.request;
  return saida;
}
