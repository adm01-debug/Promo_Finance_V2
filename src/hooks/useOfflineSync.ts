import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useNetworkStatus } from '@/hooks/useNetworkStatus';
import {
  contarOperacoesPendentes,
  drenarFilaOffline,
  type OperacaoOffline,
  type ResultadoDrenagem,
} from '@/lib/offline/fila-offline';

const TABLES = new Set([
  'metas_financeiras',
  'transacoes_bancarias',
  'contas_pagar',
  'contas_receber',
<<<<<<< HEAD
  'contatos_financeiros',
=======
  'contatos',
>>>>>>> 9540ce9d0 (feat(seg): absorve as PRs #1242, #1220, #1201, #1165, #1249 e #1236)
]);

/**
 * Aplica uma operação da fila offline na tabela correspondente.
 * Tabela fora da lista permitida falha explicitamente — a fila nunca executa
 * SQL arbitrário vindo do IndexedDB.
 */
export async function executarOperacaoOffline(op: OperacaoOffline): Promise<void> {
  if (!TABLES.has(op.tabela)) {
    throw new Error(`Tabela nao suportada na fila offline: ${op.tabela}`);
  }

  // Tabela vem da lista fechada acima: o cliente tipado não conhece nome dinâmico.
  const tabela = supabase.from(op.tabela as never) as unknown as {
    insert: (v: unknown) => Promise<{ error: { message: string } | null }>;
    update: (v: unknown) => {
      eq: (c: string, v: string | number) => Promise<{ error: { message: string } | null }>;
    };
    delete: () => {
      eq: (c: string, v: string | number) => Promise<{ error: { message: string } | null }>;
    };
  };

  if (op.acao === 'insert') {
    const { error } = await tabela.insert(op.payload);
    if (error) throw new Error(error.message);
    return;
  }

  if (!op.filtro) throw new Error('Operacao sem filtro para update/delete');
  if (op.acao === 'update') {
    const { error } = await tabela.update(op.payload).eq(op.filtro.coluna, op.filtro.valor);
    if (error) throw new Error(error.message);
    return;
  }
  const { error } = await tabela.delete().eq(op.filtro.coluna, op.filtro.valor);
  if (error) throw new Error(error.message);
}

export interface EstadoFilaOffline {
  pendentes: number;
  sincronizando: boolean;
  ultimoResultado: ResultadoDrenagem | null;
  sincronizar: () => Promise<ResultadoDrenagem>;
}

/**
 * Conta as operações pendentes e drena a fila quando a conexão volta.
 * Estado é compartilhado por uma janela de eventos para que todas as
 * instâncias do banner mostrem o mesmo número.
 */
export function useOfflineSync(): EstadoFilaOffline {
  const { isOnline } = useNetworkStatus();
  const [pendentes, setPendentes] = useState(0);
  const [sincronizando, setSincronizando] = useState(false);
  const [ultimoResultado, setUltimoResultado] = useState<ResultadoDrenagem | null>(null);
  const sincronizandoRef = useRef(false);

  const atualizarContagem = useCallback(async () => {
    const total = await contarOperacoesPendentes();
    setPendentes(total);
  }, []);

  const sincronizar = useCallback(async () => {
    if (sincronizandoRef.current) {
      return { processadas: 0, falhas: 0, restantes: pendentes };
    }
    sincronizandoRef.current = true;
    setSincronizando(true);
    try {
      const resultado = await drenarFilaOffline(executarOperacaoOffline);
      setUltimoResultado(resultado);
      setPendentes(resultado.restantes);
      return resultado;
    } finally {
      sincronizandoRef.current = false;
      setSincronizando(false);
    }
  }, [pendentes]);

  useEffect(() => {
    void atualizarContagem();
    const aoEnfileirar = () => {
      void atualizarContagem();
    };
    if (typeof window !== 'undefined') {
      window.addEventListener('offline-queue:changed', aoEnfileirar);
    }
    return () => {
      if (typeof window !== 'undefined') {
        window.removeEventListener('offline-queue:changed', aoEnfileirar);
      }
    };
  }, [atualizarContagem]);

  useEffect(() => {
    if (!isOnline) return;
    void (async () => {
      const total = await contarOperacoesPendentes();
      if (total > 0) await sincronizar();
      else await atualizarContagem();
    })();
  }, [isOnline, sincronizar, atualizarContagem]);

  return { pendentes, sincronizando, ultimoResultado, sincronizar };
}
