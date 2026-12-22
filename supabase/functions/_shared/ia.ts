// Ponto único do provedor de IA: endereço, modelo e opções do DeepSeek.
import { fetchComTimeout } from './resilience.ts';

export const IA_CHAT_URL = 'https://api.deepseek.com/chat/completions';
export const IA_OCR_URL = 'https://api.deepseek.com/v1/tools/ocr';

/**
 * Campos que toda chamada de chat envia. Só o Flash (o Pro foi vetado por
 * custo). O raciocínio vem ligado por padrão no DeepSeek e é cobrado como
 * saída; aqui ele fica desligado.
 */
export const IA_PADRAO = {
  model: 'deepseek-flash',
  thinking: { type: 'disabled' },
} as const;

/** Texto de um PDF em base64. O chat do DeepSeek recusa PDF: ele passa pelo leitor (OCR). */
export async function lerTextoDoPdf(apiKey: string, pdfBase64: string): Promise<string> {
  const bytes = Uint8Array.from(atob(pdfBase64), (c) => c.charCodeAt(0));
  const form = new FormData();
  form.append('purpose', 'text_recognition');
  form.append('file', new Blob([bytes], { type: 'application/pdf' }), 'documento.pdf');
  const { response, text } = await fetchComTimeout(
    IA_OCR_URL,
    { method: 'POST', headers: { Authorization: `Bearer ${apiKey}` }, body: form },
    45_000
  );
  if (!response.ok) throw new Error(`Leitura do PDF falhou (${response.status})`);
  const { pages } = JSON.parse(text) as { pages?: { text?: string }[] };
  const lido = (pages ?? [])
    .map((p) => p.text ?? '')
    .join('\n\n')
    .trim();
  if (!lido) throw new Error('O PDF não tem texto legível');
  return lido;
}
