/**
 * FIN-03/FIN-04/FIN-06 (auditoria de saída de informação): toda exportação de
 * dado de cadastro precisa deixar rastro — quem exportou, o que e quantas linhas.
 *
 * A escrita vai na trilha oficial (`audit_logs`, action `EXPORT`) pela RPC
 * `log_audit` (SECURITY DEFINER): desde
 * `20261201153000_fechar_insert_audit_logs.sql` o INSERT direto em `audit_logs`
 * está fechado para usuário logado e a gravação falharia calada.
 * Nunca bloqueia o usuário: falha de auditoria vira aviso no console.
 */
import { supabase } from '@/integrations/supabase/client';
import { logger } from '@/lib/logger';

export interface EventoExportacao {
  /** Identificador da tela/relatório, ex.: `clientes`. */
  recurso: string;
  formato: 'csv' | 'pdf' | 'json';
  registros: number;
  empresaId?: string | null;
}

export async function registrarEventoExportacao(evento: EventoExportacao): Promise<void> {
  try {
    const { data } = await supabase.auth.getUser();
    const user = data?.user;

    const { error } = await supabase.rpc('log_audit', {
      p_action: 'EXPORT',
      p_table_name: evento.recurso,
      // `p_record_id` é uuid e não tem DEFAULT: a exportação não aponta para um
      // registro só, então vai nulo (aceito no banco, só obrigatório na RPC).
      p_record_id: null as unknown as string,
      p_details: `Exportação de ${evento.registros} registro(s) de ${evento.recurso} em ${evento.formato.toUpperCase()}`,
      p_new_data: {
        formato: evento.formato,
        registros: evento.registros,
        empresa_id: evento.empresaId ?? null,
        origem: 'interface',
        usuario_id: user?.id ?? null,
      } as never,
    });

    if (error) {
      logger.warn('Falha ao registrar exportação na trilha de auditoria', {
        recurso: evento.recurso,
        error_message: error.message,
      });
    }
  } catch (erro) {
    logger.warn('Falha inesperada ao registrar exportação', {
      recurso: evento.recurso,
      error_message: erro instanceof Error ? erro.message : String(erro),
    });
  }
}
