import { supabase } from '@/integrations/supabase/client';
import { useUsuarioTarefasId } from '@/hooks/useUsuarioTarefasId';
import {
  criarFonteDeRegras,
  criarFonteTarefas,
  registrarAdaptadorTarefas,
  type ClienteSupabase,
} from '@/vendor/promo-tarefas';

/** `sistema` do Finance em `tarefas`, `tarefa_quadros` e `regras_tarefa` (RB-024). */
export const SISTEMA_TAREFAS = 'finance';

let registrado = false;

/**
 * Liga o módulo promo-tarefas ao Finance (RB-024): fonte na tabela `tarefas`
 * com `sistema = 'finance'` (quadros Contas a Pagar, Contas a Receber e
 * Faturamento), identidade pelo `colaborador_id` de `acesso_usuario` e a aba
 * de regras para quem o banco deixa configurar (`tarefas_pode_configurar*`).
 */
export function registrarTarefasDoFinance(): void {
  if (registrado) return;
  registrado = true;

  const cliente = supabase as unknown as ClienteSupabase;
  registrarAdaptadorTarefas({
    fonte: criarFonteTarefas(cliente, { sistema: SISTEMA_TAREFAS }),
    useUsuarioId: useUsuarioTarefasId,
    regras: criarFonteDeRegras(cliente),
    log: { error: (...args: unknown[]) => console.error('[tarefas]', ...args) },
  });
}
