import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { dropForwardEntries } from '@/lib/navigation';
import { registerNotifyNavigate } from '@/lib/notify';
import {
  artificialHistoryState,
  MODAL_HISTORY_MARKER,
  registerAwaitingPopChecker,
  registerPlannedPopChecker,
  registerUnsavedGuard,
  requestMarkerResync,
  topModalMarkerCount,
  tryStepBack,
  UNSAVED_GUARD_SENTINEL as SENTINEL,
  type UnsavedGuardTexto,
} from '@/lib/unsaved-guard';
import { UnsavedGuardContext } from './unsaved-guard-context';

export function UnsavedGuardProvider({ children }: { children: React.ReactNode }) {
  const dirtyRef = useRef(false);
  const sentinelActiveRef = useRef(false);
  // Pops artificiais pendentes (sentinela + marcadores de modal): um
  // history.back() por popstate — vários backs síncronos podem ser
  // coalescidos pelo browser (WebKit bug 313808) e o proceed nunca
  // rodaria. O proceed pendente roda quando o último pop chega OU ao
  // pousar numa entrada real.
  const plannedPopsRef = useRef(0);
  const arrivedPopsRef = useRef(0);
  const awaitingPopRef = useRef(false);
  // Marca o pop do nosso próprio back() de saída confirmada — o popstate
  // dele não pode ser reinterpretado como nova tentativa de sair.
  const leavingOwnPopRef = useRef(false);
  // AlertDialogAction dispara onOpenChange(false) depois do onClick:
  // sem a flag, o fechamento do botão "Descartar" cai no dismissLeave e
  // repõe uma sentinela no meio dos pops planejados.
  const confirmedRef = useRef(false);
  // Navegação que só pode rodar DEPOIS do pop da sentinela concluir —
  // chamar junto com history.back() faria dois "voltar" competirem.
  const pendingProceedRef = useRef<(() => void) | null>(null);
  const [pendingLeave, setPendingLeave] = useState<(() => void) | null>(null);
  // Texto específico do pedido atual (ex.: troca de empresa); null = padrão.
  const [texto, setTexto] = useState<UnsavedGuardTexto | null>(null);
  const navigate = useNavigate();
  const location = useLocation();

  const setDirty = useCallback((dirty: boolean) => {
    dirtyRef.current = dirty;
    if (dirty && !sentinelActiveRef.current) {
      // Sentinela: o próximo "voltar" do browser cai nela, não sai da página.
      // O pushState trunca entradas reais à frente — descarta-as da
      // pilha em memória para hasForwardEntries voltar a mentir certo.
      window.history.pushState(artificialHistoryState(SENTINEL), '');
      dropForwardEntries();
      sentinelActiveRef.current = true;
      // Dialogs abertos cujo marcador foi recusado enquanto havia
      // Avançar real agora podem ser marcados.
      requestMarkerResync();
    } else if (!dirty && sentinelActiveRef.current) {
      // Limpou sem navegar: remove a sentinela se ela ainda for o topo.
      if (window.history.state?.[SENTINEL]) {
        plannedPopsRef.current = 1;
        arrivedPopsRef.current = 0;
        window.history.back();
      }
      sentinelActiveRef.current = false;
    }
  }, []);

  const requestLeave = useCallback((proceed: () => void, novoTexto?: UnsavedGuardTexto) => {
    // Um novo pedido de saída substitui o anterior — o pop aguardado do
    // pedido antigo nunca chega, então a flag precisa abrir para o novo
    // fluxo não prender o Voltar em forward() perpétuo.
    awaitingPopRef.current = false;
    setTexto(novoTexto ?? null);
    setPendingLeave(() => proceed);
  }, []);

  // Registra handlers de módulo p/ navegação programática (BackButton etc.)
  useEffect(() => {
    registerUnsavedGuard({ isDirty: () => dirtyRef.current, requestLeave });
    return () => registerUnsavedGuard(null);
  }, [requestLeave]);

  // Ação "Ver registro" dos toasts (N-077) navega pelo router, não por reload.
  useEffect(() => registerNotifyNavigate((to) => navigate(to)), [navigate]);

  // O ModalHistoryManager pergunta isto para não despachar Escape nos pops
  // que a própria guarda planejou — senão a confirmação de descarte
  // reapareceria no form que ela está fechando.
  useEffect(() => {
    const offPlanned = registerPlannedPopChecker(
      () => plannedPopsRef.current > 0 || pendingProceedRef.current !== null
    );
    const offAwaiting = registerAwaitingPopChecker(() => awaitingPopRef.current);
    return () => {
      offPlanned();
      offAwaiting();
    };
  }, []);

  // Intercepta cliques em links internos enquanto dirty.
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (!dirtyRef.current) return;
      // Cliques modificados (nova aba/janela) não saem da página atual.
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
      const anchor = (e.target as HTMLElement).closest?.('a[href]') as HTMLAnchorElement | null;
      if (!anchor) return;
      if (anchor.target && anchor.target !== '_self') return;
      if (anchor.hasAttribute('download')) return;
      const href = anchor.getAttribute('href') ?? '';
      if (!href.startsWith('/') || href.startsWith('//')) return;
      // Destino = a própria rota (NavLink ativo, item atual da paleta):
      // o form não desmonta e nada é descartado — deixa o clique seguir.
      if (href.split('?')[0].split('#')[0] === location.pathname) return;
      e.preventDefault();
      e.stopPropagation();
      requestLeave(() => {
        dirtyRef.current = false;
        navigate(href);
      });
    };
    document.addEventListener('click', onClick, true);
    return () => document.removeEventListener('click', onClick, true);
  }, [navigate, requestLeave, location.pathname]);

  // Voltar do browser: a sentinela é estourada; pedimos confirmação.
  useEffect(() => {
    const onPopState = () => {
      if (plannedPopsRef.current > 0) {
        arrivedPopsRef.current += 1;
        const s = window.history.state as Record<string, unknown> | null;
        const onRealEntry = !(s?.[SENTINEL] || s?.[MODAL_HISTORY_MARKER]);
        if (arrivedPopsRef.current >= plannedPopsRef.current || onRealEntry) {
          plannedPopsRef.current = 0;
          arrivedPopsRef.current = 0;
          // Todos os pops artificiais concluídos: agora navega de verdade.
          // pendingProceed só zera em microtask — outros listeners deste
          // mesmo popstate ainda veem a sequência como planejada.
          const proceed = pendingProceedRef.current;
          proceed?.();
          queueMicrotask(() => {
            pendingProceedRef.current = null;
          });
        } else {
          // Um back por popstate: backs síncronos podem ser coalescidos.
          window.history.back();
        }
        return;
      }
      // Pop do back() emitido pelo proceed de saída confirmada: a
      // sujeira só limpa quando a página de fato trocar (efeito de
      // localização) — reinterpretar aqui pediria confirmação de novo.
      if (leavingOwnPopRef.current) {
        leavingOwnPopRef.current = false;
        return;
      }
      if (!dirtyRef.current) return;
      if (awaitingPopRef.current) {
        // Pop extra enquanto a confirmação está aberta: desfaz para não sair da página.
        window.history.forward();
        return;
      }
      // Pop que chegou ATÉ a sentinela (havia um marcador de modal ou
      // rota acima dela): esse Voltar pertencia ao que estava acima, não
      // é tentativa de sair — a guarda só dispara ao cruzar abaixo dela.
      if (window.history.state?.[SENTINEL]) return;
      // Wizard sujo no topo recuou um passo (N-125): não é saída — a
      // sentinela volta depois deste popstate (o ModalHistoryManager
      // ainda precisa ver o marcador em que o Voltar pousou). Se o recuo
      // limpou o estado (primeiro passo), ela não volta.
      if (tryStepBack()) {
        window.setTimeout(() => {
          if (dirtyRef.current && !window.history.state?.[SENTINEL]) {
            window.history.pushState(artificialHistoryState(SENTINEL), '');
            dropForwardEntries();
            sentinelActiveRef.current = true;
            requestMarkerResync();
          } else if (!dirtyRef.current) {
            sentinelActiveRef.current = false;
          }
        }, 0);
        return;
      }
      sentinelActiveRef.current = false;
      awaitingPopRef.current = true;
      setTexto(null);
      setPendingLeave(() => () => {
        awaitingPopRef.current = false;
        const before = window.history.state;
        leavingOwnPopRef.current = true;
        window.history.back();
        // Rota aberta direto (sem entrada anterior real): o back() é
        // no-op e o form segue montado e sujo — rearma a sentinela,
        // senão a próxima saída descartaria as edições sem aviso.
        window.setTimeout(() => {
          // Só decide no timeout quando o back() foi no-op de fato (state
          // inalterado). Se o state mudou, o popstate do back() real pode
          // ainda estar a caminho sob jank — zerar a flag aqui faria ele
          // cair no ramo normal e reabrir o diálogo; quem limpa nesse caso
          // é o próprio popstate (ou o efeito de localização abaixo).
          if (window.history.state !== before) return;
          leavingOwnPopRef.current = false;
          if (dirtyRef.current && !sentinelActiveRef.current) {
            // O back() foi no-op (aba nova sem entrada anterior): o usuário
            // já confirmou sair — navega para a home como destino de
            // fallback em vez de rearmar e deixar "Descartar e sair" sem
            // efeito nenhum.
            navigate('/', { replace: true });
          }
        }, 150);
      });
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [navigate]);

  // Confirmação nativa ao fechar/recarregar a aba.
  useEffect(() => {
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (dirtyRef.current) e.preventDefault();
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, []);

  // Mudança de página efetivada limpa o estado sujo (o form desmontou).
  // REPLACE de mesma página (ex.: remover ?highlight da query) muda a
  // key mas não desmonta o form — a guarda tem que continuar armada.
  const lastPathnameRef = useRef(location.pathname);
  useEffect(() => {
    if (location.pathname === lastPathnameRef.current) {
      // Navegação confirmada para a própria rota (link/paleta na página
      // atual): o form não desmontou e continua sujo — repõe a sentinela
      // que o fluxo de saída consumiu, senão a próxima saída descarta
      // as edições sem aviso.
      if (dirtyRef.current && !sentinelActiveRef.current) {
        window.history.pushState(artificialHistoryState(SENTINEL), '');
        dropForwardEntries();
        sentinelActiveRef.current = true;
        requestMarkerResync();
      }
      return;
    }
    lastPathnameRef.current = location.pathname;
    // A página trocou de verdade: um popstate tardio do nosso back() de
    // saída não pode mais ser confundido com nova tentativa de sair.
    leavingOwnPopRef.current = false;
    if (dirtyRef.current) {
      dirtyRef.current = false;
      sentinelActiveRef.current = false;
    }
  }, [location.key, location.pathname]);

  const confirmLeave = () => {
    confirmedRef.current = true;
    const proceed = pendingLeave;
    setPendingLeave(null);
    // dirtyRef NÃO é limpo aqui: se o destino for a própria rota o form
    // segue montado e sujo — o efeito de localização rearma a sentinela.
    // Em saída real, a mudança de pathname faz o reset.
    // Posição real no histórico decide o caminho — a flag pode estar
    // dessincronizada (Voltar extra desfeito por forward pousou de novo
    // na sentinela com sentinelActiveRef já limpo).
    if (window.history.state?.[SENTINEL]) {
      sentinelActiveRef.current = false;
      // Sentinela no topo (saída via link/atalho): ela e os marcadores
      // saem primeiro, um back por popstate; o proceed roda no último.
      const n = topModalMarkerCount();
      pendingProceedRef.current = proceed ?? null;
      plannedPopsRef.current = 1 + n;
      arrivedPopsRef.current = 0;
      window.history.back();
      return;
    }
    const stillSentinel = sentinelActiveRef.current;
    sentinelActiveRef.current = false;
    // Voltar do browser já estourou a sentinela: consome os marcadores
    // que ainda formam o topo antes da navegação real. Com a sentinela
    // ainda empilhada sob eles (saída por link/fechar dialog), some-a ao
    // plano — do contrário sobrava uma entrada morta e o próximo Voltar
    // parecia não fazer nada.
    const n = topModalMarkerCount() + (stillSentinel ? 1 : 0);
    if (n > 0) {
      pendingProceedRef.current = proceed ?? null;
      plannedPopsRef.current = n;
      arrivedPopsRef.current = 0;
      window.history.back();
      return;
    }
    proceed?.();
  };

  const dismissLeave = () => {
    setPendingLeave(null);
    // Cancelou um "voltar" do browser: repõe a sentinela para o próximo.
    // A liberação do awaitingPop é incondicional — se o salvamento
    // terminou com o alerta aberto (dirtyRef já falso), deixar a flag
    // presa faria o próximo Voltar cair no ramo de "pop extra" e dar
    // forward() sem pedir confirmação de novo.
    if (awaitingPopRef.current) {
      awaitingPopRef.current = false;
      // O efeito de localização pode já ter rearmado a sentinela (o pop do
      // Voltar emite location nova na mesma rota): repushar aqui empilharia
      // uma sentinela duplicada e o próximo Voltar cairia no early-return
      // de "pop até a sentinela" sem diálogo — um back morto por cancel.
      if (dirtyRef.current && !sentinelActiveRef.current && !window.history.state?.[SENTINEL]) {
        window.history.pushState(artificialHistoryState(SENTINEL), '');
        dropForwardEntries();
        sentinelActiveRef.current = true;
        requestMarkerResync();
      }
    }
  };

  return (
    <UnsavedGuardContext.Provider value={{ setDirty }}>
      {children}
      <AlertDialog
        open={pendingLeave !== null}
        onOpenChange={(open) => {
          if (open) return;
          // O AlertDialogAction também fecha o Radix após o onClick —
          // esse fechamento é da confirmação, não de um cancelamento.
          if (confirmedRef.current) {
            confirmedRef.current = false;
            return;
          }
          dismissLeave();
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {texto?.titulo ?? 'Descartar alterações não salvas?'}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {texto?.descricao ??
                'Você tem alterações não salvas nesta tela. Se sair agora, elas serão perdidas.'}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={dismissLeave}>Continuar editando</AlertDialogCancel>
            <AlertDialogAction onClick={confirmLeave}>
              {texto?.confirmar ?? 'Descartar e sair'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </UnsavedGuardContext.Provider>
  );
}
