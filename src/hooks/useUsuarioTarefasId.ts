import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import type { ClienteSupabase } from '@/vendor/promo-tarefas';

interface LinhaAcessoUsuario {
  colaborador_id?: string | null;
  valido_ate?: string | null;
}

/**
 * Identidade do módulo promo-tarefas: `tarefas.responsavel_id` guarda o
 * `colaborador_id` (pessoa do DP V3) de `acesso_usuario`, não o id do login.
 * Lê a linha do próprio usuário (RLS `acesso_usuario_ler_proprio`) e devolve o
 * vínculo ativo, ou '' quando não há vínculo — a tela fica sem tarefas até a
 * pessoa ser ligada ao cadastro do DP.
 */
export function useUsuarioTarefasId(): string {
  const { user } = useAuth();
  const authUserId = user?.id ?? '';

  const { data } = useQuery({
    queryKey: ['tarefas', 'colaborador-id', authUserId] as const,
    enabled: !!authUserId,
    staleTime: 5 * 60 * 1000,
    queryFn: async (): Promise<string> => {
      const cliente = supabase as unknown as ClienteSupabase;
      const { data: linha, error } = await cliente
        .from('acesso_usuario')
        .select('colaborador_id, valido_ate')
        .eq('auth_user_id', authUserId)
        .eq('ativo', true)
        .maybeSingle();
      if (error) {
        console.error('[tarefas] falha ao resolver colaborador_id em acesso_usuario:', error);
        return '';
      }
      const acesso = linha as LinhaAcessoUsuario | null;
      if (!acesso?.colaborador_id) return '';
      if (acesso.valido_ate && new Date(acesso.valido_ate).getTime() <= Date.now()) return '';
      return acesso.colaborador_id;
    },
  });

  return data ?? '';
}
