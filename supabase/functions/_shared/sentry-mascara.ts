// Máscara do que sai das funções de servidor para o Sentry (serviço externo).
//
// GUARD: nenhuma informação de pessoa sai do sistema (decisão do dono, 25/12/2026).
// Todo envio ao Sentry passa por `limparEvento` imediatamente antes de serializar.
// Os padrões são os mesmos de `src/lib/sentryPrivacidade.ts` (telas), mais o IP.
//
// Limite conhecido: a máscara reconhece formato. Nome de pessoa em texto livre não
// tem formato; por isso mensagem de erro não deve carregar nome.
//
// A chave PIX aleatória tem o mesmo formato dos nossos identificadores. Por isso, em
// texto livre, de todo UUID saem só os 8 primeiros caracteres: acham a linha no banco
// e não servem de chave. Inteiro, só em campo de identificador (`request_id`).

const UUID = /\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi;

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
  [/R\$\s?-?\d[\d.,]*/g, '[valor]'],
  // Sem `\b`: o número colado em letra ou `_` (`cpf_52998224725`) também é dado.
  [/(?<!\d)\d{2}[.\s]?\d{3}[.\s]?\d{3}[/\s]?\d{4}[-\s]?\d{2}(?!\d)/g, '[cnpj]'],
  [/(?<!\d)\d{3}[.\s]?\d{3}[.\s]?\d{3}[-.\s]?\d{2}(?!\d)/g, '[cpf]'],
  [/(?<!\d)\+?55[\s.-]?\(?0?[1-9]\d\)?[\s.-]?9?[\s.-]?\d{4}[\s.-]?\d{4}(?!\d)/g, '[telefone]'],
  [/(?<!\d)\(?0?[1-9]\d\)?[\s.-]?9?[\s.-]?\d{4}[\s.-]?\d{4}(?!\d)/g, '[telefone]'],
  [/(?<!\d)9?\d{4}-\d{4}(?!\d)/g, '[telefone]'],
  [/[?&#][\w.%-]{1,60}=[^\s"<>]*/g, ''],
];

/** Troca e-mail, CPF, CNPJ, telefone, valor, token, IP e chave PIX por marcadores. Do UUID fica o começo. */
export function mascararTexto(texto: string): string {
  const ids: string[] = [];
  let saida = texto.replace(UUID, (id) => `\uE000${ids.push(`[id ${id.slice(0, 8)}]`) - 1}\uE000`);
  for (const [padrao, marcador] of PADROES) saida = saida.replace(padrao, marcador);
  return saida.replace(/\uE000(\d+)\uE000/g, (_, i) => ids[Number(i)] ?? '');
}

const CHAVES_SECRETAS = /token|senha|password|passwd|secret|authorization|cookie|api[-_]?key/i;
// Campo que guarda dado de pessoa: o valor sai, qualquer que seja o formato.
const CHAVES_DE_PESSOA =
  /^(nome|name|full_?name|nome_?completo|razao_?social|nome_?fantasia|e-?mail|cpf|cnpj|cpf_?cnpj|documento|rg|pis|telefone|phone|mobile_?phone|phone_?number|celular|whatsapp|endereco|address|logradouro|cep|salario|salary|pix|chave|chave_?pix|chave_?aleatoria|pix_?key|pix_?address_?key|titular|favorecido|beneficiario|conta|agencia|data_?nascimento|ip|ip_?address|client_?ip|x-forwarded-for|x-real-ip)$|_(nome|email|cpf|cnpj|documento|telefone|salario|chave|chave_pix|pix)$/i;
// `clienteNome`, `fornecedorCpf`: o mesmo campo escrito sem `_`.
const CHAVES_DE_PESSOA_JUNTAS = /[a-z](Nome|Email|Cpf|Cnpj|Documento|Telefone|Salario|Chave|Pix)$/;
const CAMPO_DE_IDENTIFICADOR = /(^|_)id$|Id$/;
const SO_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const PROFUNDIDADE_MAXIMA = 8;

/** Aplica a máscara em todo texto de um valor; fundo demais é cortado. */
export function mascararValor(valor: unknown, profundidade = 0): unknown {
  if (typeof valor === 'string') return mascararTexto(valor);
  if (valor === null || typeof valor !== 'object') return valor;
  if (profundidade >= PROFUNDIDADE_MAXIMA) return '[cortado]';
  if (Array.isArray(valor)) return valor.map((item) => mascararValor(item, profundidade + 1));
  if (valor instanceof Error) return { name: valor.name, message: mascararTexto(valor.message) };
  const saida: Record<string, unknown> = {};
  for (const [chave, item] of Object.entries(valor as Record<string, unknown>)) {
    if (
      CHAVES_SECRETAS.test(chave) ||
      CHAVES_DE_PESSOA.test(chave) ||
      CHAVES_DE_PESSOA_JUNTAS.test(chave)
    ) {
      saida[chave] = '[oculto]';
    } else if (
      typeof item === 'string' &&
      CAMPO_DE_IDENTIFICADOR.test(chave) &&
      SO_UUID.test(item)
    ) {
      saida[chave] = item;
    } else {
      saida[chave] = mascararValor(item, profundidade + 1);
    }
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
    if (saida[parte] !== undefined) saida[parte] = mascararValor(saida[parte]);
  }
  if (saida.user !== undefined) {
    const id = (saida.user as { id?: unknown } | null)?.id;
    saida.user =
      typeof id === 'string' ? { id: SO_UUID.test(id) ? id : mascararTexto(id) } : undefined;
  }
  delete saida.request;
  return saida;
}
