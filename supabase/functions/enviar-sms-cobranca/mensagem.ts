/**
 * Regras puras do SMS de cobrança (etapa 202 / ACH-UI-05), separadas do
 * handler para poderem ser testadas sem Deno.env nem rede.
 */

/**
 * Normaliza telefone brasileiro para E.164 (`+55DDNNNNNNNNN`), que é o formato
 * aceito por Twilio e Zenvia. Devolve `null` quando não há celular válido:
 * telefone fixo não recebe SMS e um número inventado só geraria falha paga.
 *
 * Aceita as formas em que o dado realmente chega do cadastro:
 * "(11) 98765-4321", "11987654321", "5511987654321", "+55 11 98765-4321".
 */
export function normalizarTelefoneE164(bruto: string): string | null {
  const digitos = (bruto ?? "").replace(/\D/g, "");
  if (!digitos) return null;

  let nacional = digitos;
  if (
    nacional.startsWith("55") &&
    (nacional.length === 12 || nacional.length === 13)
  ) {
    nacional = nacional.slice(2);
  }

  // DDD (2) + celular (9): o primeiro dígito do número precisa ser 9.
  if (nacional.length !== 11) return null;
  const ddd = nacional.slice(0, 2);
  if (!/^[1-9]\d$/.test(ddd)) return null;
  if (nacional[2] !== "9") return null;

  return `+55${nacional}`;
}

/** Limite prático de SMS único (GSM-7, 160 caracteres) com margem para o provedor. */
export const LIMITE_SMS = 160;

export interface ContaParaMensagem {
  cliente_nome: string | null;
  descricao: string | null;
  valor: number | null;
  data_vencimento: string | null;
}

function formatarMoeda(valor: number | null): string {
  if (valor === null || Number.isNaN(valor)) return "";
  return valor.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function formatarData(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(`${iso.slice(0, 10)}T12:00:00`);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("pt-BR");
}

/**
 * Mensagem curta e objetiva. SMS cobra por segmento: o texto é montado para
 * caber em um só quando possível e, quando não cabe, é cortado na descrição
 * (o dado menos essencial para quem recebe).
 */
export function montarMensagem(conta: ContaParaMensagem): string {
  const nome = (conta.cliente_nome ?? "").split(" ")[0] || "Cliente";
  const valor = formatarMoeda(conta.valor);
  const vencimento = formatarData(conta.data_vencimento);

  const partes = [`Ola ${nome}!`];
  if (valor) partes.push(`Titulo de ${valor}`);
  if (vencimento) partes.push(`vence em ${vencimento}`);
  let base = `${partes.join(" ")}. Por favor, regularize o pagamento.`;

  if (base.length > LIMITE_SMS && conta.descricao) {
    base = `Ola ${nome}! ${conta.descricao}`.slice(0, 60).trim() +
      ` - ${valor}. Regularize o pagamento.`;
  }

  return base.length > LIMITE_SMS ? `${base.slice(0, LIMITE_SMS - 1)}…` : base;
}
