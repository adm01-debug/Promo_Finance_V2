/**
 * FIN-03/FIN-04/FIN-06 (auditoria de saída de informação): toda exportação de
 * dado de cadastro precisa deixar rastro — quem exportou, o que e quantas linhas.
 *
 * A escrita vai na trilha oficial (`audit_logs`, action `EXPORT`) e nunca
 * bloqueia o usuário: falha de auditoria vira aviso no console, não erro na tela.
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

    const { error } = await supabase.from('audit_logs').insert({
      user_id: user?.id ?? null,
      user_email: user?.email ?? null,
      action: 'EXPORT',
      table_name: evento.recurso,
      record_id: null,
      new_data: {
        formato: evento.formato,
        registros: evento.registros,
        empresa_id: evento.empresaId ?? null,
        origem: 'interface',
      },
      details: `Exportação de ${evento.registros} registro(s) de ${evento.recurso} em ${evento.formato.toUpperCase()}`,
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
