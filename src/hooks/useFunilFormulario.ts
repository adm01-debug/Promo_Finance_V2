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
<<<<<<< HEAD
  /** Chamar quando a gravacao der certo — fecha a tentativa e conta o tempo. */
  concluida: boolean;
=======
  /**
   * Chamar quando a gravacao der certo — fecha a tentativa e conta o tempo.
   * Opcional: quem ja chama `concluirTarefa` no `onSuccess` (os formularios de
   * conta, que gravaram por mutacao) nao precisa informar.
   */
  concluida?: boolean;
>>>>>>> 9a3c51761 (feat(telemetria): KPIs de navegacao por rota e Voltar (N-151/N-152))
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
<<<<<<< HEAD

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
=======
  // `editando` sai da lista de dependencias do efeito de ciclo de vida para
  // que o fechamento leia o valor atual (o formulario pode receber a conta e
  // virar edicao no meio), mas a decisao de abandonar e a do momento em que a
  // criacao foi aberta: abrir como criacao e fechar e abandono, mesmo que a
  // conta chegue antes do fechamento.
  const iniciouCriacaoRef = useRef(false);
  const editandoRef = useRef(editando);
  editandoRef.current = editando;

  useEffect(() => {
    if (aberto && !estavaAberto.current) {
      iniciouCriacaoRef.current = !editandoRef.current;
      if (iniciouCriacaoRef.current) {
        iniciarTarefa(tarefa);
        concluidaRef.current = false;
      }
    } else if (!aberto && estavaAberto.current && !concluidaRef.current) {
      if (iniciouCriacaoRef.current) abandonarTarefa(tarefa);
    }
    estavaAberto.current = aberto;
  }, [aberto, tarefa]);
>>>>>>> 9a3c51761 (feat(telemetria): KPIs de navegacao por rota e Voltar (N-151/N-152))

  useEffect(() => {
    if (!concluida || editando || concluidaRef.current) return;
    concluidaRef.current = true;
    concluirTarefa(tarefa);
  }, [concluida, editando, tarefa]);
}
