/**
 * Markdown mínimo → HTML seguro para `dangerouslySetInnerHTML` (E-007).
 *
 * Fonte única usada pelos Copilots (global e tributário). Todo o texto é
 * escapado ANTES de qualquer marcação ser inserida, e as substituições só
 * emitem tags fixas sem atributos vindos do texto — por isso um `<script>`,
 * `<img onerror>` ou `javascript:` da resposta do modelo vira texto literal.
 */
export function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

export function renderMarkdown(text: string): string {
  let html = escapeHtml(text);
  // Blocos de código
  html = html.replace(
    /```([\s\S]*?)```/g,
    '<pre class="bg-muted p-2 rounded text-xs overflow-x-auto"><code>$1</code></pre>'
  );
  // Código inline
  html = html.replace(/`([^`]+)`/g, '<code class="bg-muted px-1 rounded text-xs">$1</code>');
  // Negrito
  html = html.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  // Itálico
  html = html.replace(/(?<!\*)\*([^*]+)\*(?!\*)/g, '<em>$1</em>');
  // Listas
  html = html.replace(/^- (.+)$/gm, '<li>$1</li>');
  html = html.replace(/(<li>[\s\S]*?<\/li>)/g, '<ul class="list-disc pl-4 space-y-1">$1</ul>');
  // Quebras de linha
  html = html.replace(/\n/g, '<br />');
  return html;
}
