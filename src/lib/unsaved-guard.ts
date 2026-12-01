/**
 * Guarda global de alterações não salvas — nível de módulo para que
 * navegadores programáticos (BackButton, swipe, teclado) consultem o
 * estado sujo sem acoplamento a contexto React. O provider React em
 * `components/navigation/UnsavedGuardProvider.tsx` preenche os handlers.
 */

/** Chaves de `history.state` usadas pelas entradas artificiais de navegação. */
export const MODAL_HISTORY_MARKER = '__modal_history__';
export const UNSAVED_GUARD_SENTINEL = '__unsaved_guard__';
/** Seletor dos dialogs que participam do histórico e do roteamento de Escape. */
export const OPEN_DIALOG_SELECTOR = '[role="dialog"][data-state="open"]';

/**
 * State para uma entrada artificial: preserva idx/key do React Router e
 * remove marcadores herdados (o marcador vale só para a entrada que o criou).
 */
export function artificialHistoryState(marker: string): Record<string, unknown> {
  const current = window.history.state;
  const base: Record<string, unknown> =
    current && typeof current === 'object' ? { ...(current as Record<string, unknown>) } : {};
  delete base[MODAL_HISTORY_MARKER];
  delete base[UNSAVED_GUARD_SENTINEL];
  base[marker] = true;
  return base;
}

/** Textos do diálogo de confirmação; o que faltar usa o texto padrão de saída. */
export interface UnsavedGuardTexto {
  titulo?: string;
  descricao?: string;
  confirmar?: string;
}

export interface UnsavedGuardHandlers {
  isDirty: () => boolean;
  /** Exibe confirmação; chama `proceed` se o usuário aceitar sair. */
  requestLeave: (proceed: () => void, texto?: UnsavedGuardTexto) => void;
}

let handlers: UnsavedGuardHandlers | null = null;

export function registerUnsavedGuard(h: UnsavedGuardHandlers | null): void {
  handlers = h;
}

/** True quando há trabalho não salvo na tela atual. */
export function hasUnsavedChanges(): boolean {
  return handlers?.isDirty() ?? false;
}

/**
 * Executa `proceed` imediatamente se não houver alterações não salvas;
 * caso contrário delega a confirmação ao provider.
 */
export function navigateWithUnsavedGuard(proceed: () => void, texto?: UnsavedGuardTexto): void {
  if (!handlers || !handlers.isDirty()) {
    proceed();
    return;
  }
  handlers.requestLeave(proceed, texto);
}

/**
 * Roda `fn` quando o topo do histórico voltar a ser uma entrada real — sem
 * sentinela da guarda nem marcador de modal. Para quem fecha um dialog e
 * navega em seguida: navegar com a sentinela/marcador ainda no topo os
 * deixa órfãos abaixo da rota nova, e o Voltar no destino pousa neles em
 * vez de voltar à origem (N-124). `limiteMs` evita travar a navegação se
 * nenhum pop vier.
 */
export function quandoHistoricoAssentar(fn: () => void, limiteMs = 1000): void {
  const artificial = () => {
    const s = window.history.state as Record<string, unknown> | null;
    return Boolean(s?.[UNSAVED_GUARD_SENTINEL] || s?.[MODAL_HISTORY_MARKER]);
  };
  let feito = false;
  const rodar = () => {
    if (feito) return;
    feito = true;
    window.removeEventListener('popstate', onPop);
    window.clearTimeout(limite);
    fn();
  };
  const conferir = () => {
    if (!artificial()) rodar();
  };
  // Confere depois dos outros listeners do mesmo popstate (guarda e
  // marcadores), que podem emitir mais um back().
  const onPop = () => window.setTimeout(conferir, 0);
  window.addEventListener('popstate', onPop);
  const limite = window.setTimeout(rodar, limiteMs);
  window.setTimeout(conferir, 0);
}

/**
 * Texto da guarda para troca de empresa: a tela continua montada, então o
 * risco não é só perder o que foi digitado — é gravar na empresa errada.
 */
export function textoTrocaEmpresa(empresaAtual?: string | null): UnsavedGuardTexto {
  return {
    titulo: 'Trocar de empresa com alterações não salvas?',
    descricao: `Você tem alterações não salvas nesta tela${
      empresaAtual ? ` (empresa ${empresaAtual})` : ''
    }. Ao trocar de empresa elas deixam de valer e podem acabar gravadas na empresa errada. Salve antes de trocar.`,
    confirmar: 'Trocar mesmo assim',
  };
}

/**
 * Contador registrado pelo ModalHistoryManager: quantos marcadores de
 * modal formam o bloco contíguo do topo do histórico. A guarda usa a
 * contagem para planejar os pops ao confirmar uma saída — os history.
 * back() são emitidos por ela, um por popstate, porque travessias
 * síncronas consecutivas podem ser coalescidas pelo browser.
 */
type ModalMarkerCounter = () => number;

let modalMarkerCounter: ModalMarkerCounter | null = null;

export function registerModalMarkerPopper(counter: ModalMarkerCounter | null): () => void {
  modalMarkerCounter = counter;
  return () => {
    if (modalMarkerCounter === counter) modalMarkerCounter = null;
  };
}

/** Quantos marcadores de modal formam o bloco contíguo do topo (0 se soterrados). */
export function topModalMarkerCount(): number {
  return modalMarkerCounter?.() ?? 0;
}

/**
 * Pergunta registrada pelo provider: true enquanto uma sequência de pops
 * planejados pela confirmação de saída está em andamento (inclui o pop em
 * que o `proceed` roda — a flag só cai em microtask, depois dos listeners
 * de popstate do evento). O ModalHistoryManager usa isto para não despachar
 * Escape em pops que não vieram do usuário.
 */
type PlannedPopChecker = () => boolean;

let plannedPopChecker: PlannedPopChecker | null = null;

export function registerPlannedPopChecker(checker: PlannedPopChecker | null): () => void {
  plannedPopChecker = checker;
  return () => {
    if (plannedPopChecker === checker) plannedPopChecker = null;
  };
}

export function isPlannedGuardPop(): boolean {
  return plannedPopChecker?.() ?? false;
}

/**
 * Pergunta registrada pelo provider: true enquanto a confirmação de
 * saída aguarda resposta — o Voltar seguinte será desfeito com
 * forward(), então a entrada não sai do histórico. O
 * ModalHistoryManager usa isto para não consumir o marcador nesses
 * pops: diferente dos pops planejados (que de fato removem entradas),
 * aqui o marcador e o dialog devem permanecer.
 */
type AwaitingPopChecker = () => boolean;

let awaitingPopChecker: AwaitingPopChecker | null = null;

export function registerAwaitingPopChecker(checker: AwaitingPopChecker | null): () => void {
  awaitingPopChecker = checker;
  return () => {
    if (awaitingPopChecker === checker) awaitingPopChecker = null;
  };
}

export function isGuardAwaitingPop(): boolean {
  return awaitingPopChecker?.() ?? false;
}

/**
 * Resync registrado pelo ModalHistoryManager: chamado quando entradas
 * artificiais são (re)empilhadas e dialogs abertos podem ter ficado
 * sem marcador — o pushMarker recusado por hasForwardEntries, ou o
 * marcador consumido por um pop planejado cujo back() final foi no-op.
 * Digitar num input não dispara o MutationObserver, então sem este
 * sinal o dialog permaneceria fora do histórico.
 */
type MarkerResync = () => void;

let markerResync: MarkerResync | null = null;

export function registerMarkerResync(resync: MarkerResync | null): () => void {
  markerResync = resync;
  return () => {
    if (markerResync === resync) markerResync = null;
  };
}

export function requestMarkerResync(): void {
  markerResync?.();
}

/**
 * Pergunta registrada pelo ModalHistoryManager: o elemento é o dialog
 * do topo pela ordem real de ABERTURA? A ordem do DOM mente — o
 * portal do Radix vai para o body depois do root onde um dialog
 * próprio (ConfirmationDialog e cia.) foi renderizado antes, então
 * comparar com a última posição do DOM deixava o Escape retargetado
 * sem efeito. Sem gerenciador montado (ex.: testes), cai na última
 * posição do DOM como fallback.
 */
type TopDialogChecker = (el: HTMLElement) => boolean;

let topDialogChecker: TopDialogChecker | null = null;

export function registerTopDialogChecker(checker: TopDialogChecker | null): () => void {
  topDialogChecker = checker;
  return () => {
    if (topDialogChecker === checker) topDialogChecker = null;
  };
}

/**
 * Handlers de Escape dos dialogs próprios (data-escape-owned). O
 * ModalHistoryManager chama o handler do topo diretamente: reenviar um
 * KeyboardEvent ao elemento atravessaria a captura do document, onde o
 * Radix escuta Escape — a camada Radix de baixo fecharia junto.
 */
type OwnedEscapeHandler = (e: KeyboardEvent) => void;

const ownedEscapeHandlers = new WeakMap<HTMLElement, OwnedEscapeHandler>();

export function registerOwnedEscapeHandler(
  el: HTMLElement,
  handler: OwnedEscapeHandler
): () => void {
  ownedEscapeHandlers.set(el, handler);
  return () => {
    if (ownedEscapeHandlers.get(el) === handler) ownedEscapeHandlers.delete(el);
  };
}

export function getOwnedEscapeHandler(el: HTMLElement): OwnedEscapeHandler | undefined {
  return ownedEscapeHandlers.get(el);
}

export function isTopOpenDialog(el: HTMLElement): boolean {
  if (topDialogChecker) return topDialogChecker(el);
  const dialogs = document.querySelectorAll(OPEN_DIALOG_SELECTOR);
  return dialogs[dialogs.length - 1] === el;
}

/**
 * Recuo de passo dos wizards em dialog (N-125). O dialog registra, para o
 * próprio elemento, um handler que recua um passo e devolve true — ou
 * false quando já está no primeiro passo. No Voltar do browser/swipe, o
 * ModalHistoryManager (dialog limpo) e a guarda de não-salvos (dialog
 * sujo, sentinela acima do marcador) consultam o handler do dialog do
 * topo antes de fechá-lo ou pedir confirmação de saída; se ele recuou,
 * a entrada artificial é reempilhada e o dialog continua aberto.
 */
type StepBackHandler = () => boolean;

const stepBackHandlers = new WeakMap<HTMLElement, StepBackHandler>();

export function registerStepBackHandler(el: HTMLElement, handler: StepBackHandler): () => void {
  stepBackHandlers.set(el, handler);
  return () => {
    if (stepBackHandlers.get(el) === handler) stepBackHandlers.delete(el);
  };
}

/** Recua um passo no wizard do dialog do topo; true se recuou. */
export function tryStepBack(): boolean {
  const dialogs = Array.from(document.querySelectorAll<HTMLElement>(OPEN_DIALOG_SELECTOR));
  const top = dialogs.find((el) => isTopOpenDialog(el));
  if (!top) return false;
  return stepBackHandlers.get(top)?.() ?? false;
}
