/**
 * Funil de tarefas-núcleo (N-157)
 *
 * Mede tempo-até-concluir e taxa de conclusão das 4 tarefas que o produto
 * existe para fazer: lançar conta a pagar, lançar conta a receber, conciliar
 * extrato e aprovar pagamento.
 *
 * Persiste em `frontend_performance_logs` (mesma tabela da telemetria, sem DDL):
 *   metric_name     = 'task_funnel'
 *   rating          = tarefa (ex.: 'conta_pagar_nova')
 *   navigation_type = 'iniciar' | 'concluir' | 'abandonar'
 *   value           = duração em ms (0 em 'iniciar')
 *   url             = origem + path + '#tf=<session_id>'
 *
 * O início fica em `sessionStorage` para sobreviver a reload da aba; a chave é
 * removida ao concluir/abandonar, então nova aba = nova tentativa. O
 * `session_id` (no fragmento da url) amarra início e fim da mesma tentativa.
 * Tentativa mais velha que DURACAO_MAXIMA_MS (aba hibernada) é descartada.
 */
import { supabase } from '@/integrations/supabase/client';
import { logger } from '@/lib/logger';

export type TarefaFunil = 'conta_pagar_nova' | 'conta_receber_nova' | 'conciliacao' | 'aprovacao';

export type FaseFunil = 'iniciar' | 'concluir' | 'abandonar';

interface Tentativa {
  inicio: number;
  sessionId: string;
}

const PREFIXO_CHAVE = 'promo:task-funnel:';
const DURACAO_MAXIMA_MS = 2 * 60 * 60 * 1000;

function storage(): Storage | null {
  try {
    return typeof window !== 'undefined' ? window.sessionStorage : null;
  } catch {
    return null;
  }
}

function ler(tarefa: TarefaFunil): Tentativa | null {
  const s = storage();
  if (!s) return null;
  try {
    const raw = s.getItem(PREFIXO_CHAVE + tarefa);
    if (!raw) return null;
    const t = JSON.parse(raw) as Tentativa;
    if (typeof t?.inicio !== 'number' || typeof t?.sessionId !== 'string') return null;
    return t;
  } catch {
    return null;
  }
}

function remover(tarefa: TarefaFunil): void {
  try {
    storage()?.removeItem(PREFIXO_CHAVE + tarefa);
  } catch {
    // storage indisponível
  }
}

function agora(): number {
  return typeof performance !== 'undefined' && typeof performance.now === 'function'
    ? performance.now()
    : Date.now();
}

function urlComSessao(sessionId: string): string {
  if (typeof window === 'undefined') return `#tf=${sessionId}`;
  const path = window.location.pathname.replace(/\/+$/, '') || '/';
  return `${window.location.origin}${path}#tf=${sessionId}`;
}

function novoSessionId(): string {
<<<<<<< HEAD
  // Identificador de correlacao da aba, nao segredo: nunca sai do escopo da
  // agregacao do funil. Sem randomUUID (navegador antigo), cai no getRandomValues.
  const c = typeof crypto !== 'undefined' ? crypto : undefined;
  if (c && typeof c.randomUUID === 'function') return c.randomUUID();
  if (c && typeof c.getRandomValues === 'function') {
    const b = new Uint8Array(16);
    c.getRandomValues(b);
    return `s-${Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('')}`;
=======
  try {
    return crypto.randomUUID();
  } catch {
    // Fallback para contexto sem `crypto.randomUUID`: usa o CSPRNG do próprio
    // `crypto` (seguro) em vez de `Math.random`, que o CodeQL sinaliza.
    const bytes = crypto.getRandomValues(new Uint8Array(8));
    return `s-${Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')}`;
>>>>>>> 16dea4b38 (fix(codeql): fallback do session-id usa crypto.getRandomValues)
  }
  return `s-${Date.now().toString(36)}`;
}

function enviar(tarefa: TarefaFunil, fase: FaseFunil, duracaoMs: number, sessionId: string): void {
  // Fire-and-forget: telemetria nunca pode quebrar o fluxo de negócio.
  void (async () => {
    try {
      const { data } = await supabase.auth.getUser();
      const user = data?.user;
      if (!user) return; // RLS de leitura/escrita depende de usuário autenticado
      // eslint-disable-next-line local/no-floating-supabase-write -- await já aguarda; regra herdada do inventário da Etapa 15
      await supabase.from('frontend_performance_logs').insert({
        user_id: user.id,
        metric_name: 'task_funnel',
        rating: tarefa,
        navigation_type: fase,
        value: duracaoMs,
        url: urlComSessao(sessionId),
      });
    } catch (err) {
      logger.warn('[task-funnel] falha ao gravar evento', err);
    }
  })();
}

/**
 * Marca o início da tarefa. Idempotente: enquanto houver tentativa válida em
 * andamento (mesma aba), não reinicia — re-render/StrictMode não conta duas
 * vezes a mesma tarefa.
 */
export function iniciarTarefa(tarefa: TarefaFunil): void {
  const existente = ler(tarefa);
  const t = agora();
  if (existente && t - existente.inicio < DURACAO_MAXIMA_MS) return;
  const sessionId = novoSessionId();
  try {
    storage()?.setItem(PREFIXO_CHAVE + tarefa, JSON.stringify({ inicio: t, sessionId }));
  } catch {
    // storage indisponível: ainda assim registra o início
  }
  enviar(tarefa, 'iniciar', 0, sessionId);
}

/**
 * Marca a conclusão da tarefa. Devolve a duração em ms ou null quando não há
 * início válido (sem início não há tempo para medir).
 */
export function concluirTarefa(tarefa: TarefaFunil): number | null {
  const existente = ler(tarefa);
  if (!existente) return null;
  remover(tarefa);
  const duracaoMs = Math.max(0, Math.round(agora() - existente.inicio));
  if (duracaoMs > DURACAO_MAXIMA_MS) return null;
  enviar(tarefa, 'concluir', duracaoMs, existente.sessionId);
  return duracaoMs;
}

/**
 * Marca o abandono da tarefa (fechou o formulário, saiu da tela antes de
 * concluir). Devolve a duração em ms ou null quando não há início válido.
 */
export function abandonarTarefa(tarefa: TarefaFunil): number | null {
  const existente = ler(tarefa);
  if (!existente) return null;
  remover(tarefa);
  const duracaoMs = Math.max(0, Math.round(agora() - existente.inicio));
  if (duracaoMs > DURACAO_MAXIMA_MS) return null;
  enviar(tarefa, 'abandonar', duracaoMs, existente.sessionId);
  return duracaoMs;
}

/** Só para testes: limpa qualquer tentativa em andamento. */
export function limparFunilParaTestes(): void {
  for (const tarefa of [
    'conta_pagar_nova',
    'conta_receber_nova',
    'conciliacao',
    'aprovacao',
  ] as TarefaFunil[]) {
    remover(tarefa);
  }
}
