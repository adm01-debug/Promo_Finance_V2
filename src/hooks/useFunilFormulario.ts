import { useEffect, useRef } from 'react';
import {
  abandonarTarefa,
  concluirTarefa,
  iniciarTarefa,
  type TarefaFunil,
} from '@/lib/task-funnel';

interface Opcoes {
  /** Dialog aberto. Comecar uma criacao marca o inicio da tarefa. */
  aberto: boolean;
  /** Edicao de registro existente nao entra no funil de criacao. */
  editando: boolean;
  /** Chamar quando a gravacao der certo — fecha a tentativa e conta o tempo. */
  concluida: boolean;
}

/**
 * N-157: liga o ciclo de vida do formulario ao funil. Abrir um formulario novo
 * marca `iniciar`; salvar com sucesso marca `concluir`; fechar sem salvar
 * marca `abandonar`. Idempotente, entao re-render/StrictMode nao conta duas
 * vezes a mesma tentativa (ver `iniciarTarefa`).
 */
export function useFunilFormulario(tarefa: TarefaFunil, { aberto, editando, concluida }: Opcoes) {
  const estavaAberto = useRef(false);
  const concluidaRef = useRef(false);

  useEffect(() => {
    if (editando) return;
    if (aberto && !estavaAberto.current) {
      iniciarTarefa(tarefa);
      concluidaRef.current = false;
    }
    if (!aberto && estavaAberto.current && !concluidaRef.current) {
      abandonarTarefa(tarefa);
    }
    estavaAberto.current = aberto;
  }, [aberto, editando, tarefa]);

  useEffect(() => {
    if (!concluida || editando || concluidaRef.current) return;
    concluidaRef.current = true;
    concluirTarefa(tarefa);
  }, [concluida, editando, tarefa]);
}
