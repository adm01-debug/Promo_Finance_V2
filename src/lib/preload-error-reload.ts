import { toast } from 'sonner';
import { logger } from '@/lib/logger';
import { hasUnsavedChanges } from '@/lib/unsaved-guard';

/**
 * E-081 — tela branca depois de deploy.
 *
 * Cada build gera nomes de chunk novos e o Vercel descarta os antigos. Numa
 * aba aberta de antes do deploy, abrir uma rota com `lazy()` busca um chunk
 * que já não existe: o import rejeita, o `Suspense` nunca resolve e a pessoa
 * fica olhando tela vazia até recarregar à mão — sem nada na tela dizendo isso.
 *
 * O Vite emite `vite:preloadError` nesse caso. Aqui a aba recarrega UMA vez,
 * e só quando não há trabalho não salvo: recarregar em cima de um formulário
 * preenchido troca uma tela branca por perda de trabalho.
 */

/** Momento da última recarga automática nesta aba. */
const CHAVE_ULTIMA_RECARGA = 'preload-error:ultima-recarga';

/**
 * Janela em que uma segunda falha NÃO recarrega de novo. Se o chunk continua
 * faltando depois da recarga, a causa é outra (cache do SW, proxy) e insistir
 * viraria laço de reload.
 */
const JANELA_ANTI_LACO_MS = 60_000;

/**
 * Espelho em memória, usado SÓ quando o sessionStorage lança (janela privada,
 * cookies bloqueados). Storage disponível e vazio significa "nunca recarregou"
 * — ler a memória nesse caso bloquearia a recarga da aba seguinte.
 */
let ultimaRecargaMemoria = 0;

function lerUltimaRecarga(): number {
  try {
    const bruto = window.sessionStorage.getItem(CHAVE_ULTIMA_RECARGA);
    return bruto ? Number(bruto) || 0 : 0;
  } catch {
    return ultimaRecargaMemoria;
  }
}

function gravarUltimaRecarga(quando: number): void {
  try {
    window.sessionStorage.setItem(CHAVE_ULTIMA_RECARGA, String(quando));
  } catch {
    ultimaRecargaMemoria = quando;
  }
}

const TEXTO_VERSAO_NOVA = 'Uma versão nova do sistema foi publicada.';

/**
 * Escuta `vite:preloadError` e recarrega a aba uma vez. Devolve a função que
 * remove o listener (usada nos testes; em produção vive pela aba inteira).
 */
export function instalarRecargaPorPreloadError(): () => void {
  const aoFalharPreload = (evento: Event) => {
    // Sem isto o Vite relança o erro e ele chega como `unhandledrejection`,
    // poluindo a telemetria com um erro que já foi tratado aqui.
    evento.preventDefault();

    const agora = Date.now();
    const ultima = lerUltimaRecarga();

    if (agora - ultima < JANELA_ANTI_LACO_MS) {
      logger.warn('[preload] chunk faltando mesmo depois de recarregar', { ultima });
      toast.error('Não foi possível carregar esta parte do sistema.', {
        description: 'Recarregue a página. Se continuar, limpe o cache do navegador.',
        duration: 10_000,
      });
      return;
    }

    if (hasUnsavedChanges()) {
      toast.warning(TEXTO_VERSAO_NOVA, {
        description: 'Há alterações não salvas nesta tela. Salve antes de recarregar.',
        duration: Infinity,
        action: {
          label: 'Recarregar agora',
          onClick: () => {
            gravarUltimaRecarga(Date.now());
            window.location.reload();
          },
        },
      });
      return;
    }

    logger.info('[preload] chunk de build anterior; recarregando a aba');
    gravarUltimaRecarga(agora);
    window.location.reload();
  };

  window.addEventListener('vite:preloadError', aoFalharPreload);
  return () => window.removeEventListener('vite:preloadError', aoFalharPreload);
}
