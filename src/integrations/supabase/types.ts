export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      acesso_auditoria: {
        Row: {
          acao: string
          antes: Json | null
          ator_user_id: string | null
          colaborador_id: string | null
          criado_em: string
          depois: Json | null
          entidade: string
          entidade_id: string | null
          id: number
          origem: string | null
          tenant_id: string | null
        }
        ComputedFields: never
        Insert: {
          acao: string
          antes?: Json | null
          ator_user_id?: string | null
          colaborador_id?: string | null
          criado_em?: string
          depois?: Json | null
          entidade: string
          entidade_id?: string | null
          id?: number
          origem?: string | null
          tenant_id?: string | null
        }
        Update: {
          acao?: string
          antes?: Json | null
          ator_user_id?: string | null
          colaborador_id?: string | null
          criado_em?: string
          depois?: Json | null
          entidade?: string
          entidade_id?: string | null
          id?: number
          origem?: string | null
          tenant_id?: string | null
        }
        Relationships: []
      }
      acesso_delegacao: {
        Row: {
          criado_em: string
          de_colaborador: string
          fim: string
          id: string
          inicio: string
          papeis: string[]
          para_colaborador: string
          revogada_em: string | null
        }
        ComputedFields: never
        Insert: {
          criado_em?: string
          de_colaborador: string
          fim: string
          id?: string
          inicio?: string
          papeis?: string[]
          para_colaborador: string
          revogada_em?: string | null
        }
        Update: {
          criado_em?: string
          de_colaborador?: string
          fim?: string
          id?: string
          inicio?: string
          papeis?: string[]
          para_colaborador?: string
          revogada_em?: string | null
        }
        Relationships: []
      }
      acesso_papeis: {
        Row: {
          ativo: boolean
          atualizado_em: string
          colaborador_id: string
          desde: string | null
          id: string
          origem_evento_id: string | null
          papel: string
          sistema: string
          valido_ate: string | null
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          atualizado_em?: string
          colaborador_id: string
          desde?: string | null
          id?: string
          origem_evento_id?: string | null
          papel: string
          sistema: string
          valido_ate?: string | null
        }
        Update: {
          ativo?: boolean
          atualizado_em?: string
          colaborador_id?: string
          desde?: string | null
          id?: string
          origem_evento_id?: string | null
          papel?: string
          sistema?: string
          valido_ate?: string | null
        }
        Relationships: []
      }
      acesso_usuario: {
        Row: {
          ativo: boolean
          atualizado_em: string
          auth_user_id: string | null
          cargo_id: string | null
          chefe_id: string | null
          colaborador_id: string
          departamento_id: string | null
          dp_atualizado_em: string | null
          dp_colaborador_id: string | null
          email: string
          situacao: string | null
          time_id: string | null
          user_id: string | null
          valido_ate: string | null
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          atualizado_em?: string
          auth_user_id?: string | null
          cargo_id?: string | null
          chefe_id?: string | null
          colaborador_id: string
          departamento_id?: string | null
          dp_atualizado_em?: string | null
          dp_colaborador_id?: string | null
          email: string
          situacao?: string | null
          time_id?: string | null
          user_id?: string | null
          valido_ate?: string | null
        }
        Update: {
          ativo?: boolean
          atualizado_em?: string
          auth_user_id?: string | null
          cargo_id?: string | null
          chefe_id?: string | null
          colaborador_id?: string
          departamento_id?: string | null
          dp_atualizado_em?: string | null
          dp_colaborador_id?: string | null
          email?: string
          situacao?: string | null
          time_id?: string | null
          user_id?: string | null
          valido_ate?: string | null
        }
        Relationships: []
      }
      acessos_suspeitos: {
        Row: {
          baseline: number | null
          created_at: string
          details: Json | null
          detalhes: NonNullable<Json>
          empresa_id: string | null
          event_type: string | null
          id: string
          ip_address: unknown
          janela_fim: string
          janela_inicio: string
          ocorrencias: number
          revisado_em: string | null
          revisado_por: string | null
          severidade: string
          table_name: string | null
          tipo: string
          user_agent: string | null
          user_email: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          baseline?: number | null
          created_at?: string
          details?: Json | null
          detalhes?: NonNullable<Json>
          empresa_id?: string | null
          event_type?: string | null
          id?: string
          ip_address?: unknown
          janela_fim: string
          janela_inicio: string
          ocorrencias?: number
          revisado_em?: string | null
          revisado_por?: string | null
          severidade: string
          table_name?: string | null
          tipo: string
          user_agent?: string | null
          user_email?: string | null
          user_id?: string | null
        }
        Update: {
          baseline?: number | null
          created_at?: string
          details?: Json | null
          detalhes?: NonNullable<Json>
          empresa_id?: string | null
          event_type?: string | null
          id?: string
          ip_address?: unknown
          janela_fim?: string
          janela_inicio?: string
          ocorrencias?: number
          revisado_em?: string | null
          revisado_por?: string | null
          severidade?: string
          table_name?: string | null
          tipo?: string
          user_agent?: string | null
          user_email?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      acoes_recomendadas: {
        Row: {
          created_at: string | null
          descricao: string | null
          empresa_id: string | null
          expires_at: string | null
          fonte: string | null
          gerado_em: string | null
          id: string
          impacto_estimado: number | null
          impacto_tipo: string | null
          link_resolucao: string | null
          ordem: number | null
          prioridade: string | null
          score: number | null
          status: string | null
          titulo: string
          urgencia: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          descricao?: string | null
          empresa_id?: string | null
          expires_at?: string | null
          fonte?: string | null
          gerado_em?: string | null
          id?: string
          impacto_estimado?: number | null
          impacto_tipo?: string | null
          link_resolucao?: string | null
          ordem?: number | null
          prioridade?: string | null
          score?: number | null
          status?: string | null
          titulo: string
          urgencia?: string | null
        }
        Update: {
          created_at?: string | null
          descricao?: string | null
          empresa_id?: string | null
          expires_at?: string | null
          fonte?: string | null
          gerado_em?: string | null
          id?: string
          impacto_estimado?: number | null
          impacto_tipo?: string | null
          link_resolucao?: string | null
          ordem?: number | null
          prioridade?: string | null
          score?: number | null
          status?: string | null
          titulo?: string
          urgencia?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "acoes_recomendadas_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "acoes_recomendadas_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_fluxo_caixa"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "acoes_recomendadas_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_saldos_contas"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "acoes_recomendadas_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_tributario_dashboard"
            referencedColumns: ["empresa_id"]
          },
        ]
      }
      acordos_parcelamento: {
        Row: {
          cliente_email: string | null
          cliente_id: string | null
          cliente_nome: string | null
          cliente_telefone: string | null
          conta_receber_id: string | null
          contas_receber_ids: string[] | null
          created_at: string
          created_by: string | null
          data_primeiro_vencimento: string | null
          desconto_aplicado: number | null
          dia_vencimento: number | null
          empresa_id: string | null
          id: string
          juros_aplicado: number | null
          numero_acordo: string | null
          numero_parcelas: number | null
          observacoes: string | null
          status: string | null
          total_parcelas: number
          updated_at: string | null
          user_id: string
          valor_original: number | null
          valor_parcela: number | null
          valor_total: number
          valor_total_acordo: number | null
        }
        ComputedFields: never
        Insert: {
          cliente_email?: string | null
          cliente_id?: string | null
          cliente_nome?: string | null
          cliente_telefone?: string | null
          conta_receber_id?: string | null
          contas_receber_ids?: string[] | null
          created_at?: string
          created_by?: string | null
          data_primeiro_vencimento?: string | null
          desconto_aplicado?: number | null
          dia_vencimento?: number | null
          empresa_id?: string | null
          id?: string
          juros_aplicado?: number | null
          numero_acordo?: string | null
          numero_parcelas?: number | null
          observacoes?: string | null
          status?: string | null
          total_parcelas?: number
          updated_at?: string | null
          user_id?: string
          valor_original?: number | null
          valor_parcela?: number | null
          valor_total?: number
          valor_total_acordo?: number | null
        }
        Update: {
          cliente_email?: string | null
          cliente_id?: string | null
          cliente_nome?: string | null
          cliente_telefone?: string | null
          conta_receber_id?: string | null
          contas_receber_ids?: string[] | null
          created_at?: string
          created_by?: string | null
          data_primeiro_vencimento?: string | null
          desconto_aplicado?: number | null
          dia_vencimento?: number | null
          empresa_id?: string | null
          id?: string
          juros_aplicado?: number | null
          numero_acordo?: string | null
          numero_parcelas?: number | null
          observacoes?: string | null
          status?: string | null
          total_parcelas?: number
          updated_at?: string | null
          user_id?: string
          valor_original?: number | null
          valor_parcela?: number | null
          valor_total?: number
          valor_total_acordo?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "acordos_parcelamento_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: false
            referencedRelation: "clientes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "acordos_parcelamento_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "acordos_parcelamento_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_fluxo_caixa"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "acordos_parcelamento_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_saldos_contas"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "acordos_parcelamento_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_tributario_dashboard"
            referencedColumns: ["empresa_id"]
          },
        ]
      }
      alert_configurations: {
        Row: {
          alert_type: Database["public"]["Enums"]["alert_type"]
          bitrix24_user_ids: number[] | null
          channel: string
          conditions: Json | null
          config: Json | null
          created_at: string
          created_by: string | null
          email_addresses: string[] | null
          empresa_id: string | null
          id: string
          is_enabled: boolean | null
          message_template: string | null
          min_interval_seconds: number | null
          n8n_webhook_url: string | null
          name: string | null
          notify_bitrix24_task: boolean | null
          notify_email: boolean | null
          notify_n8n_webhook: boolean | null
          notify_slack: boolean | null
          notify_sms: boolean | null
          notify_whatsapp: boolean | null
          recipients: string[] | null
          slack_channels: string[] | null
          sms_numbers: string[] | null
          updated_at: string
          whatsapp_numbers: string[] | null
        }
        ComputedFields: never
        Insert: {
          alert_type: Database["public"]["Enums"]["alert_type"]
          bitrix24_user_ids?: number[] | null
          channel: string
          conditions?: Json | null
          config?: Json | null
          created_at?: string
          created_by?: string | null
          email_addresses?: string[] | null
          empresa_id?: string | null
          id?: string
          is_enabled?: boolean | null
          message_template?: string | null
          min_interval_seconds?: number | null
          n8n_webhook_url?: string | null
          name?: string | null
          notify_bitrix24_task?: boolean | null
          notify_email?: boolean | null
          notify_n8n_webhook?: boolean | null
          notify_slack?: boolean | null
          notify_sms?: boolean | null
          notify_whatsapp?: boolean | null
          recipients?: string[] | null
          slack_channels?: string[] | null
          sms_numbers?: string[] | null
          updated_at?: string
          whatsapp_numbers?: string[] | null
        }
        Update: {
          alert_type?: Database["public"]["Enums"]["alert_type"]
          bitrix24_user_ids?: number[] | null
          channel?: string
          conditions?: Json | null
          config?: Json | null
          created_at?: string
          created_by?: string | null
          email_addresses?: string[] | null
          empresa_id?: string | null
          id?: string
          is_enabled?: boolean | null
          message_template?: string | null
          min_interval_seconds?: number | null
          n8n_webhook_url?: string | null
          name?: string | null
          notify_bitrix24_task?: boolean | null
          notify_email?: boolean | null
          notify_n8n_webhook?: boolean | null
          notify_slack?: boolean | null
          notify_sms?: boolean | null
          notify_whatsapp?: boolean | null
          recipients?: string[] | null
          slack_channels?: string[] | null
          sms_numbers?: string[] | null
          updated_at?: string
          whatsapp_numbers?: string[] | null
        }
        Relationships: [
          {
            foreignKeyName: "alert_configurations_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "alert_configurations_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_fluxo_caixa"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "alert_configurations_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_saldos_contas"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "alert_configurations_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_tributario_dashboard"
            referencedColumns: ["empresa_id"]
          },
        ]
      }
      alertas: {
        Row: {
          acao_url: string | null
          created_at: string
          empresa_id: string | null
          entidade_id: string | null
          entidade_tipo: string | null
          id: string
          lido: boolean | null
          mensagem: string | null
          metadata: Json | null
          prioridade: string | null
          status: string | null
          tipo: string
          titulo: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          acao_url?: string | null
          created_at?: string
          empresa_id?: string | null
          entidade_id?: string | null
          entidade_tipo?: string | null
          id?: string
          lido?: boolean | null
          mensagem?: string | null
          metadata?: Json | null
          prioridade?: string | null
          status?: string | null
          tipo: string
          titulo: string
          user_id?: string
        }
        Update: {
          acao_url?: string | null
          created_at?: string
          empresa_id?: string | null
          entidade_id?: string | null
          entidade_tipo?: string | null
          id?: string
          lido?: boolean | null
          mensagem?: string | null
          metadata?: Json | null
          prioridade?: string | null
          status?: string | null
          tipo?: string
          titulo?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "alertas_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "alertas_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_fluxo_caixa"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "alertas_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_saldos_contas"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "alertas_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_tributario_dashboard"
            referencedColumns: ["empresa_id"]
          },
        ]
      }
      alertas_preditivos: {
        Row: {
          created_at: string | null
          data_prevista: string | null
          descricao: string | null
          empresa_id: string | null
          id: string
          metadata: Json | null
          probabilidade: number | null
          status: string | null
          tipo: string
          titulo: string
          updated_at: string | null
          valor_estimado: number | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          data_prevista?: string | null
          descricao?: string | null
          empresa_id?: string | null
          id?: string
          metadata?: Json | null
          probabilidade?: number | null
          status?: string | null
          tipo: string
          titulo: string
          updated_at?: string | null
          valor_estimado?: number | null
        }
        Update: {
          created_at?: string | null
          data_prevista?: string | null
          descricao?: string | null
          empresa_id?: string | null
          id?: string
          metadata?: Json | null
          probabilidade?: number | null
          status?: string | null
          tipo?: string
          titulo?: string
          updated_at?: string | null
          valor_estimado?: number | null
        }
        Relationships: []
      }
      alertas_tributarios: {
        Row: {
          acao_label: string | null
          acao_url: string | null
          competencia: string | null
          created_at: string | null
          data_lembrete: string | null
          data_vencimento: string | null
          descricao: string | null
          empresa_id: string | null
          entidade_id: string | null
          entidade_tipo: string | null
          id: string
          lido: boolean | null
          mensagem: string | null
          prioridade: string | null
          resolvido: boolean | null
          resolvido_em: string | null
          resolvido_por: string | null
          status: string | null
          tipo: string | null
          titulo: string
          user_id: string | null
          valor: number | null
        }
        ComputedFields: never
        Insert: {
          acao_label?: string | null
          acao_url?: string | null
          competencia?: string | null
          created_at?: string | null
          data_lembrete?: string | null
          data_vencimento?: string | null
          descricao?: string | null
          empresa_id?: string | null
          entidade_id?: string | null
          entidade_tipo?: string | null
          id?: string
          lido?: boolean | null
          mensagem?: string | null
          prioridade?: string | null
          resolvido?: boolean | null
          resolvido_em?: string | null
          resolvido_por?: string | null
          status?: string | null
          tipo?: string | null
          titulo: string
          user_id?: string | null
          valor?: number | null
        }
        Update: {
          acao_label?: string | null
          acao_url?: string | null
          competencia?: string | null
          created_at?: string | null
          data_lembrete?: string | null
          data_vencimento?: string | null
          descricao?: string | null
          empresa_id?: string | null
          entidade_id?: string | null
          entidade_tipo?: string | null
          id?: string
          lido?: boolean | null
          mensagem?: string | null
          prioridade?: string | null
          resolvido?: boolean | null
          resolvido_em?: string | null
          resolvido_por?: string | null
          status?: string | null
          tipo?: string | null
          titulo?: string
          user_id?: string | null
          valor?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "alertas_tributarios_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "alertas_tributarios_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_fluxo_caixa"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "alertas_tributarios_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_saldos_contas"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "alertas_tributarios_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_tributario_dashboard"
            referencedColumns: ["empresa_id"]
          },
        ]
      }
      alerts: {
        Row: {
          created_at: string
          driver_id: string | null
          empresa_id: string | null
          id: string
          is_dismissed: boolean | null
          is_read: boolean | null
          message: string
          metadata: Json | null
          order_id: string | null
          severity: Database["public"]["Enums"]["alert_severity"]
          title: string
          type: Database["public"]["Enums"]["alert_type"]
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          driver_id?: string | null
          empresa_id?: string | null
          id?: string
          is_dismissed?: boolean | null
          is_read?: boolean | null
          message: string
          metadata?: Json | null
          order_id?: string | null
          severity?: Database["public"]["Enums"]["alert_severity"]
          title: string
          type: Database["public"]["Enums"]["alert_type"]
        }
        Update: {
          created_at?: string
          driver_id?: string | null
          empresa_id?: string | null
          id?: string
          is_dismissed?: boolean | null
          is_read?: boolean | null
          message?: string
          metadata?: Json | null
          order_id?: string | null
          severity?: Database["public"]["Enums"]["alert_severity"]
          title?: string
          type?: Database["public"]["Enums"]["alert_type"]
        }
        Relationships: [
          {
            foreignKeyName: "alerts_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "alerts_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_fluxo_caixa"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "alerts_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_saldos_contas"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "alerts_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_tributario_dashboard"
            referencedColumns: ["empresa_id"]
          },
        ]
      }
      alerts_sent: {
        Row: {
          alert_id: string
          channel: string
          created_at: string
          delivered_at: string | null
          error_message: string | null
          id: string
          metadata: Json | null
          recipient: string
          retry_count: number | null
          sent_at: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          alert_id: string
          channel: string
          created_at?: string
          delivered_at?: string | null
          error_message?: string | null
          id?: string
          metadata?: Json | null
          recipient: string
          retry_count?: number | null
          sent_at?: string | null
          status?: string
        }
        Update: {
          alert_id?: string
          channel?: string
          created_at?: string
          delivered_at?: string | null
          error_message?: string | null
          id?: string
          metadata?: Json | null
          recipient?: string
          retry_count?: number | null
          sent_at?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "alerts_sent_alert_id_fkey"
            columns: ["alert_id"]
            isOneToOne: false
            referencedRelation: "alerts"
            referencedColumns: ["id"]
          },
        ]
      }
      aliquotas_interestaduais: {
        Row: {
          aliquota: number
          aliquota_importado: number
          created_at: string
          id: string
          uf_destino: Database["public"]["Enums"]["uf_brasil"]
          uf_origem: Database["public"]["Enums"]["uf_brasil"]
          updated_at: string
          vigente_ate: string | null
          vigente_de: string
        }
        ComputedFields: never
        Insert: {
          aliquota: number
          aliquota_importado?: number
          created_at?: string
          id?: string
          uf_destino: Database["public"]["Enums"]["uf_brasil"]
          uf_origem: Database["public"]["Enums"]["uf_brasil"]
          updated_at?: string
          vigente_ate?: string | null
          vigente_de?: string
        }
        Update: {
          aliquota?: number
          aliquota_importado?: number
          created_at?: string
          id?: string
          uf_destino?: Database["public"]["Enums"]["uf_brasil"]
          uf_origem?: Database["public"]["Enums"]["uf_brasil"]
          updated_at?: string
          vigente_ate?: string | null
          vigente_de?: string
        }
        Relationships: []
      }
      aliquotas_internas_uf: {
        Row: {
          aliquota: number
          aliquota_fcp: number
          base_legal: string | null
          categoria_produto: string
          created_at: string
          id: string
          uf: Database["public"]["Enums"]["uf_brasil"]
          updated_at: string
          vigente_ate: string | null
          vigente_de: string
        }
        ComputedFields: never
        Insert: {
          aliquota: number
          aliquota_fcp?: number
          base_legal?: string | null
          categoria_produto?: string
          created_at?: string
          id?: string
          uf: Database["public"]["Enums"]["uf_brasil"]
          updated_at?: string
          vigente_ate?: string | null
          vigente_de?: string
        }
        Update: {
          aliquota?: number
          aliquota_fcp?: number
          base_legal?: string | null
          categoria_produto?: string
          created_at?: string
          id?: string
          uf?: Database["public"]["Enums"]["uf_brasil"]
          updated_at?: string
          vigente_ate?: string | null
          vigente_de?: string
        }
        Relationships: []
      }
      aliquotas_iss_municipal: {
        Row: {
          aliquota: number
          base_legal: string | null
          codigo_ibge: number
          created_at: string
          id: string
          item_lista_id: string | null
          municipio: string
          uf: Database["public"]["Enums"]["uf_brasil"]
          updated_at: string
          vigente_ate: string | null
          vigente_de: string
        }
        ComputedFields: never
        Insert: {
          aliquota: number
          base_legal?: string | null
          codigo_ibge: number
          created_at?: string
          id?: string
          item_lista_id?: string | null
          municipio: string
          uf: Database["public"]["Enums"]["uf_brasil"]
          updated_at?: string
          vigente_ate?: string | null
          vigente_de?: string
        }
        Update: {
          aliquota?: number
          base_legal?: string | null
          codigo_ibge?: number
          created_at?: string
          id?: string
          item_lista_id?: string | null
          municipio?: string
          uf?: Database["public"]["Enums"]["uf_brasil"]
          updated_at?: string
          vigente_ate?: string | null
          vigente_de?: string
        }
        Relationships: [
          {
            foreignKeyName: "aliquotas_iss_municipal_item_lista_id_fkey"
            columns: ["item_lista_id"]
            isOneToOne: false
            referencedRelation: "itens_lista_iss"
            referencedColumns: ["id"]
          },
        ]
      }
      allowed_countries: {
        Row: {
          ativo: boolean | null
          country_code: string
          country_name: string | null
          created_at: string | null
          enabled: boolean | null
          id: string
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean | null
          country_code: string
          country_name?: string | null
          created_at?: string | null
          enabled?: boolean | null
          id?: string
        }
        Update: {
          ativo?: boolean | null
          country_code?: string
          country_name?: string | null
          created_at?: string | null
          enabled?: boolean | null
          id?: string
        }
        Relationships: []
      }
      allowed_ips: {
        Row: {
          ativo: boolean
          created_at: string
          created_by: string | null
          descricao: string | null
          id: string
          ip_address: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          created_at?: string
          created_by?: string | null
          descricao?: string | null
          id?: string
          ip_address: string
          user_id?: string | null
        }
        Update: {
          ativo?: boolean
          created_at?: string
          created_by?: string | null
          descricao?: string | null
          id?: string
          ip_address?: string
          user_id?: string | null
        }
        Relationships: []
      }
      analises_credito: {
        Row: {
          alertas: NonNullable<Json>
          aprovacao_comercial: Json | null
          callback_em: string | null
          callback_erro: string | null
          callback_status: string
          cliente_email: string | null
          cliente_empresa: string | null
          cliente_id: string | null
          cliente_nome: string | null
          cliente_novo: boolean
          cliente_telefone: string | null
          cnpj: string | null
          correlation_key: string | null
          created_at: string
          dados_cnpja: Json | null
          dados_consulta_financeira: Json | null
          dados_escavador: Json | null
          decidido_em: string | null
          decidido_por: string | null
          empresa_id: string | null
          id: string
          limite_aplicado_em: string | null
          limite_aprovado: number | null
          margem_abaixo_de_2x: boolean | null
          margem_multiplo_custo: number | null
          modo_fiscal: string | null
          modo_fiscal_alinhado: boolean
          modo_fiscal_callback_erro: string | null
          modo_fiscal_callback_status: string
          modo_fiscal_sugerido: string | null
          modo_fiscal_versao: number
          motivo_recusa: string | null
          origem: string
          parcelas_max: number | null
          parecer: string | null
          pedido_numero: string | null
          referencia_externa: string
          sinal_percentual: number | null
          solicitado_em: string | null
          status: string
          updated_at: string
          valor_pedido: number | null
          vendedor_email: string | null
        }
        ComputedFields: never
        Insert: {
          alertas?: NonNullable<Json>
          aprovacao_comercial?: Json | null
          callback_em?: string | null
          callback_erro?: string | null
          callback_status?: string
          cliente_email?: string | null
          cliente_empresa?: string | null
          cliente_id?: string | null
          cliente_nome?: string | null
          cliente_novo?: boolean
          cliente_telefone?: string | null
          cnpj?: string | null
          correlation_key?: string | null
          created_at?: string
          dados_cnpja?: Json | null
          dados_consulta_financeira?: Json | null
          dados_escavador?: Json | null
          decidido_em?: string | null
          decidido_por?: string | null
          empresa_id?: string | null
          id?: string
          limite_aplicado_em?: string | null
          limite_aprovado?: number | null
          margem_abaixo_de_2x?: boolean | null
          margem_multiplo_custo?: number | null
          modo_fiscal?: string | null
          modo_fiscal_alinhado?: boolean
          modo_fiscal_callback_erro?: string | null
          modo_fiscal_callback_status?: string
          modo_fiscal_sugerido?: string | null
          modo_fiscal_versao?: number
          motivo_recusa?: string | null
          origem?: string
          parcelas_max?: number | null
          parecer?: string | null
          pedido_numero?: string | null
          referencia_externa: string
          sinal_percentual?: number | null
          solicitado_em?: string | null
          status?: string
          updated_at?: string
          valor_pedido?: number | null
          vendedor_email?: string | null
        }
        Update: {
          alertas?: NonNullable<Json>
          aprovacao_comercial?: Json | null
          callback_em?: string | null
          callback_erro?: string | null
          callback_status?: string
          cliente_email?: string | null
          cliente_empresa?: string | null
          cliente_id?: string | null
          cliente_nome?: string | null
          cliente_novo?: boolean
          cliente_telefone?: string | null
          cnpj?: string | null
          correlation_key?: string | null
          created_at?: string
          dados_cnpja?: Json | null
          dados_consulta_financeira?: Json | null
          dados_escavador?: Json | null
          decidido_em?: string | null
          decidido_por?: string | null
          empresa_id?: string | null
          id?: string
          limite_aplicado_em?: string | null
          limite_aprovado?: number | null
          margem_abaixo_de_2x?: boolean | null
          margem_multiplo_custo?: number | null
          modo_fiscal?: string | null
          modo_fiscal_alinhado?: boolean
          modo_fiscal_callback_erro?: string | null
          modo_fiscal_callback_status?: string
          modo_fiscal_sugerido?: string | null
          modo_fiscal_versao?: number
          motivo_recusa?: string | null
          origem?: string
          parcelas_max?: number | null
          parecer?: string | null
          pedido_numero?: string | null
          referencia_externa?: string
          sinal_percentual?: number | null
          solicitado_em?: string | null
          status?: string
          updated_at?: string
          valor_pedido?: number | null
          vendedor_email?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "analises_credito_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: false
            referencedRelation: "clientes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "analises_credito_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "analises_credito_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_fluxo_caixa"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "analises_credito_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_saldos_contas"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "analises_credito_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_tributario_dashboard"
            referencedColumns: ["empresa_id"]
          },
        ]
      }
      analises_credito_historico: {
        Row: {
          acao: string
          analise_id: string
          criado_em: string
          id: string
          modo_fiscal: string | null
          modo_fiscal_anterior: string | null
          motivo: string | null
          motivo_recusa: string | null
          sinal_percentual: number | null
          usuario_id: string | null
        }
        ComputedFields: never
        Insert: {
          acao: string
          analise_id: string
          criado_em?: string
          id?: string
          modo_fiscal?: string | null
          modo_fiscal_anterior?: string | null
          motivo?: string | null
          motivo_recusa?: string | null
          sinal_percentual?: number | null
          usuario_id?: string | null
        }
        Update: {
          acao?: string
          analise_id?: string
          criado_em?: string
          id?: string
          modo_fiscal?: string | null
          modo_fiscal_anterior?: string | null
          motivo?: string | null
          motivo_recusa?: string | null
          sinal_percentual?: number | null
          usuario_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "analises_credito_historico_analise_id_fkey"
            columns: ["analise_id"]
            isOneToOne: false
            referencedRelation: "analises_credito"
            referencedColumns: ["id"]
          },
        ]
      }
      anexos_financeiros: {
        Row: {
          created_at: string
          empresa_id: string | null
          entidade_id: string
          entidade_tipo: string
          finalidade: string
          id: string
          mime_type: string | null
          nome_arquivo: string
          storage_path: string | null
          tamanho_bytes: number | null
          url: string
          url_publica: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          empresa_id?: string | null
          entidade_id: string
          entidade_tipo: string
          finalidade?: string
          id?: string
          mime_type?: string | null
          nome_arquivo: string
          storage_path?: string | null
          tamanho_bytes?: number | null
          url: string
          url_publica?: string | null
          user_id?: string
        }
        Update: {
          created_at?: string
          empresa_id?: string | null
          entidade_id?: string
          entidade_tipo?: string
          finalidade?: string
          id?: string
          mime_type?: string | null
          nome_arquivo?: string
          storage_path?: string | null
          tamanho_bytes?: number | null
          url?: string
          url_publica?: string | null
          user_id?: string
        }
        Relationships: []
      }
      anomalia_detection_runs: {
        Row: {
          created_at: string | null
          current_step: string | null
          error_message: string | null
          finished_at: string | null
          id: string
          inseridas: number | null
          started_at: string | null
          status: string | null
          step_index: number
          trigger_source: string | null
          triggered_by: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          current_step?: string | null
          error_message?: string | null
          finished_at?: string | null
          id?: string
          inseridas?: number | null
          started_at?: string | null
          status?: string | null
          step_index?: number
          trigger_source?: string | null
          triggered_by?: string | null
        }
        Update: {
          created_at?: string | null
          current_step?: string | null
          error_message?: string | null
          finished_at?: string | null
          id?: string
          inseridas?: number | null
          started_at?: string | null
          status?: string | null
          step_index?: number
          trigger_source?: string | null
          triggered_by?: string | null
        }
        Relationships: []
      }
      anomalia_toast_eventos: {
        Row: {
          acoes_disponiveis: string[] | null
          anomalia_id: string | null
          centro_custo_id: string | null
          centro_custo_nome: string | null
          descricao: string | null
          dispatched_at: string | null
          duracao_segundos: number | null
          id: string
          severidade: string | null
          tipo_anomalia: string | null
          titulo: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          acoes_disponiveis?: string[] | null
          anomalia_id?: string | null
          centro_custo_id?: string | null
          centro_custo_nome?: string | null
          descricao?: string | null
          dispatched_at?: string | null
          duracao_segundos?: number | null
          id?: string
          severidade?: string | null
          tipo_anomalia?: string | null
          titulo?: string | null
          user_id?: string | null
        }
        Update: {
          acoes_disponiveis?: string[] | null
          anomalia_id?: string | null
          centro_custo_id?: string | null
          centro_custo_nome?: string | null
          descricao?: string | null
          dispatched_at?: string | null
          duracao_segundos?: number | null
          id?: string
          severidade?: string | null
          tipo_anomalia?: string | null
          titulo?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "anomalia_toast_eventos_anomalia_id_fkey"
            columns: ["anomalia_id"]
            isOneToOne: false
            referencedRelation: "anomalias_detectadas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "anomalia_toast_eventos_centro_custo_id_fkey"
            columns: ["centro_custo_id"]
            isOneToOne: false
            referencedRelation: "centros_custo"
            referencedColumns: ["id"]
          },
        ]
      }
      anomalias_detectadas: {
        Row: {
          bitrix_task_id: string | null
          centro_custo_id: string | null
          centro_custo_nome: string | null
          created_at: string | null
          dados: Json | null
          descricao: string | null
          detectada_em: string | null
          empresa_id: string | null
          entidade_id: string | null
          entidade_tipo: string | null
          id: string
          metadata: Json | null
          observacoes: string | null
          prioridade: string | null
          resolucao: string | null
          resolvida_em: string | null
          resolvida_por: string | null
          revisado_em: string | null
          revisado_por: string | null
          score_confianca: number | null
          severidade: string | null
          status: string | null
          tipo: string
          tipo_anomalia: string | null
          titulo: string | null
          updated_at: string | null
          user_id: string | null
          valor_envolvido: number | null
        }
        ComputedFields: never
        Insert: {
          bitrix_task_id?: string | null
          centro_custo_id?: string | null
          centro_custo_nome?: string | null
          created_at?: string | null
          dados?: Json | null
          descricao?: string | null
          detectada_em?: string | null
          empresa_id?: string | null
          entidade_id?: string | null
          entidade_tipo?: string | null
          id?: string
          metadata?: Json | null
          observacoes?: string | null
          prioridade?: string | null
          resolucao?: string | null
          resolvida_em?: string | null
          resolvida_por?: string | null
          revisado_em?: string | null
          revisado_por?: string | null
          score_confianca?: number | null
          severidade?: string | null
          status?: string | null
          tipo: string
          tipo_anomalia?: string | null
          titulo?: string | null
          updated_at?: string | null
          user_id?: string | null
          valor_envolvido?: number | null
        }
        Update: {
          bitrix_task_id?: string | null
          centro_custo_id?: string | null
          centro_custo_nome?: string | null
          created_at?: string | null
          dados?: Json | null
          descricao?: string | null
          detectada_em?: string | null
          empresa_id?: string | null
          entidade_id?: string | null
          entidade_tipo?: string | null
          id?: string
          metadata?: Json | null
          observacoes?: string | null
          prioridade?: string | null
          resolucao?: string | null
          resolvida_em?: string | null
          resolvida_por?: string | null
          revisado_em?: string | null
          revisado_por?: string | null
          score_confianca?: number | null
          severidade?: string | null
          status?: string | null
          tipo?: string
          tipo_anomalia?: string | null
          titulo?: string | null
          updated_at?: string | null
          user_id?: string | null
          valor_envolvido?: number | null
        }
        Relationships: []
      }
      api_keys: {
        Row: {
          ativo: boolean
          chave: string
          created_at: string | null
          created_by: string | null
          empresa_id: string | null
          expira_em: string | null
          expires_at: string | null
          id: string
          key_hash: string | null
          key_prefix: string | null
          last_used_at: string | null
          name: string
          nome: string
          revoked_at: string | null
          scopes: string[] | null
          ultimo_uso: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          chave: string
          created_at?: string | null
          created_by?: string | null
          empresa_id?: string | null
          expira_em?: string | null
          expires_at?: string | null
          id?: string
          key_hash?: string | null
          key_prefix?: string | null
          last_used_at?: string | null
          name: string
          nome: string
          revoked_at?: string | null
          scopes?: string[] | null
          ultimo_uso?: string | null
          updated_at?: string
        }
        Update: {
          ativo?: boolean
          chave?: string
          created_at?: string | null
          created_by?: string | null
          empresa_id?: string | null
          expira_em?: string | null
          expires_at?: string | null
          id?: string
          key_hash?: string | null
          key_prefix?: string | null
          last_used_at?: string | null
          name?: string
          nome?: string
          revoked_at?: string | null
          scopes?: string[] | null
          ultimo_uso?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "api_keys_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "api_keys_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_fluxo_caixa"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "api_keys_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_saldos_contas"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "api_keys_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_tributario_dashboard"
            referencedColumns: ["empresa_id"]
          },
        ]
      }
      aprovacao_assinaturas: {
        Row: {
          assinado_em: string
          como: string | null
          fornecedor_assinado: string | null
          id: string
          solicitacao_id: string
          titular_ausente: Json | null
          user_id: string
          valor_assinado: number | null
        }
        ComputedFields: never
        Insert: {
          assinado_em?: string
          como?: string | null
          fornecedor_assinado?: string | null
          id?: string
          solicitacao_id: string
          titular_ausente?: Json | null
          user_id: string
          valor_assinado?: number | null
        }
        Update: {
          assinado_em?: string
          como?: string | null
          fornecedor_assinado?: string | null
          id?: string
          solicitacao_id?: string
          titular_ausente?: Json | null
          user_id?: string
          valor_assinado?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "aprovacao_assinaturas_solicitacao_id_fkey"
            columns: ["solicitacao_id"]
            isOneToOne: false
            referencedRelation: "solicitacoes_aprovacao"
            referencedColumns: ["id"]
          },
        ]
      }
      aprovacao_comentarios: {
        Row: {
          comentario: string | null
          created_at: string | null
          id: string
          solicitacao_id: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          comentario?: string | null
          created_at?: string | null
          id?: string
          solicitacao_id?: string | null
          user_id?: string | null
        }
        Update: {
          comentario?: string | null
          created_at?: string | null
          id?: string
          solicitacao_id?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      apuracoes_irpj_csll: {
        Row: {
          adicional_irpj: number | null
          adicoes_permanentes: number | null
          adicoes_temporarias: number | null
          ano: number | null
          base_calculo_csll: number | null
          base_calculo_irpj: number | null
          compensacao_prejuizo: number | null
          compensacao_prejuizos: number | null
          created_at: string | null
          created_by: string | null
          csll_a_pagar: number
          csll_aliquota: number | null
          csll_base: number
          csll_total: number
          csll_valor: number | null
          csrf_retido: number | null
          data_transmissao: string | null
          empresa_id: string
          estimativas_pagas: number | null
          exclusoes_permanentes: number | null
          exclusoes_temporarias: number | null
          id: string
          irpj_a_pagar: number
          irpj_adicional: number
          irpj_adicional_base: number
          irpj_aliquota_adicional: number | null
          irpj_aliquota_normal: number | null
          irpj_incentivos_deducoes: number
          irpj_normal: number
          irpj_total: number
          irpj_valor: number | null
          irrf_retido: number | null
          lucro_antes_impostos: number | null
          lucro_contabil: number | null
          lucro_real: number | null
          lucro_real_antes_compensacao: number | null
          mes: number | null
          numero_recibo: string | null
          outros_incentivos: number | null
          pat_deducao: number | null
          periodo_fim: string
          periodo_inicio: string
          saldo_negativo_anterior: number | null
          saldo_negativo_csll: number
          saldo_negativo_irpj: number
          status: string | null
          tipo_apuracao: string | null
          total_adicoes: number | null
          total_exclusoes: number | null
          total_tributos: number
          trimestre: number | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          adicional_irpj?: number | null
          adicoes_permanentes?: number | null
          adicoes_temporarias?: number | null
          ano?: number | null
          base_calculo_csll?: number | null
          base_calculo_irpj?: number | null
          compensacao_prejuizo?: number | null
          compensacao_prejuizos?: number | null
          created_at?: string | null
          created_by?: string | null
          csll_a_pagar?: number
          csll_aliquota?: number | null
          csll_base?: number
          csll_total?: number
          csll_valor?: number | null
          csrf_retido?: number | null
          data_transmissao?: string | null
          empresa_id: string
          estimativas_pagas?: number | null
          exclusoes_permanentes?: number | null
          exclusoes_temporarias?: number | null
          id?: string
          irpj_a_pagar?: number
          irpj_adicional?: number
          irpj_adicional_base?: number
          irpj_aliquota_adicional?: number | null
          irpj_aliquota_normal?: number | null
          irpj_incentivos_deducoes?: number
          irpj_normal?: number
          irpj_total?: number
          irpj_valor?: number | null
          irrf_retido?: number | null
          lucro_antes_impostos?: number | null
          lucro_contabil?: number | null
          lucro_real?: number | null
          lucro_real_antes_compensacao?: number | null
          mes?: number | null
          numero_recibo?: string | null
          outros_incentivos?: number | null
          pat_deducao?: number | null
          periodo_fim: string
          periodo_inicio: string
          saldo_negativo_anterior?: number | null
          saldo_negativo_csll?: number
          saldo_negativo_irpj?: number
          status?: string | null
          tipo_apuracao?: string | null
          total_adicoes?: number | null
          total_exclusoes?: number | null
          total_tributos?: number
          trimestre?: number | null
          updated_at?: string
        }
        Update: {
          adicional_irpj?: number | null
          adicoes_permanentes?: number | null
          adicoes_temporarias?: number | null
          ano?: number | null
          base_calculo_csll?: number | null
          base_calculo_irpj?: number | null
          compensacao_prejuizo?: number | null
          compensacao_prejuizos?: number | null
          created_at?: string | null
          created_by?: string | null
          csll_a_pagar?: number
          csll_aliquota?: number | null
          csll_base?: number
          csll_total?: number
          csll_valor?: number | null
          csrf_retido?: number | null
          data_transmissao?: string | null
          empresa_id?: string
          estimativas_pagas?: number | null
          exclusoes_permanentes?: number | null
          exclusoes_temporarias?: number | null
          id?: string
          irpj_a_pagar?: number
          irpj_adicional?: number
          irpj_adicional_base?: number
          irpj_aliquota_adicional?: number | null
          irpj_aliquota_normal?: number | null
          irpj_incentivos_deducoes?: number
          irpj_normal?: number
          irpj_total?: number
          irpj_valor?: number | null
          irrf_retido?: number | null
          lucro_antes_impostos?: number | null
          lucro_contabil?: number | null
          lucro_real?: number | null
          lucro_real_antes_compensacao?: number | null
          mes?: number | null
          numero_recibo?: string | null
          outros_incentivos?: number | null
          pat_deducao?: number | null
          periodo_fim?: string
          periodo_inicio?: string
          saldo_negativo_anterior?: number | null
          saldo_negativo_csll?: number
          saldo_negativo_irpj?: number
          status?: string | null
          tipo_apuracao?: string | null
          total_adicoes?: number | null
          total_exclusoes?: number | null
          total_tributos?: number
          trimestre?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "apuracoes_irpj_csll_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "apuracoes_irpj_csll_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_fluxo_caixa"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "apuracoes_irpj_csll_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_saldos_contas"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "apuracoes_irpj_csll_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_tributario_dashboard"
            referencedColumns: ["empresa_id"]
          },
        ]
      }
      apuracoes_tributarias: {
        Row: {
          ano: number | null
          cbs_a_compensar: number | null
          cbs_a_pagar: number | null
          cbs_creditos: number | null
          cbs_debitos: number | null
          cbs_saldo_anterior: number | null
          cofins_residual: number | null
          competencia: string | null
          created_at: string | null
          created_by: string | null
          data_transmissao: string | null
          empresa_id: string | null
          ibs_a_compensar: number | null
          ibs_a_pagar: number | null
          ibs_creditos: number | null
          ibs_debitos: number | null
          ibs_saldo_anterior: number | null
          icms_a_pagar: number | null
          icms_creditos: number | null
          icms_debitos: number | null
          icms_residual: number | null
          id: string
          is_a_compensar: number | null
          is_a_pagar: number | null
          is_creditos: number | null
          is_debitos: number | null
          iss_a_pagar: number | null
          iss_creditos: number | null
          iss_debitos: number | null
          iss_residual: number | null
          mes: number | null
          pis_residual: number | null
          protocolo_transmissao: string | null
          status: string | null
          tipo_tributo: string | null
          total_geral: number | null
          total_tributos_novos: number | null
          total_tributos_residuais: number | null
          updated_at: string | null
          valor_total: number | null
        }
        ComputedFields: never
        Insert: {
          ano?: number | null
          cbs_a_compensar?: number | null
          cbs_a_pagar?: number | null
          cbs_creditos?: number | null
          cbs_debitos?: number | null
          cbs_saldo_anterior?: number | null
          cofins_residual?: number | null
          competencia?: string | null
          created_at?: string | null
          created_by?: string | null
          data_transmissao?: string | null
          empresa_id?: string | null
          ibs_a_compensar?: number | null
          ibs_a_pagar?: number | null
          ibs_creditos?: number | null
          ibs_debitos?: number | null
          ibs_saldo_anterior?: number | null
          icms_a_pagar?: number | null
          icms_creditos?: number | null
          icms_debitos?: number | null
          icms_residual?: number | null
          id?: string
          is_a_compensar?: number | null
          is_a_pagar?: number | null
          is_creditos?: number | null
          is_debitos?: number | null
          iss_a_pagar?: number | null
          iss_creditos?: number | null
          iss_debitos?: number | null
          iss_residual?: number | null
          mes?: number | null
          pis_residual?: number | null
          protocolo_transmissao?: string | null
          status?: string | null
          tipo_tributo?: string | null
          total_geral?: number | null
          total_tributos_novos?: number | null
          total_tributos_residuais?: number | null
          updated_at?: string | null
          valor_total?: number | null
        }
        Update: {
          ano?: number | null
          cbs_a_compensar?: number | null
          cbs_a_pagar?: number | null
          cbs_creditos?: number | null
          cbs_debitos?: number | null
          cbs_saldo_anterior?: number | null
          cofins_residual?: number | null
          competencia?: string | null
          created_at?: string | null
          created_by?: string | null
          data_transmissao?: string | null
          empresa_id?: string | null
          ibs_a_compensar?: number | null
          ibs_a_pagar?: number | null
          ibs_creditos?: number | null
          ibs_debitos?: number | null
          ibs_saldo_anterior?: number | null
          icms_a_pagar?: number | null
          icms_creditos?: number | null
          icms_debitos?: number | null
          icms_residual?: number | null
          id?: string
          is_a_compensar?: number | null
          is_a_pagar?: number | null
          is_creditos?: number | null
          is_debitos?: number | null
          iss_a_pagar?: number | null
          iss_creditos?: number | null
          iss_debitos?: number | null
          iss_residual?: number | null
          mes?: number | null
          pis_residual?: number | null
          protocolo_transmissao?: string | null
          status?: string | null
          tipo_tributo?: string | null
          total_geral?: number | null
          total_tributos_novos?: number | null
          total_tributos_residuais?: number | null
          updated_at?: string | null
          valor_total?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "apuracoes_tributarias_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "apuracoes_tributarias_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_fluxo_caixa"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "apuracoes_tributarias_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_saldos_contas"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "apuracoes_tributarias_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_tributario_dashboard"
            referencedColumns: ["empresa_id"]
          },
        ]
      }
      asaas_audit_trail: {
        Row: {
          action: string | null
          actor: string | null
          asaas_payment_id: string | null
          created_at: string
          details: Json | null
          id: string
          new_status: string | null
          previous_status: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          action?: string | null
          actor?: string | null
          asaas_payment_id?: string | null
          created_at?: string
          details?: Json | null
          id?: string
          new_status?: string | null
          previous_status?: string | null
          user_id?: string | null
        }
        Update: {
          action?: string | null
          actor?: string | null
          asaas_payment_id?: string | null
          created_at?: string
          details?: Json | null
          id?: string
          new_status?: string | null
          previous_status?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "asaas_audit_trail_asaas_payment_id_fkey"
            columns: ["asaas_payment_id"]
            isOneToOne: false
            referencedRelation: "asaas_payments"
            referencedColumns: ["id"]
          },
        ]
      }
      asaas_config: {
        Row: {
          ambiente: string | null
          api_key_encrypted: string | null
          ativo: boolean | null
          configuracoes: Json | null
          created_at: string
          empresa_id: string | null
          id: string
          updated_at: string
          webhook_secret: string | null
        }
        ComputedFields: never
        Insert: {
          ambiente?: string | null
          api_key_encrypted?: string | null
          ativo?: boolean | null
          configuracoes?: Json | null
          created_at?: string
          empresa_id?: string | null
          id?: string
          updated_at?: string
          webhook_secret?: string | null
        }
        Update: {
          ambiente?: string | null
          api_key_encrypted?: string | null
          ativo?: boolean | null
          configuracoes?: Json | null
          created_at?: string
          empresa_id?: string | null
          id?: string
          updated_at?: string
          webhook_secret?: string | null
        }
        Relationships: []
      }
      asaas_credit_risk_analysis: {
        Row: {
          cliente_id: string
          created_at: string
          faixa_risco: string
          id: string
          metadata: NonNullable<Json>
          recomendacao: string | null
          score_risco: number
        }
        ComputedFields: never
        Insert: {
          cliente_id: string
          created_at?: string
          faixa_risco: string
          id?: string
          metadata?: NonNullable<Json>
          recomendacao?: string | null
          score_risco: number
        }
        Update: {
          cliente_id?: string
          created_at?: string
          faixa_risco?: string
          id?: string
          metadata?: NonNullable<Json>
          recomendacao?: string | null
          score_risco?: number
        }
        Relationships: [
          {
            foreignKeyName: "asaas_credit_risk_analysis_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: false
            referencedRelation: "clientes"
            referencedColumns: ["id"]
          },
        ]
      }
      asaas_customers: {
        Row: {
          asaas_id: string | null
          cliente_id: string | null
          cpf_cnpj: string | null
          created_at: string
          email: string | null
          empresa_id: string
          endereco: Json | null
          id: string
          metadata: Json | null
          nome: string | null
          razao_social: string | null
          telefone: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          asaas_id?: string | null
          cliente_id?: string | null
          cpf_cnpj?: string | null
          created_at?: string
          email?: string | null
          empresa_id: string
          endereco?: Json | null
          id?: string
          metadata?: Json | null
          nome?: string | null
          razao_social?: string | null
          telefone?: string | null
          updated_at?: string
        }
        Update: {
          asaas_id?: string | null
          cliente_id?: string | null
          cpf_cnpj?: string | null
          created_at?: string
          email?: string | null
          empresa_id?: string
          endereco?: Json | null
          id?: string
          metadata?: Json | null
          nome?: string | null
          razao_social?: string | null
          telefone?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      asaas_payment_links: {
        Row: {
          asaas_link_id: string
          created_at: string
          created_by: string | null
          empresa_id: string
          id: string
          nome: string
          url: string | null
          valor: number | null
        }
        ComputedFields: never
        Insert: {
          asaas_link_id: string
          created_at?: string
          created_by?: string | null
          empresa_id: string
          id?: string
          nome: string
          url?: string | null
          valor?: number | null
        }
        Update: {
          asaas_link_id?: string
          created_at?: string
          created_by?: string | null
          empresa_id?: string
          id?: string
          nome?: string
          url?: string | null
          valor?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "asaas_payment_links_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "asaas_payment_links_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_fluxo_caixa"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "asaas_payment_links_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_saldos_contas"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "asaas_payment_links_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_tributario_dashboard"
            referencedColumns: ["empresa_id"]
          },
        ]
      }
      asaas_payments: {
        Row: {
          asaas_customer_id: string | null
          asaas_id: string | null
          bank_slip_url: string | null
          codigo_barras: string | null
          conta_receber_id: string | null
          created_at: string
          data_pagamento: string | null
          data_vencimento: string | null
          descricao: string | null
          empresa_id: string
          id: string
          invoice_url: string | null
          linha_digitavel: string | null
          link_boleto: string | null
          link_fatura: string | null
          metadata: Json | null
          nosso_numero: string | null
          pix_copia_cola: string | null
          pix_qrcode: string | null
          status: string | null
          tipo: string | null
          updated_at: string
          valor: number | null
          valor_liquido: number | null
        }
        ComputedFields: never
        Insert: {
          asaas_customer_id?: string | null
          asaas_id?: string | null
          bank_slip_url?: string | null
          codigo_barras?: string | null
          conta_receber_id?: string | null
          created_at?: string
          data_pagamento?: string | null
          data_vencimento?: string | null
          descricao?: string | null
          empresa_id: string
          id?: string
          invoice_url?: string | null
          linha_digitavel?: string | null
          link_boleto?: string | null
          link_fatura?: string | null
          metadata?: Json | null
          nosso_numero?: string | null
          pix_copia_cola?: string | null
          pix_qrcode?: string | null
          status?: string | null
          tipo?: string | null
          updated_at?: string
          valor?: number | null
          valor_liquido?: number | null
        }
        Update: {
          asaas_customer_id?: string | null
          asaas_id?: string | null
          bank_slip_url?: string | null
          codigo_barras?: string | null
          conta_receber_id?: string | null
          created_at?: string
          data_pagamento?: string | null
          data_vencimento?: string | null
          descricao?: string | null
          empresa_id?: string
          id?: string
          invoice_url?: string | null
          linha_digitavel?: string | null
          link_boleto?: string | null
          link_fatura?: string | null
          metadata?: Json | null
          nosso_numero?: string | null
          pix_copia_cola?: string | null
          pix_qrcode?: string | null
          status?: string | null
          tipo?: string | null
          updated_at?: string
          valor?: number | null
          valor_liquido?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "asaas_payments_asaas_customer_id_fkey"
            columns: ["asaas_customer_id"]
            isOneToOne: false
            referencedRelation: "asaas_customers"
            referencedColumns: ["id"]
          },
        ]
      }
      asaas_reconciliation_suggestions: {
        Row: {
          conta_receber_id: string | null
          contas_pagar_id: string | null
          contas_receber_id: string | null
          created_at: string
          data_vencimento: string | null
          descricao: string | null
          empresa_id: string | null
          id: string
          metadata: Json | null
          score: number | null
          status: string | null
          transaction_id: string | null
          updated_at: string
          valor: number | null
        }
        ComputedFields: never
        Insert: {
          conta_receber_id?: string | null
          contas_pagar_id?: string | null
          contas_receber_id?: string | null
          created_at?: string
          data_vencimento?: string | null
          descricao?: string | null
          empresa_id?: string | null
          id?: string
          metadata?: Json | null
          score?: number | null
          status?: string | null
          transaction_id?: string | null
          updated_at?: string
          valor?: number | null
        }
        Update: {
          conta_receber_id?: string | null
          contas_pagar_id?: string | null
          contas_receber_id?: string | null
          created_at?: string
          data_vencimento?: string | null
          descricao?: string | null
          empresa_id?: string | null
          id?: string
          metadata?: Json | null
          score?: number | null
          status?: string | null
          transaction_id?: string | null
          updated_at?: string
          valor?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "asaas_reconciliation_suggestions_contas_pagar_id_fkey"
            columns: ["contas_pagar_id"]
            isOneToOne: false
            referencedRelation: "contas_pagar"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "asaas_reconciliation_suggestions_contas_pagar_id_fkey"
            columns: ["contas_pagar_id"]
            isOneToOne: false
            referencedRelation: "vw_contas_pagar_painel"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "asaas_reconciliation_suggestions_contas_receber_id_fkey"
            columns: ["contas_receber_id"]
            isOneToOne: false
            referencedRelation: "contas_receber"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "asaas_reconciliation_suggestions_contas_receber_id_fkey"
            columns: ["contas_receber_id"]
            isOneToOne: false
            referencedRelation: "vw_contas_receber_painel"
            referencedColumns: ["id"]
          },
        ]
      }
      asaas_sync_queue: {
        Row: {
          asaas_payment_id: string | null
          attempts: number | null
          created_at: string
          error_history: Json | null
          id: string
          last_error: string | null
          next_retry_at: string | null
          payload: Json | null
          status: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          asaas_payment_id?: string | null
          attempts?: number | null
          created_at?: string
          error_history?: Json | null
          id?: string
          last_error?: string | null
          next_retry_at?: string | null
          payload?: Json | null
          status?: string | null
          updated_at?: string
        }
        Update: {
          asaas_payment_id?: string | null
          attempts?: number | null
          created_at?: string
          error_history?: Json | null
          id?: string
          last_error?: string | null
          next_retry_at?: string | null
          payload?: Json | null
          status?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "asaas_sync_queue_asaas_payment_id_fkey"
            columns: ["asaas_payment_id"]
            isOneToOne: false
            referencedRelation: "asaas_payments"
            referencedColumns: ["id"]
          },
        ]
      }
      asaas_transfers: {
        Row: {
          asaas_id: string | null
          chave_pix: string | null
          comprovante_guardado_em: string | null
          comprovante_mime: string | null
          comprovante_sha256: string | null
          comprovante_storage_path: string | null
          comprovante_tamanho_bytes: number | null
          conta_pagar_id: string | null
          created_at: string
          descricao: string | null
          empresa_id: string | null
          fornecedor_chave_pix_id: string | null
          fornecedor_id: string | null
          id: string
          idempotency_key: string | null
          metadata: Json | null
          pagamento_efetuado_evento_id: string | null
          status: string | null
          tipo_chave: string | null
          transaction_receipt_url: string | null
          updated_at: string
          user_id: string | null
          valor: number | null
        }
        ComputedFields: never
        Insert: {
          asaas_id?: string | null
          chave_pix?: string | null
          comprovante_guardado_em?: string | null
          comprovante_mime?: string | null
          comprovante_sha256?: string | null
          comprovante_storage_path?: string | null
          comprovante_tamanho_bytes?: number | null
          conta_pagar_id?: string | null
          created_at?: string
          descricao?: string | null
          empresa_id?: string | null
          fornecedor_chave_pix_id?: string | null
          fornecedor_id?: string | null
          id?: string
          idempotency_key?: string | null
          metadata?: Json | null
          pagamento_efetuado_evento_id?: string | null
          status?: string | null
          tipo_chave?: string | null
          transaction_receipt_url?: string | null
          updated_at?: string
          user_id?: string | null
          valor?: number | null
        }
        Update: {
          asaas_id?: string | null
          chave_pix?: string | null
          comprovante_guardado_em?: string | null
          comprovante_mime?: string | null
          comprovante_sha256?: string | null
          comprovante_storage_path?: string | null
          comprovante_tamanho_bytes?: number | null
          conta_pagar_id?: string | null
          created_at?: string
          descricao?: string | null
          empresa_id?: string | null
          fornecedor_chave_pix_id?: string | null
          fornecedor_id?: string | null
          id?: string
          idempotency_key?: string | null
          metadata?: Json | null
          pagamento_efetuado_evento_id?: string | null
          status?: string | null
          tipo_chave?: string | null
          transaction_receipt_url?: string | null
          updated_at?: string
          user_id?: string | null
          valor?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "asaas_transfers_conta_pagar_id_fkey"
            columns: ["conta_pagar_id"]
            isOneToOne: false
            referencedRelation: "contas_pagar"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "asaas_transfers_conta_pagar_id_fkey"
            columns: ["conta_pagar_id"]
            isOneToOne: false
            referencedRelation: "vw_contas_pagar_painel"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "asaas_transfers_fornecedor_chave_pix_id_fkey"
            columns: ["fornecedor_chave_pix_id"]
            isOneToOne: false
            referencedRelation: "fornecedor_chaves_pix"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "asaas_transfers_fornecedor_id_fkey"
            columns: ["fornecedor_id"]
            isOneToOne: false
            referencedRelation: "fornecedores"
            referencedColumns: ["id"]
          },
        ]
      }
      audit_logs: {
        Row: {
          action: string
          created_at: string
          details: string | null
          id: string
          ip_address: string | null
          new_data: Json | null
          old_data: Json | null
          record_id: string | null
          table_name: string | null
          user_agent: string | null
          user_email: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          created_at?: string
          details?: string | null
          id?: string
          ip_address?: string | null
          new_data?: Json | null
          old_data?: Json | null
          record_id?: string | null
          table_name?: string | null
          user_agent?: string | null
          user_email?: string | null
          user_id?: string | null
        }
        Update: {
          action?: string
          created_at?: string
          details?: string | null
          id?: string
          ip_address?: string | null
          new_data?: Json | null
          old_data?: Json | null
          record_id?: string | null
          table_name?: string | null
          user_agent?: string | null
          user_email?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      audit_logs_arquivo: {
        Row: {
          action: string
          arquivado_em: string
          created_at: string
          details: string | null
          id: string
          ip_address: string | null
          new_data: Json | null
          old_data: Json | null
          record_id: string | null
          table_name: string | null
          user_agent: string | null
          user_email: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          arquivado_em?: string
          created_at?: string
          details?: string | null
          id?: string
          ip_address?: string | null
          new_data?: Json | null
          old_data?: Json | null
          record_id?: string | null
          table_name?: string | null
          user_agent?: string | null
          user_email?: string | null
          user_id?: string | null
        }
        Update: {
          action?: string
          arquivado_em?: string
          created_at?: string
          details?: string | null
          id?: string
          ip_address?: string | null
          new_data?: Json | null
          old_data?: Json | null
          record_id?: string | null
          table_name?: string | null
          user_agent?: string | null
          user_email?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      auditoria_financeira: {
        Row: {
          created_at: string
          dados_antigos: Json | null
          dados_novos: Json | null
          empresa_id: string | null
          id: string
          motivo: string | null
          operacao: string
          registro_id: string | null
          tabela: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          dados_antigos?: Json | null
          dados_novos?: Json | null
          empresa_id?: string | null
          id?: string
          motivo?: string | null
          operacao: string
          registro_id?: string | null
          tabela: string
          user_id?: string | null
        }
        Update: {
          created_at?: string
          dados_antigos?: Json | null
          dados_novos?: Json | null
          empresa_id?: string | null
          id?: string
          motivo?: string | null
          operacao?: string
          registro_id?: string | null
          tabela?: string
          user_id?: string | null
        }
        Relationships: []
      }
      auditoria_tributaria: {
        Row: {
          acao: string
          created_at: string
          created_by: string | null
          criado_em: string
          empresa_id: string
          entidade_id: string | null
          entidade_tipo: string
          id: string
          observacoes: string | null
          payload_anterior: Json | null
          payload_novo: Json | null
          periodo_referencia: string | null
          resultado: Json | null
          tipo_auditoria: string | null
          updated_at: string
          user_email: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          acao: string
          created_at?: string
          created_by?: string | null
          criado_em?: string
          empresa_id: string
          entidade_id?: string | null
          entidade_tipo: string
          id?: string
          observacoes?: string | null
          payload_anterior?: Json | null
          payload_novo?: Json | null
          periodo_referencia?: string | null
          resultado?: Json | null
          tipo_auditoria?: string | null
          updated_at?: string
          user_email?: string | null
          user_id?: string | null
        }
        Update: {
          acao?: string
          created_at?: string
          created_by?: string | null
          criado_em?: string
          empresa_id?: string
          entidade_id?: string | null
          entidade_tipo?: string
          id?: string
          observacoes?: string | null
          payload_anterior?: Json | null
          payload_novo?: Json | null
          periodo_referencia?: string | null
          resultado?: Json | null
          tipo_auditoria?: string | null
          updated_at?: string
          user_email?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "auditoria_tributaria_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "auditoria_tributaria_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_fluxo_caixa"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "auditoria_tributaria_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_saldos_contas"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "auditoria_tributaria_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_tributario_dashboard"
            referencedColumns: ["empresa_id"]
          },
        ]
      }
      ausencias_alcada: {
        Row: {
          encerrada_em: string | null
          encerrada_por: string | null
          fim: string
          id: string
          inicio: string
          marcada_em: string
          motivo: string | null
          registrada_por: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          encerrada_em?: string | null
          encerrada_por?: string | null
          fim: string
          id?: string
          inicio: string
          marcada_em?: string
          motivo?: string | null
          registrada_por?: string | null
          user_id: string
        }
        Update: {
          encerrada_em?: string | null
          encerrada_por?: string | null
          fim?: string
          id?: string
          inicio?: string
          marcada_em?: string
          motivo?: string | null
          registrada_por?: string | null
          user_id?: string
        }
        Relationships: []
      }
      auth_logs: {
        Row: {
          created_at: string | null
          event_type: string
          failure_reason: string | null
          id: string
          ip_address: unknown
          metadata: Json | null
          success: boolean | null
          user_agent: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          event_type: string
          failure_reason?: string | null
          id?: string
          ip_address?: unknown
          metadata?: Json | null
          success?: boolean | null
          user_agent?: string | null
          user_id?: string | null
        }
        Update: {
          created_at?: string | null
          event_type?: string
          failure_reason?: string | null
          id?: string
          ip_address?: unknown
          metadata?: Json | null
          success?: boolean | null
          user_agent?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      benchmarks_setoriais: {
        Row: {
          ano: number | null
          carga_media_pct: number
          carga_p25_pct: number | null
          carga_p75_pct: number | null
          cnae: string | null
          cnae_prefix: string
          created_at: string
          fonte: string | null
          id: string
          indicador: string
          mediana: number | null
          percentil_25: number | null
          percentil_75: number | null
          porte_empresa: string | null
          regime: string
          regime_tributario: string | null
          setor: string
          updated_at: string
          valor: number | null
          vigencia_fim: string | null
          vigencia_inicio: string
        }
        ComputedFields: never
        Insert: {
          ano?: number | null
          carga_media_pct: number
          carga_p25_pct?: number | null
          carga_p75_pct?: number | null
          cnae?: string | null
          cnae_prefix: string
          created_at?: string
          fonte?: string | null
          id?: string
          indicador: string
          mediana?: number | null
          percentil_25?: number | null
          percentil_75?: number | null
          porte_empresa?: string | null
          regime: string
          regime_tributario?: string | null
          setor: string
          updated_at?: string
          valor?: number | null
          vigencia_fim?: string | null
          vigencia_inicio?: string
        }
        Update: {
          ano?: number | null
          carga_media_pct?: number
          carga_p25_pct?: number | null
          carga_p75_pct?: number | null
          cnae?: string | null
          cnae_prefix?: string
          created_at?: string
          fonte?: string | null
          id?: string
          indicador?: string
          mediana?: number | null
          percentil_25?: number | null
          percentil_75?: number | null
          porte_empresa?: string | null
          regime?: string
          regime_tributario?: string | null
          setor?: string
          updated_at?: string
          valor?: number | null
          vigencia_fim?: string | null
          vigencia_inicio?: string
        }
        Relationships: []
      }
      beneficios_fiscais: {
        Row: {
          base_legal: string | null
          codigo: string
          created_at: string
          criterios: NonNullable<Json>
          descricao: string | null
          id: string
          nome: string
          percentual: number | null
          tipo: string
          uf: Database["public"]["Enums"]["uf_brasil"] | null
          updated_at: string
          vigente_ate: string | null
          vigente_de: string
        }
        ComputedFields: never
        Insert: {
          base_legal?: string | null
          codigo: string
          created_at?: string
          criterios?: NonNullable<Json>
          descricao?: string | null
          id?: string
          nome: string
          percentual?: number | null
          tipo?: string
          uf?: Database["public"]["Enums"]["uf_brasil"] | null
          updated_at?: string
          vigente_ate?: string | null
          vigente_de?: string
        }
        Update: {
          base_legal?: string | null
          codigo?: string
          created_at?: string
          criterios?: NonNullable<Json>
          descricao?: string | null
          id?: string
          nome?: string
          percentual?: number | null
          tipo?: string
          uf?: Database["public"]["Enums"]["uf_brasil"] | null
          updated_at?: string
          vigente_ate?: string | null
          vigente_de?: string
        }
        Relationships: []
      }
      bitrix_field_mappings: {
        Row: {
          ativo: boolean | null
          bitrix_field_name: string
          campo_bitrix: string | null
          campo_sistema: string | null
          created_at: string | null
          empresa_id: string | null
          entidade: string | null
          entity_type: string
          id: string
          internal_field_name: string
          obrigatorio: boolean | null
          transformacao: string | null
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean | null
          bitrix_field_name: string
          campo_bitrix?: string | null
          campo_sistema?: string | null
          created_at?: string | null
          empresa_id?: string | null
          entidade?: string | null
          entity_type: string
          id?: string
          internal_field_name: string
          obrigatorio?: boolean | null
          transformacao?: string | null
        }
        Update: {
          ativo?: boolean | null
          bitrix_field_name?: string
          campo_bitrix?: string | null
          campo_sistema?: string | null
          created_at?: string | null
          empresa_id?: string | null
          entidade?: string | null
          entity_type?: string
          id?: string
          internal_field_name?: string
          obrigatorio?: boolean | null
          transformacao?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "bitrix_field_mappings_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bitrix_field_mappings_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_fluxo_caixa"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "bitrix_field_mappings_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_saldos_contas"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "bitrix_field_mappings_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_tributario_dashboard"
            referencedColumns: ["empresa_id"]
          },
        ]
      }
      bitrix_oauth_tokens: {
        Row: {
          access_token: string | null
          created_at: string
          domain: string | null
          empresa_id: string | null
          expires_at: string | null
          id: string
          invalidado_em: string | null
          invalidado_motivo: string | null
          refresh_token: string | null
          scope: string | null
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          access_token?: string | null
          created_at?: string
          domain?: string | null
          empresa_id?: string | null
          expires_at?: string | null
          id?: string
          invalidado_em?: string | null
          invalidado_motivo?: string | null
          refresh_token?: string | null
          scope?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          access_token?: string | null
          created_at?: string
          domain?: string | null
          empresa_id?: string | null
          expires_at?: string | null
          id?: string
          invalidado_em?: string | null
          invalidado_motivo?: string | null
          refresh_token?: string | null
          scope?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Relationships: []
      }
      bitrix_sync_logs: {
        Row: {
          created_at: string | null
          detalhes: Json | null
          empresa_id: string | null
          entidade: string | null
          entidade_id: string | null
          entidade_tipo: string | null
          finalizado_em: string | null
          id: string
          iniciado_em: string | null
          mensagem_erro: string | null
          registros_com_erro: number | null
          registros_processados: number | null
          status: string | null
          tipo: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          detalhes?: Json | null
          empresa_id?: string | null
          entidade?: string | null
          entidade_id?: string | null
          entidade_tipo?: string | null
          finalizado_em?: string | null
          id?: string
          iniciado_em?: string | null
          mensagem_erro?: string | null
          registros_com_erro?: number | null
          registros_processados?: number | null
          status?: string | null
          tipo?: string | null
        }
        Update: {
          created_at?: string | null
          detalhes?: Json | null
          empresa_id?: string | null
          entidade?: string | null
          entidade_id?: string | null
          entidade_tipo?: string | null
          finalizado_em?: string | null
          id?: string
          iniciado_em?: string | null
          mensagem_erro?: string | null
          registros_com_erro?: number | null
          registros_processados?: number | null
          status?: string | null
          tipo?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "bitrix_sync_logs_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bitrix_sync_logs_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_fluxo_caixa"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "bitrix_sync_logs_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_saldos_contas"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "bitrix_sync_logs_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_tributario_dashboard"
            referencedColumns: ["empresa_id"]
          },
        ]
      }
      bitrix_webhook_events: {
        Row: {
          created_at: string | null
          event_type: string
          id: string
          payload: Json | null
          processed: boolean | null
          received_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          event_type: string
          id?: string
          payload?: Json | null
          processed?: boolean | null
          received_at?: string | null
        }
        Update: {
          created_at?: string | null
          event_type?: string
          id?: string
          payload?: Json | null
          processed?: boolean | null
          received_at?: string | null
        }
        Relationships: []
      }
      bitrix24_activities: {
        Row: {
          activity_id: number
          activity_type: string
          created_at: string
          deal_id: number
          id: string
          order_id: string | null
          subject: string
        }
        ComputedFields: never
        Insert: {
          activity_id: number
          activity_type: string
          created_at?: string
          deal_id: number
          id?: string
          order_id?: string | null
          subject: string
        }
        Update: {
          activity_id?: number
          activity_type?: string
          created_at?: string
          deal_id?: number
          id?: string
          order_id?: string | null
          subject?: string
        }
        Relationships: []
      }
      bitrix24_stage_mappings: {
        Row: {
          bitrix_stage_id: string
          bitrix_stage_name: string | null
          created_at: string
          id: string
          lalamove_status: string
          status_interno: string | null
        }
        ComputedFields: never
        Insert: {
          bitrix_stage_id: string
          bitrix_stage_name?: string | null
          created_at?: string
          id?: string
          lalamove_status: string
          status_interno?: string | null
        }
        Update: {
          bitrix_stage_id?: string
          bitrix_stage_name?: string | null
          created_at?: string
          id?: string
          lalamove_status?: string
          status_interno?: string | null
        }
        Relationships: []
      }
      bitrix24_tokens: {
        Row: {
          access_token: string
          created_at: string
          domain: string
          expires_at: string
          id: string
          refresh_token: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          access_token: string
          created_at?: string
          domain: string
          expires_at: string
          id?: string
          refresh_token: string
          updated_at?: string
        }
        Update: {
          access_token?: string
          created_at?: string
          domain?: string
          expires_at?: string
          id?: string
          refresh_token?: string
          updated_at?: string
        }
        Relationships: []
      }
      bling_sync_logs: {
        Row: {
          created_at: string
          created_by: string | null
          detalhes: Json | null
          empresa_id: string | null
          entity_id: string | null
          entity_type: string | null
          error_message: string | null
          finalizado_em: string | null
          id: string
          iniciado_em: string
          mensagem_erro: string | null
          modulo: string
          operation: string | null
          payload: Json | null
          registros_com_erro: number
          registros_processados: number
          response: Json | null
          status: string
          tipo: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          detalhes?: Json | null
          empresa_id?: string | null
          entity_id?: string | null
          entity_type?: string | null
          error_message?: string | null
          finalizado_em?: string | null
          id?: string
          iniciado_em?: string
          mensagem_erro?: string | null
          modulo: string
          operation?: string | null
          payload?: Json | null
          registros_com_erro?: number
          registros_processados?: number
          response?: Json | null
          status?: string
          tipo: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          detalhes?: Json | null
          empresa_id?: string | null
          entity_id?: string | null
          entity_type?: string | null
          error_message?: string | null
          finalizado_em?: string | null
          id?: string
          iniciado_em?: string
          mensagem_erro?: string | null
          modulo?: string
          operation?: string | null
          payload?: Json | null
          registros_com_erro?: number
          registros_processados?: number
          response?: Json | null
          status?: string
          tipo?: string
        }
        Relationships: []
      }
      bling_tokens: {
        Row: {
          access_token: string
          created_at: string
          created_by: string | null
          empresa_id: string
          expires_at: string | null
          id: string
          invalidado_em: string | null
          invalidado_motivo: string | null
          refresh_token: string | null
          scope: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          access_token: string
          created_at?: string
          created_by?: string | null
          empresa_id: string
          expires_at?: string | null
          id?: string
          invalidado_em?: string | null
          invalidado_motivo?: string | null
          refresh_token?: string | null
          scope?: string | null
          updated_at?: string
        }
        Update: {
          access_token?: string
          created_at?: string
          created_by?: string | null
          empresa_id?: string
          expires_at?: string | null
          id?: string
          invalidado_em?: string | null
          invalidado_motivo?: string | null
          refresh_token?: string | null
          scope?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      bling_webhook_events: {
        Row: {
          created_at: string
          empresa_id: string | null
          error_message: string | null
          event_type: string | null
          id: string
          module: string
          payload: Json | null
          processed: boolean
          processed_at: string | null
          resource_id: string | null
          retries: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          empresa_id?: string | null
          error_message?: string | null
          event_type?: string | null
          id?: string
          module: string
          payload?: Json | null
          processed?: boolean
          processed_at?: string | null
          resource_id?: string | null
          retries?: number
        }
        Update: {
          created_at?: string
          empresa_id?: string | null
          error_message?: string | null
          event_type?: string | null
          id?: string
          module?: string
          payload?: Json | null
          processed?: boolean
          processed_at?: string | null
          resource_id?: string | null
          retries?: number
        }
        Relationships: []
      }
      bloat_snapshots: {
        Row: {
          autovacuum_count: number
          created_at: string
          dead_ratio_pct: number
          dead_rows: number
          id: string
          last_autovacuum: string | null
          last_vacuum: string | null
          live_rows: number
          snapshot_date: string
          table_name: string
          total_size_bytes: number
          total_size_pretty: string | null
        }
        ComputedFields: never
        Insert: {
          autovacuum_count?: number
          created_at?: string
          dead_ratio_pct?: number
          dead_rows?: number
          id?: string
          last_autovacuum?: string | null
          last_vacuum?: string | null
          live_rows?: number
          snapshot_date?: string
          table_name: string
          total_size_bytes?: number
          total_size_pretty?: string | null
        }
        Update: {
          autovacuum_count?: number
          created_at?: string
          dead_ratio_pct?: number
          dead_rows?: number
          id?: string
          last_autovacuum?: string | null
          last_vacuum?: string | null
          live_rows?: number
          snapshot_date?: string
          table_name?: string
          total_size_bytes?: number
          total_size_pretty?: string | null
        }
        Relationships: []
      }
      blocked_ips: {
        Row: {
          attempts_count: number | null
          blocked_at: string | null
          blocked_by: string | null
          blocked_until: string | null
          created_at: string | null
          expires_at: string | null
          id: string
          ip_address: unknown
          is_permanent: boolean | null
          last_attempt_at: string | null
          metadata: Json | null
          permanent: boolean
          reason: string
          unblocked_at: string | null
          unblocked_by: string | null
        }
        ComputedFields: never
        Insert: {
          attempts_count?: number | null
          blocked_at?: string | null
          blocked_by?: string | null
          blocked_until?: string | null
          created_at?: string | null
          expires_at?: string | null
          id?: string
          ip_address: unknown
          is_permanent?: boolean | null
          last_attempt_at?: string | null
          metadata?: Json | null
          permanent?: boolean
          reason: string
          unblocked_at?: string | null
          unblocked_by?: string | null
        }
        Update: {
          attempts_count?: number | null
          blocked_at?: string | null
          blocked_by?: string | null
          blocked_until?: string | null
          created_at?: string | null
          expires_at?: string | null
          id?: string
          ip_address?: unknown
          is_permanent?: boolean | null
          last_attempt_at?: string | null
          metadata?: Json | null
          permanent?: boolean
          reason?: string
          unblocked_at?: string | null
          unblocked_by?: string | null
        }
        Relationships: []
      }
      bloqueios_duplicidade: {
        Row: {
          agente: string | null
          campos_conflitantes: Json | null
          cnpj_fornecedor: string | null
          created_at: string | null
          dados_tentativa: Json | null
          empresa_id: string | null
          fornecedor_nome: string | null
          id: string
          ip_origem: string | null
          match_type: string | null
          mes_vencimento: string | null
          motivo: string | null
          motivo_bloqueio: string | null
          nivel_criticidade: string | null
          numero_documento: string | null
          observacao_resolucao: string | null
          resolvido_em: string | null
          resolvido_por: string | null
          status: string | null
          tabela: string | null
          transacao_id: string | null
          usuario_id: string | null
          valor_bloqueado: number | null
        }
        ComputedFields: never
        Insert: {
          agente?: string | null
          campos_conflitantes?: Json | null
          cnpj_fornecedor?: string | null
          created_at?: string | null
          dados_tentativa?: Json | null
          empresa_id?: string | null
          fornecedor_nome?: string | null
          id?: string
          ip_origem?: string | null
          match_type?: string | null
          mes_vencimento?: string | null
          motivo?: string | null
          motivo_bloqueio?: string | null
          nivel_criticidade?: string | null
          numero_documento?: string | null
          observacao_resolucao?: string | null
          resolvido_em?: string | null
          resolvido_por?: string | null
          status?: string | null
          tabela?: string | null
          transacao_id?: string | null
          usuario_id?: string | null
          valor_bloqueado?: number | null
        }
        Update: {
          agente?: string | null
          campos_conflitantes?: Json | null
          cnpj_fornecedor?: string | null
          created_at?: string | null
          dados_tentativa?: Json | null
          empresa_id?: string | null
          fornecedor_nome?: string | null
          id?: string
          ip_origem?: string | null
          match_type?: string | null
          mes_vencimento?: string | null
          motivo?: string | null
          motivo_bloqueio?: string | null
          nivel_criticidade?: string | null
          numero_documento?: string | null
          observacao_resolucao?: string | null
          resolvido_em?: string | null
          resolvido_por?: string | null
          status?: string | null
          tabela?: string | null
          transacao_id?: string | null
          usuario_id?: string | null
          valor_bloqueado?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "bloqueios_duplicidade_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bloqueios_duplicidade_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_fluxo_caixa"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "bloqueios_duplicidade_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_saldos_contas"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "bloqueios_duplicidade_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_tributario_dashboard"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "bloqueios_duplicidade_transacao_id_fkey"
            columns: ["transacao_id"]
            isOneToOne: false
            referencedRelation: "transacoes_bancarias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bloqueios_duplicidade_usuario_id_fkey"
            columns: ["usuario_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      boletos: {
        Row: {
          agencia: string | null
          asaas_id: string | null
          banco: string | null
          banco_nome: string | null
          bitrix_id: string | null
          bitrix_status: string | null
          cedente_cnpj: string | null
          cedente_nome: string | null
          codigo_barras: string | null
          conta: string | null
          conta_bancaria_id: string | null
          conta_pagar_id: string | null
          conta_receber_id: string | null
          created_at: string
          created_by: string | null
          data_emissao: string | null
          data_pagamento: string | null
          deleted_at: string | null
          desconto: number | null
          descricao: string | null
          empresa_id: string | null
          eventos_pagamento: Json | null
          external_provider: string | null
          id: string
          juros_multa: number | null
          linha_digitavel: string | null
          nosso_numero: string | null
          numero: string | null
          observacoes: string | null
          rastreio_status: Json | null
          sacado_cpf_cnpj: string | null
          sacado_nome: string | null
          status: string | null
          updated_at: string | null
          url_pdf: string | null
          user_id: string
          valor: number
          valor_pago: number | null
          vencimento: string | null
        }
        ComputedFields: never
        Insert: {
          agencia?: string | null
          asaas_id?: string | null
          banco?: string | null
          banco_nome?: string | null
          bitrix_id?: string | null
          bitrix_status?: string | null
          cedente_cnpj?: string | null
          cedente_nome?: string | null
          codigo_barras?: string | null
          conta?: string | null
          conta_bancaria_id?: string | null
          conta_pagar_id?: string | null
          conta_receber_id?: string | null
          created_at?: string
          created_by?: string | null
          data_emissao?: string | null
          data_pagamento?: string | null
          deleted_at?: string | null
          desconto?: number | null
          descricao?: string | null
          empresa_id?: string | null
          eventos_pagamento?: Json | null
          external_provider?: string | null
          id?: string
          juros_multa?: number | null
          linha_digitavel?: string | null
          nosso_numero?: string | null
          numero?: string | null
          observacoes?: string | null
          rastreio_status?: Json | null
          sacado_cpf_cnpj?: string | null
          sacado_nome?: string | null
          status?: string | null
          updated_at?: string | null
          url_pdf?: string | null
          user_id?: string
          valor?: number
          valor_pago?: number | null
          vencimento?: string | null
        }
        Update: {
          agencia?: string | null
          asaas_id?: string | null
          banco?: string | null
          banco_nome?: string | null
          bitrix_id?: string | null
          bitrix_status?: string | null
          cedente_cnpj?: string | null
          cedente_nome?: string | null
          codigo_barras?: string | null
          conta?: string | null
          conta_bancaria_id?: string | null
          conta_pagar_id?: string | null
          conta_receber_id?: string | null
          created_at?: string
          created_by?: string | null
          data_emissao?: string | null
          data_pagamento?: string | null
          deleted_at?: string | null
          desconto?: number | null
          descricao?: string | null
          empresa_id?: string | null
          eventos_pagamento?: Json | null
          external_provider?: string | null
          id?: string
          juros_multa?: number | null
          linha_digitavel?: string | null
          nosso_numero?: string | null
          numero?: string | null
          observacoes?: string | null
          rastreio_status?: Json | null
          sacado_cpf_cnpj?: string | null
          sacado_nome?: string | null
          status?: string | null
          updated_at?: string | null
          url_pdf?: string | null
          user_id?: string
          valor?: number
          valor_pago?: number | null
          vencimento?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "boletos_conta_bancaria_id_fkey"
            columns: ["conta_bancaria_id"]
            isOneToOne: false
            referencedRelation: "contas_bancarias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "boletos_conta_bancaria_id_fkey"
            columns: ["conta_bancaria_id"]
            isOneToOne: false
            referencedRelation: "vw_saldos_contas"
            referencedColumns: ["conta_bancaria_id"]
          },
          {
            foreignKeyName: "boletos_conta_pagar_id_fkey"
            columns: ["conta_pagar_id"]
            isOneToOne: false
            referencedRelation: "contas_pagar"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "boletos_conta_pagar_id_fkey"
            columns: ["conta_pagar_id"]
            isOneToOne: false
            referencedRelation: "vw_contas_pagar_painel"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "boletos_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "boletos_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_fluxo_caixa"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "boletos_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_saldos_contas"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "boletos_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_tributario_dashboard"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "fk_boletos_conta_receber"
            columns: ["conta_receber_id"]
            isOneToOne: false
            referencedRelation: "contas_receber"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_boletos_conta_receber"
            columns: ["conta_receber_id"]
            isOneToOne: false
            referencedRelation: "vw_contas_receber_painel"
            referencedColumns: ["id"]
          },
        ]
      }
      budgets: {
        Row: {
          budgeted_amount: number | null
          category: string | null
          company_id: string | null
          created_at: string | null
          id: string
          period: string | null
          spent_amount: number | null
          updated_at: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          budgeted_amount?: number | null
          category?: string | null
          company_id?: string | null
          created_at?: string | null
          id?: string
          period?: string | null
          spent_amount?: number | null
          updated_at?: string | null
          user_id?: string | null
        }
        Update: {
          budgeted_amount?: number | null
          category?: string | null
          company_id?: string | null
          created_at?: string | null
          id?: string
          period?: string | null
          spent_amount?: number | null
          updated_at?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "budgets_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "budgets_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "vw_fluxo_caixa"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "budgets_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "vw_saldos_contas"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "budgets_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "vw_tributario_dashboard"
            referencedColumns: ["empresa_id"]
          },
        ]
      }
      catalogo_aliquota_referencia: {
        Row: {
          aliquota: number
          ano: number
          carregado_em: string
          fonte: string
          id: string
          municipio_ibge: string | null
          tributo: string
          uf: string | null
        }
        ComputedFields: never
        Insert: {
          aliquota: number
          ano: number
          carregado_em?: string
          fonte?: string
          id?: string
          municipio_ibge?: string | null
          tributo: string
          uf?: string | null
        }
        Update: {
          aliquota?: number
          ano?: number
          carregado_em?: string
          fonte?: string
          id?: string
          municipio_ibge?: string | null
          tributo?: string
          uf?: string | null
        }
        Relationships: []
      }
      catalogo_cclasstrib: {
        Row: {
          cclasstrib: string
          created_at: string
          cst: string
          descricao: string
          exige_gibscbs: boolean
          fim_vigencia: string | null
          ind_dir: number | null
          inicio_vigencia: string
          p_red_cbs: number
          p_red_ibs_mun: number
          p_red_ibs_uf: number
          versao_it: string
        }
        ComputedFields: never
        Insert: {
          cclasstrib: string
          created_at?: string
          cst: string
          descricao: string
          exige_gibscbs?: boolean
          fim_vigencia?: string | null
          ind_dir?: number | null
          inicio_vigencia: string
          p_red_cbs?: number
          p_red_ibs_mun?: number
          p_red_ibs_uf?: number
          versao_it: string
        }
        Update: {
          cclasstrib?: string
          created_at?: string
          cst?: string
          descricao?: string
          exige_gibscbs?: boolean
          fim_vigencia?: string | null
          ind_dir?: number | null
          inicio_vigencia?: string
          p_red_cbs?: number
          p_red_ibs_mun?: number
          p_red_ibs_uf?: number
          versao_it?: string
        }
        Relationships: []
      }
      catalogo_fundamentacao: {
        Row: {
          cclasstrib: string
          conjunto_tributo: string
          created_at: string
          cst: string
          descricao_cclasstrib: string | null
          descricao_cst: string | null
          fim_vigencia: string | null
          inicio_vigencia: string
          referencia_normativa: string | null
          texto: string | null
          texto_curto: string | null
          versao_it: string
        }
        ComputedFields: never
        Insert: {
          cclasstrib: string
          conjunto_tributo: string
          created_at?: string
          cst: string
          descricao_cclasstrib?: string | null
          descricao_cst?: string | null
          fim_vigencia?: string | null
          inicio_vigencia: string
          referencia_normativa?: string | null
          texto?: string | null
          texto_curto?: string | null
          versao_it: string
        }
        Update: {
          cclasstrib?: string
          conjunto_tributo?: string
          created_at?: string
          cst?: string
          descricao_cclasstrib?: string | null
          descricao_cst?: string | null
          fim_vigencia?: string | null
          inicio_vigencia?: string
          referencia_normativa?: string | null
          texto?: string | null
          texto_curto?: string | null
          versao_it?: string
        }
        Relationships: []
      }
      catalogo_nbs: {
        Row: {
          carregado_em: string
          descricao: string
          fim_vigencia: string | null
          fonte: string
          inicio_vigencia: string
          nbs: string
        }
        ComputedFields: never
        Insert: {
          carregado_em?: string
          descricao: string
          fim_vigencia?: string | null
          fonte?: string
          inicio_vigencia: string
          nbs: string
        }
        Update: {
          carregado_em?: string
          descricao?: string
          fim_vigencia?: string | null
          fonte?: string
          inicio_vigencia?: string
          nbs?: string
        }
        Relationships: []
      }
      catalogo_ncm: {
        Row: {
          carregado_em: string
          descricao: string
          fim_vigencia: string | null
          fonte: string
          inicio_vigencia: string
          ncm: string
        }
        ComputedFields: never
        Insert: {
          carregado_em?: string
          descricao: string
          fim_vigencia?: string | null
          fonte?: string
          inicio_vigencia: string
          ncm: string
        }
        Update: {
          carregado_em?: string
          descricao?: string
          fim_vigencia?: string | null
          fonte?: string
          inicio_vigencia?: string
          ncm?: string
        }
        Relationships: []
      }
      catalogos_fiscais_cargas: {
        Row: {
          checksum: string | null
          contagens: NonNullable<Json>
          created_at: string
          criticos: number
          duracao_ms: number
          houve_alteracao: boolean
          id: string
          last_updated: string
          mensagem: string | null
          origem: string
          status: string
          updated_at: string
          vinculos_normalizados: number
        }
        ComputedFields: never
        Insert: {
          checksum?: string | null
          contagens?: NonNullable<Json>
          created_at?: string
          criticos?: number
          duracao_ms?: number
          houve_alteracao?: boolean
          id?: string
          last_updated?: string
          mensagem?: string | null
          origem?: string
          status?: string
          updated_at?: string
          vinculos_normalizados?: number
        }
        Update: {
          checksum?: string | null
          contagens?: NonNullable<Json>
          created_at?: string
          criticos?: number
          duracao_ms?: number
          houve_alteracao?: boolean
          id?: string
          last_updated?: string
          mensagem?: string | null
          origem?: string
          status?: string
          updated_at?: string
          vinculos_normalizados?: number
        }
        Relationships: []
      }
      catalogos_tributarios_health_history: {
        Row: {
          achados: NonNullable<Json>
          avisos: number | null
          created_at: string
          criticos: number | null
          detalhes: Json | null
          dia: string
          id: string
          infos: number
          saudavel: boolean
          score: number | null
          status: string | null
          total_invariantes: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          achados?: NonNullable<Json>
          avisos?: number | null
          created_at?: string
          criticos?: number | null
          detalhes?: Json | null
          dia: string
          id?: string
          infos?: number
          saudavel?: boolean
          score?: number | null
          status?: string | null
          total_invariantes?: number
          updated_at?: string
        }
        Update: {
          achados?: NonNullable<Json>
          avisos?: number | null
          created_at?: string
          criticos?: number | null
          detalhes?: Json | null
          dia?: string
          id?: string
          infos?: number
          saudavel?: boolean
          score?: number | null
          status?: string | null
          total_invariantes?: number
          updated_at?: string
        }
        Relationships: []
      }
      categorias: {
        Row: {
          ativo: boolean | null
          cor: string | null
          created_at: string | null
          empresa_id: string | null
          icone: string | null
          id: string
          nome: string
          plano_conta_id: string | null
          tipo: string
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean | null
          cor?: string | null
          created_at?: string | null
          empresa_id?: string | null
          icone?: string | null
          id?: string
          nome: string
          plano_conta_id?: string | null
          tipo: string
          updated_at?: string | null
        }
        Update: {
          ativo?: boolean | null
          cor?: string | null
          created_at?: string | null
          empresa_id?: string | null
          icone?: string | null
          id?: string
          nome?: string
          plano_conta_id?: string | null
          tipo?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "categorias_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "categorias_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_fluxo_caixa"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "categorias_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_saldos_contas"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "categorias_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_tributario_dashboard"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "categorias_plano_conta_id_fkey"
            columns: ["plano_conta_id"]
            isOneToOne: false
            referencedRelation: "plano_contas"
            referencedColumns: ["id"]
          },
        ]
      }
      centros_custo: {
        Row: {
          ativo: boolean | null
          codigo: string | null
          created_at: string | null
          deleted_at: string | null
          descricao: string | null
          empresa_id: string | null
          id: string
          nome: string
          orcamento_previsto: number | null
          orcamento_realizado: number | null
          parent_id: string | null
          responsavel: string | null
          tipo: string | null
          updated_at: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean | null
          codigo?: string | null
          created_at?: string | null
          deleted_at?: string | null
          descricao?: string | null
          empresa_id?: string | null
          id?: string
          nome: string
          orcamento_previsto?: number | null
          orcamento_realizado?: number | null
          parent_id?: string | null
          responsavel?: string | null
          tipo?: string | null
          updated_at?: string | null
          user_id?: string | null
        }
        Update: {
          ativo?: boolean | null
          codigo?: string | null
          created_at?: string | null
          deleted_at?: string | null
          descricao?: string | null
          empresa_id?: string | null
          id?: string
          nome?: string
          orcamento_previsto?: number | null
          orcamento_realizado?: number | null
          parent_id?: string | null
          responsavel?: string | null
          tipo?: string | null
          updated_at?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "centros_custo_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "centros_custo"
            referencedColumns: ["id"]
          },
        ]
      }
      ci_security_gate_events: {
        Row: {
          created_at: string
          exception_notes: string | null
          expected_state: string
          function_name: string
          git_ref: string | null
          git_sha: string | null
          id: string
          matrix: string
          migration_revision: string | null
          observed_code: string | null
          observed_message: string | null
          observed_status: number | null
          raw: Json | null
          role_tested: string
          severity: string
          workflow_run_url: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          exception_notes?: string | null
          expected_state: string
          function_name: string
          git_ref?: string | null
          git_sha?: string | null
          id?: string
          matrix: string
          migration_revision?: string | null
          observed_code?: string | null
          observed_message?: string | null
          observed_status?: number | null
          raw?: Json | null
          role_tested: string
          severity?: string
          workflow_run_url?: string | null
        }
        Update: {
          created_at?: string
          exception_notes?: string | null
          expected_state?: string
          function_name?: string
          git_ref?: string | null
          git_sha?: string | null
          id?: string
          matrix?: string
          migration_revision?: string | null
          observed_code?: string | null
          observed_message?: string | null
          observed_status?: number | null
          raw?: Json | null
          role_tested?: string
          severity?: string
          workflow_run_url?: string | null
        }
        Relationships: []
      }
      clientes: {
        Row: {
          ativo: boolean | null
          bitrix_company_id: string | null
          bitrix_contact_id: string | null
          cidade: string | null
          cnpj_cpf: string | null
          contato: string | null
          cpf_cnpj: string | null
          created_at: string | null
          deleted_at: string | null
          email: string | null
          empresa_id: string
          endereco: string | null
          estado: string | null
          id: string
          limite_credito: number | null
          nome: string | null
          nome_fantasia: string | null
          observacoes: string | null
          ramo_atividade: string | null
          razao_social: string | null
          score: number | null
          telefone: string | null
          tipo: string | null
          updated_at: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean | null
          bitrix_company_id?: string | null
          bitrix_contact_id?: string | null
          cidade?: string | null
          cnpj_cpf?: string | null
          contato?: string | null
          cpf_cnpj?: string | null
          created_at?: string | null
          deleted_at?: string | null
          email?: string | null
          empresa_id: string
          endereco?: string | null
          estado?: string | null
          id?: string
          limite_credito?: number | null
          nome?: string | null
          nome_fantasia?: string | null
          observacoes?: string | null
          ramo_atividade?: string | null
          razao_social?: string | null
          score?: number | null
          telefone?: string | null
          tipo?: string | null
          updated_at?: string | null
          user_id?: string | null
        }
        Update: {
          ativo?: boolean | null
          bitrix_company_id?: string | null
          bitrix_contact_id?: string | null
          cidade?: string | null
          cnpj_cpf?: string | null
          contato?: string | null
          cpf_cnpj?: string | null
          created_at?: string | null
          deleted_at?: string | null
          email?: string | null
          empresa_id?: string
          endereco?: string | null
          estado?: string | null
          id?: string
          limite_credito?: number | null
          nome?: string | null
          nome_fantasia?: string | null
          observacoes?: string | null
          ramo_atividade?: string | null
          razao_social?: string | null
          score?: number | null
          telefone?: string | null
          tipo?: string | null
          updated_at?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fk_clientes_empresa"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_clientes_empresa"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_fluxo_caixa"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "fk_clientes_empresa"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_saldos_contas"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "fk_clientes_empresa"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_tributario_dashboard"
            referencedColumns: ["empresa_id"]
          },
        ]
      }
      cnaes: {
        Row: {
          anexo_simples: string | null
          atividade: Database["public"]["Enums"]["atividade_economica"] | null
          codigo: string
          created_at: string
          descricao: string
          id: string
          presuncao_csll: number
          presuncao_irpj: number
          rat_padrao: number
          sujeito_fator_r: boolean
          terceiros_padrao: number
          updated_at: string
          vedado_simples: boolean
        }
        ComputedFields: never
        Insert: {
          anexo_simples?: string | null
          atividade?: Database["public"]["Enums"]["atividade_economica"] | null
          codigo: string
          created_at?: string
          descricao: string
          id?: string
          presuncao_csll?: number
          presuncao_irpj?: number
          rat_padrao?: number
          sujeito_fator_r?: boolean
          terceiros_padrao?: number
          updated_at?: string
          vedado_simples?: boolean
        }
        Update: {
          anexo_simples?: string | null
          atividade?: Database["public"]["Enums"]["atividade_economica"] | null
          codigo?: string
          created_at?: string
          descricao?: string
          id?: string
          presuncao_csll?: number
          presuncao_irpj?: number
          rat_padrao?: number
          sujeito_fator_r?: boolean
          terceiros_padrao?: number
          updated_at?: string
          vedado_simples?: boolean
        }
        Relationships: []
      }
      cnpja_cache: {
        Row: {
          cached_at: string
          cnpj: string
          created_at: string
          data: NonNullable<Json>
          expires_at: string
          fetched_at: string
          situacao_cadastral: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          cached_at?: string
          cnpj: string
          created_at?: string
          data: NonNullable<Json>
          expires_at?: string
          fetched_at?: string
          situacao_cadastral?: string | null
          updated_at?: string
        }
        Update: {
          cached_at?: string
          cnpj?: string
          created_at?: string
          data?: NonNullable<Json>
          expires_at?: string
          fetched_at?: string
          situacao_cadastral?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      cnpja_rate_limit: {
        Row: {
          request_count: number
          user_id: string
          window_start: string
        }
        ComputedFields: never
        Insert: {
          request_count?: number
          user_id: string
          window_start: string
        }
        Update: {
          request_count?: number
          user_id?: string
          window_start?: string
        }
        Relationships: []
      }
      competencias_arquivadas: {
        Row: {
          ano: number | null
          arquivado_em: string
          arquivado_por: string
          empresa_id: string
          id: string
          mes: number | null
          registro: NonNullable<Json>
          registro_id: string
          tabela: string
        }
        ComputedFields: never
        Insert: {
          ano?: number | null
          arquivado_em?: string
          arquivado_por: string
          empresa_id: string
          id?: string
          mes?: number | null
          registro: NonNullable<Json>
          registro_id: string
          tabela: string
        }
        Update: {
          ano?: number | null
          arquivado_em?: string
          arquivado_por?: string
          empresa_id?: string
          id?: string
          mes?: number | null
          registro?: NonNullable<Json>
          registro_id?: string
          tabela?: string
        }
        Relationships: [
          {
            foreignKeyName: "competencias_arquivadas_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "competencias_arquivadas_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_fluxo_caixa"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "competencias_arquivadas_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_saldos_contas"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "competencias_arquivadas_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_tributario_dashboard"
            referencedColumns: ["empresa_id"]
          },
        ]
      }
      compras_ajustes: {
        Row: {
          atualizado_em: string
          compra_numero: string | null
          empresa_id: string
          supply_pedido_compra_id: string
          valor_a_completar: number
          valor_a_pagar: number
          valor_a_recuperar: number
          valor_abatido: number
          valor_faltante: number
          valor_total: number
        }
        Insert: {
          atualizado_em?: string
          compra_numero?: string | null
          empresa_id: string
          supply_pedido_compra_id: string
          valor_a_completar?: number
          valor_a_pagar: number
          valor_a_recuperar?: number
          valor_abatido?: number
          valor_faltante?: number
          valor_total: number
        }
        Update: {
          atualizado_em?: string
          compra_numero?: string | null
          empresa_id?: string
          supply_pedido_compra_id?: string
          valor_a_completar?: number
          valor_a_pagar?: number
          valor_a_recuperar?: number
          valor_abatido?: number
          valor_faltante?: number
          valor_total?: number
        }
        Relationships: []
      }
      compras_encerradas: {
        Row: {
          aplicada_em: string | null
          compra_numero: string | null
          empresa_id: string | null
          encerrada_em: string
          evento_id: string
          motivo: string
          quantidade_final: number
          quantidade_total: number
          recebida_em: string
          supply_pedido_compra_id: string
          valor_a_pagar: number | null
          valor_a_recuperar: number
          valor_faltante: number | null
          valor_total: number | null
        }
        ComputedFields: never
        Insert: {
          aplicada_em?: string | null
          compra_numero?: string | null
          empresa_id?: string | null
          encerrada_em: string
          evento_id: string
          motivo: string
          quantidade_final: number
          quantidade_total: number
          recebida_em?: string
          supply_pedido_compra_id: string
          valor_a_pagar?: number | null
          valor_a_recuperar?: number
          valor_faltante?: number | null
          valor_total?: number | null
        }
        Update: {
          aplicada_em?: string | null
          compra_numero?: string | null
          empresa_id?: string | null
          encerrada_em?: string
          evento_id?: string
          motivo?: string
          quantidade_final?: number
          quantidade_total?: number
          recebida_em?: string
          supply_pedido_compra_id?: string
          valor_a_pagar?: number | null
          valor_a_recuperar?: number
          valor_faltante?: number | null
          valor_total?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "compras_encerradas_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "compras_encerradas_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_fluxo_caixa"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "compras_encerradas_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_saldos_contas"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "compras_encerradas_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_tributario_dashboard"
            referencedColumns: ["empresa_id"]
          },
        ]
      }
      conciliacoes: {
        Row: {
          conta_bancaria_id: string | null
          created_at: string
          empresa_id: string | null
          id: string
          periodo_fim: string | null
          periodo_inicio: string | null
          status: string
          total_conciliados: number | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          conta_bancaria_id?: string | null
          created_at?: string
          empresa_id?: string | null
          id?: string
          periodo_fim?: string | null
          periodo_inicio?: string | null
          status?: string
          total_conciliados?: number | null
          user_id?: string
        }
        Update: {
          conta_bancaria_id?: string | null
          created_at?: string
          empresa_id?: string | null
          id?: string
          periodo_fim?: string | null
          periodo_inicio?: string | null
          status?: string
          total_conciliados?: number | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "conciliacoes_conta_bancaria_id_fkey"
            columns: ["conta_bancaria_id"]
            isOneToOne: false
            referencedRelation: "contas_bancarias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conciliacoes_conta_bancaria_id_fkey"
            columns: ["conta_bancaria_id"]
            isOneToOne: false
            referencedRelation: "vw_saldos_contas"
            referencedColumns: ["conta_bancaria_id"]
          },
          {
            foreignKeyName: "fk_conciliacoes_empresa"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_conciliacoes_empresa"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_fluxo_caixa"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "fk_conciliacoes_empresa"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_saldos_contas"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "fk_conciliacoes_empresa"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_tributario_dashboard"
            referencedColumns: ["empresa_id"]
          },
        ]
      }
      conciliacoes_parciais: {
        Row: {
          conta_pagar_id: string | null
          conta_receber_id: string | null
          created_at: string
          created_by: string
          id: string
          transacao_bancaria_id: string
          valor_parcial: number
        }
        ComputedFields: never
        Insert: {
          conta_pagar_id?: string | null
          conta_receber_id?: string | null
          created_at?: string
          created_by?: string
          id?: string
          transacao_bancaria_id: string
          valor_parcial: number
        }
        Update: {
          conta_pagar_id?: string | null
          conta_receber_id?: string | null
          created_at?: string
          created_by?: string
          id?: string
          transacao_bancaria_id?: string
          valor_parcial?: number
        }
        Relationships: []
      }
      configuracoes_aprovacao: {
        Row: {
          aprovadores_obrigatorios: number | null
          ativo: boolean | null
          created_at: string | null
          empresa_id: string | null
          id: string
          modulo: string | null
          updated_at: string | null
          valor_minimo: number | null
          valor_minimo_aprovacao: number | null
        }
        ComputedFields: never
        Insert: {
          aprovadores_obrigatorios?: number | null
          ativo?: boolean | null
          created_at?: string | null
          empresa_id?: string | null
          id?: string
          modulo?: string | null
          updated_at?: string | null
          valor_minimo?: number | null
          valor_minimo_aprovacao?: number | null
        }
        Update: {
          aprovadores_obrigatorios?: number | null
          ativo?: boolean | null
          created_at?: string | null
          empresa_id?: string | null
          id?: string
          modulo?: string | null
          updated_at?: string | null
          valor_minimo?: number | null
          valor_minimo_aprovacao?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "configuracoes_aprovacao_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "configuracoes_aprovacao_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_fluxo_caixa"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "configuracoes_aprovacao_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_saldos_contas"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "configuracoes_aprovacao_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_tributario_dashboard"
            referencedColumns: ["empresa_id"]
          },
        ]
      }
      configuracoes_duplicidade: {
        Row: {
          ativo: boolean
          campos_validacao: NonNullable<Json>
          created_at: string
          criado_por: string | null
          empresa_id: string | null
          fuzzy_matching: boolean
          id: string
          tolerancia_dias: number
          versao: number
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          campos_validacao?: NonNullable<Json>
          created_at?: string
          criado_por?: string | null
          empresa_id?: string | null
          fuzzy_matching?: boolean
          id?: string
          tolerancia_dias?: number
          versao?: number
        }
        Update: {
          ativo?: boolean
          campos_validacao?: NonNullable<Json>
          created_at?: string
          criado_por?: string | null
          empresa_id?: string | null
          fuzzy_matching?: boolean
          id?: string
          tolerancia_dias?: number
          versao?: number
        }
        Relationships: []
      }
      conformidade_snapshots: {
        Row: {
          competencia: string
          created_at: string
          empresa_id: string
          entregues: number
          entregues_com_atraso: number
          gerado_por: string | null
          id: string
          multa_registrada: number
          nivel: string
          pontualidade: number
          score: number
          total_obrigacoes: number
          updated_at: string
          vencidas_pendentes: number
        }
        ComputedFields: never
        Insert: {
          competencia: string
          created_at?: string
          empresa_id: string
          entregues?: number
          entregues_com_atraso?: number
          gerado_por?: string | null
          id?: string
          multa_registrada?: number
          nivel: string
          pontualidade?: number
          score: number
          total_obrigacoes?: number
          updated_at?: string
          vencidas_pendentes?: number
        }
        Update: {
          competencia?: string
          created_at?: string
          empresa_id?: string
          entregues?: number
          entregues_com_atraso?: number
          gerado_por?: string | null
          id?: string
          multa_registrada?: number
          nivel?: string
          pontualidade?: number
          score?: number
          total_obrigacoes?: number
          updated_at?: string
          vencidas_pendentes?: number
        }
        Relationships: [
          {
            foreignKeyName: "conformidade_snapshots_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conformidade_snapshots_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_fluxo_caixa"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "conformidade_snapshots_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_saldos_contas"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "conformidade_snapshots_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_tributario_dashboard"
            referencedColumns: ["empresa_id"]
          },
        ]
      }
      contas_bancarias: {
        Row: {
          agencia: string | null
          ativo: boolean | null
          banco: string | null
          codigo_banco: string | null
          configuracoes_conciliacao: Json | null
          configuracoes_roteamento: Json | null
          conta: string | null
          cor: string | null
          created_at: string | null
          empresa_id: string
          id: string
          nome: string | null
          numero_conta: string | null
          saldo_atual: number
          saldo_disponivel: number | null
          saldo_inicial: number | null
          tipo_conta: string | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          agencia?: string | null
          ativo?: boolean | null
          banco?: string | null
          codigo_banco?: string | null
          configuracoes_conciliacao?: Json | null
          configuracoes_roteamento?: Json | null
          conta?: string | null
          cor?: string | null
          created_at?: string | null
          empresa_id: string
          id?: string
          nome?: string | null
          numero_conta?: string | null
          saldo_atual?: number
          saldo_disponivel?: number | null
          saldo_inicial?: number | null
          tipo_conta?: string | null
          updated_at?: string | null
        }
        Update: {
          agencia?: string | null
          ativo?: boolean | null
          banco?: string | null
          codigo_banco?: string | null
          configuracoes_conciliacao?: Json | null
          configuracoes_roteamento?: Json | null
          conta?: string | null
          cor?: string | null
          created_at?: string | null
          empresa_id?: string
          id?: string
          nome?: string | null
          numero_conta?: string | null
          saldo_atual?: number
          saldo_disponivel?: number | null
          saldo_inicial?: number | null
          tipo_conta?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "contas_bancarias_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contas_bancarias_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_fluxo_caixa"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "contas_bancarias_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_saldos_contas"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "contas_bancarias_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_tributario_dashboard"
            referencedColumns: ["empresa_id"]
          },
        ]
      }
      contas_pagar: {
        Row: {
          anexo_url: string | null
          aprovado_por: string | null
          categoria: string | null
          categoria_id: string | null
          categoria_nome: string | null
          centro_custo_id: string | null
          centro_resultado: string | null
          codigo_barras: string | null
          conta_bancaria_id: string | null
          created_at: string | null
          data_emissao: string | null
          data_pagamento: string | null
          data_vencimento: string
          deleted_at: string | null
          desconto: number | null
          descricao: string
          empresa_id: string
          forma_pagamento: string | null
          fornecedor_documento: string | null
          fornecedor_id: string | null
          fornecedor_nome: string | null
          id: string
          idempotency_key: string | null
          juros: number | null
          metadata: Json | null
          multa: number | null
          numero_documento: string | null
          observacoes: string | null
          parcela_atual: number | null
          recorrente: boolean | null
          status: string | null
          tags: string[] | null
          tipo_cobranca: string | null
          total_parcelas: number | null
          transacao_conciliada_id: string | null
          updated_at: string | null
          user_id: string | null
          valor: number
          valor_ajuste_conciliacao: number | null
          valor_pago: number | null
          avaliar_regras_duplicidade_pagar: {
            o_campos: string[]
            o_conflito_id: string
            o_origem: string
            o_tempo_minutos: number
          } | null
        }
        ComputedFields: "avaliar_regras_duplicidade_pagar"
        Insert: {
          anexo_url?: string | null
          aprovado_por?: string | null
          categoria?: string | null
          categoria_id?: string | null
          categoria_nome?: string | null
          centro_custo_id?: string | null
          centro_resultado?: string | null
          codigo_barras?: string | null
          conta_bancaria_id?: string | null
          created_at?: string | null
          data_emissao?: string | null
          data_pagamento?: string | null
          data_vencimento: string
          deleted_at?: string | null
          desconto?: number | null
          descricao: string
          empresa_id: string
          forma_pagamento?: string | null
          fornecedor_documento?: string | null
          fornecedor_id?: string | null
          fornecedor_nome?: string | null
          id?: string
          idempotency_key?: string | null
          juros?: number | null
          metadata?: Json | null
          multa?: number | null
          numero_documento?: string | null
          observacoes?: string | null
          parcela_atual?: number | null
          recorrente?: boolean | null
          status?: string | null
          tags?: string[] | null
          tipo_cobranca?: string | null
          total_parcelas?: number | null
          transacao_conciliada_id?: string | null
          updated_at?: string | null
          user_id?: string | null
          valor: number
          valor_ajuste_conciliacao?: number | null
          valor_pago?: number | null
        }
        Update: {
          anexo_url?: string | null
          aprovado_por?: string | null
          categoria?: string | null
          categoria_id?: string | null
          categoria_nome?: string | null
          centro_custo_id?: string | null
          centro_resultado?: string | null
          codigo_barras?: string | null
          conta_bancaria_id?: string | null
          created_at?: string | null
          data_emissao?: string | null
          data_pagamento?: string | null
          data_vencimento?: string
          deleted_at?: string | null
          desconto?: number | null
          descricao?: string
          empresa_id?: string
          forma_pagamento?: string | null
          fornecedor_documento?: string | null
          fornecedor_id?: string | null
          fornecedor_nome?: string | null
          id?: string
          idempotency_key?: string | null
          juros?: number | null
          metadata?: Json | null
          multa?: number | null
          numero_documento?: string | null
          observacoes?: string | null
          parcela_atual?: number | null
          recorrente?: boolean | null
          status?: string | null
          tags?: string[] | null
          tipo_cobranca?: string | null
          total_parcelas?: number | null
          transacao_conciliada_id?: string | null
          updated_at?: string | null
          user_id?: string | null
          valor?: number
          valor_ajuste_conciliacao?: number | null
          valor_pago?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "contas_pagar_categoria_id_fkey"
            columns: ["categoria_id"]
            isOneToOne: false
            referencedRelation: "categorias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contas_pagar_centro_custo_id_fkey"
            columns: ["centro_custo_id"]
            isOneToOne: false
            referencedRelation: "centros_custo"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contas_pagar_conta_bancaria_id_fkey"
            columns: ["conta_bancaria_id"]
            isOneToOne: false
            referencedRelation: "contas_bancarias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contas_pagar_conta_bancaria_id_fkey"
            columns: ["conta_bancaria_id"]
            isOneToOne: false
            referencedRelation: "vw_saldos_contas"
            referencedColumns: ["conta_bancaria_id"]
          },
          {
            foreignKeyName: "contas_pagar_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contas_pagar_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_fluxo_caixa"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "contas_pagar_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_saldos_contas"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "contas_pagar_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_tributario_dashboard"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "contas_pagar_fornecedor_id_fkey"
            columns: ["fornecedor_id"]
            isOneToOne: false
            referencedRelation: "fornecedores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_contas_pagar_transacao_conciliada"
            columns: ["transacao_conciliada_id"]
            isOneToOne: false
            referencedRelation: "transacoes_bancarias"
            referencedColumns: ["id"]
          },
        ]
      }
      contas_receber: {
        Row: {
          anexo_url: string | null
          bitrix_deal_id: string | null
          bitrix_exportado_em: string | null
          categoria_id: string | null
          categoria_nome: string | null
          centro_custo_id: string | null
          chave_pix: string | null
          cliente_id: string | null
          cliente_nome: string | null
          codigo_barras: string | null
          conta_bancaria_id: string | null
          correlation_key: string | null
          created_at: string | null
          data_emissao: string | null
          data_recebimento: string | null
          data_vencimento: string
          deleted_at: string | null
          desconto: number | null
          descricao: string
          empresa_id: string
          etapa_cobranca: string | null
          forma_recebimento: string | null
          frequencia_recorrencia: string | null
          id: string
          juros: number | null
          link_boleto: string | null
          metadata: Json | null
          multa: number | null
          numero_documento: string | null
          numero_parcela_atual: number | null
          observacoes: string | null
          origem: string | null
          parcela_atual: number | null
          pedido_numero: string | null
          recorrente: boolean | null
          referencia_externa: string | null
          score: number | null
          status: string | null
          tipo_cobranca: string | null
          total_parcelas: number | null
          transacao_conciliada_id: string | null
          updated_at: string | null
          user_id: string | null
          valor: number
          valor_ajuste_conciliacao: number | null
          valor_desconto: number | null
          valor_final: number | null
          valor_recebido: number | null
          vendedor_id: string | null
        }
        ComputedFields: never
        Insert: {
          anexo_url?: string | null
          bitrix_deal_id?: string | null
          bitrix_exportado_em?: string | null
          categoria_id?: string | null
          categoria_nome?: string | null
          centro_custo_id?: string | null
          chave_pix?: string | null
          cliente_id?: string | null
          cliente_nome?: string | null
          codigo_barras?: string | null
          conta_bancaria_id?: string | null
          correlation_key?: string | null
          created_at?: string | null
          data_emissao?: string | null
          data_recebimento?: string | null
          data_vencimento: string
          deleted_at?: string | null
          desconto?: number | null
          descricao: string
          empresa_id: string
          etapa_cobranca?: string | null
          forma_recebimento?: string | null
          frequencia_recorrencia?: string | null
          id?: string
          juros?: number | null
          link_boleto?: string | null
          metadata?: Json | null
          multa?: number | null
          numero_documento?: string | null
          numero_parcela_atual?: number | null
          observacoes?: string | null
          origem?: string | null
          parcela_atual?: number | null
          pedido_numero?: string | null
          recorrente?: boolean | null
          referencia_externa?: string | null
          score?: number | null
          status?: string | null
          tipo_cobranca?: string | null
          total_parcelas?: number | null
          transacao_conciliada_id?: string | null
          updated_at?: string | null
          user_id?: string | null
          valor: number
          valor_ajuste_conciliacao?: number | null
          valor_desconto?: number | null
          valor_final?: number | null
          valor_recebido?: number | null
          vendedor_id?: string | null
        }
        Update: {
          anexo_url?: string | null
          bitrix_deal_id?: string | null
          bitrix_exportado_em?: string | null
          categoria_id?: string | null
          categoria_nome?: string | null
          centro_custo_id?: string | null
          chave_pix?: string | null
          cliente_id?: string | null
          cliente_nome?: string | null
          codigo_barras?: string | null
          conta_bancaria_id?: string | null
          correlation_key?: string | null
          created_at?: string | null
          data_emissao?: string | null
          data_recebimento?: string | null
          data_vencimento?: string
          deleted_at?: string | null
          desconto?: number | null
          descricao?: string
          empresa_id?: string
          etapa_cobranca?: string | null
          forma_recebimento?: string | null
          frequencia_recorrencia?: string | null
          id?: string
          juros?: number | null
          link_boleto?: string | null
          metadata?: Json | null
          multa?: number | null
          numero_documento?: string | null
          numero_parcela_atual?: number | null
          observacoes?: string | null
          origem?: string | null
          parcela_atual?: number | null
          pedido_numero?: string | null
          recorrente?: boolean | null
          referencia_externa?: string | null
          score?: number | null
          status?: string | null
          tipo_cobranca?: string | null
          total_parcelas?: number | null
          transacao_conciliada_id?: string | null
          updated_at?: string | null
          user_id?: string | null
          valor?: number
          valor_ajuste_conciliacao?: number | null
          valor_desconto?: number | null
          valor_final?: number | null
          valor_recebido?: number | null
          vendedor_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "contas_receber_categoria_id_fkey"
            columns: ["categoria_id"]
            isOneToOne: false
            referencedRelation: "categorias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contas_receber_centro_custo_id_fkey"
            columns: ["centro_custo_id"]
            isOneToOne: false
            referencedRelation: "centros_custo"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contas_receber_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: false
            referencedRelation: "clientes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contas_receber_conta_bancaria_id_fkey"
            columns: ["conta_bancaria_id"]
            isOneToOne: false
            referencedRelation: "contas_bancarias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contas_receber_conta_bancaria_id_fkey"
            columns: ["conta_bancaria_id"]
            isOneToOne: false
            referencedRelation: "vw_saldos_contas"
            referencedColumns: ["conta_bancaria_id"]
          },
          {
            foreignKeyName: "contas_receber_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contas_receber_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_fluxo_caixa"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "contas_receber_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_saldos_contas"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "contas_receber_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_tributario_dashboard"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "fk_contas_receber_transacao_conciliada"
            columns: ["transacao_conciliada_id"]
            isOneToOne: false
            referencedRelation: "transacoes_bancarias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_contas_receber_vendedor"
            columns: ["vendedor_id"]
            isOneToOne: false
            referencedRelation: "vendedores"
            referencedColumns: ["id"]
          },
        ]
      }
      contratos: {
        Row: {
          cliente_id: string | null
          created_at: string | null
          created_by: string | null
          data_fim: string | null
          data_inicio: string | null
          descricao: string
          dias_aviso_renovacao: number | null
          empresa_id: string | null
          fornecedor_id: string | null
          id: string
          numero_contrato: string | null
          observacoes: string | null
          renovacao_automatica: boolean | null
          status: string | null
          tipo: string | null
          user_id: string | null
          valor_mensal: number | null
          valor_total: number | null
        }
        ComputedFields: never
        Insert: {
          cliente_id?: string | null
          created_at?: string | null
          created_by?: string | null
          data_fim?: string | null
          data_inicio?: string | null
          descricao: string
          dias_aviso_renovacao?: number | null
          empresa_id?: string | null
          fornecedor_id?: string | null
          id?: string
          numero_contrato?: string | null
          observacoes?: string | null
          renovacao_automatica?: boolean | null
          status?: string | null
          tipo?: string | null
          user_id?: string | null
          valor_mensal?: number | null
          valor_total?: number | null
        }
        Update: {
          cliente_id?: string | null
          created_at?: string | null
          created_by?: string | null
          data_fim?: string | null
          data_inicio?: string | null
          descricao?: string
          dias_aviso_renovacao?: number | null
          empresa_id?: string | null
          fornecedor_id?: string | null
          id?: string
          numero_contrato?: string | null
          observacoes?: string | null
          renovacao_automatica?: boolean | null
          status?: string | null
          tipo?: string | null
          user_id?: string | null
          valor_mensal?: number | null
          valor_total?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "contratos_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: false
            referencedRelation: "clientes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contratos_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contratos_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_fluxo_caixa"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "contratos_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_saldos_contas"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "contratos_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_tributario_dashboard"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "contratos_fornecedor_id_fkey"
            columns: ["fornecedor_id"]
            isOneToOne: false
            referencedRelation: "fornecedores"
            referencedColumns: ["id"]
          },
        ]
      }
      contratos_produzidos: {
        Row: {
          chave_negocio: string | null
          criado_em: string
          dono: string
          tipo: string
          versao: number
        }
        ComputedFields: never
        Insert: {
          chave_negocio?: string | null
          criado_em?: string
          dono: string
          tipo: string
          versao?: number
        }
        Update: {
          chave_negocio?: string | null
          criado_em?: string
          dono?: string
          tipo?: string
          versao?: number
        }
        Relationships: []
      }
      convites: {
        Row: {
          convidado_por: string
          created_at: string
          email_convidado: string
          expira_em: string
          id: string
          organizacao_id: string
          papel_proposto: Database["public"]["Enums"]["org_papel"]
          token: string
          utilizado_em: string | null
        }
        ComputedFields: never
        Insert: {
          convidado_por: string
          created_at?: string
          email_convidado: string
          expira_em?: string
          id?: string
          organizacao_id: string
          papel_proposto?: Database["public"]["Enums"]["org_papel"]
          token?: string
          utilizado_em?: string | null
        }
        Update: {
          convidado_por?: string
          created_at?: string
          email_convidado?: string
          expira_em?: string
          id?: string
          organizacao_id?: string
          papel_proposto?: Database["public"]["Enums"]["org_papel"]
          token?: string
          utilizado_em?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "convites_organizacao_id_fkey"
            columns: ["organizacao_id"]
            isOneToOne: false
            referencedRelation: "organizacoes"
            referencedColumns: ["id"]
          },
        ]
      }
      convites_contador: {
        Row: {
          accepted_at: string | null
          created_at: string
          created_by: string | null
          email: string
          empresa_id: string
          expires_at: string
          id: string
          nome: string | null
          revoked_at: string | null
          status: string
          token: string
          token_hash: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string | null
          created_at?: string
          created_by?: string | null
          email: string
          empresa_id: string
          expires_at?: string
          id?: string
          nome?: string | null
          revoked_at?: string | null
          status?: string
          token?: string
          token_hash: string
          updated_at?: string
        }
        Update: {
          accepted_at?: string | null
          created_at?: string
          created_by?: string | null
          email?: string
          empresa_id?: string
          expires_at?: string
          id?: string
          nome?: string | null
          revoked_at?: string | null
          status?: string
          token?: string
          token_hash?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "convites_contador_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "convites_contador_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_fluxo_caixa"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "convites_contador_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_saldos_contas"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "convites_contador_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_tributario_dashboard"
            referencedColumns: ["empresa_id"]
          },
        ]
      }
      creditos_tributarios: {
        Row: {
          aliquota: number | null
          ano_fato_gerador: number | null
          apuracao_id: string | null
          competencia_origem: string | null
          competencia_utilizacao: string | null
          created_at: string | null
          data_origem: string
          documento_chave: string | null
          documento_numero: string | null
          documento_tipo: string | null
          efeito_tributario: boolean
          empresa_id: string | null
          fornecedor_cnpj: string | null
          fornecedor_id: string | null
          fornecedor_nome: string | null
          id: string
          nota_fiscal_id: string | null
          observacoes: string | null
          origem: Database["public"]["Enums"]["origem_credito_tributario"]
          saldo_disponivel: number
          status: string | null
          tipo_credito: string | null
          tipo_tributo: string
          updated_at: string
          valor_base: number | null
          valor_credito: number | null
          valor_utilizado: number | null
        }
        ComputedFields: never
        Insert: {
          aliquota?: number | null
          ano_fato_gerador?: number | null
          apuracao_id?: string | null
          competencia_origem?: string | null
          competencia_utilizacao?: string | null
          created_at?: string | null
          data_origem?: string
          documento_chave?: string | null
          documento_numero?: string | null
          documento_tipo?: string | null
          efeito_tributario?: boolean
          empresa_id?: string | null
          fornecedor_cnpj?: string | null
          fornecedor_id?: string | null
          fornecedor_nome?: string | null
          id?: string
          nota_fiscal_id?: string | null
          observacoes?: string | null
          origem?: Database["public"]["Enums"]["origem_credito_tributario"]
          saldo_disponivel?: number
          status?: string | null
          tipo_credito?: string | null
          tipo_tributo: string
          updated_at?: string
          valor_base?: number | null
          valor_credito?: number | null
          valor_utilizado?: number | null
        }
        Update: {
          aliquota?: number | null
          ano_fato_gerador?: number | null
          apuracao_id?: string | null
          competencia_origem?: string | null
          competencia_utilizacao?: string | null
          created_at?: string | null
          data_origem?: string
          documento_chave?: string | null
          documento_numero?: string | null
          documento_tipo?: string | null
          efeito_tributario?: boolean
          empresa_id?: string | null
          fornecedor_cnpj?: string | null
          fornecedor_id?: string | null
          fornecedor_nome?: string | null
          id?: string
          nota_fiscal_id?: string | null
          observacoes?: string | null
          origem?: Database["public"]["Enums"]["origem_credito_tributario"]
          saldo_disponivel?: number
          status?: string | null
          tipo_credito?: string | null
          tipo_tributo?: string
          updated_at?: string
          valor_base?: number | null
          valor_credito?: number | null
          valor_utilizado?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "creditos_tributarios_apuracao_id_fkey"
            columns: ["apuracao_id"]
            isOneToOne: false
            referencedRelation: "apuracoes_tributarias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "creditos_tributarios_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "creditos_tributarios_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_fluxo_caixa"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "creditos_tributarios_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_saldos_contas"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "creditos_tributarios_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_tributario_dashboard"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "creditos_tributarios_fornecedor_id_fkey"
            columns: ["fornecedor_id"]
            isOneToOne: false
            referencedRelation: "fornecedores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "creditos_tributarios_nota_fiscal_id_fkey"
            columns: ["nota_fiscal_id"]
            isOneToOne: false
            referencedRelation: "notas_fiscais"
            referencedColumns: ["id"]
          },
        ]
      }
      cron_job_logs: {
        Row: {
          completed_at: string | null
          created_at: string
          duration_ms: number | null
          error_message: string | null
          executed_at: string
          id: string
          job_name: string
          result: Json | null
          success: boolean | null
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          created_at?: string
          duration_ms?: number | null
          error_message?: string | null
          executed_at?: string
          id?: string
          job_name: string
          result?: Json | null
          success?: boolean | null
        }
        Update: {
          completed_at?: string | null
          created_at?: string
          duration_ms?: number | null
          error_message?: string | null
          executed_at?: string
          id?: string
          job_name?: string
          result?: Json | null
          success?: boolean | null
        }
        Relationships: []
      }
      custom_field_definitions: {
        Row: {
          active: boolean | null
          created_at: string | null
          empresa_id: string | null
          entity_type: string
          field_type: string
          id: string
          label: string
          name: string
          options: Json | null
          placeholder: string | null
          required: boolean | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          active?: boolean | null
          created_at?: string | null
          empresa_id?: string | null
          entity_type: string
          field_type?: string
          id?: string
          label: string
          name: string
          options?: Json | null
          placeholder?: string | null
          required?: boolean | null
          updated_at?: string | null
        }
        Update: {
          active?: boolean | null
          created_at?: string | null
          empresa_id?: string | null
          entity_type?: string
          field_type?: string
          id?: string
          label?: string
          name?: string
          options?: Json | null
          placeholder?: string | null
          required?: boolean | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "custom_field_definitions_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "custom_field_definitions_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_fluxo_caixa"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "custom_field_definitions_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_saldos_contas"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "custom_field_definitions_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_tributario_dashboard"
            referencedColumns: ["empresa_id"]
          },
        ]
      }
      custom_field_values: {
        Row: {
          created_at: string | null
          definition_id: string | null
          entity_id: string
          field_value: string | null
          id: string
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          definition_id?: string | null
          entity_id: string
          field_value?: string | null
          id?: string
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          definition_id?: string | null
          entity_id?: string
          field_value?: string | null
          id?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "custom_field_values_definition_id_fkey"
            columns: ["definition_id"]
            isOneToOne: false
            referencedRelation: "custom_field_definitions"
            referencedColumns: ["id"]
          },
        ]
      }
      darfs: {
        Row: {
          alerta_id: string | null
          codigo_barras: string | null
          codigo_receita: string | null
          competencia: string | null
          created_at: string | null
          data_pagamento: string | null
          data_vencimento: string | null
          descricao_receita: string | null
          empresa_id: string | null
          id: string
          linha_digitavel: string | null
          periodo_apuracao: string | null
          retencoes_ids: string[]
          status: string
          updated_at: string
          valor_juros: number
          valor_multa: number
          valor_principal: number | null
          valor_total: number | null
        }
        ComputedFields: never
        Insert: {
          alerta_id?: string | null
          codigo_barras?: string | null
          codigo_receita?: string | null
          competencia?: string | null
          created_at?: string | null
          data_pagamento?: string | null
          data_vencimento?: string | null
          descricao_receita?: string | null
          empresa_id?: string | null
          id?: string
          linha_digitavel?: string | null
          periodo_apuracao?: string | null
          retencoes_ids?: string[]
          status?: string
          updated_at?: string
          valor_juros?: number
          valor_multa?: number
          valor_principal?: number | null
          valor_total?: number | null
        }
        Update: {
          alerta_id?: string | null
          codigo_barras?: string | null
          codigo_receita?: string | null
          competencia?: string | null
          created_at?: string | null
          data_pagamento?: string | null
          data_vencimento?: string | null
          descricao_receita?: string | null
          empresa_id?: string | null
          id?: string
          linha_digitavel?: string | null
          periodo_apuracao?: string | null
          retencoes_ids?: string[]
          status?: string
          updated_at?: string
          valor_juros?: number
          valor_multa?: number
          valor_principal?: number | null
          valor_total?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "darfs_alerta_id_fkey"
            columns: ["alerta_id"]
            isOneToOne: false
            referencedRelation: "alertas_tributarios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "darfs_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "darfs_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_fluxo_caixa"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "darfs_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_saldos_contas"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "darfs_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_tributario_dashboard"
            referencedColumns: ["empresa_id"]
          },
        ]
      }
      devolucoes_sinal: {
        Row: {
          cliente_id: string | null
          cliente_nome: string | null
          conta_pagar_id: string
          criado_em: string
          criado_por: string
          devolvida_em: string | null
          empresa_id: string
          id: string
          motivo: string
          pedido_numero: string | null
          status: string
          valor: number
        }
        ComputedFields: never
        Insert: {
          cliente_id?: string | null
          cliente_nome?: string | null
          conta_pagar_id: string
          criado_em?: string
          criado_por: string
          devolvida_em?: string | null
          empresa_id: string
          id?: string
          motivo: string
          pedido_numero?: string | null
          status?: string
          valor: number
        }
        Update: {
          cliente_id?: string | null
          cliente_nome?: string | null
          conta_pagar_id?: string
          criado_em?: string
          criado_por?: string
          devolvida_em?: string | null
          empresa_id?: string
          id?: string
          motivo?: string
          pedido_numero?: string | null
          status?: string
          valor?: number
        }
        Relationships: [
          {
            foreignKeyName: "devolucoes_sinal_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: false
            referencedRelation: "clientes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "devolucoes_sinal_conta_pagar_id_fkey"
            columns: ["conta_pagar_id"]
            isOneToOne: true
            referencedRelation: "contas_pagar"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "devolucoes_sinal_conta_pagar_id_fkey"
            columns: ["conta_pagar_id"]
            isOneToOne: true
            referencedRelation: "vw_contas_pagar_painel"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "devolucoes_sinal_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "devolucoes_sinal_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_fluxo_caixa"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "devolucoes_sinal_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_saldos_contas"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "devolucoes_sinal_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_tributario_dashboard"
            referencedColumns: ["empresa_id"]
          },
        ]
      }
      devolucoes_sinal_historico: {
        Row: {
          acao: string
          criado_em: string
          detalhe: string | null
          devolucao_id: string
          id: string
          usuario_id: string | null
        }
        ComputedFields: never
        Insert: {
          acao: string
          criado_em?: string
          detalhe?: string | null
          devolucao_id: string
          id?: string
          usuario_id?: string | null
        }
        Update: {
          acao?: string
          criado_em?: string
          detalhe?: string | null
          devolucao_id?: string
          id?: string
          usuario_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "devolucoes_sinal_historico_devolucao_id_fkey"
            columns: ["devolucao_id"]
            isOneToOne: false
            referencedRelation: "devolucoes_sinal"
            referencedColumns: ["id"]
          },
        ]
      }
      devolucoes_sinal_titulos: {
        Row: {
          conta_receber_id: string
          devolucao_id: string
          valor: number
        }
        ComputedFields: never
        Insert: {
          conta_receber_id: string
          devolucao_id: string
          valor: number
        }
        Update: {
          conta_receber_id?: string
          devolucao_id?: string
          valor?: number
        }
        Relationships: [
          {
            foreignKeyName: "devolucoes_sinal_titulos_conta_receber_id_fkey"
            columns: ["conta_receber_id"]
            isOneToOne: false
            referencedRelation: "contas_receber"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "devolucoes_sinal_titulos_conta_receber_id_fkey"
            columns: ["conta_receber_id"]
            isOneToOne: false
            referencedRelation: "vw_contas_receber_painel"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "devolucoes_sinal_titulos_devolucao_id_fkey"
            columns: ["devolucao_id"]
            isOneToOne: false
            referencedRelation: "devolucoes_sinal"
            referencedColumns: ["id"]
          },
        ]
      }
      digest_envios_log: {
        Row: {
          created_at: string
          duplicado: boolean
          email: string
          erro: string | null
          execucao_id: string
          hash_conteudo: string | null
          id: string
          motivo: string | null
          multa_total: number
          severidade_maxima: string | null
          simulado: boolean
          situacao: string
          total_alertas: number
          total_empresas: number
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          duplicado?: boolean
          email: string
          erro?: string | null
          execucao_id: string
          hash_conteudo?: string | null
          id?: string
          motivo?: string | null
          multa_total?: number
          severidade_maxima?: string | null
          simulado?: boolean
          situacao: string
          total_alertas?: number
          total_empresas?: number
          user_id?: string | null
        }
        Update: {
          created_at?: string
          duplicado?: boolean
          email?: string
          erro?: string | null
          execucao_id?: string
          hash_conteudo?: string | null
          id?: string
          motivo?: string | null
          multa_total?: number
          severidade_maxima?: string | null
          simulado?: boolean
          situacao?: string
          total_alertas?: number
          total_empresas?: number
          user_id?: string | null
        }
        Relationships: []
      }
      dispositivos_conhecidos: {
        Row: {
          browser: string | null
          device_fingerprint: string | null
          device_name: string | null
          device_type: string | null
          id: string
          is_trusted: boolean | null
          last_login: string | null
          last_seen_at: string | null
          os: string | null
          user_agent: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          browser?: string | null
          device_fingerprint?: string | null
          device_name?: string | null
          device_type?: string | null
          id?: string
          is_trusted?: boolean | null
          last_login?: string | null
          last_seen_at?: string | null
          os?: string | null
          user_agent?: string | null
          user_id?: string | null
        }
        Update: {
          browser?: string | null
          device_fingerprint?: string | null
          device_name?: string | null
          device_type?: string | null
          id?: string
          is_trusted?: boolean | null
          last_login?: string | null
          last_seen_at?: string | null
          os?: string | null
          user_agent?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      divergencias_conciliacao: {
        Row: {
          conta_bancaria_id: string | null
          created_at: string | null
          descricao: string | null
          empresa_id: string | null
          id: string
          recomendacao: string | null
          resolvida: boolean | null
          resolvida_em: string | null
          resolvida_por: string | null
          resolvido: boolean
          resolvido_em: string | null
          resolvido_por: string | null
          status: string
          tipo_divergencia: string | null
          transacao_id: string | null
          valor_divergencia: number | null
        }
        ComputedFields: never
        Insert: {
          conta_bancaria_id?: string | null
          created_at?: string | null
          descricao?: string | null
          empresa_id?: string | null
          id?: string
          recomendacao?: string | null
          resolvida?: boolean | null
          resolvida_em?: string | null
          resolvida_por?: string | null
          resolvido?: boolean
          resolvido_em?: string | null
          resolvido_por?: string | null
          status?: string
          tipo_divergencia?: string | null
          transacao_id?: string | null
          valor_divergencia?: number | null
        }
        Update: {
          conta_bancaria_id?: string | null
          created_at?: string | null
          descricao?: string | null
          empresa_id?: string | null
          id?: string
          recomendacao?: string | null
          resolvida?: boolean | null
          resolvida_em?: string | null
          resolvida_por?: string | null
          resolvido?: boolean
          resolvido_em?: string | null
          resolvido_por?: string | null
          status?: string
          tipo_divergencia?: string | null
          transacao_id?: string | null
          valor_divergencia?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "divergencias_conciliacao_conta_bancaria_id_fkey"
            columns: ["conta_bancaria_id"]
            isOneToOne: false
            referencedRelation: "contas_bancarias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "divergencias_conciliacao_conta_bancaria_id_fkey"
            columns: ["conta_bancaria_id"]
            isOneToOne: false
            referencedRelation: "vw_saldos_contas"
            referencedColumns: ["conta_bancaria_id"]
          },
          {
            foreignKeyName: "divergencias_conciliacao_transacao_id_fkey"
            columns: ["transacao_id"]
            isOneToOne: false
            referencedRelation: "transacoes_bancarias"
            referencedColumns: ["id"]
          },
        ]
      }
      edge_function_logs: {
        Row: {
          created_at: string
          duration_ms: number | null
          error_message: string | null
          event: string | null
          function_name: string
          id: string
          level: string
          metadata: Json | null
          status_code: number | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          duration_ms?: number | null
          error_message?: string | null
          event?: string | null
          function_name: string
          id?: string
          level?: string
          metadata?: Json | null
          status_code?: number | null
          user_id?: string | null
        }
        Update: {
          created_at?: string
          duration_ms?: number | null
          error_message?: string | null
          event?: string | null
          function_name?: string
          id?: string
          level?: string
          metadata?: Json | null
          status_code?: number | null
          user_id?: string | null
        }
        Relationships: []
      }
      elisao_alertas: {
        Row: {
          contexto: Json | null
          created_at: string
          descricao: string | null
          empresa_id: string
          id: string
          lido: boolean
          mensagem: string | null
          referencia_id: string | null
          resolvido: boolean
          resolvido_em: string | null
          severidade: string
          tipo: string
          tipo_divergencia: string | null
          titulo: string
          updated_at: string
          valor_estimado: number | null
        }
        ComputedFields: never
        Insert: {
          contexto?: Json | null
          created_at?: string
          descricao?: string | null
          empresa_id: string
          id?: string
          lido?: boolean
          mensagem?: string | null
          referencia_id?: string | null
          resolvido?: boolean
          resolvido_em?: string | null
          severidade?: string
          tipo: string
          tipo_divergencia?: string | null
          titulo: string
          updated_at?: string
          valor_estimado?: number | null
        }
        Update: {
          contexto?: Json | null
          created_at?: string
          descricao?: string | null
          empresa_id?: string
          id?: string
          lido?: boolean
          mensagem?: string | null
          referencia_id?: string | null
          resolvido?: boolean
          resolvido_em?: string | null
          severidade?: string
          tipo?: string
          tipo_divergencia?: string | null
          titulo?: string
          updated_at?: string
          valor_estimado?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "elisao_alertas_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "elisao_alertas_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_fluxo_caixa"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "elisao_alertas_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_saldos_contas"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "elisao_alertas_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_tributario_dashboard"
            referencedColumns: ["empresa_id"]
          },
        ]
      }
      elisao_creditos_auditoria: {
        Row: {
          aprovador_id: string | null
          created_at: string
          cst_csosn: string | null
          data_aprovacao: string | null
          divergencias_detectadas: NonNullable<Json>
          empresa_id: string
          historico_decisoes: NonNullable<Json>
          id: string
          metodologia_aplicada: string | null
          motivo_rejeicao: string | null
          ncm: string | null
          nota_fiscal_id: string | null
          nota_id: string | null
          observacoes: string | null
          regra_id: string | null
          score_confianca: number | null
          status_aprovacao: string
          updated_at: string
          valor_base: number
          valor_credito: number
          valor_credito_calculado: number
        }
        ComputedFields: never
        Insert: {
          aprovador_id?: string | null
          created_at?: string
          cst_csosn?: string | null
          data_aprovacao?: string | null
          divergencias_detectadas?: NonNullable<Json>
          empresa_id: string
          historico_decisoes?: NonNullable<Json>
          id?: string
          metodologia_aplicada?: string | null
          motivo_rejeicao?: string | null
          ncm?: string | null
          nota_fiscal_id?: string | null
          nota_id?: string | null
          observacoes?: string | null
          regra_id?: string | null
          score_confianca?: number | null
          status_aprovacao?: string
          updated_at?: string
          valor_base?: number
          valor_credito?: number
          valor_credito_calculado?: number
        }
        Update: {
          aprovador_id?: string | null
          created_at?: string
          cst_csosn?: string | null
          data_aprovacao?: string | null
          divergencias_detectadas?: NonNullable<Json>
          empresa_id?: string
          historico_decisoes?: NonNullable<Json>
          id?: string
          metodologia_aplicada?: string | null
          motivo_rejeicao?: string | null
          ncm?: string | null
          nota_fiscal_id?: string | null
          nota_id?: string | null
          observacoes?: string | null
          regra_id?: string | null
          score_confianca?: number | null
          status_aprovacao?: string
          updated_at?: string
          valor_base?: number
          valor_credito?: number
          valor_credito_calculado?: number
        }
        Relationships: [
          {
            foreignKeyName: "elisao_creditos_auditoria_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "elisao_creditos_auditoria_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_fluxo_caixa"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "elisao_creditos_auditoria_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_saldos_contas"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "elisao_creditos_auditoria_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_tributario_dashboard"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "elisao_creditos_auditoria_nota_fiscal_id_fkey"
            columns: ["nota_fiscal_id"]
            isOneToOne: false
            referencedRelation: "notas_fiscais_ocr"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "elisao_creditos_auditoria_regra_id_fkey"
            columns: ["regra_id"]
            isOneToOne: false
            referencedRelation: "elisao_regras_creditos"
            referencedColumns: ["id"]
          },
        ]
      }
      elisao_regras_creditos: {
        Row: {
          aliquota: number | null
          ativo: boolean
          base_legal: string | null
          codigo: string
          created_at: string
          cst_csosn: string | null
          descricao: string | null
          fundamento_legal: string | null
          id: string
          metodologia: string | null
          ncm: string | null
          ncm_prefixo: string | null
          nome: string
          tipo_credito: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          aliquota?: number | null
          ativo?: boolean
          base_legal?: string | null
          codigo: string
          created_at?: string
          cst_csosn?: string | null
          descricao?: string | null
          fundamento_legal?: string | null
          id?: string
          metodologia?: string | null
          ncm?: string | null
          ncm_prefixo?: string | null
          nome: string
          tipo_credito?: string | null
          updated_at?: string
        }
        Update: {
          aliquota?: number | null
          ativo?: boolean
          base_legal?: string | null
          codigo?: string
          created_at?: string
          cst_csosn?: string | null
          descricao?: string | null
          fundamento_legal?: string | null
          id?: string
          metodologia?: string | null
          ncm?: string | null
          ncm_prefixo?: string | null
          nome?: string
          tipo_credito?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      elisao_simulacoes_regime: {
        Row: {
          ano_referencia: number | null
          carga_atual: number
          carga_simulada: number
          created_at: string
          created_by: string | null
          detalhes: Json | null
          economia_estimada: number | null
          empresa_id: string
          id: string
          premissas: NonNullable<Json>
          regime_atual: string | null
          regime_simulado: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          ano_referencia?: number | null
          carga_atual?: number
          carga_simulada?: number
          created_at?: string
          created_by?: string | null
          detalhes?: Json | null
          economia_estimada?: number | null
          empresa_id: string
          id?: string
          premissas?: NonNullable<Json>
          regime_atual?: string | null
          regime_simulado?: string | null
          updated_at?: string
        }
        Update: {
          ano_referencia?: number | null
          carga_atual?: number
          carga_simulada?: number
          created_at?: string
          created_by?: string | null
          detalhes?: Json | null
          economia_estimada?: number | null
          empresa_id?: string
          id?: string
          premissas?: NonNullable<Json>
          regime_atual?: string | null
          regime_simulado?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "elisao_simulacoes_regime_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "elisao_simulacoes_regime_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_fluxo_caixa"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "elisao_simulacoes_regime_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_saldos_contas"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "elisao_simulacoes_regime_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_tributario_dashboard"
            referencedColumns: ["empresa_id"]
          },
        ]
      }
      elisao_tarefas_acionaveis: {
        Row: {
          bitrix_sync_erro: string | null
          bitrix_sync_status: string | null
          bitrix_task_id: string | null
          checklist: NonNullable<Json>
          created_at: string
          data_vencimento: string | null
          descricao: string | null
          economia_associada: number | null
          empresa_id: string
          id: string
          prazo: string | null
          responsavel_id: string | null
          sincronizado_em: string | null
          status: string
          tipo: string
          tipo_oportunidade: string
          titulo: string
          updated_at: string
          valor_envolvido: number | null
        }
        ComputedFields: never
        Insert: {
          bitrix_sync_erro?: string | null
          bitrix_sync_status?: string | null
          bitrix_task_id?: string | null
          checklist?: NonNullable<Json>
          created_at?: string
          data_vencimento?: string | null
          descricao?: string | null
          economia_associada?: number | null
          empresa_id: string
          id?: string
          prazo?: string | null
          responsavel_id?: string | null
          sincronizado_em?: string | null
          status?: string
          tipo?: string
          tipo_oportunidade?: string
          titulo: string
          updated_at?: string
          valor_envolvido?: number | null
        }
        Update: {
          bitrix_sync_erro?: string | null
          bitrix_sync_status?: string | null
          bitrix_task_id?: string | null
          checklist?: NonNullable<Json>
          created_at?: string
          data_vencimento?: string | null
          descricao?: string | null
          economia_associada?: number | null
          empresa_id?: string
          id?: string
          prazo?: string | null
          responsavel_id?: string | null
          sincronizado_em?: string | null
          status?: string
          tipo?: string
          tipo_oportunidade?: string
          titulo?: string
          updated_at?: string
          valor_envolvido?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "elisao_tarefas_acionaveis_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "elisao_tarefas_acionaveis_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_fluxo_caixa"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "elisao_tarefas_acionaveis_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_saldos_contas"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "elisao_tarefas_acionaveis_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_tributario_dashboard"
            referencedColumns: ["empresa_id"]
          },
        ]
      }
      email_verifications: {
        Row: {
          created_at: string | null
          email: string
          expires_at: string
          id: string
          token_hash: string
          user_id: string
          verified_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          email: string
          expires_at: string
          id?: string
          token_hash: string
          user_id: string
          verified_at?: string | null
        }
        Update: {
          created_at?: string | null
          email?: string
          expires_at?: string
          id?: string
          token_hash?: string
          user_id?: string
          verified_at?: string | null
        }
        Relationships: []
      }
      empresas: {
        Row: {
          aliquota_rat: number | null
          aliquota_terceiros: number | null
          ativo: boolean
          bairro: string | null
          cep: string | null
          cidade: string | null
          cnae_principal: string | null
          cnpj: string | null
          codigo_fpas: string | null
          cor_hex: string | null
          created_at: string
          credito_icms: number | null
          email: string | null
          endereco: string | null
          estado: string | null
          id: string
          inscricao_estadual: string | null
          inscricao_municipal: string | null
          is_padrao: boolean
          logo_url: string | null
          nome_fantasia: string | null
          razao_social: string
          regime_tributario: string | null
          sigla: string | null
          telefone: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          aliquota_rat?: number | null
          aliquota_terceiros?: number | null
          ativo?: boolean
          bairro?: string | null
          cep?: string | null
          cidade?: string | null
          cnae_principal?: string | null
          cnpj?: string | null
          codigo_fpas?: string | null
          cor_hex?: string | null
          created_at?: string
          credito_icms?: number | null
          email?: string | null
          endereco?: string | null
          estado?: string | null
          id?: string
          inscricao_estadual?: string | null
          inscricao_municipal?: string | null
          is_padrao?: boolean
          logo_url?: string | null
          nome_fantasia?: string | null
          razao_social: string
          regime_tributario?: string | null
          sigla?: string | null
          telefone?: string | null
          user_id?: string
        }
        Update: {
          aliquota_rat?: number | null
          aliquota_terceiros?: number | null
          ativo?: boolean
          bairro?: string | null
          cep?: string | null
          cidade?: string | null
          cnae_principal?: string | null
          cnpj?: string | null
          codigo_fpas?: string | null
          cor_hex?: string | null
          created_at?: string
          credito_icms?: number | null
          email?: string | null
          endereco?: string | null
          estado?: string | null
          id?: string
          inscricao_estadual?: string | null
          inscricao_municipal?: string | null
          is_padrao?: boolean
          logo_url?: string | null
          nome_fantasia?: string | null
          razao_social?: string
          regime_tributario?: string | null
          sigla?: string | null
          telefone?: string | null
          user_id?: string
        }
        Relationships: []
      }
      empresas_certificados: {
        Row: {
          ambiente: Database["public"]["Enums"]["sefaz_ambiente"]
          ativo: boolean
          cnpj: string
          created_at: string
          criado_por: string | null
          empresa_id: string
          id: string
          password_encrypted: string | null
          pfx_storage_path: string
          razao_social: string | null
          uf: string
          updated_at: string
          valido_ate: string
          valido_de: string | null
        }
        ComputedFields: never
        Insert: {
          ambiente?: Database["public"]["Enums"]["sefaz_ambiente"]
          ativo?: boolean
          cnpj: string
          created_at?: string
          criado_por?: string | null
          empresa_id: string
          id?: string
          password_encrypted?: string | null
          pfx_storage_path: string
          razao_social?: string | null
          uf: string
          updated_at?: string
          valido_ate: string
          valido_de?: string | null
        }
        Update: {
          ambiente?: Database["public"]["Enums"]["sefaz_ambiente"]
          ativo?: boolean
          cnpj?: string
          created_at?: string
          criado_por?: string | null
          empresa_id?: string
          id?: string
          password_encrypted?: string | null
          pfx_storage_path?: string
          razao_social?: string | null
          uf?: string
          updated_at?: string
          valido_ate?: string
          valido_de?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "empresas_certificados_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "empresas_certificados_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_fluxo_caixa"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "empresas_certificados_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_saldos_contas"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "empresas_certificados_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_tributario_dashboard"
            referencedColumns: ["empresa_id"]
          },
        ]
      }
      entregas_obrigacoes: {
        Row: {
          competencia: string
          created_at: string
          data_entrega: string | null
          empresa_id: string
          id: string
          obrigacao_id: string
          observacoes: string | null
          prazo: string
          protocolo: string | null
          registrado_por: string | null
          status: string
          updated_at: string
          valor_multa: number
        }
        ComputedFields: never
        Insert: {
          competencia: string
          created_at?: string
          data_entrega?: string | null
          empresa_id: string
          id?: string
          obrigacao_id: string
          observacoes?: string | null
          prazo: string
          protocolo?: string | null
          registrado_por?: string | null
          status?: string
          updated_at?: string
          valor_multa?: number
        }
        Update: {
          competencia?: string
          created_at?: string
          data_entrega?: string | null
          empresa_id?: string
          id?: string
          obrigacao_id?: string
          observacoes?: string | null
          prazo?: string
          protocolo?: string | null
          registrado_por?: string | null
          status?: string
          updated_at?: string
          valor_multa?: number
        }
        Relationships: [
          {
            foreignKeyName: "entregas_obrigacoes_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "entregas_obrigacoes_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_fluxo_caixa"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "entregas_obrigacoes_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_saldos_contas"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "entregas_obrigacoes_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_tributario_dashboard"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "entregas_obrigacoes_registrado_por_fkey"
            columns: ["registrado_por"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      espelho_cargos: {
        Row: {
          ativo: boolean
          cbo: string | null
          created_at: string
          dados_fonte: NonNullable<Json>
          departamento: string | null
          empresa_id: string
          id: string
          nome: string
          salario_base: number | null
          source: string
          source_id: string
          synced_at: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          cbo?: string | null
          created_at?: string
          dados_fonte?: NonNullable<Json>
          departamento?: string | null
          empresa_id: string
          id?: string
          nome: string
          salario_base?: number | null
          source?: string
          source_id: string
          synced_at?: string
          updated_at?: string
        }
        Update: {
          ativo?: boolean
          cbo?: string | null
          created_at?: string
          dados_fonte?: NonNullable<Json>
          departamento?: string | null
          empresa_id?: string
          id?: string
          nome?: string
          salario_base?: number | null
          source?: string
          source_id?: string
          synced_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "espelho_cargos_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "espelho_cargos_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_fluxo_caixa"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "espelho_cargos_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_saldos_contas"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "espelho_cargos_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_tributario_dashboard"
            referencedColumns: ["empresa_id"]
          },
        ]
      }
      espelho_colaboradores: {
        Row: {
          ativo: boolean
          cargo: string | null
          cpf: string | null
          created_at: string
          dados_fonte: NonNullable<Json>
          data_admissao: string | null
          data_demissao: string | null
          departamento: string | null
          email: string | null
          empresa_id: string
          id: string
          matricula: string | null
          nome: string
          source: string
          source_id: string
          status: string | null
          synced_at: string
          telefone: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          cargo?: string | null
          cpf?: string | null
          created_at?: string
          dados_fonte?: NonNullable<Json>
          data_admissao?: string | null
          data_demissao?: string | null
          departamento?: string | null
          email?: string | null
          empresa_id: string
          id?: string
          matricula?: string | null
          nome: string
          source?: string
          source_id: string
          status?: string | null
          synced_at?: string
          telefone?: string | null
          updated_at?: string
        }
        Update: {
          ativo?: boolean
          cargo?: string | null
          cpf?: string | null
          created_at?: string
          dados_fonte?: NonNullable<Json>
          data_admissao?: string | null
          data_demissao?: string | null
          departamento?: string | null
          email?: string | null
          empresa_id?: string
          id?: string
          matricula?: string | null
          nome?: string
          source?: string
          source_id?: string
          status?: string | null
          synced_at?: string
          telefone?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "espelho_colaboradores_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "espelho_colaboradores_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_fluxo_caixa"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "espelho_colaboradores_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_saldos_contas"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "espelho_colaboradores_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_tributario_dashboard"
            referencedColumns: ["empresa_id"]
          },
        ]
      }
      espelho_contatos: {
        Row: {
          ativo: boolean
          cargo: string | null
          created_at: string
          dados_fonte: NonNullable<Json>
          email: string | null
          empresa_id: string
          espelho_empresa_id: string | null
          id: string
          nome: string
          source: string
          source_id: string
          synced_at: string
          telefone: string | null
          updated_at: string
          whatsapp: string | null
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          cargo?: string | null
          created_at?: string
          dados_fonte?: NonNullable<Json>
          email?: string | null
          empresa_id: string
          espelho_empresa_id?: string | null
          id?: string
          nome: string
          source?: string
          source_id: string
          synced_at?: string
          telefone?: string | null
          updated_at?: string
          whatsapp?: string | null
        }
        Update: {
          ativo?: boolean
          cargo?: string | null
          created_at?: string
          dados_fonte?: NonNullable<Json>
          email?: string | null
          empresa_id?: string
          espelho_empresa_id?: string | null
          id?: string
          nome?: string
          source?: string
          source_id?: string
          synced_at?: string
          telefone?: string | null
          updated_at?: string
          whatsapp?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "espelho_contatos_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "espelho_contatos_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_fluxo_caixa"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "espelho_contatos_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_saldos_contas"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "espelho_contatos_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_tributario_dashboard"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "espelho_contatos_espelho_empresa_id_fkey"
            columns: ["espelho_empresa_id"]
            isOneToOne: false
            referencedRelation: "espelho_empresas"
            referencedColumns: ["id"]
          },
        ]
      }
      espelho_empresas: {
        Row: {
          ativo: boolean
          cidade: string | null
          cnpj_cpf: string | null
          created_at: string
          dados_fonte: NonNullable<Json>
          email: string | null
          empresa_id: string | null
          endereco: string | null
          estado: string | null
          id: string
          nome: string
          papel: string
          site: string | null
          source: string
          source_id: string
          synced_at: string
          tags: string[] | null
          telefone: string | null
          updated_at: string
          versao_registro: number | null
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          cidade?: string | null
          cnpj_cpf?: string | null
          created_at?: string
          dados_fonte?: NonNullable<Json>
          email?: string | null
          empresa_id?: string | null
          endereco?: string | null
          estado?: string | null
          id?: string
          nome: string
          papel?: string
          site?: string | null
          source?: string
          source_id: string
          synced_at?: string
          tags?: string[] | null
          telefone?: string | null
          updated_at?: string
          versao_registro?: number | null
        }
        Update: {
          ativo?: boolean
          cidade?: string | null
          cnpj_cpf?: string | null
          created_at?: string
          dados_fonte?: NonNullable<Json>
          email?: string | null
          empresa_id?: string | null
          endereco?: string | null
          estado?: string | null
          id?: string
          nome?: string
          papel?: string
          site?: string | null
          source?: string
          source_id?: string
          synced_at?: string
          tags?: string[] | null
          telefone?: string | null
          updated_at?: string
          versao_registro?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "espelho_empresas_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "espelho_empresas_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_fluxo_caixa"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "espelho_empresas_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_saldos_contas"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "espelho_empresas_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_tributario_dashboard"
            referencedColumns: ["empresa_id"]
          },
        ]
      }
      espelho_produtos: {
        Row: {
          areas_personalizacao: NonNullable<Json>
          ativo: boolean
          categoria: string | null
          cores: NonNullable<Json>
          created_at: string
          custo: number | null
          dados_fonte: NonNullable<Json>
          descricao: string | null
          empresa_id: string
          id: string
          imagem_principal: string | null
          materiais: NonNullable<Json>
          nome: string
          opcoes_personalizacao: NonNullable<Json>
          permite_personalizacao: boolean
          preco_base: number | null
          sku: string
          source: string
          source_id: string
          synced_at: string
          unidades: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          areas_personalizacao?: NonNullable<Json>
          ativo?: boolean
          categoria?: string | null
          cores?: NonNullable<Json>
          created_at?: string
          custo?: number | null
          dados_fonte?: NonNullable<Json>
          descricao?: string | null
          empresa_id: string
          id?: string
          imagem_principal?: string | null
          materiais?: NonNullable<Json>
          nome: string
          opcoes_personalizacao?: NonNullable<Json>
          permite_personalizacao?: boolean
          preco_base?: number | null
          sku: string
          source?: string
          source_id: string
          synced_at?: string
          unidades?: string | null
          updated_at?: string
        }
        Update: {
          areas_personalizacao?: NonNullable<Json>
          ativo?: boolean
          categoria?: string | null
          cores?: NonNullable<Json>
          created_at?: string
          custo?: number | null
          dados_fonte?: NonNullable<Json>
          descricao?: string | null
          empresa_id?: string
          id?: string
          imagem_principal?: string | null
          materiais?: NonNullable<Json>
          nome?: string
          opcoes_personalizacao?: NonNullable<Json>
          permite_personalizacao?: boolean
          preco_base?: number | null
          sku?: string
          source?: string
          source_id?: string
          synced_at?: string
          unidades?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "espelho_produtos_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "espelho_produtos_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_fluxo_caixa"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "espelho_produtos_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_saldos_contas"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "espelho_produtos_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_tributario_dashboard"
            referencedColumns: ["empresa_id"]
          },
        ]
      }
      estrategias_elisao: {
        Row: {
          ativo: boolean
          base_legal: string | null
          categoria: string | null
          codigo: string
          created_at: string
          descricao: string | null
          economia_estimada_percentual: number | null
          id: string
          nome: string
          regimes_aplicaveis: string[]
          requisitos: NonNullable<Json>
          risco: Database["public"]["Enums"]["nivel_risco"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          base_legal?: string | null
          categoria?: string | null
          codigo: string
          created_at?: string
          descricao?: string | null
          economia_estimada_percentual?: number | null
          id?: string
          nome: string
          regimes_aplicaveis?: string[]
          requisitos?: NonNullable<Json>
          risco?: Database["public"]["Enums"]["nivel_risco"]
          updated_at?: string
        }
        Update: {
          ativo?: boolean
          base_legal?: string | null
          categoria?: string | null
          codigo?: string
          created_at?: string
          descricao?: string | null
          economia_estimada_percentual?: number | null
          id?: string
          nome?: string
          regimes_aplicaveis?: string[]
          requisitos?: NonNullable<Json>
          risco?: Database["public"]["Enums"]["nivel_risco"]
          updated_at?: string
        }
        Relationships: []
      }
      estrategias_elisao_catalogo: {
        Row: {
          ativo: boolean
          codigo: string
          created_at: string
          descricao: string | null
          economia_estimada_padrao: number | null
          id: string
          nome: string
          tipo: string | null
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          codigo: string
          created_at?: string
          descricao?: string | null
          economia_estimada_padrao?: number | null
          id?: string
          nome: string
          tipo?: string | null
        }
        Update: {
          ativo?: boolean
          codigo?: string
          created_at?: string
          descricao?: string | null
          economia_estimada_padrao?: number | null
          id?: string
          nome?: string
          tipo?: string | null
        }
        Relationships: []
      }
      evento_destinos: {
        Row: {
          ativo: boolean
          criado_em: string
          max_tentativas: number
          nome: string
          nome_chave: string
          segredo_env: string
          tipos: string[]
          url: string
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          criado_em?: string
          max_tentativas?: number
          nome: string
          nome_chave?: string
          segredo_env: string
          tipos?: string[]
          url: string
        }
        Update: {
          ativo?: boolean
          criado_em?: string
          max_tentativas?: number
          nome?: string
          nome_chave?: string
          segredo_env?: string
          tipos?: string[]
          url?: string
        }
        Relationships: []
      }
      evento_inbox: {
        Row: {
          dados: NonNullable<Json>
          evento_id: string
          ids: NonNullable<Json>
          motivo: string | null
          ocorrido_em: string | null
          origem: string | null
          processado_em: string | null
          recebido_em: string
          tipo: string
        }
        ComputedFields: never
        Insert: {
          dados?: NonNullable<Json>
          evento_id: string
          ids?: NonNullable<Json>
          motivo?: string | null
          ocorrido_em?: string | null
          origem?: string | null
          processado_em?: string | null
          recebido_em?: string
          tipo: string
        }
        Update: {
          dados?: NonNullable<Json>
          evento_id?: string
          ids?: NonNullable<Json>
          motivo?: string | null
          ocorrido_em?: string | null
          origem?: string | null
          processado_em?: string | null
          recebido_em?: string
          tipo?: string
        }
        Relationships: []
      }
      evento_inbox_erros: {
        Row: {
          erro: string
          evento_id: string
          primeiro_em: string
          resolvido_em: string | null
          tentativas: number
          tipo: string
          ultimo_em: string
        }
        ComputedFields: never
        Insert: {
          erro: string
          evento_id: string
          primeiro_em?: string
          resolvido_em?: string | null
          tentativas?: number
          tipo: string
          ultimo_em?: string
        }
        Update: {
          erro?: string
          evento_id?: string
          primeiro_em?: string
          resolvido_em?: string | null
          tentativas?: number
          tipo?: string
          ultimo_em?: string
        }
        Relationships: [
          {
            foreignKeyName: "evento_inbox_erros_evento_id_fkey"
            columns: ["evento_id"]
            isOneToOne: true
            referencedRelation: "evento_inbox"
            referencedColumns: ["evento_id"]
          },
        ]
      }
      evento_publicacao_falha: {
        Row: {
          chave_negocio: string | null
          criado_em: string
          dados: Json | null
          evento_id: string | null
          id: number
          ids: Json | null
          motivo: string
          origem: string | null
          republicado_em: string | null
          tipo: string
          versao: number | null
        }
        ComputedFields: never
        Insert: {
          chave_negocio?: string | null
          criado_em?: string
          dados?: Json | null
          evento_id?: string | null
          id?: number
          ids?: Json | null
          motivo: string
          origem?: string | null
          republicado_em?: string | null
          tipo: string
          versao?: number | null
        }
        Update: {
          chave_negocio?: string | null
          criado_em?: string
          dados?: Json | null
          evento_id?: string | null
          id?: number
          ids?: Json | null
          motivo?: string
          origem?: string | null
          republicado_em?: string | null
          tipo?: string
          versao?: number | null
        }
        Relationships: []
      }
      eventos_contabilizacao_log: {
        Row: {
          created_at: string
          detalhe: string | null
          detalhes: Json | null
          empresa_id: string
          error_message: string | null
          evento: string
          evento_id: string | null
          id: string
          lancamento_id: string | null
          regra_id: string | null
          status: string
          tipo_evento: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          detalhe?: string | null
          detalhes?: Json | null
          empresa_id: string
          error_message?: string | null
          evento: string
          evento_id?: string | null
          id?: string
          lancamento_id?: string | null
          regra_id?: string | null
          status?: string
          tipo_evento: string
        }
        Update: {
          created_at?: string
          detalhe?: string | null
          detalhes?: Json | null
          empresa_id?: string
          error_message?: string | null
          evento?: string
          evento_id?: string | null
          id?: string
          lancamento_id?: string | null
          regra_id?: string | null
          status?: string
          tipo_evento?: string
        }
        Relationships: [
          {
            foreignKeyName: "eventos_contabilizacao_log_regra_id_fkey"
            columns: ["regra_id"]
            isOneToOne: false
            referencedRelation: "regras_contabilizacao_automatica"
            referencedColumns: ["id"]
          },
        ]
      }
      evidencias_pacotes: {
        Row: {
          created_at: string | null
          escopos: string[]
          gerado_por_email: string | null
          id: string
          manifest: NonNullable<Json>
          periodo_fim: string | null
          periodo_inicio: string | null
          storage_path: string | null
          tamanho_bytes: number | null
          url: string | null
          verificacao_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          escopos?: string[]
          gerado_por_email?: string | null
          id?: string
          manifest?: NonNullable<Json>
          periodo_fim?: string | null
          periodo_inicio?: string | null
          storage_path?: string | null
          tamanho_bytes?: number | null
          url?: string | null
          verificacao_id?: string | null
        }
        Update: {
          created_at?: string | null
          escopos?: string[]
          gerado_por_email?: string | null
          id?: string
          manifest?: NonNullable<Json>
          periodo_fim?: string | null
          periodo_inicio?: string | null
          storage_path?: string | null
          tamanho_bytes?: number | null
          url?: string | null
          verificacao_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "evidencias_pacotes_verificacao_id_fkey"
            columns: ["verificacao_id"]
            isOneToOne: false
            referencedRelation: "verificacoes_conformidade"
            referencedColumns: ["id"]
          },
        ]
      }
      execucoes_cobranca: {
        Row: {
          canal: string | null
          cliente_id: string | null
          cliente_nome: string | null
          conta_receber_id: string | null
          created_at: string
          destinatario: string | null
          empresa_id: string | null
          erro_mensagem: string | null
          etapa: string | null
          id: string
          mensagem: string | null
          metadata: Json | null
          provider: string | null
          provider_message_id: string | null
          status: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          canal?: string | null
          cliente_id?: string | null
          cliente_nome?: string | null
          conta_receber_id?: string | null
          created_at?: string
          destinatario?: string | null
          empresa_id?: string | null
          erro_mensagem?: string | null
          etapa?: string | null
          id?: string
          mensagem?: string | null
          metadata?: Json | null
          provider?: string | null
          provider_message_id?: string | null
          status?: string | null
          user_id?: string
        }
        Update: {
          canal?: string | null
          cliente_id?: string | null
          cliente_nome?: string | null
          conta_receber_id?: string | null
          created_at?: string
          destinatario?: string | null
          empresa_id?: string | null
          erro_mensagem?: string | null
          etapa?: string | null
          id?: string
          mensagem?: string | null
          metadata?: Json | null
          provider?: string | null
          provider_message_id?: string | null
          status?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "execucoes_cobranca_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: false
            referencedRelation: "clientes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "execucoes_cobranca_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "execucoes_cobranca_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_fluxo_caixa"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "execucoes_cobranca_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_saldos_contas"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "execucoes_cobranca_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_tributario_dashboard"
            referencedColumns: ["empresa_id"]
          },
        ]
      }
      execucoes_regua_cobranca: {
        Row: {
          canal: string | null
          conta_receber_id: string | null
          created_at: string
          empresa_id: string
          etapa: string
          id: string
          mensagem_erro: string | null
          metadata: NonNullable<Json>
          status: string
        }
        ComputedFields: never
        Insert: {
          canal?: string | null
          conta_receber_id?: string | null
          created_at?: string
          empresa_id: string
          etapa: string
          id?: string
          mensagem_erro?: string | null
          metadata?: NonNullable<Json>
          status: string
        }
        Update: {
          canal?: string | null
          conta_receber_id?: string | null
          created_at?: string
          empresa_id?: string
          etapa?: string
          id?: string
          mensagem_erro?: string | null
          metadata?: NonNullable<Json>
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "execucoes_regua_cobranca_conta_receber_id_fkey"
            columns: ["conta_receber_id"]
            isOneToOne: false
            referencedRelation: "contas_receber"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "execucoes_regua_cobranca_conta_receber_id_fkey"
            columns: ["conta_receber_id"]
            isOneToOne: false
            referencedRelation: "vw_contas_receber_painel"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "execucoes_regua_cobranca_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "execucoes_regua_cobranca_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_fluxo_caixa"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "execucoes_regua_cobranca_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_saldos_contas"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "execucoes_regua_cobranca_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_tributario_dashboard"
            referencedColumns: ["empresa_id"]
          },
        ]
      }
      exigencia_fornecedor_registro: {
        Row: {
          alterado_em: string
          alterado_por: string | null
          categoria_id: string | null
          id: number
          ligado: boolean
          motivo: string | null
          tipo: string
        }
        ComputedFields: never
        Insert: {
          alterado_em?: string
          alterado_por?: string | null
          categoria_id?: string | null
          id?: never
          ligado: boolean
          motivo?: string | null
          tipo: string
        }
        Update: {
          alterado_em?: string
          alterado_por?: string | null
          categoria_id?: string | null
          id?: never
          ligado?: boolean
          motivo?: string | null
          tipo?: string
        }
        Relationships: [
          {
            foreignKeyName: "exigencia_fornecedor_registro_categoria_id_fkey"
            columns: ["categoria_id"]
            isOneToOne: false
            referencedRelation: "categorias"
            referencedColumns: ["id"]
          },
        ]
      }
      expert_conversations: {
        Row: {
          created_at: string | null
          empresa_id: string | null
          id: string
          last_message_at: string | null
          resumo: string | null
          status: string | null
          titulo: string | null
          updated_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          empresa_id?: string | null
          id?: string
          last_message_at?: string | null
          resumo?: string | null
          status?: string | null
          titulo?: string | null
          updated_at?: string | null
          user_id: string
        }
        Update: {
          created_at?: string | null
          empresa_id?: string | null
          id?: string
          last_message_at?: string | null
          resumo?: string | null
          status?: string | null
          titulo?: string | null
          updated_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "expert_conversations_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "expert_conversations_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_fluxo_caixa"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "expert_conversations_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_saldos_contas"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "expert_conversations_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_tributario_dashboard"
            referencedColumns: ["empresa_id"]
          },
        ]
      }
      expert_messages: {
        Row: {
          actions: Json | null
          actions_executed: boolean | null
          content: string
          conversation_id: string
          created_at: string | null
          id: string
          metadata: Json | null
          role: string
        }
        ComputedFields: never
        Insert: {
          actions?: Json | null
          actions_executed?: boolean | null
          content: string
          conversation_id: string
          created_at?: string | null
          id?: string
          metadata?: Json | null
          role: string
        }
        Update: {
          actions?: Json | null
          actions_executed?: boolean | null
          content?: string
          conversation_id?: string
          created_at?: string | null
          id?: string
          metadata?: Json | null
          role?: string
        }
        Relationships: [
          {
            foreignKeyName: "expert_messages_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "expert_conversations"
            referencedColumns: ["id"]
          },
        ]
      }
      extrato_bancario: {
        Row: {
          arquivo_origem: string | null
          codigo_transacao: string | null
          conciliado: boolean
          conta_bancaria_id: string | null
          created_at: string
          data: string
          descricao: string
          hash_transacao: string | null
          id: string
          importado_de: string | null
          importado_em: string | null
          linha_arquivo: number | null
          numero_documento: string | null
          numero_documento_banco: string | null
          saldo: number | null
          tipo: string
          user_id: string
          valor: number
        }
        ComputedFields: never
        Insert: {
          arquivo_origem?: string | null
          codigo_transacao?: string | null
          conciliado?: boolean
          conta_bancaria_id?: string | null
          created_at?: string
          data: string
          descricao: string
          hash_transacao?: string | null
          id?: string
          importado_de?: string | null
          importado_em?: string | null
          linha_arquivo?: number | null
          numero_documento?: string | null
          numero_documento_banco?: string | null
          saldo?: number | null
          tipo: string
          user_id?: string
          valor: number
        }
        Update: {
          arquivo_origem?: string | null
          codigo_transacao?: string | null
          conciliado?: boolean
          conta_bancaria_id?: string | null
          created_at?: string
          data?: string
          descricao?: string
          hash_transacao?: string | null
          id?: string
          importado_de?: string | null
          importado_em?: string | null
          linha_arquivo?: number | null
          numero_documento?: string | null
          numero_documento_banco?: string | null
          saldo?: number | null
          tipo?: string
          user_id?: string
          valor?: number
        }
        Relationships: [
          {
            foreignKeyName: "extrato_bancario_conta_bancaria_id_fkey"
            columns: ["conta_bancaria_id"]
            isOneToOne: false
            referencedRelation: "contas_bancarias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "extrato_bancario_conta_bancaria_id_fkey"
            columns: ["conta_bancaria_id"]
            isOneToOne: false
            referencedRelation: "vw_saldos_contas"
            referencedColumns: ["conta_bancaria_id"]
          },
        ]
      }
      faixas_simples_nacional: {
        Row: {
          aliquota: number
          anexo: string
          created_at: string
          faixa: number
          id: string
          parcela_deduzir: number
          rbt12_ate: number
          rbt12_de: number
          reparticao: NonNullable<Json>
          updated_at: string
          vigente_ate: string | null
          vigente_de: string
        }
        ComputedFields: never
        Insert: {
          aliquota: number
          anexo: string
          created_at?: string
          faixa: number
          id?: string
          parcela_deduzir?: number
          rbt12_ate: number
          rbt12_de: number
          reparticao?: NonNullable<Json>
          updated_at?: string
          vigente_ate?: string | null
          vigente_de?: string
        }
        Update: {
          aliquota?: number
          anexo?: string
          created_at?: string
          faixa?: number
          id?: string
          parcela_deduzir?: number
          rbt12_ate?: number
          rbt12_de?: number
          reparticao?: NonNullable<Json>
          updated_at?: string
          vigente_ate?: string | null
          vigente_de?: string
        }
        Relationships: []
      }
      faturamento_mensal: {
        Row: {
          ano: number | null
          created_at: string | null
          created_by: string | null
          empresa_id: string
          id: string
          impostos_federais: number | null
          impostos_municipais: number | null
          mes: number | null
          mes_referencia: string
          observacoes: string | null
          receita_bruta: number | null
          receita_exportacao: number | null
          receita_industria: number | null
          receita_revenda: number | null
          receita_servicos: number | null
          receita_vendas: number | null
          valor_faturamento: number | null
          valor_impostos: number | null
        }
        ComputedFields: never
        Insert: {
          ano?: number | null
          created_at?: string | null
          created_by?: string | null
          empresa_id: string
          id?: string
          impostos_federais?: number | null
          impostos_municipais?: number | null
          mes?: number | null
          mes_referencia: string
          observacoes?: string | null
          receita_bruta?: number | null
          receita_exportacao?: number | null
          receita_industria?: number | null
          receita_revenda?: number | null
          receita_servicos?: number | null
          receita_vendas?: number | null
          valor_faturamento?: number | null
          valor_impostos?: number | null
        }
        Update: {
          ano?: number | null
          created_at?: string | null
          created_by?: string | null
          empresa_id?: string
          id?: string
          impostos_federais?: number | null
          impostos_municipais?: number | null
          mes?: number | null
          mes_referencia?: string
          observacoes?: string | null
          receita_bruta?: number | null
          receita_exportacao?: number | null
          receita_industria?: number | null
          receita_revenda?: number | null
          receita_servicos?: number | null
          receita_vendas?: number | null
          valor_faturamento?: number | null
          valor_impostos?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "faturamento_mensal_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "faturamento_mensal_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_fluxo_caixa"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "faturamento_mensal_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_saldos_contas"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "faturamento_mensal_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_tributario_dashboard"
            referencedColumns: ["empresa_id"]
          },
        ]
      }
      fechamentos_tributarios: {
        Row: {
          ano: number
          checklist: NonNullable<Json>
          created_at: string
          created_by: string | null
          empresa_id: string
          fechado_em: string | null
          fechado_por: string | null
          forcado: boolean
          id: string
          justificativa_forcado: string | null
          mes: number
          observacoes: string | null
          score: number | null
          score_conformidade: number
          status: string
          total_apurado: number | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          ano: number
          checklist?: NonNullable<Json>
          created_at?: string
          created_by?: string | null
          empresa_id: string
          fechado_em?: string | null
          fechado_por?: string | null
          forcado?: boolean
          id?: string
          justificativa_forcado?: string | null
          mes: number
          observacoes?: string | null
          score?: number | null
          score_conformidade?: number
          status?: string
          total_apurado?: number | null
          updated_at?: string
        }
        Update: {
          ano?: number
          checklist?: NonNullable<Json>
          created_at?: string
          created_by?: string | null
          empresa_id?: string
          fechado_em?: string | null
          fechado_por?: string | null
          forcado?: boolean
          id?: string
          justificativa_forcado?: string | null
          mes?: number
          observacoes?: string | null
          score?: number | null
          score_conformidade?: number
          status?: string
          total_apurado?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "fechamentos_tributarios_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fechamentos_tributarios_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_fluxo_caixa"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "fechamentos_tributarios_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_saldos_contas"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "fechamentos_tributarios_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_tributario_dashboard"
            referencedColumns: ["empresa_id"]
          },
        ]
      }
      feedback_conciliacao_ia: {
        Row: {
          acao: string
          created_at: string | null
          created_by: string | null
          feedback_texto: string | null
          id: string
          lancamento_descricao: string | null
          lancamento_entidade: string | null
          motivo_rejeicao: string | null
          score_original: number | null
          tipo_lancamento: string | null
          transacao_bancaria_id: string | null
          transacao_descricao: string | null
          transacao_id: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          acao: string
          created_at?: string | null
          created_by?: string | null
          feedback_texto?: string | null
          id?: string
          lancamento_descricao?: string | null
          lancamento_entidade?: string | null
          motivo_rejeicao?: string | null
          score_original?: number | null
          tipo_lancamento?: string | null
          transacao_bancaria_id?: string | null
          transacao_descricao?: string | null
          transacao_id?: string | null
          user_id?: string | null
        }
        Update: {
          acao?: string
          created_at?: string | null
          created_by?: string | null
          feedback_texto?: string | null
          id?: string
          lancamento_descricao?: string | null
          lancamento_entidade?: string | null
          motivo_rejeicao?: string | null
          score_original?: number | null
          tipo_lancamento?: string | null
          transacao_bancaria_id?: string | null
          transacao_descricao?: string | null
          transacao_id?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "feedback_conciliacao_ia_transacao_id_fkey"
            columns: ["transacao_id"]
            isOneToOne: false
            referencedRelation: "transacoes_bancarias"
            referencedColumns: ["id"]
          },
        ]
      }
      fila_cobrancas: {
        Row: {
          canal: string | null
          cliente_id: string | null
          cliente_nome: string | null
          conta_receber_id: string | null
          created_at: string | null
          destinatario: string | null
          empresa_id: string | null
          erro_mensagem: string | null
          etapa: string | null
          etapa_id: string | null
          id: string
          last_error: string | null
          max_tentativas: number
          provider: string | null
          scheduled_for: string
          sent_at: string | null
          status: string
          tentativas: number
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          canal?: string | null
          cliente_id?: string | null
          cliente_nome?: string | null
          conta_receber_id?: string | null
          created_at?: string | null
          destinatario?: string | null
          empresa_id?: string | null
          erro_mensagem?: string | null
          etapa?: string | null
          etapa_id?: string | null
          id?: string
          last_error?: string | null
          max_tentativas?: number
          provider?: string | null
          scheduled_for?: string
          sent_at?: string | null
          status?: string
          tentativas?: number
          updated_at?: string | null
        }
        Update: {
          canal?: string | null
          cliente_id?: string | null
          cliente_nome?: string | null
          conta_receber_id?: string | null
          created_at?: string | null
          destinatario?: string | null
          empresa_id?: string | null
          erro_mensagem?: string | null
          etapa?: string | null
          etapa_id?: string | null
          id?: string
          last_error?: string | null
          max_tentativas?: number
          provider?: string | null
          scheduled_for?: string
          sent_at?: string | null
          status?: string
          tentativas?: number
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fila_cobrancas_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: false
            referencedRelation: "clientes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fila_cobrancas_conta_receber_id_fkey"
            columns: ["conta_receber_id"]
            isOneToOne: false
            referencedRelation: "contas_receber"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fila_cobrancas_conta_receber_id_fkey"
            columns: ["conta_receber_id"]
            isOneToOne: false
            referencedRelation: "vw_contas_receber_painel"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fila_cobrancas_etapa_id_fkey"
            columns: ["etapa_id"]
            isOneToOne: false
            referencedRelation: "regua_cobranca_etapas"
            referencedColumns: ["id"]
          },
        ]
      }
      fluxos_aprovacao_niveis: {
        Row: {
          aprovadores_obrigatorios: number | null
          configuracao_id: string | null
          created_at: string | null
          descricao: string | null
          empresa_id: string | null
          id: string
          nivel: number | null
          nome: string | null
          ordem: number | null
          role_responsavel: string | null
          valor_minimo: number | null
        }
        ComputedFields: never
        Insert: {
          aprovadores_obrigatorios?: number | null
          configuracao_id?: string | null
          created_at?: string | null
          descricao?: string | null
          empresa_id?: string | null
          id?: string
          nivel?: number | null
          nome?: string | null
          ordem?: number | null
          role_responsavel?: string | null
          valor_minimo?: number | null
        }
        Update: {
          aprovadores_obrigatorios?: number | null
          configuracao_id?: string | null
          created_at?: string | null
          descricao?: string | null
          empresa_id?: string | null
          id?: string
          nivel?: number | null
          nome?: string | null
          ordem?: number | null
          role_responsavel?: string | null
          valor_minimo?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "fluxos_aprovacao_niveis_configuracao_id_fkey"
            columns: ["configuracao_id"]
            isOneToOne: false
            referencedRelation: "configuracoes_aprovacao"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fluxos_aprovacao_niveis_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fluxos_aprovacao_niveis_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_fluxo_caixa"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "fluxos_aprovacao_niveis_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_saldos_contas"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "fluxos_aprovacao_niveis_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_tributario_dashboard"
            referencedColumns: ["empresa_id"]
          },
        ]
      }
      folha_pagamento: {
        Row: {
          ano: number | null
          beneficios: number | null
          created_at: string | null
          created_by: string | null
          empresa_id: string
          encargos: number | null
          id: string
          mes: number | null
          mes_referencia: string
          numero_funcionarios: number | null
          observacoes: string | null
          pro_labore: number | null
          qtd_funcionarios: number | null
          salarios: number | null
          total_folha: number | null
          valor_total: number | null
        }
        ComputedFields: never
        Insert: {
          ano?: number | null
          beneficios?: number | null
          created_at?: string | null
          created_by?: string | null
          empresa_id: string
          encargos?: number | null
          id?: string
          mes?: number | null
          mes_referencia: string
          numero_funcionarios?: number | null
          observacoes?: string | null
          pro_labore?: number | null
          qtd_funcionarios?: number | null
          salarios?: number | null
          total_folha?: number | null
          valor_total?: number | null
        }
        Update: {
          ano?: number | null
          beneficios?: number | null
          created_at?: string | null
          created_by?: string | null
          empresa_id?: string
          encargos?: number | null
          id?: string
          mes?: number | null
          mes_referencia?: string
          numero_funcionarios?: number | null
          observacoes?: string | null
          pro_labore?: number | null
          qtd_funcionarios?: number | null
          salarios?: number | null
          total_folha?: number | null
          valor_total?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "folha_pagamento_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "folha_pagamento_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_fluxo_caixa"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "folha_pagamento_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_saldos_contas"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "folha_pagamento_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_tributario_dashboard"
            referencedColumns: ["empresa_id"]
          },
        ]
      }
      formas_pagamento: {
        Row: {
          ativa: boolean | null
          created_at: string | null
          empresa_id: string
          id: string
          nome: string
          tipo: string | null
        }
        ComputedFields: never
        Insert: {
          ativa?: boolean | null
          created_at?: string | null
          empresa_id: string
          id?: string
          nome: string
          tipo?: string | null
        }
        Update: {
          ativa?: boolean | null
          created_at?: string | null
          empresa_id?: string
          id?: string
          nome?: string
          tipo?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "formas_pagamento_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "formas_pagamento_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_fluxo_caixa"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "formas_pagamento_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_saldos_contas"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "formas_pagamento_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_tributario_dashboard"
            referencedColumns: ["empresa_id"]
          },
        ]
      }
      fornecedor_chaves_pix: {
        Row: {
          cadastrada_em: string
          cadastrada_por: string
          chave_pix: string
          empresa_id: string
          fornecedor_id: string
          id: string
          motivo_revogacao: string | null
          revogada_em: string | null
          revogada_por: string | null
          singu_chave_pix_id: string | null
          status: string
          tipo_chave: string
          titular_documento: string
          validada_em: string | null
          validada_por: string | null
          video_validacao_ref: string | null
        }
        ComputedFields: never
        Insert: {
          cadastrada_em?: string
          cadastrada_por: string
          chave_pix: string
          empresa_id: string
          fornecedor_id: string
          id?: string
          motivo_revogacao?: string | null
          revogada_em?: string | null
          revogada_por?: string | null
          singu_chave_pix_id?: string | null
          status?: string
          tipo_chave: string
          titular_documento: string
          validada_em?: string | null
          validada_por?: string | null
          video_validacao_ref?: string | null
        }
        Update: {
          cadastrada_em?: string
          cadastrada_por?: string
          chave_pix?: string
          empresa_id?: string
          fornecedor_id?: string
          id?: string
          motivo_revogacao?: string | null
          revogada_em?: string | null
          revogada_por?: string | null
          singu_chave_pix_id?: string | null
          status?: string
          tipo_chave?: string
          titular_documento?: string
          validada_em?: string | null
          validada_por?: string | null
          video_validacao_ref?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fornecedor_chaves_pix_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fornecedor_chaves_pix_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_fluxo_caixa"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "fornecedor_chaves_pix_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_saldos_contas"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "fornecedor_chaves_pix_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_tributario_dashboard"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "fornecedor_chaves_pix_fornecedor_id_fkey"
            columns: ["fornecedor_id"]
            isOneToOne: false
            referencedRelation: "fornecedores"
            referencedColumns: ["id"]
          },
        ]
      }
      fornecedor_credito_usos: {
        Row: {
          conta_pagar_id: string
          credito_id: string
          empresa_id: string
          id: string
          usado_em: string
          valor: number
        }
        ComputedFields: never
        Insert: {
          conta_pagar_id: string
          credito_id: string
          empresa_id: string
          id?: string
          usado_em?: string
          valor: number
        }
        Update: {
          conta_pagar_id?: string
          credito_id?: string
          empresa_id?: string
          id?: string
          usado_em?: string
          valor?: number
        }
        Relationships: [
          {
            foreignKeyName: "fornecedor_credito_usos_conta_pagar_id_fkey"
            columns: ["conta_pagar_id"]
            isOneToOne: false
            referencedRelation: "contas_pagar"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fornecedor_credito_usos_conta_pagar_id_fkey"
            columns: ["conta_pagar_id"]
            isOneToOne: false
            referencedRelation: "vw_contas_pagar_painel"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fornecedor_credito_usos_credito_id_fkey"
            columns: ["credito_id"]
            isOneToOne: false
            referencedRelation: "fornecedor_creditos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fornecedor_credito_usos_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fornecedor_credito_usos_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_fluxo_caixa"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "fornecedor_credito_usos_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_saldos_contas"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "fornecedor_credito_usos_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_tributario_dashboard"
            referencedColumns: ["empresa_id"]
          },
        ]
      }
      fornecedor_creditos: {
        Row: {
          criado_em: string
          criado_por: string | null
          descricao: string | null
          empresa_id: string
          fornecedor_id: string
          id: string
          origem: string
          referencia: string | null
          saldo: number
          status: string
          valor: number
        }
        ComputedFields: never
        Insert: {
          criado_em?: string
          criado_por?: string | null
          descricao?: string | null
          empresa_id: string
          fornecedor_id: string
          id?: string
          origem?: string
          referencia?: string | null
          saldo: number
          status?: string
          valor: number
        }
        Update: {
          criado_em?: string
          criado_por?: string | null
          descricao?: string | null
          empresa_id?: string
          fornecedor_id?: string
          id?: string
          origem?: string
          referencia?: string | null
          saldo?: number
          status?: string
          valor?: number
        }
        Relationships: [
          {
            foreignKeyName: "fornecedor_creditos_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fornecedor_creditos_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_fluxo_caixa"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "fornecedor_creditos_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_saldos_contas"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "fornecedor_creditos_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_tributario_dashboard"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "fornecedor_creditos_fornecedor_id_fkey"
            columns: ["fornecedor_id"]
            isOneToOne: false
            referencedRelation: "fornecedores"
            referencedColumns: ["id"]
          },
        ]
      }
      fornecedores: {
        Row: {
          ativo: boolean
          cidade: string | null
          cnpj: string | null
          cnpj_cpf: string | null
          contato: string | null
          created_at: string | null
          deleted_at: string | null
          email: string | null
          empresa_id: string | null
          endereco: string | null
          estado: string | null
          id: string
          limite_credito: number | null
          nome: string | null
          nome_fantasia: string | null
          observacoes: string | null
          ramo_atividade: string | null
          razao_social: string
          score: number | null
          singu_empresa_id: string | null
          telefone: string | null
          updated_at: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          cidade?: string | null
          cnpj?: string | null
          cnpj_cpf?: string | null
          contato?: string | null
          created_at?: string | null
          deleted_at?: string | null
          email?: string | null
          empresa_id?: string | null
          endereco?: string | null
          estado?: string | null
          id?: string
          limite_credito?: number | null
          nome?: string | null
          nome_fantasia?: string | null
          observacoes?: string | null
          ramo_atividade?: string | null
          razao_social: string
          score?: number | null
          singu_empresa_id?: string | null
          telefone?: string | null
          updated_at?: string | null
          user_id?: string | null
        }
        Update: {
          ativo?: boolean
          cidade?: string | null
          cnpj?: string | null
          cnpj_cpf?: string | null
          contato?: string | null
          created_at?: string | null
          deleted_at?: string | null
          email?: string | null
          empresa_id?: string | null
          endereco?: string | null
          estado?: string | null
          id?: string
          limite_credito?: number | null
          nome?: string | null
          nome_fantasia?: string | null
          observacoes?: string | null
          ramo_atividade?: string | null
          razao_social?: string
          score?: number | null
          singu_empresa_id?: string | null
          telefone?: string | null
          updated_at?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fornecedores_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fornecedores_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_fluxo_caixa"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "fornecedores_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_saldos_contas"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "fornecedores_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_tributario_dashboard"
            referencedColumns: ["empresa_id"]
          },
        ]
      }
      frontend_error_alert_state: {
        Row: {
          alertas_enviados: number
          alerted: boolean | null
          assinatura: string
          count: number | null
          created_at: string
          exemplo_mensagem: string | null
          first_seen: string | null
          id: string
          last_seen: string | null
          ocorrencias_no_ultimo_alerta: number
          primeiro_alerta_em: string
          severity: string
          signature: string
          silenced_until: string | null
          silenciado_ate: string | null
          ultimo_alerta_em: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          alertas_enviados?: number
          alerted?: boolean | null
          assinatura: string
          count?: number | null
          created_at?: string
          exemplo_mensagem?: string | null
          first_seen?: string | null
          id?: string
          last_seen?: string | null
          ocorrencias_no_ultimo_alerta?: number
          primeiro_alerta_em?: string
          severity?: string
          signature: string
          silenced_until?: string | null
          silenciado_ate?: string | null
          ultimo_alerta_em?: string
          updated_at?: string
        }
        Update: {
          alertas_enviados?: number
          alerted?: boolean | null
          assinatura?: string
          count?: number | null
          created_at?: string
          exemplo_mensagem?: string | null
          first_seen?: string | null
          id?: string
          last_seen?: string | null
          ocorrencias_no_ultimo_alerta?: number
          primeiro_alerta_em?: string
          severity?: string
          signature?: string
          silenced_until?: string | null
          silenciado_ate?: string | null
          ultimo_alerta_em?: string
          updated_at?: string
        }
        Relationships: []
      }
      frontend_error_logs: {
        Row: {
          created_at: string
          error_message: string | null
          error_stack: string | null
          id: string
          metadata: Json | null
          severity: string
          url: string | null
          user_agent: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          error_message?: string | null
          error_stack?: string | null
          id?: string
          metadata?: Json | null
          severity?: string
          url?: string | null
          user_agent?: string | null
          user_id?: string | null
        }
        Update: {
          created_at?: string
          error_message?: string | null
          error_stack?: string | null
          id?: string
          metadata?: Json | null
          severity?: string
          url?: string | null
          user_agent?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      frontend_error_logs_2026_01: {
        Row: {
          created_at: string
          error_message: string | null
          error_stack: string | null
          id: string
          metadata: Json | null
          url: string | null
          user_agent: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          error_message?: string | null
          error_stack?: string | null
          id?: string
          metadata?: Json | null
          url?: string | null
          user_agent?: string | null
          user_id?: string | null
        }
        Update: {
          created_at?: string
          error_message?: string | null
          error_stack?: string | null
          id?: string
          metadata?: Json | null
          url?: string | null
          user_agent?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      frontend_error_logs_2026_02: {
        Row: {
          created_at: string
          error_message: string | null
          error_stack: string | null
          id: string
          metadata: Json | null
          url: string | null
          user_agent: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          error_message?: string | null
          error_stack?: string | null
          id?: string
          metadata?: Json | null
          url?: string | null
          user_agent?: string | null
          user_id?: string | null
        }
        Update: {
          created_at?: string
          error_message?: string | null
          error_stack?: string | null
          id?: string
          metadata?: Json | null
          url?: string | null
          user_agent?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      frontend_error_logs_2026_03: {
        Row: {
          created_at: string
          error_message: string | null
          error_stack: string | null
          id: string
          metadata: Json | null
          url: string | null
          user_agent: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          error_message?: string | null
          error_stack?: string | null
          id?: string
          metadata?: Json | null
          url?: string | null
          user_agent?: string | null
          user_id?: string | null
        }
        Update: {
          created_at?: string
          error_message?: string | null
          error_stack?: string | null
          id?: string
          metadata?: Json | null
          url?: string | null
          user_agent?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      frontend_error_logs_2026_04: {
        Row: {
          created_at: string
          error_message: string | null
          error_stack: string | null
          id: string
          metadata: Json | null
          url: string | null
          user_agent: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          error_message?: string | null
          error_stack?: string | null
          id?: string
          metadata?: Json | null
          url?: string | null
          user_agent?: string | null
          user_id?: string | null
        }
        Update: {
          created_at?: string
          error_message?: string | null
          error_stack?: string | null
          id?: string
          metadata?: Json | null
          url?: string | null
          user_agent?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      frontend_error_logs_2026_05: {
        Row: {
          created_at: string
          error_message: string | null
          error_stack: string | null
          id: string
          metadata: Json | null
          severity: string
          url: string | null
          user_agent: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          error_message?: string | null
          error_stack?: string | null
          id?: string
          metadata?: Json | null
          severity?: string
          url?: string | null
          user_agent?: string | null
          user_id?: string | null
        }
        Update: {
          created_at?: string
          error_message?: string | null
          error_stack?: string | null
          id?: string
          metadata?: Json | null
          severity?: string
          url?: string | null
          user_agent?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      frontend_error_logs_2026_06: {
        Row: {
          created_at: string
          error_message: string | null
          error_stack: string | null
          id: string
          metadata: Json | null
          severity: string
          url: string | null
          user_agent: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          error_message?: string | null
          error_stack?: string | null
          id?: string
          metadata?: Json | null
          severity?: string
          url?: string | null
          user_agent?: string | null
          user_id?: string | null
        }
        Update: {
          created_at?: string
          error_message?: string | null
          error_stack?: string | null
          id?: string
          metadata?: Json | null
          severity?: string
          url?: string | null
          user_agent?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      frontend_error_logs_2026_07: {
        Row: {
          created_at: string
          error_message: string | null
          error_stack: string | null
          id: string
          metadata: Json | null
          severity: string
          url: string | null
          user_agent: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          error_message?: string | null
          error_stack?: string | null
          id?: string
          metadata?: Json | null
          severity?: string
          url?: string | null
          user_agent?: string | null
          user_id?: string | null
        }
        Update: {
          created_at?: string
          error_message?: string | null
          error_stack?: string | null
          id?: string
          metadata?: Json | null
          severity?: string
          url?: string | null
          user_agent?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      frontend_error_logs_2026_08: {
        Row: {
          created_at: string
          error_message: string | null
          error_stack: string | null
          id: string
          metadata: Json | null
          severity: string
          url: string | null
          user_agent: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          error_message?: string | null
          error_stack?: string | null
          id?: string
          metadata?: Json | null
          severity?: string
          url?: string | null
          user_agent?: string | null
          user_id?: string | null
        }
        Update: {
          created_at?: string
          error_message?: string | null
          error_stack?: string | null
          id?: string
          metadata?: Json | null
          severity?: string
          url?: string | null
          user_agent?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      frontend_error_logs_2026_09: {
        Row: {
          created_at: string
          error_message: string | null
          error_stack: string | null
          id: string
          metadata: Json | null
          severity: string
          url: string | null
          user_agent: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          error_message?: string | null
          error_stack?: string | null
          id?: string
          metadata?: Json | null
          severity?: string
          url?: string | null
          user_agent?: string | null
          user_id?: string | null
        }
        Update: {
          created_at?: string
          error_message?: string | null
          error_stack?: string | null
          id?: string
          metadata?: Json | null
          severity?: string
          url?: string | null
          user_agent?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      frontend_error_logs_2026_10: {
        Row: {
          created_at: string
          error_message: string | null
          error_stack: string | null
          id: string
          metadata: Json | null
          severity: string
          url: string | null
          user_agent: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          error_message?: string | null
          error_stack?: string | null
          id?: string
          metadata?: Json | null
          severity?: string
          url?: string | null
          user_agent?: string | null
          user_id?: string | null
        }
        Update: {
          created_at?: string
          error_message?: string | null
          error_stack?: string | null
          id?: string
          metadata?: Json | null
          severity?: string
          url?: string | null
          user_agent?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      frontend_error_logs_default: {
        Row: {
          created_at: string
          error_message: string | null
          error_stack: string | null
          id: string
          metadata: Json | null
          severity: string
          url: string | null
          user_agent: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          error_message?: string | null
          error_stack?: string | null
          id?: string
          metadata?: Json | null
          severity?: string
          url?: string | null
          user_agent?: string | null
          user_id?: string | null
        }
        Update: {
          created_at?: string
          error_message?: string | null
          error_stack?: string | null
          id?: string
          metadata?: Json | null
          severity?: string
          url?: string | null
          user_agent?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      frontend_error_silence_digest_log: {
        Row: {
          assinaturas: string[]
          created_at: string
          detalhes: Json | null
          executado_em: string
          id: string
          itens: number
          janela_horas: number
          sent_at: string
          silenciamentos_incluidos: number | null
        }
        ComputedFields: never
        Insert: {
          assinaturas?: string[]
          created_at?: string
          detalhes?: Json | null
          executado_em?: string
          id?: string
          itens?: number
          janela_horas: number
          sent_at?: string
          silenciamentos_incluidos?: number | null
        }
        Update: {
          assinaturas?: string[]
          created_at?: string
          detalhes?: Json | null
          executado_em?: string
          id?: string
          itens?: number
          janela_horas?: number
          sent_at?: string
          silenciamentos_incluidos?: number | null
        }
        Relationships: []
      }
      frontend_performance_logs: {
        Row: {
          created_at: string
          id: string
          metric_name: string
          navigation_type: string | null
          rating: string | null
          url: string | null
          user_agent: string | null
          user_id: string | null
          value: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          metric_name: string
          navigation_type?: string | null
          rating?: string | null
          url?: string | null
          user_agent?: string | null
          user_id?: string | null
          value: number
        }
        Update: {
          created_at?: string
          id?: string
          metric_name?: string
          navigation_type?: string | null
          rating?: string | null
          url?: string | null
          user_agent?: string | null
          user_id?: string | null
          value?: number
        }
        Relationships: []
      }
      geo_blocks: {
        Row: {
          block_type: string
          blocked_by: string | null
          country_code: string
          country_name: string
          created_at: string
          expires_at: string | null
          id: string
          is_blocked: boolean
          reason: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          block_type?: string
          blocked_by?: string | null
          country_code: string
          country_name: string
          created_at?: string
          expires_at?: string | null
          id?: string
          is_blocked?: boolean
          reason?: string | null
          updated_at?: string
        }
        Update: {
          block_type?: string
          blocked_by?: string | null
          country_code?: string
          country_name?: string
          created_at?: string
          expires_at?: string | null
          id?: string
          is_blocked?: boolean
          reason?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      glossario_tributario: {
        Row: {
          ativo: boolean
          base_legal: string | null
          categoria: string | null
          created_at: string
          exemplo: string | null
          id: string
          ordem: number
          sigla: string | null
          significado: string
          termo: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          base_legal?: string | null
          categoria?: string | null
          created_at?: string
          exemplo?: string | null
          id?: string
          ordem?: number
          sigla?: string | null
          significado: string
          termo: string
          updated_at?: string
        }
        Update: {
          ativo?: boolean
          base_legal?: string | null
          categoria?: string | null
          created_at?: string
          exemplo?: string | null
          id?: string
          ordem?: number
          sigla?: string | null
          significado?: string
          termo?: string
          updated_at?: string
        }
        Relationships: []
      }
      health_scores_operacionais: {
        Row: {
          created_at: string | null
          detalhes: Json | null
          empresa_id: string
          id: string
          insights_md: string | null
          metadata: Json | null
          recomendacoes: Json | null
          score: number | null
          score_cadastros: number | null
          score_engajamento: number | null
          score_financeiro: number | null
          score_lgpd: number | null
          score_operacional: number | null
          score_total: number | null
          score_tributario: number | null
          snapshot_data: Json | null
          tendencia_pct: number | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          detalhes?: Json | null
          empresa_id: string
          id?: string
          insights_md?: string | null
          metadata?: Json | null
          recomendacoes?: Json | null
          score?: number | null
          score_cadastros?: number | null
          score_engajamento?: number | null
          score_financeiro?: number | null
          score_lgpd?: number | null
          score_operacional?: number | null
          score_total?: number | null
          score_tributario?: number | null
          snapshot_data?: Json | null
          tendencia_pct?: number | null
        }
        Update: {
          created_at?: string | null
          detalhes?: Json | null
          empresa_id?: string
          id?: string
          insights_md?: string | null
          metadata?: Json | null
          recomendacoes?: Json | null
          score?: number | null
          score_cadastros?: number | null
          score_engajamento?: number | null
          score_financeiro?: number | null
          score_lgpd?: number | null
          score_operacional?: number | null
          score_total?: number | null
          score_tributario?: number | null
          snapshot_data?: Json | null
          tendencia_pct?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "health_scores_operacionais_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "health_scores_operacionais_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_fluxo_caixa"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "health_scores_operacionais_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_saldos_contas"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "health_scores_operacionais_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_tributario_dashboard"
            referencedColumns: ["empresa_id"]
          },
        ]
      }
      historico_analises_preditivas: {
        Row: {
          alertas_gerados: number | null
          analise_completa: Json | null
          created_at: string | null
          dados_analisados: Json | null
          duracao_ms: number | null
          empresa_id: string | null
          id: string
          insights: Json | null
          modelo_usado: string | null
          projecoes: Json | null
          recomendacoes: Json | null
          resumo_executivo: string | null
          score_saude_financeira: number | null
          tipo_analise: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          alertas_gerados?: number | null
          analise_completa?: Json | null
          created_at?: string | null
          dados_analisados?: Json | null
          duracao_ms?: number | null
          empresa_id?: string | null
          id?: string
          insights?: Json | null
          modelo_usado?: string | null
          projecoes?: Json | null
          recomendacoes?: Json | null
          resumo_executivo?: string | null
          score_saude_financeira?: number | null
          tipo_analise?: string | null
          user_id?: string | null
        }
        Update: {
          alertas_gerados?: number | null
          analise_completa?: Json | null
          created_at?: string | null
          dados_analisados?: Json | null
          duracao_ms?: number | null
          empresa_id?: string | null
          id?: string
          insights?: Json | null
          modelo_usado?: string | null
          projecoes?: Json | null
          recomendacoes?: Json | null
          resumo_executivo?: string | null
          score_saude_financeira?: number | null
          tipo_analise?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      historico_cobranca: {
        Row: {
          canal: string | null
          cliente_id: string | null
          conta_receber_id: string | null
          created_at: string | null
          destinatario: string | null
          empresa_id: string | null
          etapa: string | null
          etapa_anterior: string | null
          etapa_nova: string | null
          evento: string | null
          fila_id: string | null
          id: string
          mensagem: string | null
          metadata: Json | null
          provider: string | null
          provider_message_id: string | null
          status: string | null
        }
        ComputedFields: never
        Insert: {
          canal?: string | null
          cliente_id?: string | null
          conta_receber_id?: string | null
          created_at?: string | null
          destinatario?: string | null
          empresa_id?: string | null
          etapa?: string | null
          etapa_anterior?: string | null
          etapa_nova?: string | null
          evento?: string | null
          fila_id?: string | null
          id?: string
          mensagem?: string | null
          metadata?: Json | null
          provider?: string | null
          provider_message_id?: string | null
          status?: string | null
        }
        Update: {
          canal?: string | null
          cliente_id?: string | null
          conta_receber_id?: string | null
          created_at?: string | null
          destinatario?: string | null
          empresa_id?: string | null
          etapa?: string | null
          etapa_anterior?: string | null
          etapa_nova?: string | null
          evento?: string | null
          fila_id?: string | null
          id?: string
          mensagem?: string | null
          metadata?: Json | null
          provider?: string | null
          provider_message_id?: string | null
          status?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "historico_cobranca_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: false
            referencedRelation: "clientes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "historico_cobranca_conta_receber_id_fkey"
            columns: ["conta_receber_id"]
            isOneToOne: false
            referencedRelation: "contas_receber"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "historico_cobranca_conta_receber_id_fkey"
            columns: ["conta_receber_id"]
            isOneToOne: false
            referencedRelation: "vw_contas_receber_painel"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "historico_cobranca_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "historico_cobranca_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_fluxo_caixa"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "historico_cobranca_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_saldos_contas"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "historico_cobranca_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_tributario_dashboard"
            referencedColumns: ["empresa_id"]
          },
        ]
      }
      historico_cobranca_whatsapp: {
        Row: {
          cliente_id: string | null
          created_at: string | null
          created_by: string | null
          empresa_id: string | null
          enviado_em: string | null
          erro_mensagem: string | null
          ia_proxima_acao: string | null
          ia_resumo: string | null
          ia_sentimento: string | null
          id: string
          lido_em: string | null
          mensagem: string
          metadata: Json | null
          status: string | null
        }
        ComputedFields: never
        Insert: {
          cliente_id?: string | null
          created_at?: string | null
          created_by?: string | null
          empresa_id?: string | null
          enviado_em?: string | null
          erro_mensagem?: string | null
          ia_proxima_acao?: string | null
          ia_resumo?: string | null
          ia_sentimento?: string | null
          id?: string
          lido_em?: string | null
          mensagem: string
          metadata?: Json | null
          status?: string | null
        }
        Update: {
          cliente_id?: string | null
          created_at?: string | null
          created_by?: string | null
          empresa_id?: string | null
          enviado_em?: string | null
          erro_mensagem?: string | null
          ia_proxima_acao?: string | null
          ia_resumo?: string | null
          ia_sentimento?: string | null
          id?: string
          lido_em?: string | null
          mensagem?: string
          metadata?: Json | null
          status?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "historico_cobranca_whatsapp_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: false
            referencedRelation: "clientes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "historico_cobranca_whatsapp_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "historico_cobranca_whatsapp_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_fluxo_caixa"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "historico_cobranca_whatsapp_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_saldos_contas"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "historico_cobranca_whatsapp_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_tributario_dashboard"
            referencedColumns: ["empresa_id"]
          },
        ]
      }
      historico_cobrancas_boletos: {
        Row: {
          boleto_id: string | null
          conta_receber_id: string | null
          created_at: string
          descricao: string | null
          id: string
          metadados: Json | null
          tipo_evento: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          boleto_id?: string | null
          conta_receber_id?: string | null
          created_at?: string
          descricao?: string | null
          id?: string
          metadados?: Json | null
          tipo_evento: string
          user_id?: string | null
        }
        Update: {
          boleto_id?: string | null
          conta_receber_id?: string | null
          created_at?: string
          descricao?: string | null
          id?: string
          metadados?: Json | null
          tipo_evento?: string
          user_id?: string | null
        }
        Relationships: []
      }
      historico_conciliacao_ia: {
        Row: {
          acao: string | null
          analise_ia: string | null
          aprovado_por: string | null
          confianca: string | null
          conta_pagar_id: string | null
          conta_receber_id: string | null
          created_at: string | null
          created_by: string | null
          id: string
          motivos: Json | null
          resultado: Json | null
          score: number | null
          score_ia: number | null
          sessao_id: string | null
          tipo_lancamento: string | null
          transacao_bancaria_id: string | null
          transacao_id: string | null
        }
        ComputedFields: never
        Insert: {
          acao?: string | null
          analise_ia?: string | null
          aprovado_por?: string | null
          confianca?: string | null
          conta_pagar_id?: string | null
          conta_receber_id?: string | null
          created_at?: string | null
          created_by?: string | null
          id?: string
          motivos?: Json | null
          resultado?: Json | null
          score?: number | null
          score_ia?: number | null
          sessao_id?: string | null
          tipo_lancamento?: string | null
          transacao_bancaria_id?: string | null
          transacao_id?: string | null
        }
        Update: {
          acao?: string | null
          analise_ia?: string | null
          aprovado_por?: string | null
          confianca?: string | null
          conta_pagar_id?: string | null
          conta_receber_id?: string | null
          created_at?: string | null
          created_by?: string | null
          id?: string
          motivos?: Json | null
          resultado?: Json | null
          score?: number | null
          score_ia?: number | null
          sessao_id?: string | null
          tipo_lancamento?: string | null
          transacao_bancaria_id?: string | null
          transacao_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "historico_conciliacao_ia_conta_receber_id_fkey"
            columns: ["conta_receber_id"]
            isOneToOne: false
            referencedRelation: "contas_receber"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "historico_conciliacao_ia_conta_receber_id_fkey"
            columns: ["conta_receber_id"]
            isOneToOne: false
            referencedRelation: "vw_contas_receber_painel"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "historico_conciliacao_ia_sessao_id_fkey"
            columns: ["sessao_id"]
            isOneToOne: false
            referencedRelation: "sessoes_conciliacao"
            referencedColumns: ["id"]
          },
        ]
      }
      historico_relatorios: {
        Row: {
          dados_relatorio: Json | null
          duracao_ms: number | null
          erro_mensagem: string | null
          executado_em: string
          id: string
          relatorio_agendado_id: string
          status: string
        }
        ComputedFields: never
        Insert: {
          dados_relatorio?: Json | null
          duracao_ms?: number | null
          erro_mensagem?: string | null
          executado_em?: string
          id?: string
          relatorio_agendado_id: string
          status?: string
        }
        Update: {
          dados_relatorio?: Json | null
          duracao_ms?: number | null
          erro_mensagem?: string | null
          executado_em?: string
          id?: string
          relatorio_agendado_id?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "historico_relatorios_relatorio_agendado_id_fkey"
            columns: ["relatorio_agendado_id"]
            isOneToOne: false
            referencedRelation: "relatorios_agendados"
            referencedColumns: ["id"]
          },
        ]
      }
      historico_score_saude: {
        Row: {
          created_at: string | null
          data_calculo: string | null
          detalhes: Json | null
          empresa_id: string | null
          id: string
          score: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          data_calculo?: string | null
          detalhes?: Json | null
          empresa_id?: string | null
          id?: string
          score: number
        }
        Update: {
          created_at?: string | null
          data_calculo?: string | null
          detalhes?: Json | null
          empresa_id?: string | null
          id?: string
          score?: number
        }
        Relationships: [
          {
            foreignKeyName: "historico_score_saude_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "historico_score_saude_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_fluxo_caixa"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "historico_score_saude_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_saldos_contas"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "historico_score_saude_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_tributario_dashboard"
            referencedColumns: ["empresa_id"]
          },
        ]
      }
      incentivos_fiscais: {
        Row: {
          ano_fim: number
          ano_inicio: number
          ativo: boolean
          ato_concessorio: string | null
          created_at: string | null
          created_by: string | null
          empresa_id: string
          id: string
          limite_percentual: number
          limite_valor: number
          nome: string
          numero_processo: string | null
          tipo_incentivo: string
          updated_at: string | null
          valor_utilizado_ano: number
        }
        ComputedFields: never
        Insert: {
          ano_fim: number
          ano_inicio: number
          ativo?: boolean
          ato_concessorio?: string | null
          created_at?: string | null
          created_by?: string | null
          empresa_id: string
          id?: string
          limite_percentual?: number
          limite_valor?: number
          nome: string
          numero_processo?: string | null
          tipo_incentivo: string
          updated_at?: string | null
          valor_utilizado_ano?: number
        }
        Update: {
          ano_fim?: number
          ano_inicio?: number
          ativo?: boolean
          ato_concessorio?: string | null
          created_at?: string | null
          created_by?: string | null
          empresa_id?: string
          id?: string
          limite_percentual?: number
          limite_valor?: number
          nome?: string
          numero_processo?: string | null
          tipo_incentivo?: string
          updated_at?: string | null
          valor_utilizado_ano?: number
        }
        Relationships: [
          {
            foreignKeyName: "incentivos_fiscais_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "incentivos_fiscais_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_fluxo_caixa"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "incentivos_fiscais_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_saldos_contas"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "incentivos_fiscais_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_tributario_dashboard"
            referencedColumns: ["empresa_id"]
          },
        ]
      }
      index_usage_snapshots: {
        Row: {
          captured_at: string
          created_at: string
          id: string
          idx_scan: number | null
          idx_tup_fetch: number | null
          idx_tup_read: number | null
          index_name: string
          index_size_bytes: number | null
          is_primary: boolean
          is_unique: boolean
          schema_name: string
          size_bytes: number
          snapshot_date: string
          table_name: string
        }
        ComputedFields: never
        Insert: {
          captured_at?: string
          created_at?: string
          id?: string
          idx_scan?: number | null
          idx_tup_fetch?: number | null
          idx_tup_read?: number | null
          index_name: string
          index_size_bytes?: number | null
          is_primary?: boolean
          is_unique?: boolean
          schema_name: string
          size_bytes?: number
          snapshot_date?: string
          table_name: string
        }
        Update: {
          captured_at?: string
          created_at?: string
          id?: string
          idx_scan?: number | null
          idx_tup_fetch?: number | null
          idx_tup_read?: number | null
          index_name?: string
          index_size_bytes?: number | null
          is_primary?: boolean
          is_unique?: boolean
          schema_name?: string
          size_bytes?: number
          snapshot_date?: string
          table_name?: string
        }
        Relationships: []
      }
      indices_uso_excecoes: {
        Row: {
          aprovado_por: string | null
          created_at: string
          criado_por: string | null
          id: string
          index_name: string
          justificativa: string
          motivo: string
        }
        ComputedFields: never
        Insert: {
          aprovado_por?: string | null
          created_at?: string
          criado_por?: string | null
          id?: string
          index_name: string
          justificativa: string
          motivo: string
        }
        Update: {
          aprovado_por?: string | null
          created_at?: string
          criado_por?: string | null
          id?: string
          index_name?: string
          justificativa?: string
          motivo?: string
        }
        Relationships: []
      }
      integration_secrets: {
        Row: {
          chave: string
          created_at: string
          descricao: string | null
          empresa_id: string | null
          id: string
          nome: string
          updated_at: string
          valor: string
        }
        ComputedFields: never
        Insert: {
          chave: string
          created_at?: string
          descricao?: string | null
          empresa_id?: string | null
          id?: string
          nome: string
          updated_at?: string
          valor?: string
        }
        Update: {
          chave?: string
          created_at?: string
          descricao?: string | null
          empresa_id?: string | null
          id?: string
          nome?: string
          updated_at?: string
          valor?: string
        }
        Relationships: []
      }
      integrity_alerts: {
        Row: {
          affected_count: number
          alert_hour: string
          created_at: string
          domain: string
          id: string
          invariant: string
          metadata: Json | null
          reason: string
          resolved_at: string | null
          resolved_by: string | null
          resolved_reason: string | null
          sample_ids: string[] | null
          severity: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          affected_count?: number
          alert_hour?: string
          created_at?: string
          domain: string
          id?: string
          invariant: string
          metadata?: Json | null
          reason: string
          resolved_at?: string | null
          resolved_by?: string | null
          resolved_reason?: string | null
          sample_ids?: string[] | null
          severity: string
          updated_at?: string
        }
        Update: {
          affected_count?: number
          alert_hour?: string
          created_at?: string
          domain?: string
          id?: string
          invariant?: string
          metadata?: Json | null
          reason?: string
          resolved_at?: string | null
          resolved_by?: string | null
          resolved_reason?: string | null
          sample_ids?: string[] | null
          severity?: string
          updated_at?: string
        }
        Relationships: []
      }
      ip_whitelist: {
        Row: {
          added_by: string | null
          cidr_range: string | null
          created_at: string | null
          description: string
          id: string
          ip_address: unknown
          is_active: boolean | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          added_by?: string | null
          cidr_range?: string | null
          created_at?: string | null
          description: string
          id?: string
          ip_address: unknown
          is_active?: boolean | null
          updated_at?: string | null
        }
        Update: {
          added_by?: string | null
          cidr_range?: string | null
          created_at?: string | null
          description?: string
          id?: string
          ip_address?: unknown
          is_active?: boolean | null
          updated_at?: string | null
        }
        Relationships: []
      }
      itens_lista_iss: {
        Row: {
          aliquota_maxima: number
          aliquota_minima: number
          codigo: string
          created_at: string
          descricao: string
          id: string
          retem_no_tomador: boolean
          updated_at: string
          vigente_ate: string | null
          vigente_de: string
        }
        ComputedFields: never
        Insert: {
          aliquota_maxima?: number
          aliquota_minima?: number
          codigo: string
          created_at?: string
          descricao: string
          id?: string
          retem_no_tomador?: boolean
          updated_at?: string
          vigente_ate?: string | null
          vigente_de?: string
        }
        Update: {
          aliquota_maxima?: number
          aliquota_minima?: number
          codigo?: string
          created_at?: string
          descricao?: string
          id?: string
          retem_no_tomador?: boolean
          updated_at?: string
          vigente_ate?: string | null
          vigente_de?: string
        }
        Relationships: []
      }
      itens_pedido_compra: {
        Row: {
          created_at: string | null
          descricao: string
          id: string
          pedido_id: string
          quantidade: number
          valor_total: number | null
          valor_unitario: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          descricao: string
          id?: string
          pedido_id: string
          quantidade?: number
          valor_total?: number | null
          valor_unitario?: number
        }
        Update: {
          created_at?: string | null
          descricao?: string
          id?: string
          pedido_id?: string
          quantidade?: number
          valor_total?: number | null
          valor_unitario?: number
        }
        Relationships: [
          {
            foreignKeyName: "itens_pedido_compra_pedido_id_fkey"
            columns: ["pedido_id"]
            isOneToOne: false
            referencedRelation: "pedidos_compra"
            referencedColumns: ["id"]
          },
        ]
      }
      kpis_operacionais: {
        Row: {
          categoria: string | null
          created_at: string | null
          empresa_id: string | null
          id: string
          meta: number | null
          nome: string
          periodo: string | null
          referencia: string | null
          tendencia: string | null
          unidade: string | null
          updated_at: string
          user_id: string
          valor: number
          valor_atual: number
        }
        ComputedFields: never
        Insert: {
          categoria?: string | null
          created_at?: string | null
          empresa_id?: string | null
          id?: string
          meta?: number | null
          nome: string
          periodo?: string | null
          referencia?: string | null
          tendencia?: string | null
          unidade?: string | null
          updated_at?: string
          user_id: string
          valor?: number
          valor_atual?: number
        }
        Update: {
          categoria?: string | null
          created_at?: string | null
          empresa_id?: string | null
          id?: string
          meta?: number | null
          nome?: string
          periodo?: string | null
          referencia?: string | null
          tendencia?: string | null
          unidade?: string | null
          updated_at?: string
          user_id?: string
          valor?: number
          valor_atual?: number
        }
        Relationships: [
          {
            foreignKeyName: "kpis_operacionais_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "kpis_operacionais_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_fluxo_caixa"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "kpis_operacionais_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_saldos_contas"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "kpis_operacionais_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_tributario_dashboard"
            referencedColumns: ["empresa_id"]
          },
        ]
      }
      lancamentos_contabeis: {
        Row: {
          competencia: string | null
          created_at: string
          created_by: string | null
          data_lancamento: string
          empresa_id: string
          historico: string | null
          id: string
          numero_lancamento: number | null
          origem: string | null
          origem_id: string | null
          status: string
          updated_at: string
          user_id: string | null
          valor_total: number
        }
        ComputedFields: never
        Insert: {
          competencia?: string | null
          created_at?: string
          created_by?: string | null
          data_lancamento?: string
          empresa_id: string
          historico?: string | null
          id?: string
          numero_lancamento?: number | null
          origem?: string | null
          origem_id?: string | null
          status?: string
          updated_at?: string
          user_id?: string | null
          valor_total?: number
        }
        Update: {
          competencia?: string | null
          created_at?: string
          created_by?: string | null
          data_lancamento?: string
          empresa_id?: string
          historico?: string | null
          id?: string
          numero_lancamento?: number | null
          origem?: string | null
          origem_id?: string | null
          status?: string
          updated_at?: string
          user_id?: string | null
          valor_total?: number
        }
        Relationships: [
          {
            foreignKeyName: "fk_lancamentos_contabeis_empresa"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_lancamentos_contabeis_empresa"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_fluxo_caixa"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "fk_lancamentos_contabeis_empresa"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_saldos_contas"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "fk_lancamentos_contabeis_empresa"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_tributario_dashboard"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "lancamentos_contabeis_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lancamentos_contabeis_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_fluxo_caixa"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "lancamentos_contabeis_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_saldos_contas"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "lancamentos_contabeis_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_tributario_dashboard"
            referencedColumns: ["empresa_id"]
          },
        ]
      }
      login_attempts: {
        Row: {
          attempt_count: number
          block_reason: string | null
          blocked_reason: string | null
          counted_as_attempt: boolean
          created_at: string
          email: string
          first_attempt_at: string
          id: string
          ip_address: unknown
          is_suspicious: boolean | null
          last_attempt_at: string
          locked_until: string | null
          success: boolean | null
          user_agent: string | null
          user_email: string | null
        }
        ComputedFields: never
        Insert: {
          attempt_count?: number
          block_reason?: string | null
          blocked_reason?: string | null
          counted_as_attempt?: boolean
          created_at?: string
          email: string
          first_attempt_at?: string
          id?: string
          ip_address?: unknown
          is_suspicious?: boolean | null
          last_attempt_at?: string
          locked_until?: string | null
          success?: boolean | null
          user_agent?: string | null
          user_email?: string | null
        }
        Update: {
          attempt_count?: number
          block_reason?: string | null
          blocked_reason?: string | null
          counted_as_attempt?: boolean
          created_at?: string
          email?: string
          first_attempt_at?: string
          id?: string
          ip_address?: unknown
          is_suspicious?: boolean | null
          last_attempt_at?: string
          locked_until?: string | null
          success?: boolean | null
          user_agent?: string | null
          user_email?: string | null
        }
        Relationships: []
      }
      logs_baixa_automatica: {
        Row: {
          conta_receber_id: string | null
          created_at: string
          detalhes: Json | null
          id: string
          mensagem: string | null
          resultado: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          conta_receber_id?: string | null
          created_at?: string
          detalhes?: Json | null
          id?: string
          mensagem?: string | null
          resultado?: string | null
          user_id?: string
        }
        Update: {
          conta_receber_id?: string | null
          created_at?: string
          detalhes?: Json | null
          id?: string
          mensagem?: string | null
          resultado?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "logs_baixa_automatica_conta_receber_id_fkey"
            columns: ["conta_receber_id"]
            isOneToOne: false
            referencedRelation: "contas_receber"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "logs_baixa_automatica_conta_receber_id_fkey"
            columns: ["conta_receber_id"]
            isOneToOne: false
            referencedRelation: "vw_contas_receber_painel"
            referencedColumns: ["id"]
          },
        ]
      }
      logs_conciliacao_retroativa: {
        Row: {
          conta_bancaria_id: string | null
          created_at: string
          data_fim: string
          data_inicio: string
          divergencias_encontradas: number | null
          empresa_id: string | null
          erro_detalhe: string | null
          id: string
          progresso: number | null
          status: string
          total_conciliado: number | null
          total_processado: number | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          conta_bancaria_id?: string | null
          created_at?: string
          data_fim: string
          data_inicio: string
          divergencias_encontradas?: number | null
          empresa_id?: string | null
          erro_detalhe?: string | null
          id?: string
          progresso?: number | null
          status?: string
          total_conciliado?: number | null
          total_processado?: number | null
          updated_at?: string
          user_id?: string
        }
        Update: {
          conta_bancaria_id?: string | null
          created_at?: string
          data_fim?: string
          data_inicio?: string
          divergencias_encontradas?: number | null
          empresa_id?: string | null
          erro_detalhe?: string | null
          id?: string
          progresso?: number | null
          status?: string
          total_conciliado?: number | null
          total_processado?: number | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "logs_conciliacao_retroativa_conta_bancaria_id_fkey"
            columns: ["conta_bancaria_id"]
            isOneToOne: false
            referencedRelation: "contas_bancarias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "logs_conciliacao_retroativa_conta_bancaria_id_fkey"
            columns: ["conta_bancaria_id"]
            isOneToOne: false
            referencedRelation: "vw_saldos_contas"
            referencedColumns: ["conta_bancaria_id"]
          },
        ]
      }
      metas_financeiras: {
        Row: {
          ano: number
          ativo: boolean
          created_at: string | null
          empresa_id: string | null
          id: string
          mes: number
          tipo: string
          titulo: string
          updated_at: string
          user_id: string | null
          valor_meta: number
        }
        ComputedFields: never
        Insert: {
          ano: number
          ativo?: boolean
          created_at?: string | null
          empresa_id?: string | null
          id?: string
          mes: number
          tipo: string
          titulo: string
          updated_at?: string
          user_id?: string | null
          valor_meta: number
        }
        Update: {
          ano?: number
          ativo?: boolean
          created_at?: string | null
          empresa_id?: string | null
          id?: string
          mes?: number
          tipo?: string
          titulo?: string
          updated_at?: string
          user_id?: string | null
          valor_meta?: number
        }
        Relationships: [
          {
            foreignKeyName: "metas_financeiras_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "metas_financeiras_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_fluxo_caixa"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "metas_financeiras_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_saldos_contas"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "metas_financeiras_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_tributario_dashboard"
            referencedColumns: ["empresa_id"]
          },
        ]
      }
      mfa_sessions: {
        Row: {
          created_at: string | null
          expires_at: string
          factor_id: string
          id: string
          ip_address: unknown
          user_agent: string | null
          user_id: string
          verified: boolean | null
          verified_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          expires_at: string
          factor_id: string
          id?: string
          ip_address?: unknown
          user_agent?: string | null
          user_id: string
          verified?: boolean | null
          verified_at?: string | null
        }
        Update: {
          created_at?: string | null
          expires_at?: string
          factor_id?: string
          id?: string
          ip_address?: unknown
          user_agent?: string | null
          user_id?: string
          verified?: boolean | null
          verified_at?: string | null
        }
        Relationships: []
      }
      movimentacoes: {
        Row: {
          categoria_id: string | null
          centro_custo_id: string | null
          conta_bancaria_id: string | null
          conta_pagar_desfeita_id: string | null
          conta_pagar_id: string | null
          conta_receber_id: string | null
          created_at: string | null
          created_by: string | null
          data_movimentacao: string | null
          deleted_at: string | null
          descricao: string | null
          empresa_id: string
          estorno_de: string | null
          id: string
          observacoes: string | null
          origem: string | null
          ref_origem: string | null
          tipo: string
          transferencia_id: string | null
          valor: number
          contabilizar_movimentacao_registro: string | null
        }
        ComputedFields: "contabilizar_movimentacao_registro"
        Insert: {
          categoria_id?: string | null
          centro_custo_id?: string | null
          conta_bancaria_id?: string | null
          conta_pagar_desfeita_id?: string | null
          conta_pagar_id?: string | null
          conta_receber_id?: string | null
          created_at?: string | null
          created_by?: string | null
          data_movimentacao?: string | null
          deleted_at?: string | null
          descricao?: string | null
          empresa_id: string
          estorno_de?: string | null
          id?: string
          observacoes?: string | null
          origem?: string | null
          ref_origem?: string | null
          tipo: string
          transferencia_id?: string | null
          valor?: number
        }
        Update: {
          categoria_id?: string | null
          centro_custo_id?: string | null
          conta_bancaria_id?: string | null
          conta_pagar_desfeita_id?: string | null
          conta_pagar_id?: string | null
          conta_receber_id?: string | null
          created_at?: string | null
          created_by?: string | null
          data_movimentacao?: string | null
          deleted_at?: string | null
          descricao?: string | null
          empresa_id?: string
          estorno_de?: string | null
          id?: string
          observacoes?: string | null
          origem?: string | null
          ref_origem?: string | null
          tipo?: string
          transferencia_id?: string | null
          valor?: number
        }
        Relationships: [
          {
            foreignKeyName: "fk_movimentacoes_conta_pagar"
            columns: ["conta_pagar_id"]
            isOneToOne: false
            referencedRelation: "contas_pagar"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_movimentacoes_conta_pagar"
            columns: ["conta_pagar_id"]
            isOneToOne: false
            referencedRelation: "vw_contas_pagar_painel"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_movimentacoes_conta_receber"
            columns: ["conta_receber_id"]
            isOneToOne: false
            referencedRelation: "contas_receber"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_movimentacoes_conta_receber"
            columns: ["conta_receber_id"]
            isOneToOne: false
            referencedRelation: "vw_contas_receber_painel"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_movimentacoes_transferencia"
            columns: ["transferencia_id"]
            isOneToOne: false
            referencedRelation: "transferencias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "movimentacoes_categoria_id_fkey"
            columns: ["categoria_id"]
            isOneToOne: false
            referencedRelation: "categorias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "movimentacoes_centro_custo_id_fkey"
            columns: ["centro_custo_id"]
            isOneToOne: false
            referencedRelation: "centros_custo"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "movimentacoes_conta_bancaria_id_fkey"
            columns: ["conta_bancaria_id"]
            isOneToOne: false
            referencedRelation: "contas_bancarias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "movimentacoes_conta_bancaria_id_fkey"
            columns: ["conta_bancaria_id"]
            isOneToOne: false
            referencedRelation: "vw_saldos_contas"
            referencedColumns: ["conta_bancaria_id"]
          },
          {
            foreignKeyName: "movimentacoes_conta_pagar_desfeita_id_fkey"
            columns: ["conta_pagar_desfeita_id"]
            isOneToOne: false
            referencedRelation: "contas_pagar"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "movimentacoes_conta_pagar_desfeita_id_fkey"
            columns: ["conta_pagar_desfeita_id"]
            isOneToOne: false
            referencedRelation: "vw_contas_pagar_painel"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "movimentacoes_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "movimentacoes_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_fluxo_caixa"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "movimentacoes_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_saldos_contas"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "movimentacoes_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_tributario_dashboard"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "movimentacoes_estorno_de_fkey"
            columns: ["estorno_de"]
            isOneToOne: false
            referencedRelation: "movimentacoes"
            referencedColumns: ["id"]
          },
        ]
      }
      n8n_dispatch_logs: {
        Row: {
          attempt: number
          config_id: string | null
          created_at: string
          duration_ms: number | null
          error: string | null
          event_type: string
          id: string
          payload: NonNullable<Json>
          response_body: string | null
          response_status: number | null
          risk_score: number | null
          success: boolean
        }
        ComputedFields: never
        Insert: {
          attempt?: number
          config_id?: string | null
          created_at?: string
          duration_ms?: number | null
          error?: string | null
          event_type: string
          id?: string
          payload: NonNullable<Json>
          response_body?: string | null
          response_status?: number | null
          risk_score?: number | null
          success?: boolean
        }
        Update: {
          attempt?: number
          config_id?: string | null
          created_at?: string
          duration_ms?: number | null
          error?: string | null
          event_type?: string
          id?: string
          payload?: NonNullable<Json>
          response_body?: string | null
          response_status?: number | null
          risk_score?: number | null
          success?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "n8n_dispatch_logs_config_id_fkey"
            columns: ["config_id"]
            isOneToOne: false
            referencedRelation: "n8n_workflow_configs"
            referencedColumns: ["id"]
          },
        ]
      }
      n8n_workflow_configs: {
        Row: {
          created_at: string
          created_by: string | null
          enabled: boolean
          event_type: string
          filters: NonNullable<Json>
          headers: NonNullable<Json>
          id: string
          max_risk_score: number
          min_risk_score: number
          name: string
          retry_count: number
          timeout_ms: number
          updated_at: string
          webhook_url: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          enabled?: boolean
          event_type: string
          filters?: NonNullable<Json>
          headers?: NonNullable<Json>
          id?: string
          max_risk_score?: number
          min_risk_score?: number
          name: string
          retry_count?: number
          timeout_ms?: number
          updated_at?: string
          webhook_url: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          enabled?: boolean
          event_type?: string
          filters?: NonNullable<Json>
          headers?: NonNullable<Json>
          id?: string
          max_risk_score?: number
          min_risk_score?: number
          name?: string
          retry_count?: number
          timeout_ms?: number
          updated_at?: string
          webhook_url?: string
        }
        Relationships: []
      }
      ncms: {
        Row: {
          aliquota_ipi: number
          cest: string | null
          codigo: string
          created_at: string
          descricao: string
          id: string
          monofasico_pis_cofins: boolean
          mva_padrao: number | null
          observacoes: string | null
          sujeito_st: boolean
          updated_at: string
          vigente_ate: string | null
          vigente_de: string
        }
        ComputedFields: never
        Insert: {
          aliquota_ipi?: number
          cest?: string | null
          codigo: string
          created_at?: string
          descricao: string
          id?: string
          monofasico_pis_cofins?: boolean
          mva_padrao?: number | null
          observacoes?: string | null
          sujeito_st?: boolean
          updated_at?: string
          vigente_ate?: string | null
          vigente_de?: string
        }
        Update: {
          aliquota_ipi?: number
          cest?: string | null
          codigo?: string
          created_at?: string
          descricao?: string
          id?: string
          monofasico_pis_cofins?: boolean
          mva_padrao?: number | null
          observacoes?: string | null
          sujeito_st?: boolean
          updated_at?: string
          vigente_ate?: string | null
          vigente_de?: string
        }
        Relationships: []
      }
      negativacoes: {
        Row: {
          bureau: string | null
          cliente_id: string | null
          conta_receber_id: string | null
          created_at: string | null
          created_by: string | null
          data_baixa: string | null
          data_negativacao: string | null
          empresa_id: string | null
          id: string
          motivo: string | null
          observacoes: string | null
          protocolo: string | null
          status: string
          valor: number
        }
        ComputedFields: never
        Insert: {
          bureau?: string | null
          cliente_id?: string | null
          conta_receber_id?: string | null
          created_at?: string | null
          created_by?: string | null
          data_baixa?: string | null
          data_negativacao?: string | null
          empresa_id?: string | null
          id?: string
          motivo?: string | null
          observacoes?: string | null
          protocolo?: string | null
          status?: string
          valor: number
        }
        Update: {
          bureau?: string | null
          cliente_id?: string | null
          conta_receber_id?: string | null
          created_at?: string | null
          created_by?: string | null
          data_baixa?: string | null
          data_negativacao?: string | null
          empresa_id?: string | null
          id?: string
          motivo?: string | null
          observacoes?: string | null
          protocolo?: string | null
          status?: string
          valor?: number
        }
        Relationships: [
          {
            foreignKeyName: "negativacoes_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: false
            referencedRelation: "clientes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "negativacoes_conta_receber_id_fkey"
            columns: ["conta_receber_id"]
            isOneToOne: false
            referencedRelation: "contas_receber"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "negativacoes_conta_receber_id_fkey"
            columns: ["conta_receber_id"]
            isOneToOne: false
            referencedRelation: "vw_contas_receber_painel"
            referencedColumns: ["id"]
          },
        ]
      }
      new_device_alerts: {
        Row: {
          created_at: string | null
          device_id: string | null
          email_sent: boolean | null
          id: string
          ip_address: unknown
          sent_at: string | null
          user_agent: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          device_id?: string | null
          email_sent?: boolean | null
          id?: string
          ip_address?: unknown
          sent_at?: string | null
          user_agent?: string | null
          user_id: string
        }
        Update: {
          created_at?: string | null
          device_id?: string | null
          email_sent?: boolean | null
          id?: string
          ip_address?: unknown
          sent_at?: string | null
          user_agent?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "new_device_alerts_device_id_fkey"
            columns: ["device_id"]
            isOneToOne: false
            referencedRelation: "user_devices"
            referencedColumns: ["id"]
          },
        ]
      }
      nfe_eventos: {
        Row: {
          chave_acesso: string
          codigo_evento: string | null
          created_at: string
          created_by: string | null
          data_evento: string
          id: string
          justificativa: string | null
          motivo_retorno: string | null
          protocolo: string | null
          raw_payload: Json | null
          sequencial: number
          status_retorno: string | null
          tipo_evento: string
          xml_path: string | null
        }
        ComputedFields: never
        Insert: {
          chave_acesso: string
          codigo_evento?: string | null
          created_at?: string
          created_by?: string | null
          data_evento?: string
          id?: string
          justificativa?: string | null
          motivo_retorno?: string | null
          protocolo?: string | null
          raw_payload?: Json | null
          sequencial?: number
          status_retorno?: string | null
          tipo_evento: string
          xml_path?: string | null
        }
        Update: {
          chave_acesso?: string
          codigo_evento?: string | null
          created_at?: string
          created_by?: string | null
          data_evento?: string
          id?: string
          justificativa?: string | null
          motivo_retorno?: string | null
          protocolo?: string | null
          raw_payload?: Json | null
          sequencial?: number
          status_retorno?: string | null
          tipo_evento?: string
          xml_path?: string | null
        }
        Relationships: []
      }
      nfe_recebidas: {
        Row: {
          ambiente: Database["public"]["Enums"]["sefaz_ambiente"]
          chave_acesso: string
          cnpj_destinatario: string
          cnpj_emitente: string
          conta_pagar_id: string | null
          created_at: string
          data_emissao: string | null
          digest_value: string | null
          empresa_id: string | null
          id: string
          ie_emitente: string | null
          manifestacao_data: string | null
          manifestacao_justificativa: string | null
          manifestacao_status: Database["public"]["Enums"]["nfe_manifestacao_status"]
          modelo: string
          nsu: number
          numero: string | null
          raw_metadata: Json | null
          razao_emitente: string | null
          schema_tipo: Database["public"]["Enums"]["nfe_schema_tipo"]
          serie: string | null
          situacao_nfe: string | null
          tipo_documento: string
          uf_emitente: string | null
          updated_at: string
          valor_total: number | null
          xml_completo: boolean
          xml_path: string | null
        }
        ComputedFields: never
        Insert: {
          ambiente?: Database["public"]["Enums"]["sefaz_ambiente"]
          chave_acesso: string
          cnpj_destinatario: string
          cnpj_emitente: string
          conta_pagar_id?: string | null
          created_at?: string
          data_emissao?: string | null
          digest_value?: string | null
          empresa_id?: string | null
          id?: string
          ie_emitente?: string | null
          manifestacao_data?: string | null
          manifestacao_justificativa?: string | null
          manifestacao_status?: Database["public"]["Enums"]["nfe_manifestacao_status"]
          modelo?: string
          nsu: number
          numero?: string | null
          raw_metadata?: Json | null
          razao_emitente?: string | null
          schema_tipo: Database["public"]["Enums"]["nfe_schema_tipo"]
          serie?: string | null
          situacao_nfe?: string | null
          tipo_documento?: string
          uf_emitente?: string | null
          updated_at?: string
          valor_total?: number | null
          xml_completo?: boolean
          xml_path?: string | null
        }
        Update: {
          ambiente?: Database["public"]["Enums"]["sefaz_ambiente"]
          chave_acesso?: string
          cnpj_destinatario?: string
          cnpj_emitente?: string
          conta_pagar_id?: string | null
          created_at?: string
          data_emissao?: string | null
          digest_value?: string | null
          empresa_id?: string | null
          id?: string
          ie_emitente?: string | null
          manifestacao_data?: string | null
          manifestacao_justificativa?: string | null
          manifestacao_status?: Database["public"]["Enums"]["nfe_manifestacao_status"]
          modelo?: string
          nsu?: number
          numero?: string | null
          raw_metadata?: Json | null
          razao_emitente?: string | null
          schema_tipo?: Database["public"]["Enums"]["nfe_schema_tipo"]
          serie?: string | null
          situacao_nfe?: string | null
          tipo_documento?: string
          uf_emitente?: string | null
          updated_at?: string
          valor_total?: number | null
          xml_completo?: boolean
          xml_path?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "nfe_recebidas_conta_pagar_id_fkey"
            columns: ["conta_pagar_id"]
            isOneToOne: false
            referencedRelation: "contas_pagar"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "nfe_recebidas_conta_pagar_id_fkey"
            columns: ["conta_pagar_id"]
            isOneToOne: false
            referencedRelation: "vw_contas_pagar_painel"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "nfe_recebidas_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "nfe_recebidas_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_fluxo_caixa"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "nfe_recebidas_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_saldos_contas"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "nfe_recebidas_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_tributario_dashboard"
            referencedColumns: ["empresa_id"]
          },
        ]
      }
      notas_fiscais: {
        Row: {
          chave_acesso: string | null
          cliente_cnpj: string | null
          cliente_nome: string | null
          created_at: string | null
          data_emissao: string | null
          deleted_at: string | null
          empresa_id: string | null
          id: string
          numero: string | null
          serie: string | null
          status: string | null
          updated_at: string
          v_bc_ibscbs: number | null
          v_cbs: number | null
          v_ibs: number | null
          v_ibs_mun: number | null
          v_ibs_uf: number | null
          v_is: number | null
          valor_desconto: number
          valor_frete: number
          valor_icms: number | null
          valor_produtos: number | null
          valor_total: number | null
          xml_url: string | null
        }
        ComputedFields: never
        Insert: {
          chave_acesso?: string | null
          cliente_cnpj?: string | null
          cliente_nome?: string | null
          created_at?: string | null
          data_emissao?: string | null
          deleted_at?: string | null
          empresa_id?: string | null
          id?: string
          numero?: string | null
          serie?: string | null
          status?: string | null
          updated_at?: string
          v_bc_ibscbs?: number | null
          v_cbs?: number | null
          v_ibs?: number | null
          v_ibs_mun?: number | null
          v_ibs_uf?: number | null
          v_is?: number | null
          valor_desconto?: number
          valor_frete?: number
          valor_icms?: number | null
          valor_produtos?: number | null
          valor_total?: number | null
          xml_url?: string | null
        }
        Update: {
          chave_acesso?: string | null
          cliente_cnpj?: string | null
          cliente_nome?: string | null
          created_at?: string | null
          data_emissao?: string | null
          deleted_at?: string | null
          empresa_id?: string | null
          id?: string
          numero?: string | null
          serie?: string | null
          status?: string | null
          updated_at?: string
          v_bc_ibscbs?: number | null
          v_cbs?: number | null
          v_ibs?: number | null
          v_ibs_mun?: number | null
          v_ibs_uf?: number | null
          v_is?: number | null
          valor_desconto?: number
          valor_frete?: number
          valor_icms?: number | null
          valor_produtos?: number | null
          valor_total?: number | null
          xml_url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "notas_fiscais_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notas_fiscais_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_fluxo_caixa"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "notas_fiscais_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_saldos_contas"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "notas_fiscais_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_tributario_dashboard"
            referencedColumns: ["empresa_id"]
          },
        ]
      }
      notas_fiscais_itens: {
        Row: {
          ad_rem_is: number | null
          c_prod: string
          cclasstrib: string | null
          cclasstrib_is: string | null
          cfop: string
          created_at: string
          cst_ibscbs: string | null
          cst_is: string | null
          id: string
          n_item: number
          ncm: string
          nota_fiscal_id: string
          p_aliq_efet: number | null
          p_cbs: number | null
          p_ibs_mun: number | null
          p_ibs_uf: number | null
          p_is: number | null
          p_red_aliq: number | null
          q_com: number
          v_bc_ibscbs: number | null
          v_bc_is: number | null
          v_cbs: number | null
          v_ibs: number | null
          v_ibs_mun: number | null
          v_ibs_uf: number | null
          v_is: number | null
          v_prod: number
          v_un_com: number
          x_prod: string | null
        }
        ComputedFields: never
        Insert: {
          ad_rem_is?: number | null
          c_prod: string
          cclasstrib?: string | null
          cclasstrib_is?: string | null
          cfop: string
          created_at?: string
          cst_ibscbs?: string | null
          cst_is?: string | null
          id?: string
          n_item: number
          ncm: string
          nota_fiscal_id: string
          p_aliq_efet?: number | null
          p_cbs?: number | null
          p_ibs_mun?: number | null
          p_ibs_uf?: number | null
          p_is?: number | null
          p_red_aliq?: number | null
          q_com?: number
          v_bc_ibscbs?: number | null
          v_bc_is?: number | null
          v_cbs?: number | null
          v_ibs?: number | null
          v_ibs_mun?: number | null
          v_ibs_uf?: number | null
          v_is?: number | null
          v_prod?: number
          v_un_com?: number
          x_prod?: string | null
        }
        Update: {
          ad_rem_is?: number | null
          c_prod?: string
          cclasstrib?: string | null
          cclasstrib_is?: string | null
          cfop?: string
          created_at?: string
          cst_ibscbs?: string | null
          cst_is?: string | null
          id?: string
          n_item?: number
          ncm?: string
          nota_fiscal_id?: string
          p_aliq_efet?: number | null
          p_cbs?: number | null
          p_ibs_mun?: number | null
          p_ibs_uf?: number | null
          p_is?: number | null
          p_red_aliq?: number | null
          q_com?: number
          v_bc_ibscbs?: number | null
          v_bc_is?: number | null
          v_cbs?: number | null
          v_ibs?: number | null
          v_ibs_mun?: number | null
          v_ibs_uf?: number | null
          v_is?: number | null
          v_prod?: number
          v_un_com?: number
          x_prod?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "notas_fiscais_itens_nota_fiscal_id_fkey"
            columns: ["nota_fiscal_id"]
            isOneToOne: false
            referencedRelation: "notas_fiscais"
            referencedColumns: ["id"]
          },
        ]
      }
      notas_fiscais_ocr: {
        Row: {
          arquivo_nome: string | null
          arquivo_tipo: string | null
          arquivo_url: string | null
          conta_pagar_id: string | null
          created_at: string
          criado_por: string | null
          dados_extraidos: NonNullable<Json>
          empresa_id: string
          erro_mensagem: string | null
          id: string
          mensagem_erro: string | null
          status: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          arquivo_nome?: string | null
          arquivo_tipo?: string | null
          arquivo_url?: string | null
          conta_pagar_id?: string | null
          created_at?: string
          criado_por?: string | null
          dados_extraidos?: NonNullable<Json>
          empresa_id: string
          erro_mensagem?: string | null
          id?: string
          mensagem_erro?: string | null
          status?: string | null
          updated_at?: string
        }
        Update: {
          arquivo_nome?: string | null
          arquivo_tipo?: string | null
          arquivo_url?: string | null
          conta_pagar_id?: string | null
          created_at?: string
          criado_por?: string | null
          dados_extraidos?: NonNullable<Json>
          empresa_id?: string
          erro_mensagem?: string | null
          id?: string
          mensagem_erro?: string | null
          status?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "notas_fiscais_ocr_conta_pagar_id_fkey"
            columns: ["conta_pagar_id"]
            isOneToOne: false
            referencedRelation: "contas_pagar"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notas_fiscais_ocr_conta_pagar_id_fkey"
            columns: ["conta_pagar_id"]
            isOneToOne: false
            referencedRelation: "vw_contas_pagar_painel"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notas_fiscais_ocr_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notas_fiscais_ocr_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_fluxo_caixa"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "notas_fiscais_ocr_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_saldos_contas"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "notas_fiscais_ocr_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_tributario_dashboard"
            referencedColumns: ["empresa_id"]
          },
        ]
      }
      notification_history: {
        Row: {
          body: string | null
          channel: string
          created_at: string
          error_message: string | null
          id: string
          metadata: Json | null
          read_at: string | null
          source: string
          source_ref: string | null
          status: string
          title: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          body?: string | null
          channel?: string
          created_at?: string
          error_message?: string | null
          id?: string
          metadata?: Json | null
          read_at?: string | null
          source?: string
          source_ref?: string | null
          status?: string
          title: string
          user_id: string
        }
        Update: {
          body?: string | null
          channel?: string
          created_at?: string
          error_message?: string | null
          id?: string
          metadata?: Json | null
          read_at?: string | null
          source?: string
          source_ref?: string | null
          status?: string
          title?: string
          user_id?: string
        }
        Relationships: []
      }
      open_finance_consents: {
        Row: {
          authorization_url: string | null
          created_at: string | null
          id: string
          institution_id: string
          permissions: string[] | null
          revoked_at: string | null
          status: string
          updated_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          authorization_url?: string | null
          created_at?: string | null
          id?: string
          institution_id: string
          permissions?: string[] | null
          revoked_at?: string | null
          status?: string
          updated_at?: string | null
          user_id: string
        }
        Update: {
          authorization_url?: string | null
          created_at?: string | null
          id?: string
          institution_id?: string
          permissions?: string[] | null
          revoked_at?: string | null
          status?: string
          updated_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      operacoes_icms: {
        Row: {
          aliquota: number | null
          base_calculo: number | null
          cfop: string | null
          created_at: string
          cst: string | null
          data_operacao: string
          difal: number
          empresa_id: string
          fcp: number
          finalidade: string | null
          icms_operacao_propria: number
          icms_st: number
          id: string
          ncm: string | null
          periodo_referencia: string | null
          reducao_bc: number | null
          tipo_destinatario: Database["public"]["Enums"]["tipo_destinatario"]
          tipo_operacao: string
          tributos_aplicaveis: NonNullable<Json>
          tributos_nao_aplicaveis: NonNullable<Json>
          uf_destino: string
          uf_origem: string
          updated_at: string
          valor_icms: number | null
          valor_operacao: number
          valor_total_icms: number
        }
        ComputedFields: never
        Insert: {
          aliquota?: number | null
          base_calculo?: number | null
          cfop?: string | null
          created_at?: string
          cst?: string | null
          data_operacao?: string
          difal?: number
          empresa_id: string
          fcp?: number
          finalidade?: string | null
          icms_operacao_propria?: number
          icms_st?: number
          id?: string
          ncm?: string | null
          periodo_referencia?: string | null
          reducao_bc?: number | null
          tipo_destinatario: Database["public"]["Enums"]["tipo_destinatario"]
          tipo_operacao: string
          tributos_aplicaveis?: NonNullable<Json>
          tributos_nao_aplicaveis?: NonNullable<Json>
          uf_destino: string
          uf_origem: string
          updated_at?: string
          valor_icms?: number | null
          valor_operacao: number
          valor_total_icms?: number
        }
        Update: {
          aliquota?: number | null
          base_calculo?: number | null
          cfop?: string | null
          created_at?: string
          cst?: string | null
          data_operacao?: string
          difal?: number
          empresa_id?: string
          fcp?: number
          finalidade?: string | null
          icms_operacao_propria?: number
          icms_st?: number
          id?: string
          ncm?: string | null
          periodo_referencia?: string | null
          reducao_bc?: number | null
          tipo_destinatario?: Database["public"]["Enums"]["tipo_destinatario"]
          tipo_operacao?: string
          tributos_aplicaveis?: NonNullable<Json>
          tributos_nao_aplicaveis?: NonNullable<Json>
          uf_destino?: string
          uf_origem?: string
          updated_at?: string
          valor_icms?: number | null
          valor_operacao?: number
          valor_total_icms?: number
        }
        Relationships: [
          {
            foreignKeyName: "operacoes_icms_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "operacoes_icms_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_fluxo_caixa"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "operacoes_icms_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_saldos_contas"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "operacoes_icms_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_tributario_dashboard"
            referencedColumns: ["empresa_id"]
          },
        ]
      }
      operacoes_tributaveis: {
        Row: {
          apuracao_id: string | null
          base_calculo: number | null
          cbs_aliquota: number | null
          cbs_credito: number | null
          cbs_valor: number | null
          cfop: string | null
          cliente_id: string | null
          cnpj_cpf_contraparte: string | null
          cofins_aliquota: number | null
          cofins_valor: number | null
          competencia: string | null
          created_at: string | null
          data_operacao: string | null
          documento_chave: string | null
          documento_numero: string | null
          documento_serie: string | null
          documento_tipo: string | null
          empresa_id: string | null
          erro_mensagem: string | null
          fornecedor_id: string | null
          ibs_aliquota: number | null
          ibs_credito: number | null
          ibs_valor: number | null
          icms_aliquota: number | null
          icms_valor: number | null
          id: string
          is_aliquota: number | null
          is_aliquota_customizada: number
          is_categoria: string | null
          is_valor: number | null
          isento: boolean | null
          iss_aliquota: number | null
          iss_valor: number | null
          motivo_isencao: string | null
          municipio_destino: string | null
          municipio_origem: string | null
          ncm: string | null
          nome_contraparte: string | null
          nota_fiscal_id: string | null
          pis_aliquota: number | null
          pis_valor: number | null
          reducao_aliquota: number | null
          regime_especial: string | null
          split_payment: boolean | null
          split_payment_valor: number | null
          status: string | null
          tipo_operacao: string | null
          uf_destino: string | null
          uf_origem: string | null
          updated_at: string | null
          valor_desconto: number | null
          valor_frete: number | null
          valor_operacao: number | null
          valor_total: number | null
        }
        ComputedFields: never
        Insert: {
          apuracao_id?: string | null
          base_calculo?: number | null
          cbs_aliquota?: number | null
          cbs_credito?: number | null
          cbs_valor?: number | null
          cfop?: string | null
          cliente_id?: string | null
          cnpj_cpf_contraparte?: string | null
          cofins_aliquota?: number | null
          cofins_valor?: number | null
          competencia?: string | null
          created_at?: string | null
          data_operacao?: string | null
          documento_chave?: string | null
          documento_numero?: string | null
          documento_serie?: string | null
          documento_tipo?: string | null
          empresa_id?: string | null
          erro_mensagem?: string | null
          fornecedor_id?: string | null
          ibs_aliquota?: number | null
          ibs_credito?: number | null
          ibs_valor?: number | null
          icms_aliquota?: number | null
          icms_valor?: number | null
          id?: string
          is_aliquota?: number | null
          is_aliquota_customizada?: number
          is_categoria?: string | null
          is_valor?: number | null
          isento?: boolean | null
          iss_aliquota?: number | null
          iss_valor?: number | null
          motivo_isencao?: string | null
          municipio_destino?: string | null
          municipio_origem?: string | null
          ncm?: string | null
          nome_contraparte?: string | null
          nota_fiscal_id?: string | null
          pis_aliquota?: number | null
          pis_valor?: number | null
          reducao_aliquota?: number | null
          regime_especial?: string | null
          split_payment?: boolean | null
          split_payment_valor?: number | null
          status?: string | null
          tipo_operacao?: string | null
          uf_destino?: string | null
          uf_origem?: string | null
          updated_at?: string | null
          valor_desconto?: number | null
          valor_frete?: number | null
          valor_operacao?: number | null
          valor_total?: number | null
        }
        Update: {
          apuracao_id?: string | null
          base_calculo?: number | null
          cbs_aliquota?: number | null
          cbs_credito?: number | null
          cbs_valor?: number | null
          cfop?: string | null
          cliente_id?: string | null
          cnpj_cpf_contraparte?: string | null
          cofins_aliquota?: number | null
          cofins_valor?: number | null
          competencia?: string | null
          created_at?: string | null
          data_operacao?: string | null
          documento_chave?: string | null
          documento_numero?: string | null
          documento_serie?: string | null
          documento_tipo?: string | null
          empresa_id?: string | null
          erro_mensagem?: string | null
          fornecedor_id?: string | null
          ibs_aliquota?: number | null
          ibs_credito?: number | null
          ibs_valor?: number | null
          icms_aliquota?: number | null
          icms_valor?: number | null
          id?: string
          is_aliquota?: number | null
          is_aliquota_customizada?: number
          is_categoria?: string | null
          is_valor?: number | null
          isento?: boolean | null
          iss_aliquota?: number | null
          iss_valor?: number | null
          motivo_isencao?: string | null
          municipio_destino?: string | null
          municipio_origem?: string | null
          ncm?: string | null
          nome_contraparte?: string | null
          nota_fiscal_id?: string | null
          pis_aliquota?: number | null
          pis_valor?: number | null
          reducao_aliquota?: number | null
          regime_especial?: string | null
          split_payment?: boolean | null
          split_payment_valor?: number | null
          status?: string | null
          tipo_operacao?: string | null
          uf_destino?: string | null
          uf_origem?: string | null
          updated_at?: string | null
          valor_desconto?: number | null
          valor_frete?: number | null
          valor_operacao?: number | null
          valor_total?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "operacoes_tributaveis_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "operacoes_tributaveis_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_fluxo_caixa"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "operacoes_tributaveis_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_saldos_contas"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "operacoes_tributaveis_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_tributario_dashboard"
            referencedColumns: ["empresa_id"]
          },
        ]
      }
      oportunidades_elisao: {
        Row: {
          aplicavel: boolean
          base_legal: string | null
          categoria: string | null
          created_at: string
          created_by: string | null
          custo_implementacao: number | null
          data_identificacao: string
          descricao: string | null
          economia_10anos_estimada: number | null
          economia_estimada: number
          economia_percentual: number | null
          empresa_id: string
          estrategia: string | null
          estrategia_id: string | null
          id: string
          inputs_utilizados: Json | null
          memoria_calculo: string | null
          motivo_nao_aplicavel: string | null
          observacoes: string | null
          payback_meses: number | null
          prazo_estimado: string | null
          prioridade: string | null
          risco: string | null
          roi_pct: number | null
          status: string
          status_alterado_em: string | null
          status_alterado_por: string | null
          titulo: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          aplicavel?: boolean
          base_legal?: string | null
          categoria?: string | null
          created_at?: string
          created_by?: string | null
          custo_implementacao?: number | null
          data_identificacao?: string
          descricao?: string | null
          economia_10anos_estimada?: number | null
          economia_estimada?: number
          economia_percentual?: number | null
          empresa_id: string
          estrategia?: string | null
          estrategia_id?: string | null
          id?: string
          inputs_utilizados?: Json | null
          memoria_calculo?: string | null
          motivo_nao_aplicavel?: string | null
          observacoes?: string | null
          payback_meses?: number | null
          prazo_estimado?: string | null
          prioridade?: string | null
          risco?: string | null
          roi_pct?: number | null
          status?: string
          status_alterado_em?: string | null
          status_alterado_por?: string | null
          titulo: string
          updated_at?: string
        }
        Update: {
          aplicavel?: boolean
          base_legal?: string | null
          categoria?: string | null
          created_at?: string
          created_by?: string | null
          custo_implementacao?: number | null
          data_identificacao?: string
          descricao?: string | null
          economia_10anos_estimada?: number | null
          economia_estimada?: number
          economia_percentual?: number | null
          empresa_id?: string
          estrategia?: string | null
          estrategia_id?: string | null
          id?: string
          inputs_utilizados?: Json | null
          memoria_calculo?: string | null
          motivo_nao_aplicavel?: string | null
          observacoes?: string | null
          payback_meses?: number | null
          prazo_estimado?: string | null
          prioridade?: string | null
          risco?: string | null
          roi_pct?: number | null
          status?: string
          status_alterado_em?: string | null
          status_alterado_por?: string | null
          titulo?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "oportunidades_elisao_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "oportunidades_elisao_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_fluxo_caixa"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "oportunidades_elisao_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_saldos_contas"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "oportunidades_elisao_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_tributario_dashboard"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "oportunidades_elisao_estrategia_id_fkey"
            columns: ["estrategia_id"]
            isOneToOne: false
            referencedRelation: "estrategias_elisao_catalogo"
            referencedColumns: ["id"]
          },
        ]
      }
      organizacao_membros: {
        Row: {
          aceito_em: string | null
          ativo: boolean
          convidado_por: string | null
          created_at: string
          id: string
          organizacao_id: string
          papel_na_org: Database["public"]["Enums"]["org_papel"]
          updated_at: string
          usuario_id: string
        }
        ComputedFields: never
        Insert: {
          aceito_em?: string | null
          ativo?: boolean
          convidado_por?: string | null
          created_at?: string
          id?: string
          organizacao_id: string
          papel_na_org?: Database["public"]["Enums"]["org_papel"]
          updated_at?: string
          usuario_id: string
        }
        Update: {
          aceito_em?: string | null
          ativo?: boolean
          convidado_por?: string | null
          created_at?: string
          id?: string
          organizacao_id?: string
          papel_na_org?: Database["public"]["Enums"]["org_papel"]
          updated_at?: string
          usuario_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "organizacao_membros_organizacao_id_fkey"
            columns: ["organizacao_id"]
            isOneToOne: false
            referencedRelation: "organizacoes"
            referencedColumns: ["id"]
          },
        ]
      }
      organizacoes: {
        Row: {
          ativo: boolean
          cnpj: string | null
          created_at: string | null
          email: string | null
          id: string
          max_empresas: number
          nome: string
          plano: string
          responsavel_id: string
          telefone: string | null
          tipo: string
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          cnpj?: string | null
          created_at?: string | null
          email?: string | null
          id?: string
          max_empresas?: number
          nome: string
          plano?: string
          responsavel_id: string
          telefone?: string | null
          tipo?: string
          updated_at?: string | null
        }
        Update: {
          ativo?: boolean
          cnpj?: string | null
          created_at?: string | null
          email?: string | null
          id?: string
          max_empresas?: number
          nome?: string
          plano?: string
          responsavel_id?: string
          telefone?: string | null
          tipo?: string
          updated_at?: string | null
        }
        Relationships: []
      }
      outbox: {
        Row: {
          chave_unica: string
          dados: NonNullable<Json>
          evento_id: string
          ids: NonNullable<Json>
          ocorrido_em: string
          origem: string
          tipo: string
          versao: number
        }
        ComputedFields: never
        Insert: {
          chave_unica: string
          dados?: NonNullable<Json>
          evento_id?: string
          ids?: NonNullable<Json>
          ocorrido_em?: string
          origem: string
          tipo: string
          versao?: number
        }
        Update: {
          chave_unica?: string
          dados?: NonNullable<Json>
          evento_id?: string
          ids?: NonNullable<Json>
          ocorrido_em?: string
          origem?: string
          tipo?: string
          versao?: number
        }
        Relationships: []
      }
      outbox_entregas: {
        Row: {
          destino: string
          entregue_em: string | null
          evento_id: string
          proxima_tentativa_em: string
          reservado_em: string | null
          status: string
          tentativas: number
          ultimo_erro: string | null
        }
        ComputedFields: never
        Insert: {
          destino: string
          entregue_em?: string | null
          evento_id: string
          proxima_tentativa_em?: string
          reservado_em?: string | null
          status?: string
          tentativas?: number
          ultimo_erro?: string | null
        }
        Update: {
          destino?: string
          entregue_em?: string | null
          evento_id?: string
          proxima_tentativa_em?: string
          reservado_em?: string | null
          status?: string
          tentativas?: number
          ultimo_erro?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "outbox_entregas_destino_fkey"
            columns: ["destino"]
            isOneToOne: false
            referencedRelation: "evento_destinos"
            referencedColumns: ["nome"]
          },
          {
            foreignKeyName: "outbox_entregas_destino_fkey"
            columns: ["destino"]
            isOneToOne: false
            referencedRelation: "evento_fila_saude"
            referencedColumns: ["destino"]
          },
          {
            foreignKeyName: "outbox_entregas_destino_fkey"
            columns: ["destino"]
            isOneToOne: false
            referencedRelation: "evento_rota_saude"
            referencedColumns: ["destino"]
          },
          {
            foreignKeyName: "outbox_entregas_evento_id_fkey"
            columns: ["evento_id"]
            isOneToOne: false
            referencedRelation: "outbox"
            referencedColumns: ["evento_id"]
          },
        ]
      }
      overlay_rejeicoes_auditoria: {
        Row: {
          campo: string
          catalogo: string
          chave_acesso: string | null
          codigo_rejeicao: string
          created_at: string
          descricao: string | null
          descricao_rejeicao: string | null
          empresa_id: string
          id: string
          identificador: string
          motivo: string
          nota_id: string | null
          observacao: string | null
          ocorrencias: number
          primeira_deteccao: string
          referencia: string
          resolved_at: string | null
          resolvido: boolean | null
          resolvido_em: string | null
          resolvido_por: string | null
          severidade: string
          ultima_deteccao: string
          updated_at: string
          valor_recebido: string | null
        }
        ComputedFields: never
        Insert: {
          campo: string
          catalogo: string
          chave_acesso?: string | null
          codigo_rejeicao: string
          created_at?: string
          descricao?: string | null
          descricao_rejeicao?: string | null
          empresa_id: string
          id?: string
          identificador: string
          motivo: string
          nota_id?: string | null
          observacao?: string | null
          ocorrencias?: number
          primeira_deteccao?: string
          referencia: string
          resolved_at?: string | null
          resolvido?: boolean | null
          resolvido_em?: string | null
          resolvido_por?: string | null
          severidade?: string
          ultima_deteccao?: string
          updated_at?: string
          valor_recebido?: string | null
        }
        Update: {
          campo?: string
          catalogo?: string
          chave_acesso?: string | null
          codigo_rejeicao?: string
          created_at?: string
          descricao?: string | null
          descricao_rejeicao?: string | null
          empresa_id?: string
          id?: string
          identificador?: string
          motivo?: string
          nota_id?: string | null
          observacao?: string | null
          ocorrencias?: number
          primeira_deteccao?: string
          referencia?: string
          resolved_at?: string | null
          resolvido?: boolean | null
          resolvido_em?: string | null
          resolvido_por?: string | null
          severidade?: string
          ultima_deteccao?: string
          updated_at?: string
          valor_recebido?: string | null
        }
        Relationships: []
      }
      pagamento_nao_realizado_motivos: {
        Row: {
          codigo: string
          ordem: number
          rotulo: string
        }
        ComputedFields: never
        Insert: {
          codigo: string
          ordem: number
          rotulo: string
        }
        Update: {
          codigo?: string
          ordem?: number
          rotulo?: string
        }
        Relationships: []
      }
      pagamento_solicitado_parcelas: {
        Row: {
          compra_numero: string | null
          conta_pagar_id: string
          credito_abatido: number
          criado_em: string
          empresa_id: string
          evento_id: string
          fornecedor_id: string
          gatilho: string
          id: string
          liberacao_status: string
          liberada_em: string | null
          liberada_por_evento_id: string | null
          origem: string
          parcela: number
          parcela_chave: string
          pendencias: string[]
          percentual: number | null
          prioridade: string | null
          solicitante_id: string | null
          supply_pagamento_id: string | null
          supply_pedido_compra_id: string
          total_parcelas: number
          valor_solicitado: number
        }
        ComputedFields: never
        Insert: {
          compra_numero?: string | null
          conta_pagar_id: string
          credito_abatido?: number
          criado_em?: string
          empresa_id: string
          evento_id: string
          fornecedor_id: string
          gatilho: string
          id?: string
          liberacao_status: string
          liberada_em?: string | null
          liberada_por_evento_id?: string | null
          origem: string
          parcela: number
          parcela_chave: string
          pendencias?: string[]
          percentual?: number | null
          prioridade?: string | null
          solicitante_id?: string | null
          supply_pagamento_id?: string | null
          supply_pedido_compra_id: string
          total_parcelas: number
          valor_solicitado: number
        }
        Update: {
          compra_numero?: string | null
          conta_pagar_id?: string
          credito_abatido?: number
          criado_em?: string
          empresa_id?: string
          evento_id?: string
          fornecedor_id?: string
          gatilho?: string
          id?: string
          liberacao_status?: string
          liberada_em?: string | null
          liberada_por_evento_id?: string | null
          origem?: string
          parcela?: number
          parcela_chave?: string
          pendencias?: string[]
          percentual?: number | null
          prioridade?: string | null
          solicitante_id?: string | null
          supply_pagamento_id?: string | null
          supply_pedido_compra_id?: string
          total_parcelas?: number
          valor_solicitado?: number
        }
        Relationships: [
          {
            foreignKeyName: "pagamento_solicitado_parcelas_conta_pagar_id_fkey"
            columns: ["conta_pagar_id"]
            isOneToOne: true
            referencedRelation: "contas_pagar"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pagamento_solicitado_parcelas_conta_pagar_id_fkey"
            columns: ["conta_pagar_id"]
            isOneToOne: true
            referencedRelation: "vw_contas_pagar_painel"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pagamento_solicitado_parcelas_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pagamento_solicitado_parcelas_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_fluxo_caixa"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "pagamento_solicitado_parcelas_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_saldos_contas"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "pagamento_solicitado_parcelas_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_tributario_dashboard"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "pagamento_solicitado_parcelas_evento_id_fkey"
            columns: ["evento_id"]
            isOneToOne: false
            referencedRelation: "evento_inbox"
            referencedColumns: ["evento_id"]
          },
          {
            foreignKeyName: "pagamento_solicitado_parcelas_fornecedor_id_fkey"
            columns: ["fornecedor_id"]
            isOneToOne: false
            referencedRelation: "fornecedores"
            referencedColumns: ["id"]
          },
        ]
      }
      pagamentos_desfeitos: {
        Row: {
          conta_pagar_id: string
          decidido_em: string | null
          decidido_por: string | null
          empresa_id: string
          estorno_id: string | null
          id: string
          motivo: string
          motivo_decisao: string | null
          movimentacao_id: string
          pedido_em: string
          pedido_por: string
          status: string
          valor: number
        }
        ComputedFields: never
        Insert: {
          conta_pagar_id: string
          decidido_em?: string | null
          decidido_por?: string | null
          empresa_id: string
          estorno_id?: string | null
          id?: string
          motivo: string
          motivo_decisao?: string | null
          movimentacao_id: string
          pedido_em?: string
          pedido_por: string
          status?: string
          valor: number
        }
        Update: {
          conta_pagar_id?: string
          decidido_em?: string | null
          decidido_por?: string | null
          empresa_id?: string
          estorno_id?: string | null
          id?: string
          motivo?: string
          motivo_decisao?: string | null
          movimentacao_id?: string
          pedido_em?: string
          pedido_por?: string
          status?: string
          valor?: number
        }
        Relationships: [
          {
            foreignKeyName: "pagamentos_desfeitos_conta_pagar_id_fkey"
            columns: ["conta_pagar_id"]
            isOneToOne: false
            referencedRelation: "contas_pagar"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pagamentos_desfeitos_conta_pagar_id_fkey"
            columns: ["conta_pagar_id"]
            isOneToOne: false
            referencedRelation: "vw_contas_pagar_painel"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pagamentos_desfeitos_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pagamentos_desfeitos_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_fluxo_caixa"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "pagamentos_desfeitos_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_saldos_contas"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "pagamentos_desfeitos_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_tributario_dashboard"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "pagamentos_desfeitos_estorno_id_fkey"
            columns: ["estorno_id"]
            isOneToOne: false
            referencedRelation: "movimentacoes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pagamentos_desfeitos_movimentacao_id_fkey"
            columns: ["movimentacao_id"]
            isOneToOne: false
            referencedRelation: "movimentacoes"
            referencedColumns: ["id"]
          },
        ]
      }
      pagamentos_nao_realizados: {
        Row: {
          conta_pagar_id: string
          detalhe: string | null
          empresa_id: string
          id: string
          motivo: string
          registrado_em: string
          registrado_por: string | null
          resolucao: string | null
          resolvido_em: string | null
          resolvido_por: string | null
        }
        ComputedFields: never
        Insert: {
          conta_pagar_id: string
          detalhe?: string | null
          empresa_id: string
          id?: string
          motivo: string
          registrado_em?: string
          registrado_por?: string | null
          resolucao?: string | null
          resolvido_em?: string | null
          resolvido_por?: string | null
        }
        Update: {
          conta_pagar_id?: string
          detalhe?: string | null
          empresa_id?: string
          id?: string
          motivo?: string
          registrado_em?: string
          registrado_por?: string | null
          resolucao?: string | null
          resolvido_em?: string | null
          resolvido_por?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "pagamentos_nao_realizados_conta_pagar_id_fkey"
            columns: ["conta_pagar_id"]
            isOneToOne: false
            referencedRelation: "contas_pagar"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pagamentos_nao_realizados_conta_pagar_id_fkey"
            columns: ["conta_pagar_id"]
            isOneToOne: false
            referencedRelation: "vw_contas_pagar_painel"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pagamentos_nao_realizados_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pagamentos_nao_realizados_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_fluxo_caixa"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "pagamentos_nao_realizados_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_saldos_contas"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "pagamentos_nao_realizados_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_tributario_dashboard"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "pagamentos_nao_realizados_motivo_fkey"
            columns: ["motivo"]
            isOneToOne: false
            referencedRelation: "pagamento_nao_realizado_motivos"
            referencedColumns: ["codigo"]
          },
        ]
      }
      pagamentos_recorrentes: {
        Row: {
          ativo: boolean
          centro_custo_id: string | null
          conta_bancaria_id: string | null
          created_at: string | null
          created_by: string
          data_fim: string | null
          data_inicio: string
          data_proximo: string | null
          data_vencimento: string | null
          descricao: string
          dia_vencimento: number
          empresa_id: string | null
          fornecedor_id: string | null
          fornecedor_nome: string
          frequencia: string
          gateway: string | null
          id: string
          observacoes: string | null
          plano: string | null
          proxima_geracao: string | null
          status: string
          tipo_cobranca: Database["public"]["Enums"]["tipo_cobranca"]
          total_gerado: number
          ultima_geracao: string | null
          ultima_transacao_id: string | null
          updated_at: string | null
          valor: number
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          centro_custo_id?: string | null
          conta_bancaria_id?: string | null
          created_at?: string | null
          created_by?: string
          data_fim?: string | null
          data_inicio: string
          data_proximo?: string | null
          data_vencimento?: string | null
          descricao: string
          dia_vencimento: number
          empresa_id?: string | null
          fornecedor_id?: string | null
          fornecedor_nome: string
          frequencia?: string
          gateway?: string | null
          id?: string
          observacoes?: string | null
          plano?: string | null
          proxima_geracao?: string | null
          status?: string
          tipo_cobranca?: Database["public"]["Enums"]["tipo_cobranca"]
          total_gerado?: number
          ultima_geracao?: string | null
          ultima_transacao_id?: string | null
          updated_at?: string | null
          valor: number
        }
        Update: {
          ativo?: boolean
          centro_custo_id?: string | null
          conta_bancaria_id?: string | null
          created_at?: string | null
          created_by?: string
          data_fim?: string | null
          data_inicio?: string
          data_proximo?: string | null
          data_vencimento?: string | null
          descricao?: string
          dia_vencimento?: number
          empresa_id?: string | null
          fornecedor_id?: string | null
          fornecedor_nome?: string
          frequencia?: string
          gateway?: string | null
          id?: string
          observacoes?: string | null
          plano?: string | null
          proxima_geracao?: string | null
          status?: string
          tipo_cobranca?: Database["public"]["Enums"]["tipo_cobranca"]
          total_gerado?: number
          ultima_geracao?: string | null
          ultima_transacao_id?: string | null
          updated_at?: string | null
          valor?: number
        }
        Relationships: [
          {
            foreignKeyName: "pagamentos_recorrentes_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pagamentos_recorrentes_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_fluxo_caixa"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "pagamentos_recorrentes_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_saldos_contas"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "pagamentos_recorrentes_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_tributario_dashboard"
            referencedColumns: ["empresa_id"]
          },
        ]
      }
      pagamentos_sem_cadastro: {
        Row: {
          categoria_id: string | null
          conta_pagar_id: string
          criado_em: string
          empresa_id: string
          fornecedor_documento: string | null
          fornecedor_nome: string | null
          id: number
          pago_por: string | null
          sem_aprovacao: boolean
          situacao: string
          valor_pago: number
        }
        ComputedFields: never
        Insert: {
          categoria_id?: string | null
          conta_pagar_id: string
          criado_em?: string
          empresa_id: string
          fornecedor_documento?: string | null
          fornecedor_nome?: string | null
          id?: never
          pago_por?: string | null
          sem_aprovacao?: boolean
          situacao: string
          valor_pago: number
        }
        Update: {
          categoria_id?: string | null
          conta_pagar_id?: string
          criado_em?: string
          empresa_id?: string
          fornecedor_documento?: string | null
          fornecedor_nome?: string | null
          id?: never
          pago_por?: string | null
          sem_aprovacao?: boolean
          situacao?: string
          valor_pago?: number
        }
        Relationships: [
          {
            foreignKeyName: "pagamentos_sem_cadastro_conta_pagar_id_fkey"
            columns: ["conta_pagar_id"]
            isOneToOne: false
            referencedRelation: "contas_pagar"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pagamentos_sem_cadastro_conta_pagar_id_fkey"
            columns: ["conta_pagar_id"]
            isOneToOne: false
            referencedRelation: "vw_contas_pagar_painel"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pagamentos_sem_cadastro_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pagamentos_sem_cadastro_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_fluxo_caixa"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "pagamentos_sem_cadastro_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_saldos_contas"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "pagamentos_sem_cadastro_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_tributario_dashboard"
            referencedColumns: ["empresa_id"]
          },
        ]
      }
      papeis_alcada_pagamento: {
        Row: {
          ativo: boolean
          atribuido_por: string | null
          created_at: string
          id: string
          papel: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          atribuido_por?: string | null
          created_at?: string
          id?: string
          papel: string
          updated_at?: string
          user_id: string
        }
        Update: {
          ativo?: boolean
          atribuido_por?: string | null
          created_at?: string
          id?: string
          papel?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      parametros_pagamento: {
        Row: {
          chave: string
          definido_em: string
          definido_por: string | null
          id: number
          motivo: string
          valor: number
        }
        ComputedFields: never
        Insert: {
          chave: string
          definido_em?: string
          definido_por?: string | null
          id?: never
          motivo: string
          valor: number
        }
        Update: {
          chave?: string
          definido_em?: string
          definido_por?: string | null
          id?: never
          motivo?: string
          valor?: number
        }
        Relationships: []
      }
      parcelas_acordo: {
        Row: {
          acordo_id: string | null
          created_at: string | null
          data_pagamento: string | null
          data_vencimento: string
          id: string
          numero_parcela: number
          status: string | null
          valor: number
          valor_pago: number | null
        }
        ComputedFields: never
        Insert: {
          acordo_id?: string | null
          created_at?: string | null
          data_pagamento?: string | null
          data_vencimento: string
          id?: string
          numero_parcela: number
          status?: string | null
          valor: number
          valor_pago?: number | null
        }
        Update: {
          acordo_id?: string | null
          created_at?: string | null
          data_pagamento?: string | null
          data_vencimento?: string
          id?: string
          numero_parcela?: number
          status?: string | null
          valor?: number
          valor_pago?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "parcelas_acordo_acordo_id_fkey"
            columns: ["acordo_id"]
            isOneToOne: false
            referencedRelation: "acordos_parcelamento"
            referencedColumns: ["id"]
          },
        ]
      }
      partidas_contabeis: {
        Row: {
          conta_contabil_id: string | null
          conta_id: string | null
          created_at: string | null
          empresa_id: string
          historico_complementar: string | null
          id: string
          lancamento_id: string | null
          ordem: number | null
          tipo: string
          valor: number
        }
        ComputedFields: never
        Insert: {
          conta_contabil_id?: string | null
          conta_id?: string | null
          created_at?: string | null
          empresa_id: string
          historico_complementar?: string | null
          id?: string
          lancamento_id?: string | null
          ordem?: number | null
          tipo: string
          valor: number
        }
        Update: {
          conta_contabil_id?: string | null
          conta_id?: string | null
          created_at?: string | null
          empresa_id?: string
          historico_complementar?: string | null
          id?: string
          lancamento_id?: string | null
          ordem?: number | null
          tipo?: string
          valor?: number
        }
        Relationships: [
          {
            foreignKeyName: "fk_partidas_contabeis_empresa"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_partidas_contabeis_empresa"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_fluxo_caixa"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "fk_partidas_contabeis_empresa"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_saldos_contas"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "fk_partidas_contabeis_empresa"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_tributario_dashboard"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "partidas_contabeis_conta_contabil_id_fkey"
            columns: ["conta_contabil_id"]
            isOneToOne: false
            referencedRelation: "plano_contas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "partidas_contabeis_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "partidas_contabeis_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_fluxo_caixa"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "partidas_contabeis_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_saldos_contas"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "partidas_contabeis_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_tributario_dashboard"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "partidas_contabeis_lancamento_id_fkey"
            columns: ["lancamento_id"]
            isOneToOne: false
            referencedRelation: "lancamentos_contabeis"
            referencedColumns: ["id"]
          },
        ]
      }
      password_reset_requests: {
        Row: {
          aprovado_em: string | null
          aprovado_por: string | null
          created_at: string | null
          expires_at: string | null
          id: string
          ip_address: unknown
          motivo_rejeicao: string | null
          rejection_reason: string | null
          requested_at: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          solicitado_em: string | null
          status: string
          user_agent: string | null
          user_email: string
        }
        ComputedFields: never
        Insert: {
          aprovado_em?: string | null
          aprovado_por?: string | null
          created_at?: string | null
          expires_at?: string | null
          id?: string
          ip_address?: unknown
          motivo_rejeicao?: string | null
          rejection_reason?: string | null
          requested_at?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          solicitado_em?: string | null
          status?: string
          user_agent?: string | null
          user_email: string
        }
        Update: {
          aprovado_em?: string | null
          aprovado_por?: string | null
          created_at?: string | null
          expires_at?: string | null
          id?: string
          ip_address?: unknown
          motivo_rejeicao?: string | null
          rejection_reason?: string | null
          requested_at?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          solicitado_em?: string | null
          status?: string
          user_agent?: string | null
          user_email?: string
        }
        Relationships: []
      }
      password_reset_tokens: {
        Row: {
          created_at: string | null
          expires_at: string
          id: string
          ip_address: unknown
          token_hash: string
          used_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          expires_at: string
          id?: string
          ip_address?: unknown
          token_hash: string
          used_at?: string | null
          user_id: string
        }
        Update: {
          created_at?: string | null
          expires_at?: string
          id?: string
          ip_address?: unknown
          token_hash?: string
          used_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      pedidos_compra: {
        Row: {
          aprovado_em: string | null
          aprovado_por: string | null
          centro_custo_id: string | null
          created_at: string | null
          data_emissao: string | null
          empresa_id: string | null
          fornecedor_id: string | null
          id: string
          motivo_rejeicao: string | null
          observacoes: string | null
          previsao_entrega: string | null
          status: string
          user_id: string | null
          valor_total: number
        }
        ComputedFields: never
        Insert: {
          aprovado_em?: string | null
          aprovado_por?: string | null
          centro_custo_id?: string | null
          created_at?: string | null
          data_emissao?: string | null
          empresa_id?: string | null
          fornecedor_id?: string | null
          id?: string
          motivo_rejeicao?: string | null
          observacoes?: string | null
          previsao_entrega?: string | null
          status?: string
          user_id?: string | null
          valor_total?: number
        }
        Update: {
          aprovado_em?: string | null
          aprovado_por?: string | null
          centro_custo_id?: string | null
          created_at?: string | null
          data_emissao?: string | null
          empresa_id?: string | null
          fornecedor_id?: string | null
          id?: string
          motivo_rejeicao?: string | null
          observacoes?: string | null
          previsao_entrega?: string | null
          status?: string
          user_id?: string | null
          valor_total?: number
        }
        Relationships: [
          {
            foreignKeyName: "pedidos_compra_centro_custo_id_fkey"
            columns: ["centro_custo_id"]
            isOneToOne: false
            referencedRelation: "centros_custo"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pedidos_compra_fornecedor_id_fkey"
            columns: ["fornecedor_id"]
            isOneToOne: false
            referencedRelation: "fornecedores"
            referencedColumns: ["id"]
          },
        ]
      }
      per_dcomp: {
        Row: {
          competencia_destino: string | null
          competencia_origem: string
          created_at: string
          created_by: string | null
          creditos_ids: string[]
          data_decisao: string | null
          data_protocolo: string | null
          data_transmissao: string | null
          empresa_id: string
          fundamentacao_legal: string | null
          id: string
          justificativa: string | null
          numero_processo: string | null
          numero_recibo: string | null
          observacoes: string | null
          prazo_recurso: string | null
          status: string
          tipo: string
          tipo_credito_origem: string
          tributo_destino: string | null
          tributo_origem: string
          updated_at: string
          valor_atualizado: number | null
          valor_compensado: number | null
          valor_original: number
        }
        ComputedFields: never
        Insert: {
          competencia_destino?: string | null
          competencia_origem: string
          created_at?: string
          created_by?: string | null
          creditos_ids?: string[]
          data_decisao?: string | null
          data_protocolo?: string | null
          data_transmissao?: string | null
          empresa_id: string
          fundamentacao_legal?: string | null
          id?: string
          justificativa?: string | null
          numero_processo?: string | null
          numero_recibo?: string | null
          observacoes?: string | null
          prazo_recurso?: string | null
          status?: string
          tipo: string
          tipo_credito_origem: string
          tributo_destino?: string | null
          tributo_origem: string
          updated_at?: string
          valor_atualizado?: number | null
          valor_compensado?: number | null
          valor_original?: number
        }
        Update: {
          competencia_destino?: string | null
          competencia_origem?: string
          created_at?: string
          created_by?: string | null
          creditos_ids?: string[]
          data_decisao?: string | null
          data_protocolo?: string | null
          data_transmissao?: string | null
          empresa_id?: string
          fundamentacao_legal?: string | null
          id?: string
          justificativa?: string | null
          numero_processo?: string | null
          numero_recibo?: string | null
          observacoes?: string | null
          prazo_recurso?: string | null
          status?: string
          tipo?: string
          tipo_credito_origem?: string
          tributo_destino?: string | null
          tributo_origem?: string
          updated_at?: string
          valor_atualizado?: number | null
          valor_compensado?: number | null
          valor_original?: number
        }
        Relationships: [
          {
            foreignKeyName: "per_dcomp_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "per_dcomp_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "per_dcomp_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_fluxo_caixa"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "per_dcomp_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_saldos_contas"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "per_dcomp_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_tributario_dashboard"
            referencedColumns: ["empresa_id"]
          },
        ]
      }
      performance_alerts: {
        Row: {
          alert_hour: string
          alert_key: string
          baseline_value: number | null
          created_at: string
          current_value: number
          id: string
          metadata: NonNullable<Json>
          notified_at: string | null
          notified_channels: Json | null
          query_snippet: string | null
          ratio: number | null
          reason: string
          resolved_at: string | null
          resolved_reason: string | null
          sample_count: number | null
          severity: string
          source: string
        }
        ComputedFields: never
        Insert: {
          alert_hour?: string
          alert_key: string
          baseline_value?: number | null
          created_at?: string
          current_value: number
          id?: string
          metadata?: NonNullable<Json>
          notified_at?: string | null
          notified_channels?: Json | null
          query_snippet?: string | null
          ratio?: number | null
          reason: string
          resolved_at?: string | null
          resolved_reason?: string | null
          sample_count?: number | null
          severity: string
          source: string
        }
        Update: {
          alert_hour?: string
          alert_key?: string
          baseline_value?: number | null
          created_at?: string
          current_value?: number
          id?: string
          metadata?: NonNullable<Json>
          notified_at?: string | null
          notified_channels?: Json | null
          query_snippet?: string | null
          ratio?: number | null
          reason?: string
          resolved_at?: string | null
          resolved_reason?: string | null
          sample_count?: number | null
          severity?: string
          source?: string
        }
        Relationships: []
      }
      permissions: {
        Row: {
          action: string
          created_at: string | null
          description: string | null
          id: string
          module: string
          name: string
        }
        ComputedFields: never
        Insert: {
          action: string
          created_at?: string | null
          description?: string | null
          id?: string
          module: string
          name: string
        }
        Update: {
          action?: string
          created_at?: string | null
          description?: string | null
          id?: string
          module?: string
          name?: string
        }
        Relationships: []
      }
      pg_stat_statements_baseline: {
        Row: {
          calls: number | null
          captured_at: string
          created_at: string
          id: string
          label: string
          max_exec_time: number | null
          mean_exec_time: number | null
          query: string | null
          queryid: number | null
          rows: number | null
          shared_blks_hit: number | null
          shared_blks_read: number | null
          total_exec_time: number | null
        }
        ComputedFields: never
        Insert: {
          calls?: number | null
          captured_at?: string
          created_at?: string
          id?: string
          label: string
          max_exec_time?: number | null
          mean_exec_time?: number | null
          query?: string | null
          queryid?: number | null
          rows?: number | null
          shared_blks_hit?: number | null
          shared_blks_read?: number | null
          total_exec_time?: number | null
        }
        Update: {
          calls?: number | null
          captured_at?: string
          created_at?: string
          id?: string
          label?: string
          max_exec_time?: number | null
          mean_exec_time?: number | null
          query?: string | null
          queryid?: number | null
          rows?: number | null
          shared_blks_hit?: number | null
          shared_blks_read?: number | null
          total_exec_time?: number | null
        }
        Relationships: []
      }
      pix_templates: {
        Row: {
          ativo: boolean
          beneficiario_nome: string
          categoria: string | null
          centro_custo_id: string | null
          chave_pix: string
          cidade: string
          created_at: string | null
          created_by: string | null
          descricao: string | null
          empresa_id: string | null
          favorecido_cpf_cnpj: string | null
          favorecido_nome: string | null
          id: string
          instrucoes: string | null
          nome: string
          tags: string[]
          tipo_chave: string
          tipo_chave_pix: string | null
          ultimo_uso: string | null
          updated_at: string
          uso_count: number
          valor_fixo: boolean
          valor_padrao: number
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          beneficiario_nome: string
          categoria?: string | null
          centro_custo_id?: string | null
          chave_pix: string
          cidade: string
          created_at?: string | null
          created_by?: string | null
          descricao?: string | null
          empresa_id?: string | null
          favorecido_cpf_cnpj?: string | null
          favorecido_nome?: string | null
          id?: string
          instrucoes?: string | null
          nome: string
          tags?: string[]
          tipo_chave: string
          tipo_chave_pix?: string | null
          ultimo_uso?: string | null
          updated_at?: string
          uso_count?: number
          valor_fixo?: boolean
          valor_padrao?: number
        }
        Update: {
          ativo?: boolean
          beneficiario_nome?: string
          categoria?: string | null
          centro_custo_id?: string | null
          chave_pix?: string
          cidade?: string
          created_at?: string | null
          created_by?: string | null
          descricao?: string | null
          empresa_id?: string | null
          favorecido_cpf_cnpj?: string | null
          favorecido_nome?: string | null
          id?: string
          instrucoes?: string | null
          nome?: string
          tags?: string[]
          tipo_chave?: string
          tipo_chave_pix?: string | null
          ultimo_uso?: string | null
          updated_at?: string
          uso_count?: number
          valor_fixo?: boolean
          valor_padrao?: number
        }
        Relationships: []
      }
      plano_contas: {
        Row: {
          aceita_lancamento: boolean
          ativo: boolean | null
          centro_resultado: string | null
          codigo: string
          codigo_referencial: string | null
          created_at: string | null
          descricao: string | null
          empresa_id: string | null
          id: string
          natureza: string | null
          nivel: number
          nome: string
          parent_id: string | null
          tipo: string | null
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          aceita_lancamento?: boolean
          ativo?: boolean | null
          centro_resultado?: string | null
          codigo: string
          codigo_referencial?: string | null
          created_at?: string | null
          descricao?: string | null
          empresa_id?: string | null
          id?: string
          natureza?: string | null
          nivel?: number
          nome: string
          parent_id?: string | null
          tipo?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          aceita_lancamento?: boolean
          ativo?: boolean | null
          centro_resultado?: string | null
          codigo?: string
          codigo_referencial?: string | null
          created_at?: string | null
          descricao?: string | null
          empresa_id?: string | null
          id?: string
          natureza?: string | null
          nivel?: number
          nome?: string
          parent_id?: string | null
          tipo?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "plano_contas_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "plano_contas_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_fluxo_caixa"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "plano_contas_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_saldos_contas"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "plano_contas_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_tributario_dashboard"
            referencedColumns: ["empresa_id"]
          },
        ]
      }
      planos_acao: {
        Row: {
          categoria: string | null
          created_at: string
          descricao: string | null
          esforco: number | null
          id: string
          impacto: number | null
          metadata: Json | null
          origem: string | null
          prazo: string | null
          prioridade: string
          progresso: number
          responsavel: string | null
          status: string
          tags: string[] | null
          titulo: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          categoria?: string | null
          created_at?: string
          descricao?: string | null
          esforco?: number | null
          id?: string
          impacto?: number | null
          metadata?: Json | null
          origem?: string | null
          prazo?: string | null
          prioridade?: string
          progresso?: number
          responsavel?: string | null
          status?: string
          tags?: string[] | null
          titulo: string
          updated_at?: string
          user_id: string
        }
        Update: {
          categoria?: string | null
          created_at?: string
          descricao?: string | null
          esforco?: number | null
          id?: string
          impacto?: number | null
          metadata?: Json | null
          origem?: string | null
          prazo?: string | null
          prioridade?: string
          progresso?: number
          responsavel?: string | null
          status?: string
          tags?: string[] | null
          titulo?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      portal_cliente_acessos: {
        Row: {
          acao: string | null
          cliente_id: string | null
          created_at: string
          id: string
          ip_address: unknown
          metadata: Json | null
          token_id: string | null
          user_agent: string | null
        }
        ComputedFields: never
        Insert: {
          acao?: string | null
          cliente_id?: string | null
          created_at?: string
          id?: string
          ip_address?: unknown
          metadata?: Json | null
          token_id?: string | null
          user_agent?: string | null
        }
        Update: {
          acao?: string | null
          cliente_id?: string | null
          created_at?: string
          id?: string
          ip_address?: unknown
          metadata?: Json | null
          token_id?: string | null
          user_agent?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "portal_cliente_acessos_token_id_fkey"
            columns: ["token_id"]
            isOneToOne: false
            referencedRelation: "portal_cliente_tokens"
            referencedColumns: ["id"]
          },
        ]
      }
      portal_cliente_tokens: {
        Row: {
          ativo: boolean | null
          cliente_id: string | null
          created_at: string
          email_cliente: string | null
          expires_at: string | null
          id: string
          token: string
          ultimo_acesso: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean | null
          cliente_id?: string | null
          created_at?: string
          email_cliente?: string | null
          expires_at?: string | null
          id?: string
          token: string
          ultimo_acesso?: string | null
          updated_at?: string
        }
        Update: {
          ativo?: boolean | null
          cliente_id?: string | null
          created_at?: string
          email_cliente?: string | null
          expires_at?: string | null
          id?: string
          token?: string
          ultimo_acesso?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      prejuizos_fiscais: {
        Row: {
          ano_origem: number | null
          created_at: string | null
          created_by: string | null
          empresa_id: string
          id: string
          periodo: string
          saldo_atual: number | null
          saldo_disponivel: number | null
          status: string | null
          tipo: string | null
          trimestre_origem: number | null
          valor_acumulado: number | null
          valor_compensado: number | null
          valor_original: number | null
          valor_utilizado: number | null
        }
        ComputedFields: never
        Insert: {
          ano_origem?: number | null
          created_at?: string | null
          created_by?: string | null
          empresa_id: string
          id?: string
          periodo: string
          saldo_atual?: number | null
          saldo_disponivel?: number | null
          status?: string | null
          tipo?: string | null
          trimestre_origem?: number | null
          valor_acumulado?: number | null
          valor_compensado?: number | null
          valor_original?: number | null
          valor_utilizado?: number | null
        }
        Update: {
          ano_origem?: number | null
          created_at?: string | null
          created_by?: string | null
          empresa_id?: string
          id?: string
          periodo?: string
          saldo_atual?: number | null
          saldo_disponivel?: number | null
          status?: string | null
          tipo?: string | null
          trimestre_origem?: number | null
          valor_acumulado?: number | null
          valor_compensado?: number | null
          valor_original?: number | null
          valor_utilizado?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "prejuizos_fiscais_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "prejuizos_fiscais_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_fluxo_caixa"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "prejuizos_fiscais_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_saldos_contas"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "prejuizos_fiscais_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_tributario_dashboard"
            referencedColumns: ["empresa_id"]
          },
        ]
      }
      produto_cclasstrib_padrao: {
        Row: {
          atualizado_em: string
          atualizado_por: string | null
          cclasstrib: string
          codigo: string | null
          cst: string
          ncm: string | null
          produto_id: string
        }
        ComputedFields: never
        Insert: {
          atualizado_em?: string
          atualizado_por?: string | null
          cclasstrib: string
          codigo?: string | null
          cst: string
          ncm?: string | null
          produto_id: string
        }
        Update: {
          atualizado_em?: string
          atualizado_por?: string | null
          cclasstrib?: string
          codigo?: string | null
          cst?: string
          ncm?: string | null
          produto_id?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          email: string | null
          empresa_id: string | null
          full_name: string | null
          id: string
          role: string | null
          telefone: string | null
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          created_at?: string
          email?: string | null
          empresa_id?: string | null
          full_name?: string | null
          id: string
          role?: string | null
          telefone?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          email?: string | null
          empresa_id?: string | null
          full_name?: string | null
          id?: string
          role?: string | null
          telefone?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Relationships: []
      }
      projecoes_reforma: {
        Row: {
          ano: number
          ano_referencia: number | null
          carga_atual: number | null
          carga_percentual: number
          carga_projetada_iva: number | null
          cbs: number
          created_at: string
          detalhes: Json | null
          empresa_id: string
          ibs: number
          icms: number
          id: string
          impacto_percentual: number | null
          imposto_seletivo: number
          ipi: number
          iss: number
          pis_cofins: number
          regime_atual: string | null
          tem_split_payment: boolean
          total_tributos: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          ano: number
          ano_referencia?: number | null
          carga_atual?: number | null
          carga_percentual: number
          carga_projetada_iva?: number | null
          cbs?: number
          created_at?: string
          detalhes?: Json | null
          empresa_id: string
          ibs?: number
          icms?: number
          id?: string
          impacto_percentual?: number | null
          imposto_seletivo?: number
          ipi?: number
          iss?: number
          pis_cofins?: number
          regime_atual?: string | null
          tem_split_payment?: boolean
          total_tributos: number
          updated_at?: string
        }
        Update: {
          ano?: number
          ano_referencia?: number | null
          carga_atual?: number | null
          carga_percentual?: number
          carga_projetada_iva?: number | null
          cbs?: number
          created_at?: string
          detalhes?: Json | null
          empresa_id?: string
          ibs?: number
          icms?: number
          id?: string
          impacto_percentual?: number | null
          imposto_seletivo?: number
          ipi?: number
          iss?: number
          pis_cofins?: number
          regime_atual?: string | null
          tem_split_payment?: boolean
          total_tributos?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "projecoes_reforma_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "projecoes_reforma_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_fluxo_caixa"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "projecoes_reforma_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_saldos_contas"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "projecoes_reforma_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_tributario_dashboard"
            referencedColumns: ["empresa_id"]
          },
        ]
      }
      protestos: {
        Row: {
          cartorio: string | null
          cidade_cartorio: string | null
          cliente_id: string | null
          conta_receber_id: string | null
          created_at: string | null
          created_by: string | null
          custas: number | null
          data_cancelamento: string | null
          data_pagamento: string | null
          data_protesto: string | null
          empresa_id: string | null
          estado_cartorio: string | null
          id: string
          numero_protesto: string | null
          observacoes: string | null
          status: string
          valor: number
        }
        ComputedFields: never
        Insert: {
          cartorio?: string | null
          cidade_cartorio?: string | null
          cliente_id?: string | null
          conta_receber_id?: string | null
          created_at?: string | null
          created_by?: string | null
          custas?: number | null
          data_cancelamento?: string | null
          data_pagamento?: string | null
          data_protesto?: string | null
          empresa_id?: string | null
          estado_cartorio?: string | null
          id?: string
          numero_protesto?: string | null
          observacoes?: string | null
          status?: string
          valor: number
        }
        Update: {
          cartorio?: string | null
          cidade_cartorio?: string | null
          cliente_id?: string | null
          conta_receber_id?: string | null
          created_at?: string | null
          created_by?: string | null
          custas?: number | null
          data_cancelamento?: string | null
          data_pagamento?: string | null
          data_protesto?: string | null
          empresa_id?: string | null
          estado_cartorio?: string | null
          id?: string
          numero_protesto?: string | null
          observacoes?: string | null
          status?: string
          valor?: number
        }
        Relationships: [
          {
            foreignKeyName: "protestos_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: false
            referencedRelation: "clientes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "protestos_conta_receber_id_fkey"
            columns: ["conta_receber_id"]
            isOneToOne: false
            referencedRelation: "contas_receber"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "protestos_conta_receber_id_fkey"
            columns: ["conta_receber_id"]
            isOneToOne: false
            referencedRelation: "vw_contas_receber_painel"
            referencedColumns: ["id"]
          },
        ]
      }
      protocolos_st: {
        Row: {
          base_legal: string | null
          codigo: string
          created_at: string
          descricao: string | null
          id: string
          nome: string
          segmento: string | null
          updated_at: string
          vigente_ate: string | null
          vigente_de: string
        }
        ComputedFields: never
        Insert: {
          base_legal?: string | null
          codigo: string
          created_at?: string
          descricao?: string | null
          id?: string
          nome: string
          segmento?: string | null
          updated_at?: string
          vigente_ate?: string | null
          vigente_de?: string
        }
        Update: {
          base_legal?: string | null
          codigo?: string
          created_at?: string
          descricao?: string | null
          id?: string
          nome?: string
          segmento?: string | null
          updated_at?: string
          vigente_ate?: string | null
          vigente_de?: string
        }
        Relationships: []
      }
      protocolos_st_ncms: {
        Row: {
          cest: string | null
          created_at: string
          id: string
          mva_original: number | null
          ncm_codigo: string
          ncm_id: string | null
          protocolo_id: string
          updated_at: string
          vigente_ate: string | null
          vigente_de: string
        }
        ComputedFields: never
        Insert: {
          cest?: string | null
          created_at?: string
          id?: string
          mva_original?: number | null
          ncm_codigo: string
          ncm_id?: string | null
          protocolo_id: string
          updated_at?: string
          vigente_ate?: string | null
          vigente_de?: string
        }
        Update: {
          cest?: string | null
          created_at?: string
          id?: string
          mva_original?: number | null
          ncm_codigo?: string
          ncm_id?: string | null
          protocolo_id?: string
          updated_at?: string
          vigente_ate?: string | null
          vigente_de?: string
        }
        Relationships: [
          {
            foreignKeyName: "protocolos_st_ncms_ncm_id_fkey"
            columns: ["ncm_id"]
            isOneToOne: false
            referencedRelation: "ncms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "protocolos_st_ncms_protocolo_id_fkey"
            columns: ["protocolo_id"]
            isOneToOne: false
            referencedRelation: "protocolos_st"
            referencedColumns: ["id"]
          },
        ]
      }
      protocolos_st_ufs: {
        Row: {
          created_at: string
          id: string
          papel: string
          protocolo_id: string
          uf: Database["public"]["Enums"]["uf_brasil"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          papel?: string
          protocolo_id: string
          uf: Database["public"]["Enums"]["uf_brasil"]
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          papel?: string
          protocolo_id?: string
          uf?: Database["public"]["Enums"]["uf_brasil"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "protocolos_st_ufs_protocolo_id_fkey"
            columns: ["protocolo_id"]
            isOneToOne: false
            referencedRelation: "protocolos_st"
            referencedColumns: ["id"]
          },
        ]
      }
      push_subscriptions: {
        Row: {
          ativo: boolean
          auth: string
          created_at: string
          endpoint: string
          id: string
          p256dh: string
          updated_at: string
          user_agent: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          auth?: string
          created_at?: string
          endpoint: string
          id?: string
          p256dh?: string
          updated_at?: string
          user_agent?: string | null
          user_id: string
        }
        Update: {
          ativo?: boolean
          auth?: string
          created_at?: string
          endpoint?: string
          id?: string
          p256dh?: string
          updated_at?: string
          user_agent?: string | null
          user_id?: string
        }
        Relationships: []
      }
      query_telemetry: {
        Row: {
          count_mode: string | null
          created_at: string
          duration_ms: number
          empresa_id: string | null
          error_message: string | null
          id: string
          operation: string
          query_limit: number | null
          query_offset: number | null
          record_count: number | null
          rpc_name: string | null
          severity: string
          table_name: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          count_mode?: string | null
          created_at?: string
          duration_ms?: number
          empresa_id?: string | null
          error_message?: string | null
          id?: string
          operation?: string
          query_limit?: number | null
          query_offset?: number | null
          record_count?: number | null
          rpc_name?: string | null
          severity?: string
          table_name?: string | null
          user_id?: string | null
        }
        Update: {
          count_mode?: string | null
          created_at?: string
          duration_ms?: number
          empresa_id?: string | null
          error_message?: string | null
          id?: string
          operation?: string
          query_limit?: number | null
          query_offset?: number | null
          record_count?: number | null
          rpc_name?: string | null
          severity?: string
          table_name?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "query_telemetry_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "query_telemetry_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_fluxo_caixa"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "query_telemetry_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_saldos_contas"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "query_telemetry_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_tributario_dashboard"
            referencedColumns: ["empresa_id"]
          },
        ]
      }
      rate_limit_logs: {
        Row: {
          blocked: boolean | null
          country_code: string | null
          created_at: string | null
          endpoint: string
          id: string
          ip_address: unknown
          request_count: number | null
          user_agent: string | null
          user_id: string | null
          window_end: string | null
          window_start: string | null
        }
        ComputedFields: never
        Insert: {
          blocked?: boolean | null
          country_code?: string | null
          created_at?: string | null
          endpoint: string
          id?: string
          ip_address: unknown
          request_count?: number | null
          user_agent?: string | null
          user_id?: string | null
          window_end?: string | null
          window_start?: string | null
        }
        Update: {
          blocked?: boolean | null
          country_code?: string | null
          created_at?: string | null
          endpoint?: string
          id?: string
          ip_address?: unknown
          request_count?: number | null
          user_agent?: string | null
          user_id?: string | null
          window_end?: string | null
          window_start?: string | null
        }
        Relationships: []
      }
      recomendacoes_metas_ia: {
        Row: {
          aplicada: boolean | null
          created_at: string | null
          descricao: string | null
          empresa_id: string | null
          id: string
          impacto_estimado: number | null
          tipo: string
          titulo: string
        }
        ComputedFields: never
        Insert: {
          aplicada?: boolean | null
          created_at?: string | null
          descricao?: string | null
          empresa_id?: string | null
          id?: string
          impacto_estimado?: number | null
          tipo: string
          titulo: string
        }
        Update: {
          aplicada?: boolean | null
          created_at?: string | null
          descricao?: string | null
          empresa_id?: string | null
          id?: string
          impacto_estimado?: number | null
          tipo?: string
          titulo?: string
        }
        Relationships: [
          {
            foreignKeyName: "recomendacoes_metas_ia_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recomendacoes_metas_ia_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_fluxo_caixa"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "recomendacoes_metas_ia_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_saldos_contas"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "recomendacoes_metas_ia_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_tributario_dashboard"
            referencedColumns: ["empresa_id"]
          },
        ]
      }
      regime_decision_cache: {
        Row: {
          ano: number
          created_at: string
          decisao: NonNullable<Json>
          empresa_id: string
          expires_at: string
          id: string
          mes: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          ano: number
          created_at?: string
          decisao: NonNullable<Json>
          empresa_id: string
          expires_at: string
          id?: string
          mes: number
          updated_at?: string
        }
        Update: {
          ano?: number
          created_at?: string
          decisao?: NonNullable<Json>
          empresa_id?: string
          expires_at?: string
          id?: string
          mes?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "regime_decision_cache_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "regime_decision_cache_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_fluxo_caixa"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "regime_decision_cache_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_saldos_contas"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "regime_decision_cache_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_tributario_dashboard"
            referencedColumns: ["empresa_id"]
          },
        ]
      }
      regimes_especiais_empresa: {
        Row: {
          ativo: boolean | null
          created_at: string | null
          data_inicio: string | null
          empresa_id: string | null
          id: string
          reducao_cbs: number | null
          reducao_ibs: number | null
          regime_nome: string
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean | null
          created_at?: string | null
          data_inicio?: string | null
          empresa_id?: string | null
          id?: string
          reducao_cbs?: number | null
          reducao_ibs?: number | null
          regime_nome: string
        }
        Update: {
          ativo?: boolean | null
          created_at?: string | null
          data_inicio?: string | null
          empresa_id?: string | null
          id?: string
          reducao_cbs?: number | null
          reducao_ibs?: number | null
          regime_nome?: string
        }
        Relationships: [
          {
            foreignKeyName: "regimes_especiais_empresa_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "regimes_especiais_empresa_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_fluxo_caixa"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "regimes_especiais_empresa_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_saldos_contas"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "regimes_especiais_empresa_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_tributario_dashboard"
            referencedColumns: ["empresa_id"]
          },
        ]
      }
      regimes_simulados: {
        Row: {
          ajustes_aplicados: NonNullable<Json>
          alertas: NonNullable<Json>
          ano_referencia: number
          audit_log_id: string | null
          cenarios: NonNullable<Json>
          created_by: string | null
          data_simulacao: string
          economia_anual_estimada: number | null
          empresa_id: string
          fator_r: number | null
          folha_12m: number | null
          id: string
          justificativa: string | null
          parametros: NonNullable<Json>
          rbt12: number | null
          regime_atual: string | null
          regime_recomendado: string
          updated_at: string
          versao_motor: string | null
        }
        ComputedFields: never
        Insert: {
          ajustes_aplicados?: NonNullable<Json>
          alertas?: NonNullable<Json>
          ano_referencia: number
          audit_log_id?: string | null
          cenarios?: NonNullable<Json>
          created_by?: string | null
          data_simulacao?: string
          economia_anual_estimada?: number | null
          empresa_id: string
          fator_r?: number | null
          folha_12m?: number | null
          id?: string
          justificativa?: string | null
          parametros?: NonNullable<Json>
          rbt12?: number | null
          regime_atual?: string | null
          regime_recomendado: string
          updated_at?: string
          versao_motor?: string | null
        }
        Update: {
          ajustes_aplicados?: NonNullable<Json>
          alertas?: NonNullable<Json>
          ano_referencia?: number
          audit_log_id?: string | null
          cenarios?: NonNullable<Json>
          created_by?: string | null
          data_simulacao?: string
          economia_anual_estimada?: number | null
          empresa_id?: string
          fator_r?: number | null
          folha_12m?: number | null
          id?: string
          justificativa?: string | null
          parametros?: NonNullable<Json>
          rbt12?: number | null
          regime_atual?: string | null
          regime_recomendado?: string
          updated_at?: string
          versao_motor?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "regimes_simulados_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "regimes_simulados_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_fluxo_caixa"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "regimes_simulados_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_saldos_contas"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "regimes_simulados_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_tributario_dashboard"
            referencedColumns: ["empresa_id"]
          },
        ]
      }
      regimes_tributarios: {
        Row: {
          ativo: boolean | null
          created_at: string | null
          data_inicio: string | null
          empresa_id: string | null
          id: string
          reducao_cbs: number | null
          reducao_ibs: number | null
          regime_nome: string
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean | null
          created_at?: string | null
          data_inicio?: string | null
          empresa_id?: string | null
          id?: string
          reducao_cbs?: number | null
          reducao_ibs?: number | null
          regime_nome: string
        }
        Update: {
          ativo?: boolean | null
          created_at?: string | null
          data_inicio?: string | null
          empresa_id?: string | null
          id?: string
          reducao_cbs?: number | null
          reducao_ibs?: number | null
          regime_nome?: string
        }
        Relationships: [
          {
            foreignKeyName: "regimes_tributarios_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "regimes_tributarios_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_fluxo_caixa"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "regimes_tributarios_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_saldos_contas"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "regimes_tributarios_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_tributario_dashboard"
            referencedColumns: ["empresa_id"]
          },
        ]
      }
      registros_arquivados: {
        Row: {
          arquivado_em: string
          arquivado_por: string | null
          dados: NonNullable<Json>
          id: number
          registro_id: string
          tabela: string
        }
        ComputedFields: never
        Insert: {
          arquivado_em?: string
          arquivado_por?: string | null
          dados: NonNullable<Json>
          id?: never
          registro_id: string
          tabela: string
        }
        Update: {
          arquivado_em?: string
          arquivado_por?: string | null
          dados?: NonNullable<Json>
          id?: never
          registro_id?: string
          tabela?: string
        }
        Relationships: []
      }
      regras_conciliacao: {
        Row: {
          ativo: boolean | null
          categoria: string | null
          categoria_id: string | null
          created_at: string | null
          created_by: string | null
          descricao: string | null
          empresa_id: string | null
          entidade_id: string | null
          entidade_nome: string | null
          id: string
          lancamento_tipo: string | null
          nome: string
          padrao_descricao: string | null
          user_id: string | null
          valor_exato: number | null
          vezes_aplicada: number | null
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean | null
          categoria?: string | null
          categoria_id?: string | null
          created_at?: string | null
          created_by?: string | null
          descricao?: string | null
          empresa_id?: string | null
          entidade_id?: string | null
          entidade_nome?: string | null
          id?: string
          lancamento_tipo?: string | null
          nome: string
          padrao_descricao?: string | null
          user_id?: string | null
          valor_exato?: number | null
          vezes_aplicada?: number | null
        }
        Update: {
          ativo?: boolean | null
          categoria?: string | null
          categoria_id?: string | null
          created_at?: string | null
          created_by?: string | null
          descricao?: string | null
          empresa_id?: string | null
          entidade_id?: string | null
          entidade_nome?: string | null
          id?: string
          lancamento_tipo?: string | null
          nome?: string
          padrao_descricao?: string | null
          user_id?: string | null
          valor_exato?: number | null
          vezes_aplicada?: number | null
        }
        Relationships: []
      }
      regras_contabilizacao_automatica: {
        Row: {
          acoes: NonNullable<Json>
          ativo: boolean
          categoria_id: string | null
          condicoes: NonNullable<Json>
          conta_credito_id: string
          conta_debito_id: string
          created_at: string
          created_by: string | null
          empresa_id: string
          historico_template: string
          id: string
          nome: string
          prioridade: number | null
          tipo_evento: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          acoes: NonNullable<Json>
          ativo?: boolean
          categoria_id?: string | null
          condicoes: NonNullable<Json>
          conta_credito_id: string
          conta_debito_id: string
          created_at?: string
          created_by?: string | null
          empresa_id: string
          historico_template?: string
          id?: string
          nome: string
          prioridade?: number | null
          tipo_evento: string
          updated_at?: string
        }
        Update: {
          acoes?: NonNullable<Json>
          ativo?: boolean
          categoria_id?: string | null
          condicoes?: NonNullable<Json>
          conta_credito_id?: string
          conta_debito_id?: string
          created_at?: string
          created_by?: string | null
          empresa_id?: string
          historico_template?: string
          id?: string
          nome?: string
          prioridade?: number | null
          tipo_evento?: string
          updated_at?: string
        }
        Relationships: []
      }
      regras_duplicidade: {
        Row: {
          ativa: boolean | null
          campos_validacao: string[]
          created_at: string | null
          empresa_id: string
          id: string
          tempo_bloqueio_minutos: number | null
        }
        ComputedFields: never
        Insert: {
          ativa?: boolean | null
          campos_validacao: string[]
          created_at?: string | null
          empresa_id: string
          id?: string
          tempo_bloqueio_minutos?: number | null
        }
        Update: {
          ativa?: boolean | null
          campos_validacao?: string[]
          created_at?: string | null
          empresa_id?: string
          id?: string
          tempo_bloqueio_minutos?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "regras_duplicidade_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "regras_duplicidade_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_fluxo_caixa"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "regras_duplicidade_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_saldos_contas"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "regras_duplicidade_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_tributario_dashboard"
            referencedColumns: ["empresa_id"]
          },
        ]
      }
      regras_roteamento_financeiro: {
        Row: {
          ativa: boolean | null
          ativo: boolean | null
          condicoes: Json | null
          conta_bancaria_id: string | null
          created_at: string | null
          empresa_id: string
          id: string
          nome: string
          prioridade: number | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          ativa?: boolean | null
          ativo?: boolean | null
          condicoes?: Json | null
          conta_bancaria_id?: string | null
          created_at?: string | null
          empresa_id: string
          id?: string
          nome: string
          prioridade?: number | null
          updated_at?: string | null
        }
        Update: {
          ativa?: boolean | null
          ativo?: boolean | null
          condicoes?: Json | null
          conta_bancaria_id?: string | null
          created_at?: string | null
          empresa_id?: string
          id?: string
          nome?: string
          prioridade?: number | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "regras_roteamento_financeiro_conta_bancaria_id_fkey"
            columns: ["conta_bancaria_id"]
            isOneToOne: false
            referencedRelation: "contas_bancarias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "regras_roteamento_financeiro_conta_bancaria_id_fkey"
            columns: ["conta_bancaria_id"]
            isOneToOne: false
            referencedRelation: "vw_saldos_contas"
            referencedColumns: ["conta_bancaria_id"]
          },
          {
            foreignKeyName: "regras_roteamento_financeiro_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "regras_roteamento_financeiro_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_fluxo_caixa"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "regras_roteamento_financeiro_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_saldos_contas"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "regras_roteamento_financeiro_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_tributario_dashboard"
            referencedColumns: ["empresa_id"]
          },
        ]
      }
      regras_tarefa: {
        Row: {
          ativa: boolean
          atualizado_em: string
          campos_travados: string[]
          chave_negocio: string | null
          chave_regra: string | null
          checklist_modelo: NonNullable<Json>
          coluna_id: string | null
          conclusao: string
          condicao: NonNullable<Json>
          condicao_conclusao: NonNullable<Json>
          criado_em: string
          descricao_modelo: string | null
          evento: string
          evento_conclusao: string | null
          id: string
          nome: string
          para_cada: string | null
          prazo_campo: string | null
          prazo_dias_uteis: number | null
          prazo_horas_corridas: number | null
          prioridade: string
          quadro_id: string | null
          responsavel: NonNullable<Json>
          sistema: string
          sla_horas_uteis: number | null
          time_id: string
          tipo: string
          titulo_modelo: string
        }
        ComputedFields: never
        Insert: {
          ativa?: boolean
          atualizado_em?: string
          campos_travados?: string[]
          chave_negocio?: string | null
          chave_regra?: string | null
          checklist_modelo?: NonNullable<Json>
          coluna_id?: string | null
          conclusao?: string
          condicao?: NonNullable<Json>
          condicao_conclusao?: NonNullable<Json>
          criado_em?: string
          descricao_modelo?: string | null
          evento: string
          evento_conclusao?: string | null
          id?: string
          nome: string
          para_cada?: string | null
          prazo_campo?: string | null
          prazo_dias_uteis?: number | null
          prazo_horas_corridas?: number | null
          prioridade?: string
          quadro_id?: string | null
          responsavel?: NonNullable<Json>
          sistema: string
          sla_horas_uteis?: number | null
          time_id: string
          tipo: string
          titulo_modelo: string
        }
        Update: {
          ativa?: boolean
          atualizado_em?: string
          campos_travados?: string[]
          chave_negocio?: string | null
          chave_regra?: string | null
          checklist_modelo?: NonNullable<Json>
          coluna_id?: string | null
          conclusao?: string
          condicao?: NonNullable<Json>
          condicao_conclusao?: NonNullable<Json>
          criado_em?: string
          descricao_modelo?: string | null
          evento?: string
          evento_conclusao?: string | null
          id?: string
          nome?: string
          para_cada?: string | null
          prazo_campo?: string | null
          prazo_dias_uteis?: number | null
          prazo_horas_corridas?: number | null
          prioridade?: string
          quadro_id?: string | null
          responsavel?: NonNullable<Json>
          sistema?: string
          sla_horas_uteis?: number | null
          time_id?: string
          tipo?: string
          titulo_modelo?: string
        }
        Relationships: [
          {
            foreignKeyName: "regras_tarefa_coluna_id_fkey"
            columns: ["coluna_id"]
            isOneToOne: false
            referencedRelation: "tarefa_colunas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "regras_tarefa_quadro_id_fkey"
            columns: ["quadro_id"]
            isOneToOne: false
            referencedRelation: "tarefa_quadros"
            referencedColumns: ["id"]
          },
        ]
      }
      regua_cobranca: {
        Row: {
          ativo: boolean
          auto_executar: boolean | null
          canais: string[] | null
          created_at: string | null
          descricao: string | null
          dias_gatilho: number[] | null
          empresa_id: string | null
          etapa: string | null
          id: string
          nome: string
          ordem: number | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          auto_executar?: boolean | null
          canais?: string[] | null
          created_at?: string | null
          descricao?: string | null
          dias_gatilho?: number[] | null
          empresa_id?: string | null
          etapa?: string | null
          id?: string
          nome: string
          ordem?: number | null
          updated_at?: string | null
        }
        Update: {
          ativo?: boolean
          auto_executar?: boolean | null
          canais?: string[] | null
          created_at?: string | null
          descricao?: string | null
          dias_gatilho?: number[] | null
          empresa_id?: string | null
          etapa?: string | null
          id?: string
          nome?: string
          ordem?: number | null
          updated_at?: string | null
        }
        Relationships: []
      }
      regua_cobranca_etapas: {
        Row: {
          ativo: boolean
          created_at: string | null
          dias_offset: number
          id: string
          ordem: number
          regua_id: string
          template_id: string
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          created_at?: string | null
          dias_offset: number
          id?: string
          ordem?: number
          regua_id: string
          template_id: string
        }
        Update: {
          ativo?: boolean
          created_at?: string | null
          dias_offset?: number
          id?: string
          ordem?: number
          regua_id?: string
          template_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "regua_cobranca_etapas_regua_id_fkey"
            columns: ["regua_id"]
            isOneToOne: false
            referencedRelation: "regua_cobranca"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "regua_cobranca_etapas_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "templates_cobranca"
            referencedColumns: ["id"]
          },
        ]
      }
      regua_cobranca_status: {
        Row: {
          cliente_id: string | null
          conta_receber_id: string | null
          created_at: string | null
          data_ultima_acao: string | null
          empresa_id: string | null
          etapa_atual: string | null
          id: string
          proxima_acao_data: string | null
          status: string | null
          status_cobranca: string | null
          titulo_id: string | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          cliente_id?: string | null
          conta_receber_id?: string | null
          created_at?: string | null
          data_ultima_acao?: string | null
          empresa_id?: string | null
          etapa_atual?: string | null
          id?: string
          proxima_acao_data?: string | null
          status?: string | null
          status_cobranca?: string | null
          titulo_id?: string | null
          updated_at?: string | null
        }
        Update: {
          cliente_id?: string | null
          conta_receber_id?: string | null
          created_at?: string | null
          data_ultima_acao?: string | null
          empresa_id?: string | null
          etapa_atual?: string | null
          id?: string
          proxima_acao_data?: string | null
          status?: string | null
          status_cobranca?: string | null
          titulo_id?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "regua_cobranca_status_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: false
            referencedRelation: "clientes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "regua_cobranca_status_conta_receber_id_fkey"
            columns: ["conta_receber_id"]
            isOneToOne: false
            referencedRelation: "contas_receber"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "regua_cobranca_status_conta_receber_id_fkey"
            columns: ["conta_receber_id"]
            isOneToOne: false
            referencedRelation: "vw_contas_receber_painel"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "regua_cobranca_status_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "regua_cobranca_status_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_fluxo_caixa"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "regua_cobranca_status_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_saldos_contas"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "regua_cobranca_status_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_tributario_dashboard"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "regua_cobranca_status_titulo_id_fkey"
            columns: ["titulo_id"]
            isOneToOne: false
            referencedRelation: "contas_receber"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "regua_cobranca_status_titulo_id_fkey"
            columns: ["titulo_id"]
            isOneToOne: false
            referencedRelation: "vw_contas_receber_painel"
            referencedColumns: ["id"]
          },
        ]
      }
      relatorios_agendados: {
        Row: {
          ativo: boolean
          centro_custo_id: string | null
          created_at: string
          created_by: string
          destinatarios: string[]
          dia_mes: number | null
          dia_semana: number | null
          empresa_id: string | null
          filtros: NonNullable<Json>
          frequencia: string
          hora_execucao: string
          id: string
          nome: string
          proximo_envio: string | null
          tipo_relatorio: string
          ultimo_envio: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          centro_custo_id?: string | null
          created_at?: string
          created_by?: string
          destinatarios?: string[]
          dia_mes?: number | null
          dia_semana?: number | null
          empresa_id?: string | null
          filtros?: NonNullable<Json>
          frequencia: string
          hora_execucao?: string
          id?: string
          nome: string
          proximo_envio?: string | null
          tipo_relatorio: string
          ultimo_envio?: string | null
          updated_at?: string
        }
        Update: {
          ativo?: boolean
          centro_custo_id?: string | null
          created_at?: string
          created_by?: string
          destinatarios?: string[]
          dia_mes?: number | null
          dia_semana?: number | null
          empresa_id?: string | null
          filtros?: NonNullable<Json>
          frequencia?: string
          hora_execucao?: string
          id?: string
          nome?: string
          proximo_envio?: string | null
          tipo_relatorio?: string
          ultimo_envio?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "relatorios_agendados_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "relatorios_agendados_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_fluxo_caixa"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "relatorios_agendados_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_saldos_contas"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "relatorios_agendados_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_tributario_dashboard"
            referencedColumns: ["empresa_id"]
          },
        ]
      }
      relatorios_tributarios_agendados: {
        Row: {
          ano: number
          ativo: boolean
          created_at: string
          created_by: string | null
          destinatarios: string[]
          dia_envio: number
          empresa_id: string
          frequencia: string
          id: string
          motivo_inativo: string | null
          proximo_envio_em: string
          ultimo_envio_em: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          ano: number
          ativo?: boolean
          created_at?: string
          created_by?: string | null
          destinatarios?: string[]
          dia_envio?: number
          empresa_id: string
          frequencia?: string
          id?: string
          motivo_inativo?: string | null
          proximo_envio_em?: string
          ultimo_envio_em?: string | null
          updated_at?: string
        }
        Update: {
          ano?: number
          ativo?: boolean
          created_at?: string
          created_by?: string | null
          destinatarios?: string[]
          dia_envio?: number
          empresa_id?: string
          frequencia?: string
          id?: string
          motivo_inativo?: string | null
          proximo_envio_em?: string
          ultimo_envio_em?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "relatorios_tributarios_agendados_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "relatorios_tributarios_agendados_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_fluxo_caixa"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "relatorios_tributarios_agendados_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_saldos_contas"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "relatorios_tributarios_agendados_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_tributario_dashboard"
            referencedColumns: ["empresa_id"]
          },
        ]
      }
      resumos_executivos_semanais: {
        Row: {
          created_at: string | null
          destinatarios: string[]
          empresa_id: string | null
          enviado_em: string | null
          erro_envio: string | null
          id: string
          kpis: Json | null
          resumo_md: string
          semana_fim: string
          semana_inicio: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          destinatarios?: string[]
          empresa_id?: string | null
          enviado_em?: string | null
          erro_envio?: string | null
          id?: string
          kpis?: Json | null
          resumo_md: string
          semana_fim: string
          semana_inicio: string
        }
        Update: {
          created_at?: string | null
          destinatarios?: string[]
          empresa_id?: string | null
          enviado_em?: string | null
          erro_envio?: string | null
          id?: string
          kpis?: Json | null
          resumo_md?: string
          semana_fim?: string
          semana_inicio?: string
        }
        Relationships: [
          {
            foreignKeyName: "resumos_executivos_semanais_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "resumos_executivos_semanais_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_fluxo_caixa"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "resumos_executivos_semanais_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_saldos_contas"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "resumos_executivos_semanais_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_tributario_dashboard"
            referencedColumns: ["empresa_id"]
          },
        ]
      }
      retencao_politicas: {
        Row: {
          ativo: boolean
          coluna: string | null
          created_at: string
          dias: number | null
          filtro: string | null
          id: string
          motivo: string
          tabela: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          coluna?: string | null
          created_at?: string
          dias?: number | null
          filtro?: string | null
          id?: string
          motivo: string
          tabela: string
          updated_at?: string
        }
        Update: {
          ativo?: boolean
          coluna?: string | null
          created_at?: string
          dias?: number | null
          filtro?: string | null
          id?: string
          motivo?: string
          tabela?: string
          updated_at?: string
        }
        Relationships: []
      }
      retencoes_fonte: {
        Row: {
          aliquota: number | null
          cnpj_participante: string | null
          codigo_receita: string | null
          competencia: string | null
          conta_pagar_id: string | null
          conta_receber_id: string | null
          created_at: string | null
          darf_gerado: boolean | null
          data_fato_gerador: string | null
          data_recolhimento: string | null
          data_retencao: string | null
          data_vencimento: string | null
          empresa_id: string | null
          id: string
          nome_participante: string | null
          nota_fiscal_id: string | null
          numero_documento: string | null
          observacoes: string | null
          status: string | null
          tipo_imposto: string | null
          tipo_operacao: string | null
          tipo_retencao: string | null
          valor: number | null
          valor_base: number | null
          valor_retido: number | null
        }
        ComputedFields: never
        Insert: {
          aliquota?: number | null
          cnpj_participante?: string | null
          codigo_receita?: string | null
          competencia?: string | null
          conta_pagar_id?: string | null
          conta_receber_id?: string | null
          created_at?: string | null
          darf_gerado?: boolean | null
          data_fato_gerador?: string | null
          data_recolhimento?: string | null
          data_retencao?: string | null
          data_vencimento?: string | null
          empresa_id?: string | null
          id?: string
          nome_participante?: string | null
          nota_fiscal_id?: string | null
          numero_documento?: string | null
          observacoes?: string | null
          status?: string | null
          tipo_imposto?: string | null
          tipo_operacao?: string | null
          tipo_retencao?: string | null
          valor?: number | null
          valor_base?: number | null
          valor_retido?: number | null
        }
        Update: {
          aliquota?: number | null
          cnpj_participante?: string | null
          codigo_receita?: string | null
          competencia?: string | null
          conta_pagar_id?: string | null
          conta_receber_id?: string | null
          created_at?: string | null
          darf_gerado?: boolean | null
          data_fato_gerador?: string | null
          data_recolhimento?: string | null
          data_retencao?: string | null
          data_vencimento?: string | null
          empresa_id?: string | null
          id?: string
          nome_participante?: string | null
          nota_fiscal_id?: string | null
          numero_documento?: string | null
          observacoes?: string | null
          status?: string | null
          tipo_imposto?: string | null
          tipo_operacao?: string | null
          tipo_retencao?: string | null
          valor?: number | null
          valor_base?: number | null
          valor_retido?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "retencoes_fonte_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "retencoes_fonte_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_fluxo_caixa"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "retencoes_fonte_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_saldos_contas"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "retencoes_fonte_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_tributario_dashboard"
            referencedColumns: ["empresa_id"]
          },
        ]
      }
      risk_rules: {
        Row: {
          condition: NonNullable<Json>
          created_at: string
          description: string | null
          empresa_id: string | null
          id: string
          is_active: boolean | null
          name: string
          score_impact: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          condition: NonNullable<Json>
          created_at?: string
          description?: string | null
          empresa_id?: string | null
          id?: string
          is_active?: boolean | null
          name: string
          score_impact: number
          updated_at?: string
        }
        Update: {
          condition?: NonNullable<Json>
          created_at?: string
          description?: string | null
          empresa_id?: string | null
          id?: string
          is_active?: boolean | null
          name?: string
          score_impact?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "risk_rules_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "risk_rules_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_fluxo_caixa"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "risk_rules_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_saldos_contas"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "risk_rules_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_tributario_dashboard"
            referencedColumns: ["empresa_id"]
          },
        ]
      }
      role_permissions: {
        Row: {
          created_at: string | null
          id: string
          permission_id: string | null
          role: Database["public"]["Enums"]["app_role"]
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          id?: string
          permission_id?: string | null
          role: Database["public"]["Enums"]["app_role"]
        }
        Update: {
          created_at?: string | null
          id?: string
          permission_id?: string | null
          role?: Database["public"]["Enums"]["app_role"]
        }
        Relationships: [
          {
            foreignKeyName: "role_permissions_permission_id_fkey"
            columns: ["permission_id"]
            isOneToOne: false
            referencedRelation: "permissions"
            referencedColumns: ["id"]
          },
        ]
      }
      rpc_observability_metrics: {
        Row: {
          called_at: string
          caller_role: string | null
          caller_user_id: string | null
          duration_ms: number
          error_message: string | null
          error_sqlstate: string | null
          function_name: string
          id: number
          meta: NonNullable<Json>
          success: boolean
        }
        ComputedFields: never
        Insert: {
          called_at?: string
          caller_role?: string | null
          caller_user_id?: string | null
          duration_ms: number
          error_message?: string | null
          error_sqlstate?: string | null
          function_name: string
          id?: number
          meta?: NonNullable<Json>
          success?: boolean
        }
        Update: {
          called_at?: string
          caller_role?: string | null
          caller_user_id?: string | null
          duration_ms?: number
          error_message?: string | null
          error_sqlstate?: string | null
          function_name?: string
          id?: number
          meta?: NonNullable<Json>
          success?: boolean
        }
        Relationships: []
      }
      runtime_error_logs: {
        Row: {
          app_version: string | null
          component_stack: string | null
          created_at: string
          error_id: string
          error_message: string
          error_name: string
          fingerprint: string | null
          first_seen_at: string
          id: string
          last_seen_at: string
          metadata: Json | null
          occurrence_count: number
          resolved: boolean
          resolved_at: string | null
          resolved_by: string | null
          severity: string
          source: string
          stack_trace: string | null
          url: string | null
          user_agent: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          app_version?: string | null
          component_stack?: string | null
          created_at?: string
          error_id: string
          error_message: string
          error_name: string
          fingerprint?: string | null
          first_seen_at?: string
          id?: string
          last_seen_at?: string
          metadata?: Json | null
          occurrence_count?: number
          resolved?: boolean
          resolved_at?: string | null
          resolved_by?: string | null
          severity?: string
          source?: string
          stack_trace?: string | null
          url?: string | null
          user_agent?: string | null
          user_id?: string | null
        }
        Update: {
          app_version?: string | null
          component_stack?: string | null
          created_at?: string
          error_id?: string
          error_message?: string
          error_name?: string
          fingerprint?: string | null
          first_seen_at?: string
          id?: string
          last_seen_at?: string
          metadata?: Json | null
          occurrence_count?: number
          resolved?: boolean
          resolved_at?: string | null
          resolved_by?: string | null
          severity?: string
          source?: string
          stack_trace?: string | null
          url?: string | null
          user_agent?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      saved_filter_subscriptions: {
        Row: {
          ativo: boolean
          canal: string | null
          created_at: string
          filter_id: string | null
          frequencia: Database["public"]["Enums"]["subscription_frequencia"]
          horario_preferido: string
          id: string
          last_seen_at: string
          next_dispatch_at: string | null
          notify_email: boolean
          notify_inapp: boolean
          notify_push: boolean
          rate_limit_max: number
          rate_limit_window_min: number
          saved_filter_id: string
          severidades_criticas: string[]
          tipos_eventos_ativos: string[]
          ultimo_envio_em: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          canal?: string | null
          created_at?: string
          filter_id?: string | null
          frequencia?: Database["public"]["Enums"]["subscription_frequencia"]
          horario_preferido?: string
          id?: string
          last_seen_at?: string
          next_dispatch_at?: string | null
          notify_email?: boolean
          notify_inapp?: boolean
          notify_push?: boolean
          rate_limit_max?: number
          rate_limit_window_min?: number
          saved_filter_id: string
          severidades_criticas?: string[]
          tipos_eventos_ativos?: string[]
          ultimo_envio_em?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          ativo?: boolean
          canal?: string | null
          created_at?: string
          filter_id?: string | null
          frequencia?: Database["public"]["Enums"]["subscription_frequencia"]
          horario_preferido?: string
          id?: string
          last_seen_at?: string
          next_dispatch_at?: string | null
          notify_email?: boolean
          notify_inapp?: boolean
          notify_push?: boolean
          rate_limit_max?: number
          rate_limit_window_min?: number
          saved_filter_id?: string
          severidades_criticas?: string[]
          tipos_eventos_ativos?: string[]
          ultimo_envio_em?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      saved_filters: {
        Row: {
          created_at: string
          created_by: string | null
          empresa_id: string | null
          entity_type: string
          filters: NonNullable<Json>
          id: string
          is_default: boolean
          is_shared: boolean
          name: string
          shared_with_roles: string[]
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          empresa_id?: string | null
          entity_type: string
          filters?: NonNullable<Json>
          id?: string
          is_default?: boolean
          is_shared?: boolean
          name: string
          shared_with_roles?: string[]
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          empresa_id?: string | null
          entity_type?: string
          filters?: NonNullable<Json>
          id?: string
          is_default?: boolean
          is_shared?: boolean
          name?: string
          shared_with_roles?: string[]
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "saved_filters_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "saved_filters_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "saved_filters_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_fluxo_caixa"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "saved_filters_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_saldos_contas"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "saved_filters_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_tributario_dashboard"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "saved_filters_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      scim_operations_log: {
        Row: {
          created_at: string
          duration_ms: number | null
          empresa_id: string | null
          error_message: string | null
          external_id: string | null
          id: string
          operation: string
          payload: Json | null
          request_body: Json | null
          resource_id: string | null
          resource_type: string | null
          response_body: Json | null
          status_code: number | null
          token_id: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          duration_ms?: number | null
          empresa_id?: string | null
          error_message?: string | null
          external_id?: string | null
          id?: string
          operation: string
          payload?: Json | null
          request_body?: Json | null
          resource_id?: string | null
          resource_type?: string | null
          response_body?: Json | null
          status_code?: number | null
          token_id?: string | null
          user_id?: string | null
        }
        Update: {
          created_at?: string
          duration_ms?: number | null
          empresa_id?: string | null
          error_message?: string | null
          external_id?: string | null
          id?: string
          operation?: string
          payload?: Json | null
          request_body?: Json | null
          resource_id?: string | null
          resource_type?: string | null
          response_body?: Json | null
          status_code?: number | null
          token_id?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      scim_setup_checklist: {
        Row: {
          concluido_em: string | null
          confirmed: boolean
          confirmed_at: string | null
          created_at: string | null
          etapa: string
          id: string
          item_key: string
          mensagem_erro: string | null
          organizacao_id: string | null
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          concluido_em?: string | null
          confirmed?: boolean
          confirmed_at?: string | null
          created_at?: string | null
          etapa: string
          id?: string
          item_key: string
          mensagem_erro?: string | null
          organizacao_id?: string | null
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          concluido_em?: string | null
          confirmed?: boolean
          confirmed_at?: string | null
          created_at?: string | null
          etapa?: string
          id?: string
          item_key?: string
          mensagem_erro?: string | null
          organizacao_id?: string | null
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      scim_tokens: {
        Row: {
          ativo: boolean
          created_at: string
          created_by: string | null
          default_role: Database["public"]["Enums"]["app_role"] | null
          empresa_id: string
          expires_at: string | null
          id: string
          last_used_at: string | null
          nome: string
          provider_id: string | null
          token_hash: string
          token_prefix: string
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          created_at?: string
          created_by?: string | null
          default_role?: Database["public"]["Enums"]["app_role"] | null
          empresa_id: string
          expires_at?: string | null
          id?: string
          last_used_at?: string | null
          nome: string
          provider_id?: string | null
          token_hash: string
          token_prefix: string
        }
        Update: {
          ativo?: boolean
          created_at?: string
          created_by?: string | null
          default_role?: Database["public"]["Enums"]["app_role"] | null
          empresa_id?: string
          expires_at?: string | null
          id?: string
          last_used_at?: string | null
          nome?: string
          provider_id?: string | null
          token_hash?: string
          token_prefix?: string
        }
        Relationships: [
          {
            foreignKeyName: "scim_tokens_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "scim_tokens_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_fluxo_caixa"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "scim_tokens_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_saldos_contas"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "scim_tokens_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_tributario_dashboard"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "scim_tokens_provider_id_fkey"
            columns: ["provider_id"]
            isOneToOne: false
            referencedRelation: "sso_providers"
            referencedColumns: ["id"]
          },
        ]
      }
      security_alerts: {
        Row: {
          created_at: string
          descricao: string | null
          description: string | null
          detalhes: Json | null
          empresa_id: string | null
          id: string
          ip_address: string | null
          metadata: Json | null
          resolved: boolean
          resolved_at: string | null
          resolved_by: string | null
          resolvido: boolean | null
          severidade: string
          severity: string
          tipo: string
          title: string
          type: string
          user_email: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          descricao?: string | null
          description?: string | null
          detalhes?: Json | null
          empresa_id?: string | null
          id?: string
          ip_address?: string | null
          metadata?: Json | null
          resolved?: boolean
          resolved_at?: string | null
          resolved_by?: string | null
          resolvido?: boolean | null
          severidade?: string
          severity?: string
          tipo: string
          title: string
          type: string
          user_email?: string | null
          user_id?: string | null
        }
        Update: {
          created_at?: string
          descricao?: string | null
          description?: string | null
          detalhes?: Json | null
          empresa_id?: string | null
          id?: string
          ip_address?: string | null
          metadata?: Json | null
          resolved?: boolean
          resolved_at?: string | null
          resolved_by?: string | null
          resolvido?: boolean | null
          severidade?: string
          severity?: string
          tipo?: string
          title?: string
          type?: string
          user_email?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      security_audit_logs: {
        Row: {
          created_at: string | null
          event_type: string
          id: string
          ip_address: string | null
          metadata: Json | null
          severity: string | null
          user_agent: string | null
          user_email: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          event_type: string
          id?: string
          ip_address?: string | null
          metadata?: Json | null
          severity?: string | null
          user_agent?: string | null
          user_email?: string | null
          user_id?: string | null
        }
        Update: {
          created_at?: string | null
          event_type?: string
          id?: string
          ip_address?: string | null
          metadata?: Json | null
          severity?: string | null
          user_agent?: string | null
          user_email?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      security_settings: {
        Row: {
          allowed_global_ips: NonNullable<Json>
          created_at: string
          enable_geo_restriction: boolean | null
          id: string
          require_2fa: boolean
          restrict_by_ip: boolean
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          allowed_global_ips?: NonNullable<Json>
          created_at?: string
          enable_geo_restriction?: boolean | null
          id?: string
          require_2fa?: boolean
          restrict_by_ip?: boolean
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          allowed_global_ips?: NonNullable<Json>
          created_at?: string
          enable_geo_restriction?: boolean | null
          id?: string
          require_2fa?: boolean
          restrict_by_ip?: boolean
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      sefaz_dfe_cursor: {
        Row: {
          ambiente: Database["public"]["Enums"]["sefaz_ambiente"]
          circuit_open: boolean
          cnpj: string
          created_at: string
          id: string
          last_error_at: string | null
          max_nsu: number
          next_run_at: string
          retry_count: number
          ultima_consulta: string | null
          ultimo_erro: string | null
          ultimo_nsu: number
          ultimo_status: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          ambiente?: Database["public"]["Enums"]["sefaz_ambiente"]
          circuit_open?: boolean
          cnpj: string
          created_at?: string
          id?: string
          last_error_at?: string | null
          max_nsu?: number
          next_run_at?: string
          retry_count?: number
          ultima_consulta?: string | null
          ultimo_erro?: string | null
          ultimo_nsu?: number
          ultimo_status?: string | null
          updated_at?: string
        }
        Update: {
          ambiente?: Database["public"]["Enums"]["sefaz_ambiente"]
          circuit_open?: boolean
          cnpj?: string
          created_at?: string
          id?: string
          last_error_at?: string | null
          max_nsu?: number
          next_run_at?: string
          retry_count?: number
          ultima_consulta?: string | null
          ultimo_erro?: string | null
          ultimo_nsu?: number
          ultimo_status?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      sessoes_conciliacao: {
        Row: {
          conta_bancaria_id: string | null
          created_at: string
          empresa_id: string | null
          id: string
          periodo_fim: string | null
          periodo_inicio: string | null
          status: string
          total_conciliados: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          conta_bancaria_id?: string | null
          created_at?: string
          empresa_id?: string | null
          id?: string
          periodo_fim?: string | null
          periodo_inicio?: string | null
          status?: string
          total_conciliados?: number
          user_id?: string
        }
        Update: {
          conta_bancaria_id?: string | null
          created_at?: string
          empresa_id?: string | null
          id?: string
          periodo_fim?: string | null
          periodo_inicio?: string | null
          status?: string
          total_conciliados?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "sessoes_conciliacao_conta_bancaria_id_fkey"
            columns: ["conta_bancaria_id"]
            isOneToOne: false
            referencedRelation: "contas_bancarias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sessoes_conciliacao_conta_bancaria_id_fkey"
            columns: ["conta_bancaria_id"]
            isOneToOne: false
            referencedRelation: "vw_saldos_contas"
            referencedColumns: ["conta_bancaria_id"]
          },
        ]
      }
      simulacao_tributos_detalhados: {
        Row: {
          adicional: number
          aliquota: number
          base_calculo: number
          base_legal: string
          created_at: string
          creditos: number
          detalhes: Json | null
          empresa_id: string
          fcp: number
          id: string
          lucro_presumido: number | null
          lucro_real: number | null
          mei: number | null
          memoria_calculo: Json | null
          periodo_referencia: string | null
          regime: Database["public"]["Enums"]["regime_tributario_enum"]
          regime_tributario: string | null
          retencoes: number
          simples_nacional: number | null
          simulacao_id: string
          tributo: string
          valor_apurado: number
        }
        ComputedFields: never
        Insert: {
          adicional?: number
          aliquota: number
          base_calculo: number
          base_legal: string
          created_at?: string
          creditos?: number
          detalhes?: Json | null
          empresa_id: string
          fcp?: number
          id?: string
          lucro_presumido?: number | null
          lucro_real?: number | null
          mei?: number | null
          memoria_calculo?: Json | null
          periodo_referencia?: string | null
          regime: Database["public"]["Enums"]["regime_tributario_enum"]
          regime_tributario?: string | null
          retencoes?: number
          simples_nacional?: number | null
          simulacao_id: string
          tributo: string
          valor_apurado: number
        }
        Update: {
          adicional?: number
          aliquota?: number
          base_calculo?: number
          base_legal?: string
          created_at?: string
          creditos?: number
          detalhes?: Json | null
          empresa_id?: string
          fcp?: number
          id?: string
          lucro_presumido?: number | null
          lucro_real?: number | null
          mei?: number | null
          memoria_calculo?: Json | null
          periodo_referencia?: string | null
          regime?: Database["public"]["Enums"]["regime_tributario_enum"]
          regime_tributario?: string | null
          retencoes?: number
          simples_nacional?: number | null
          simulacao_id?: string
          tributo?: string
          valor_apurado?: number
        }
        Relationships: []
      }
      simulacoes: {
        Row: {
          base_legal_decisao: string | null
          carga_tributaria_recomendada: number | null
          created_at: string
          created_by: string | null
          economia_anual_estimada: number | null
          empresa_id: string
          executada_por: string | null
          hash_inputs: string
          id: string
          inputs: NonNullable<Json>
          motivo_recomendacao: string | null
          parametros: NonNullable<Json>
          periodo_fim: string
          periodo_inicio: string
          regime_recomendado:
            | Database["public"]["Enums"]["regime_tributario_enum"]
            | null
          resultado: Json | null
          resultado_presumido: Json | null
          resultado_real: Json | null
          resultado_simples: Json | null
          status: string
          tempo_execucao_ms: number | null
          tipo: string
          updated_at: string
          versao_motor: string
        }
        ComputedFields: never
        Insert: {
          base_legal_decisao?: string | null
          carga_tributaria_recomendada?: number | null
          created_at?: string
          created_by?: string | null
          economia_anual_estimada?: number | null
          empresa_id: string
          executada_por?: string | null
          hash_inputs: string
          id?: string
          inputs: NonNullable<Json>
          motivo_recomendacao?: string | null
          parametros: NonNullable<Json>
          periodo_fim: string
          periodo_inicio: string
          regime_recomendado?:
            | Database["public"]["Enums"]["regime_tributario_enum"]
            | null
          resultado?: Json | null
          resultado_presumido?: Json | null
          resultado_real?: Json | null
          resultado_simples?: Json | null
          status?: string
          tempo_execucao_ms?: number | null
          tipo: string
          updated_at?: string
          versao_motor?: string
        }
        Update: {
          base_legal_decisao?: string | null
          carga_tributaria_recomendada?: number | null
          created_at?: string
          created_by?: string | null
          economia_anual_estimada?: number | null
          empresa_id?: string
          executada_por?: string | null
          hash_inputs?: string
          id?: string
          inputs?: NonNullable<Json>
          motivo_recomendacao?: string | null
          parametros?: NonNullable<Json>
          periodo_fim?: string
          periodo_inicio?: string
          regime_recomendado?:
            | Database["public"]["Enums"]["regime_tributario_enum"]
            | null
          resultado?: Json | null
          resultado_presumido?: Json | null
          resultado_real?: Json | null
          resultado_simples?: Json | null
          status?: string
          tempo_execucao_ms?: number | null
          tipo?: string
          updated_at?: string
          versao_motor?: string
        }
        Relationships: [
          {
            foreignKeyName: "simulacoes_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "simulacoes_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_fluxo_caixa"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "simulacoes_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_saldos_contas"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "simulacoes_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_tributario_dashboard"
            referencedColumns: ["empresa_id"]
          },
        ]
      }
      slo_metrics_diarias: {
        Row: {
          calculado_em: string
          created_at: string
          cron_jobs_falha: number
          cron_jobs_sucesso: number
          data: string
          disponibilidade: number | null
          edges_health: NonNullable<Json>
          error_rate: number | null
          id: string
          latencia_p50_ms: number | null
          latencia_p95_ms: number | null
          latencia_p99_ms: number | null
          servico: string
          taxa_erro_pct: number
          total_requests: number | null
          total_requisicoes: number
          uptime_pct: number
        }
        ComputedFields: never
        Insert: {
          calculado_em?: string
          created_at?: string
          cron_jobs_falha?: number
          cron_jobs_sucesso?: number
          data: string
          disponibilidade?: number | null
          edges_health?: NonNullable<Json>
          error_rate?: number | null
          id?: string
          latencia_p50_ms?: number | null
          latencia_p95_ms?: number | null
          latencia_p99_ms?: number | null
          servico: string
          taxa_erro_pct?: number
          total_requests?: number | null
          total_requisicoes?: number
          uptime_pct?: number
        }
        Update: {
          calculado_em?: string
          created_at?: string
          cron_jobs_falha?: number
          cron_jobs_sucesso?: number
          data?: string
          disponibilidade?: number | null
          edges_health?: NonNullable<Json>
          error_rate?: number | null
          id?: string
          latencia_p50_ms?: number | null
          latencia_p95_ms?: number | null
          latencia_p99_ms?: number | null
          servico?: string
          taxa_erro_pct?: number
          total_requests?: number | null
          total_requisicoes?: number
          uptime_pct?: number
        }
        Relationships: []
      }
      slow_query_alerts: {
        Row: {
          calls: number
          captured_at: string
          created_at: string
          id: string
          max_exec_ms: number
          mean_exec_ms: number
          query_normalized: string
          queryid: number
          rows_returned: number
          severity: string
          total_exec_ms: number
        }
        ComputedFields: never
        Insert: {
          calls?: number
          captured_at?: string
          created_at?: string
          id?: string
          max_exec_ms?: number
          mean_exec_ms?: number
          query_normalized: string
          queryid: number
          rows_returned?: number
          severity?: string
          total_exec_ms?: number
        }
        Update: {
          calls?: number
          captured_at?: string
          created_at?: string
          id?: string
          max_exec_ms?: number
          mean_exec_ms?: number
          query_normalized?: string
          queryid?: number
          rows_returned?: number
          severity?: string
          total_exec_ms?: number
        }
        Relationships: []
      }
      solicitacoes_aprovacao: {
        Row: {
          aprovado_em: string | null
          aprovado_por: string | null
          conta_pagar_id: string | null
          created_at: string
          entidade_id: string | null
          entidade_tipo: string | null
          id: string
          motivo_rejeicao: string | null
          observacoes: string | null
          solicitado_em: string | null
          solicitado_por: string | null
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          aprovado_em?: string | null
          aprovado_por?: string | null
          conta_pagar_id?: string | null
          created_at?: string
          entidade_id?: string | null
          entidade_tipo?: string | null
          id?: string
          motivo_rejeicao?: string | null
          observacoes?: string | null
          solicitado_em?: string | null
          solicitado_por?: string | null
          status?: string
          user_id?: string
        }
        Update: {
          aprovado_em?: string | null
          aprovado_por?: string | null
          conta_pagar_id?: string | null
          created_at?: string
          entidade_id?: string | null
          entidade_tipo?: string | null
          id?: string
          motivo_rejeicao?: string | null
          observacoes?: string | null
          solicitado_em?: string | null
          solicitado_por?: string | null
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "solicitacoes_aprovacao_conta_pagar_id_fkey"
            columns: ["conta_pagar_id"]
            isOneToOne: false
            referencedRelation: "contas_pagar"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "solicitacoes_aprovacao_conta_pagar_id_fkey"
            columns: ["conta_pagar_id"]
            isOneToOne: false
            referencedRelation: "vw_contas_pagar_painel"
            referencedColumns: ["id"]
          },
        ]
      }
      solicitacoes_lgpd: {
        Row: {
          atendida_em: string | null
          atendida_por: string | null
          created_at: string
          empresa_id: string | null
          id: string
          justificativa: string | null
          payload_resposta: Json | null
          status: string
          tipo: string
          updated_at: string
          url_dump: string | null
          user_email: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          atendida_em?: string | null
          atendida_por?: string | null
          created_at?: string
          empresa_id?: string | null
          id?: string
          justificativa?: string | null
          payload_resposta?: Json | null
          status?: string
          tipo: string
          updated_at?: string
          url_dump?: string | null
          user_email: string
          user_id: string
        }
        Update: {
          atendida_em?: string | null
          atendida_por?: string | null
          created_at?: string
          empresa_id?: string | null
          id?: string
          justificativa?: string | null
          payload_resposta?: Json | null
          status?: string
          tipo?: string
          updated_at?: string
          url_dump?: string | null
          user_email?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "solicitacoes_lgpd_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "solicitacoes_lgpd_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_fluxo_caixa"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "solicitacoes_lgpd_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_saldos_contas"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "solicitacoes_lgpd_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_tributario_dashboard"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "solicitacoes_lgpd_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      sped_contabil_arquivos: {
        Row: {
          ano_calendario: number
          arquivo_hash: string | null
          arquivo_nome: string | null
          arquivo_path: string | null
          competencia: string
          created_at: string
          empresa_id: string | null
          gerado_em: string | null
          gerado_por: string | null
          hash_sha256: string | null
          id: string
          periodo_fim: string | null
          periodo_inicio: string | null
          protocolo: string | null
          recibo_transmissao: string | null
          status: string
          storage_path: string
          tipo: string
          total_lancamentos: number
          total_linhas: number
          transmitido_em: string | null
          updated_at: string
          validacoes: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          ano_calendario: number
          arquivo_hash?: string | null
          arquivo_nome?: string | null
          arquivo_path?: string | null
          competencia: string
          created_at?: string
          empresa_id?: string | null
          gerado_em?: string | null
          gerado_por?: string | null
          hash_sha256?: string | null
          id?: string
          periodo_fim?: string | null
          periodo_inicio?: string | null
          protocolo?: string | null
          recibo_transmissao?: string | null
          status?: string
          storage_path: string
          tipo: string
          total_lancamentos?: number
          total_linhas?: number
          transmitido_em?: string | null
          updated_at?: string
          validacoes?: NonNullable<Json>
        }
        Update: {
          ano_calendario?: number
          arquivo_hash?: string | null
          arquivo_nome?: string | null
          arquivo_path?: string | null
          competencia?: string
          created_at?: string
          empresa_id?: string | null
          gerado_em?: string | null
          gerado_por?: string | null
          hash_sha256?: string | null
          id?: string
          periodo_fim?: string | null
          periodo_inicio?: string | null
          protocolo?: string | null
          recibo_transmissao?: string | null
          status?: string
          storage_path?: string
          tipo?: string
          total_lancamentos?: number
          total_linhas?: number
          transmitido_em?: string | null
          updated_at?: string
          validacoes?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "sped_contabil_arquivos_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sped_contabil_arquivos_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_fluxo_caixa"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "sped_contabil_arquivos_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_saldos_contas"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "sped_contabil_arquivos_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_tributario_dashboard"
            referencedColumns: ["empresa_id"]
          },
        ]
      }
      split_payment_transacoes: {
        Row: {
          cbs_retido: number
          conta_cbs: string | null
          conta_fornecedor: string | null
          conta_ibs: string | null
          conta_is: string | null
          created_at: string
          data_processamento: string | null
          documento_chave: string | null
          documento_numero: string | null
          documento_tipo: string | null
          empresa_id: string
          erro_mensagem: string | null
          ibs_retido: number
          id: string
          is_retido: number
          operacao_id: string | null
          protocolo: string | null
          status: string
          total_retido: number
          updated_at: string
          valor_liquido: number
          valor_operacao: number
        }
        ComputedFields: never
        Insert: {
          cbs_retido?: number
          conta_cbs?: string | null
          conta_fornecedor?: string | null
          conta_ibs?: string | null
          conta_is?: string | null
          created_at?: string
          data_processamento?: string | null
          documento_chave?: string | null
          documento_numero?: string | null
          documento_tipo?: string | null
          empresa_id: string
          erro_mensagem?: string | null
          ibs_retido?: number
          id?: string
          is_retido?: number
          operacao_id?: string | null
          protocolo?: string | null
          status?: string
          total_retido?: number
          updated_at?: string
          valor_liquido?: number
          valor_operacao?: number
        }
        Update: {
          cbs_retido?: number
          conta_cbs?: string | null
          conta_fornecedor?: string | null
          conta_ibs?: string | null
          conta_is?: string | null
          created_at?: string
          data_processamento?: string | null
          documento_chave?: string | null
          documento_numero?: string | null
          documento_tipo?: string | null
          empresa_id?: string
          erro_mensagem?: string | null
          ibs_retido?: number
          id?: string
          is_retido?: number
          operacao_id?: string | null
          protocolo?: string | null
          status?: string
          total_retido?: number
          updated_at?: string
          valor_liquido?: number
          valor_operacao?: number
        }
        Relationships: [
          {
            foreignKeyName: "split_payment_transacoes_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "split_payment_transacoes_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_fluxo_caixa"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "split_payment_transacoes_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_saldos_contas"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "split_payment_transacoes_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_tributario_dashboard"
            referencedColumns: ["empresa_id"]
          },
        ]
      }
      sso_login_attempts: {
        Row: {
          app_redirect: string | null
          code_verifier_hash: string | null
          context: Json | null
          created_at: string | null
          duration_ms: number | null
          email: string | null
          empresa_id: string | null
          error_code: string | null
          error_message: string | null
          event_type: string
          expires_at: string | null
          id: string
          provider_id: string | null
          state: string | null
          success: boolean | null
        }
        ComputedFields: never
        Insert: {
          app_redirect?: string | null
          code_verifier_hash?: string | null
          context?: Json | null
          created_at?: string | null
          duration_ms?: number | null
          email?: string | null
          empresa_id?: string | null
          error_code?: string | null
          error_message?: string | null
          event_type: string
          expires_at?: string | null
          id?: string
          provider_id?: string | null
          state?: string | null
          success?: boolean | null
        }
        Update: {
          app_redirect?: string | null
          code_verifier_hash?: string | null
          context?: Json | null
          created_at?: string | null
          duration_ms?: number | null
          email?: string | null
          empresa_id?: string | null
          error_code?: string | null
          error_message?: string | null
          event_type?: string
          expires_at?: string | null
          id?: string
          provider_id?: string | null
          state?: string | null
          success?: boolean | null
        }
        Relationships: [
          {
            foreignKeyName: "sso_login_attempts_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sso_login_attempts_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_fluxo_caixa"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "sso_login_attempts_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_saldos_contas"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "sso_login_attempts_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_tributario_dashboard"
            referencedColumns: ["empresa_id"]
          },
        ]
      }
      sso_providers: {
        Row: {
          allowed_domains: string[]
          ativo: boolean | null
          authorization_endpoint: string | null
          auto_provision_users: boolean
          claim_mapping: NonNullable<Json>
          client_id: string | null
          client_secret_ref: string | null
          configuracoes: Json | null
          created_at: string | null
          created_by: string | null
          default_role: Database["public"]["Enums"]["app_role"]
          discovery_url: string | null
          empresa_id: string | null
          entity_id_idp: string | null
          force_sso_for_domains: boolean
          id: string
          jwks_uri: string | null
          metadata_xml: string | null
          name_id_format: string
          nome: string
          ordem: number
          preset: string | null
          scopes: string[]
          signature_algorithm: string
          slo_url: string | null
          sso_url: string | null
          tipo: string
          token_endpoint: string | null
          ultimo_teste_em: string | null
          ultimo_teste_mensagem: string | null
          ultimo_teste_sucesso: boolean | null
          updated_at: string
          userinfo_endpoint: string | null
          x509_cert: string | null
        }
        ComputedFields: never
        Insert: {
          allowed_domains?: string[]
          ativo?: boolean | null
          authorization_endpoint?: string | null
          auto_provision_users?: boolean
          claim_mapping?: NonNullable<Json>
          client_id?: string | null
          client_secret_ref?: string | null
          configuracoes?: Json | null
          created_at?: string | null
          created_by?: string | null
          default_role?: Database["public"]["Enums"]["app_role"]
          discovery_url?: string | null
          empresa_id?: string | null
          entity_id_idp?: string | null
          force_sso_for_domains?: boolean
          id?: string
          jwks_uri?: string | null
          metadata_xml?: string | null
          name_id_format?: string
          nome: string
          ordem?: number
          preset?: string | null
          scopes?: string[]
          signature_algorithm?: string
          slo_url?: string | null
          sso_url?: string | null
          tipo: string
          token_endpoint?: string | null
          ultimo_teste_em?: string | null
          ultimo_teste_mensagem?: string | null
          ultimo_teste_sucesso?: boolean | null
          updated_at?: string
          userinfo_endpoint?: string | null
          x509_cert?: string | null
        }
        Update: {
          allowed_domains?: string[]
          ativo?: boolean | null
          authorization_endpoint?: string | null
          auto_provision_users?: boolean
          claim_mapping?: NonNullable<Json>
          client_id?: string | null
          client_secret_ref?: string | null
          configuracoes?: Json | null
          created_at?: string | null
          created_by?: string | null
          default_role?: Database["public"]["Enums"]["app_role"]
          discovery_url?: string | null
          empresa_id?: string | null
          entity_id_idp?: string | null
          force_sso_for_domains?: boolean
          id?: string
          jwks_uri?: string | null
          metadata_xml?: string | null
          name_id_format?: string
          nome?: string
          ordem?: number
          preset?: string | null
          scopes?: string[]
          signature_algorithm?: string
          slo_url?: string | null
          sso_url?: string | null
          tipo?: string
          token_endpoint?: string | null
          ultimo_teste_em?: string | null
          ultimo_teste_mensagem?: string | null
          ultimo_teste_sucesso?: boolean | null
          updated_at?: string
          userinfo_endpoint?: string | null
          x509_cert?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "sso_providers_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sso_providers_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_fluxo_caixa"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "sso_providers_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_saldos_contas"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "sso_providers_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_tributario_dashboard"
            referencedColumns: ["empresa_id"]
          },
        ]
      }
      sso_role_mappings: {
        Row: {
          app_role: string
          created_at: string
          empresa_id: string | null
          id: string
          idp_group: string
          ordem: number
          provider_id: string
          provider_role: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          app_role: string
          created_at?: string
          empresa_id?: string | null
          id?: string
          idp_group: string
          ordem?: number
          provider_id: string
          provider_role: string
          updated_at?: string
        }
        Update: {
          app_role?: string
          created_at?: string
          empresa_id?: string | null
          id?: string
          idp_group?: string
          ordem?: number
          provider_id?: string
          provider_role?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "sso_role_mappings_provider_id_fkey"
            columns: ["provider_id"]
            isOneToOne: false
            referencedRelation: "sso_providers"
            referencedColumns: ["id"]
          },
        ]
      }
      sso_sandbox_runs: {
        Row: {
          batch_id: string | null
          config_snapshot: Json | null
          created_at: string
          created_by: string | null
          created_by_email: string | null
          email_masked: string | null
          has_errors: boolean
          id: string
          input: NonNullable<Json>
          matched_group: string | null
          outcome: string
          provider_id: string | null
          provider_nome: string | null
          resolved_role: string | null
          result: NonNullable<Json>
          status: string
          test_result: Json | null
          use_provider_config: boolean
        }
        ComputedFields: never
        Insert: {
          batch_id?: string | null
          config_snapshot?: Json | null
          created_at?: string
          created_by?: string | null
          created_by_email?: string | null
          email_masked?: string | null
          has_errors?: boolean
          id?: string
          input?: NonNullable<Json>
          matched_group?: string | null
          outcome: string
          provider_id?: string | null
          provider_nome?: string | null
          resolved_role?: string | null
          result?: NonNullable<Json>
          status?: string
          test_result?: Json | null
          use_provider_config?: boolean
        }
        Update: {
          batch_id?: string | null
          config_snapshot?: Json | null
          created_at?: string
          created_by?: string | null
          created_by_email?: string | null
          email_masked?: string | null
          has_errors?: boolean
          id?: string
          input?: NonNullable<Json>
          matched_group?: string | null
          outcome?: string
          provider_id?: string | null
          provider_nome?: string | null
          resolved_role?: string | null
          result?: NonNullable<Json>
          status?: string
          test_result?: Json | null
          use_provider_config?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "sso_sandbox_runs_provider_id_fkey"
            columns: ["provider_id"]
            isOneToOne: false
            referencedRelation: "sso_providers"
            referencedColumns: ["id"]
          },
        ]
      }
      sso_user_groups: {
        Row: {
          created_at: string
          group_name: string
          groups: string[]
          id: string
          last_synced_at: string
          matched_group: string | null
          matched_role: Database["public"]["Enums"]["app_role"] | null
          provider_id: string
          synced_at: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          group_name: string
          groups?: string[]
          id?: string
          last_synced_at?: string
          matched_group?: string | null
          matched_role?: Database["public"]["Enums"]["app_role"] | null
          provider_id: string
          synced_at?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          group_name?: string
          groups?: string[]
          id?: string
          last_synced_at?: string
          matched_group?: string | null
          matched_role?: Database["public"]["Enums"]["app_role"] | null
          provider_id?: string
          synced_at?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "sso_user_groups_provider_id_fkey"
            columns: ["provider_id"]
            isOneToOne: false
            referencedRelation: "sso_providers"
            referencedColumns: ["id"]
          },
        ]
      }
      sync_fontes: {
        Row: {
          ativo: boolean
          created_at: string
          descricao: string
          fonte: string
          intervalo_minutos: number
          tabela_origem: string
          total_linhas: number
          ultima_carga: string | null
          ultima_ok: string | null
          ultimo_erro: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          created_at?: string
          descricao: string
          fonte: string
          intervalo_minutos?: number
          tabela_origem: string
          total_linhas?: number
          ultima_carga?: string | null
          ultima_ok?: string | null
          ultimo_erro?: string | null
          updated_at?: string
        }
        Update: {
          ativo?: boolean
          created_at?: string
          descricao?: string
          fonte?: string
          intervalo_minutos?: number
          tabela_origem?: string
          total_linhas?: number
          ultima_carga?: string | null
          ultima_ok?: string | null
          ultimo_erro?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      tarefa_anexos: {
        Row: {
          caminho: string
          criado_em: string
          enviado_por_id: string
          hash_sha256: string | null
          id: string
          nome: string | null
          tamanho_bytes: number | null
          tarefa_id: string
          tipo: string | null
        }
        ComputedFields: never
        Insert: {
          caminho: string
          criado_em?: string
          enviado_por_id: string
          hash_sha256?: string | null
          id?: string
          nome?: string | null
          tamanho_bytes?: number | null
          tarefa_id: string
          tipo?: string | null
        }
        Update: {
          caminho?: string
          criado_em?: string
          enviado_por_id?: string
          hash_sha256?: string | null
          id?: string
          nome?: string | null
          tamanho_bytes?: number | null
          tarefa_id?: string
          tipo?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "tarefa_anexos_tarefa_id_fkey"
            columns: ["tarefa_id"]
            isOneToOne: false
            referencedRelation: "tarefas"
            referencedColumns: ["id"]
          },
        ]
      }
      tarefa_carteira: {
        Row: {
          atualizado_em: string
          origem_evento_id: string | null
          singu_empresa_id: string
          transferida_em: string
          vendedor_colaborador_id: string | null
        }
        ComputedFields: never
        Insert: {
          atualizado_em?: string
          origem_evento_id?: string | null
          singu_empresa_id: string
          transferida_em: string
          vendedor_colaborador_id?: string | null
        }
        Update: {
          atualizado_em?: string
          origem_evento_id?: string | null
          singu_empresa_id?: string
          transferida_em?: string
          vendedor_colaborador_id?: string | null
        }
        Relationships: []
      }
      tarefa_checklist: {
        Row: {
          feito: boolean
          feito_em: string | null
          feito_por_id: string | null
          id: string
          item: string
          obrigatorio: boolean
          posicao: number
          tarefa_id: string
        }
        ComputedFields: never
        Insert: {
          feito?: boolean
          feito_em?: string | null
          feito_por_id?: string | null
          id?: string
          item: string
          obrigatorio?: boolean
          posicao?: number
          tarefa_id: string
        }
        Update: {
          feito?: boolean
          feito_em?: string | null
          feito_por_id?: string | null
          id?: string
          item?: string
          obrigatorio?: boolean
          posicao?: number
          tarefa_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "tarefa_checklist_tarefa_id_fkey"
            columns: ["tarefa_id"]
            isOneToOne: false
            referencedRelation: "tarefas"
            referencedColumns: ["id"]
          },
        ]
      }
      tarefa_colunas: {
        Row: {
          ativo: boolean
          id: string
          limite_cartoes: number | null
          nome: string
          posicao: number
          quadro_id: string
          status: string
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          id?: string
          limite_cartoes?: number | null
          nome: string
          posicao?: number
          quadro_id: string
          status: string
        }
        Update: {
          ativo?: boolean
          id?: string
          limite_cartoes?: number | null
          nome?: string
          posicao?: number
          quadro_id?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "tarefa_colunas_quadro_id_fkey"
            columns: ["quadro_id"]
            isOneToOne: false
            referencedRelation: "tarefa_quadros"
            referencedColumns: ["id"]
          },
        ]
      }
      tarefa_comentarios: {
        Row: {
          autor_id: string | null
          autor_tipo: string
          criado_em: string
          id: string
          mencoes: string[]
          robo_id: string | null
          tarefa_id: string
          texto: string
        }
        ComputedFields: never
        Insert: {
          autor_id?: string | null
          autor_tipo?: string
          criado_em?: string
          id?: string
          mencoes?: string[]
          robo_id?: string | null
          tarefa_id: string
          texto: string
        }
        Update: {
          autor_id?: string | null
          autor_tipo?: string
          criado_em?: string
          id?: string
          mencoes?: string[]
          robo_id?: string | null
          tarefa_id?: string
          texto?: string
        }
        Relationships: [
          {
            foreignKeyName: "tarefa_comentarios_tarefa_id_fkey"
            columns: ["tarefa_id"]
            isOneToOne: false
            referencedRelation: "tarefas"
            referencedColumns: ["id"]
          },
        ]
      }
      tarefa_config: {
        Row: {
          atualizado_em: string
          chave: string
          descricao: string | null
          valor: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          atualizado_em?: string
          chave: string
          descricao?: string | null
          valor: NonNullable<Json>
        }
        Update: {
          atualizado_em?: string
          chave?: string
          descricao?: string | null
          valor?: NonNullable<Json>
        }
        Relationships: []
      }
      tarefa_eventos: {
        Row: {
          autor_id: string | null
          criado_em: string
          dados: NonNullable<Json>
          seq: number
          tarefa_id: string
          tipo: string
          versao: number
        }
        ComputedFields: never
        Insert: {
          autor_id?: string | null
          criado_em?: string
          dados?: NonNullable<Json>
          seq?: never
          tarefa_id: string
          tipo: string
          versao: number
        }
        Update: {
          autor_id?: string | null
          criado_em?: string
          dados?: NonNullable<Json>
          seq?: never
          tarefa_id?: string
          tipo?: string
          versao?: number
        }
        Relationships: [
          {
            foreignKeyName: "tarefa_eventos_tarefa_id_fkey"
            columns: ["tarefa_id"]
            isOneToOne: false
            referencedRelation: "tarefas"
            referencedColumns: ["id"]
          },
        ]
      }
      tarefa_feriados: {
        Row: {
          atualizado_em: string
          cidade: string | null
          data: string
          dp_feriado_id: string | null
          id: string
          nome: string | null
          origem: string | null
          removido_em: string | null
          uf: string | null
        }
        ComputedFields: never
        Insert: {
          atualizado_em?: string
          cidade?: string | null
          data: string
          dp_feriado_id?: string | null
          id?: string
          nome?: string | null
          origem?: string | null
          removido_em?: string | null
          uf?: string | null
        }
        Update: {
          atualizado_em?: string
          cidade?: string | null
          data?: string
          dp_feriado_id?: string | null
          id?: string
          nome?: string | null
          origem?: string | null
          removido_em?: string | null
          uf?: string | null
        }
        Relationships: []
      }
      tarefa_ferias: {
        Row: {
          atualizado_em: string
          colaborador_id: string
          dp_ferias_id: string
          fim: string
          inicio: string
          ocorrido_em: string
          situacao: string
        }
        ComputedFields: never
        Insert: {
          atualizado_em?: string
          colaborador_id: string
          dp_ferias_id: string
          fim: string
          inicio: string
          ocorrido_em: string
          situacao: string
        }
        Update: {
          atualizado_em?: string
          colaborador_id?: string
          dp_ferias_id?: string
          fim?: string
          inicio?: string
          ocorrido_em?: string
          situacao?: string
        }
        Relationships: []
      }
      tarefa_inbox: {
        Row: {
          dados: NonNullable<Json>
          evento_id: string
          origem: string | null
          processado_em: string | null
          recebido_em: string
          resultado: Json | null
          tipo: string
        }
        ComputedFields: never
        Insert: {
          dados?: NonNullable<Json>
          evento_id: string
          origem?: string | null
          processado_em?: string | null
          recebido_em?: string
          resultado?: Json | null
          tipo: string
        }
        Update: {
          dados?: NonNullable<Json>
          evento_id?: string
          origem?: string | null
          processado_em?: string | null
          recebido_em?: string
          resultado?: Json | null
          tipo?: string
        }
        Relationships: []
      }
      tarefa_modelos_aviso: {
        Row: {
          aprovado_em: string | null
          aprovado_por_id: string | null
          ativo: boolean
          canal: string
          criado_em: string
          id: string
          nome: string
          sistema: string
          texto: string
        }
        ComputedFields: never
        Insert: {
          aprovado_em?: string | null
          aprovado_por_id?: string | null
          ativo?: boolean
          canal?: string
          criado_em?: string
          id?: string
          nome: string
          sistema: string
          texto: string
        }
        Update: {
          aprovado_em?: string | null
          aprovado_por_id?: string | null
          ativo?: boolean
          canal?: string
          criado_em?: string
          id?: string
          nome?: string
          sistema?: string
          texto?: string
        }
        Relationships: []
      }
      tarefa_motivos_cancelamento: {
        Row: {
          ativo: boolean
          criado_em: string
          id: string
          motivo: string
          posicao: number
          quadro_id: string | null
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          criado_em?: string
          id?: string
          motivo: string
          posicao?: number
          quadro_id?: string | null
        }
        Update: {
          ativo?: boolean
          criado_em?: string
          id?: string
          motivo?: string
          posicao?: number
          quadro_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "tarefa_motivos_cancelamento_quadro_id_fkey"
            columns: ["quadro_id"]
            isOneToOne: false
            referencedRelation: "tarefa_quadros"
            referencedColumns: ["id"]
          },
        ]
      }
      tarefa_papeis_vagos: {
        Row: {
          aberta_em: string
          escopo: string
          fechada_em: string | null
          papel: string
          sistema: string | null
          tarefa_id: string
        }
        ComputedFields: never
        Insert: {
          aberta_em?: string
          escopo: string
          fechada_em?: string | null
          papel: string
          sistema?: string | null
          tarefa_id: string
        }
        Update: {
          aberta_em?: string
          escopo?: string
          fechada_em?: string | null
          papel?: string
          sistema?: string | null
          tarefa_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "tarefa_papeis_vagos_tarefa_id_fkey"
            columns: ["tarefa_id"]
            isOneToOne: true
            referencedRelation: "tarefas"
            referencedColumns: ["id"]
          },
        ]
      }
      tarefa_quadros: {
        Row: {
          ativo: boolean
          cargo_id: string | null
          criado_em: string
          departamento_id: string | null
          distribuicao: string
          exigir_resultado: string
          id: string
          limite_por_pessoa: number | null
          nome: string
          posicao: number
          sistema: string
          slug: string | null
          time_id: string
          tipo: string
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          cargo_id?: string | null
          criado_em?: string
          departamento_id?: string | null
          distribuicao?: string
          exigir_resultado?: string
          id?: string
          limite_por_pessoa?: number | null
          nome: string
          posicao?: number
          sistema: string
          slug?: string | null
          time_id: string
          tipo?: string
        }
        Update: {
          ativo?: boolean
          cargo_id?: string | null
          criado_em?: string
          departamento_id?: string | null
          distribuicao?: string
          exigir_resultado?: string
          id?: string
          limite_por_pessoa?: number | null
          nome?: string
          posicao?: number
          sistema?: string
          slug?: string | null
          time_id?: string
          tipo?: string
        }
        Relationships: []
      }
      tarefa_robo_execucoes: {
        Row: {
          chave_unica: string
          criado_em: string
          dados: NonNullable<Json>
          gatilho: string
          id: string
          profundidade: number
          proxima_em: string
          robo_id: string
          robo_versao: number
          status: string
          tarefa_alerta_id: string | null
          tarefa_id: string
          tentativas: number
          terminada_em: string | null
          ultimo_erro: string | null
        }
        ComputedFields: never
        Insert: {
          chave_unica: string
          criado_em?: string
          dados?: NonNullable<Json>
          gatilho: string
          id?: string
          profundidade?: number
          proxima_em?: string
          robo_id: string
          robo_versao: number
          status?: string
          tarefa_alerta_id?: string | null
          tarefa_id: string
          tentativas?: number
          terminada_em?: string | null
          ultimo_erro?: string | null
        }
        Update: {
          chave_unica?: string
          criado_em?: string
          dados?: NonNullable<Json>
          gatilho?: string
          id?: string
          profundidade?: number
          proxima_em?: string
          robo_id?: string
          robo_versao?: number
          status?: string
          tarefa_alerta_id?: string | null
          tarefa_id?: string
          tentativas?: number
          terminada_em?: string | null
          ultimo_erro?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "tarefa_robo_execucoes_robo_id_fkey"
            columns: ["robo_id"]
            isOneToOne: false
            referencedRelation: "tarefa_robos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tarefa_robo_execucoes_tarefa_alerta_id_fkey"
            columns: ["tarefa_alerta_id"]
            isOneToOne: false
            referencedRelation: "tarefas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tarefa_robo_execucoes_tarefa_id_fkey"
            columns: ["tarefa_id"]
            isOneToOne: false
            referencedRelation: "tarefas"
            referencedColumns: ["id"]
          },
        ]
      }
      tarefa_robo_passos: {
        Row: {
          acao: string | null
          criado_em: string
          detalhe: NonNullable<Json>
          erro: string | null
          execucao_id: string
          id: number
          ordem: number
          status: string
          tentativa: number
        }
        ComputedFields: never
        Insert: {
          acao?: string | null
          criado_em?: string
          detalhe?: NonNullable<Json>
          erro?: string | null
          execucao_id: string
          id?: never
          ordem: number
          status: string
          tentativa: number
        }
        Update: {
          acao?: string | null
          criado_em?: string
          detalhe?: NonNullable<Json>
          erro?: string | null
          execucao_id?: string
          id?: never
          ordem?: number
          status?: string
          tentativa?: number
        }
        Relationships: [
          {
            foreignKeyName: "tarefa_robo_passos_execucao_id_fkey"
            columns: ["execucao_id"]
            isOneToOne: false
            referencedRelation: "tarefa_robo_execucoes"
            referencedColumns: ["id"]
          },
        ]
      }
      tarefa_robo_versoes: {
        Row: {
          dados: NonNullable<Json>
          gravado_em: string
          robo_id: string
          versao: number
        }
        ComputedFields: never
        Insert: {
          dados: NonNullable<Json>
          gravado_em?: string
          robo_id: string
          versao: number
        }
        Update: {
          dados?: NonNullable<Json>
          gravado_em?: string
          robo_id?: string
          versao?: number
        }
        Relationships: [
          {
            foreignKeyName: "tarefa_robo_versoes_robo_id_fkey"
            columns: ["robo_id"]
            isOneToOne: false
            referencedRelation: "tarefa_robos"
            referencedColumns: ["id"]
          },
        ]
      }
      tarefa_robos: {
        Row: {
          acoes: NonNullable<Json>
          ativo: boolean
          atualizado_em: string
          campo: string | null
          chave_negocio: string | null
          coluna_id: string | null
          condicao: NonNullable<Json>
          criado_em: string
          evento: string | null
          gatilho: string
          id: string
          nome: string
          quadro_id: string | null
          regra_id: string | null
          sistema: string
          versao: number
        }
        ComputedFields: never
        Insert: {
          acoes: NonNullable<Json>
          ativo?: boolean
          atualizado_em?: string
          campo?: string | null
          chave_negocio?: string | null
          coluna_id?: string | null
          condicao?: NonNullable<Json>
          criado_em?: string
          evento?: string | null
          gatilho: string
          id?: string
          nome: string
          quadro_id?: string | null
          regra_id?: string | null
          sistema: string
          versao?: number
        }
        Update: {
          acoes?: NonNullable<Json>
          ativo?: boolean
          atualizado_em?: string
          campo?: string | null
          chave_negocio?: string | null
          coluna_id?: string | null
          condicao?: NonNullable<Json>
          criado_em?: string
          evento?: string | null
          gatilho?: string
          id?: string
          nome?: string
          quadro_id?: string | null
          regra_id?: string | null
          sistema?: string
          versao?: number
        }
        Relationships: [
          {
            foreignKeyName: "tarefa_robos_coluna_id_fkey"
            columns: ["coluna_id"]
            isOneToOne: false
            referencedRelation: "tarefa_colunas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tarefa_robos_quadro_id_fkey"
            columns: ["quadro_id"]
            isOneToOne: false
            referencedRelation: "tarefa_quadros"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tarefa_robos_regra_id_fkey"
            columns: ["regra_id"]
            isOneToOne: false
            referencedRelation: "regras_tarefa"
            referencedColumns: ["id"]
          },
        ]
      }
      tarefa_rodizio_posicao: {
        Row: {
          atualizado_em: string
          chave: string
          ultimo_colaborador_id: string | null
        }
        ComputedFields: never
        Insert: {
          atualizado_em?: string
          chave: string
          ultimo_colaborador_id?: string | null
        }
        Update: {
          atualizado_em?: string
          chave?: string
          ultimo_colaborador_id?: string | null
        }
        Relationships: []
      }
      tarefa_times_dp: {
        Row: {
          atualizado_em: string
          dp_departamento: string
          time_id: string
        }
        ComputedFields: never
        Insert: {
          atualizado_em?: string
          dp_departamento: string
          time_id: string
        }
        Update: {
          atualizado_em?: string
          dp_departamento?: string
          time_id?: string
        }
        Relationships: []
      }
      tarefas: {
        Row: {
          avisado_em: string | null
          campos_travados: string[]
          chave_idempotencia: string | null
          coluna_id: string | null
          coluna_retida_id: string | null
          compra_id: string | null
          concluida_em: string | null
          conclusao: string
          created_at: string
          criado_por_id: string | null
          cronometro_iniciado_em: string | null
          descricao: string | null
          estimativa_minutos: number | null
          etiquetas: string[]
          evento_conclusao: string | null
          fim_previsto: string | null
          id: string
          iniciada_em: string | null
          inicio_previsto: string | null
          item_id: string | null
          lembrar_em: string | null
          motivo_cancelamento: string | null
          motivo_espera: string | null
          origem_evento: string | null
          origem_evento_id: string | null
          os_id: string | null
          pedido_id: string | null
          posicao: number
          prazo: string | null
          prioridade: string
          quadro_id: string | null
          recurso_id: string | null
          ref_id: string | null
          ref_tipo: string | null
          regra_id: string | null
          responsavel_id: string | null
          responsavel_origem: string | null
          resultado: string | null
          sistema: string
          sla_horas_uteis: number | null
          status: string
          status_mudou_em: string
          tarefa_mae_id: string | null
          tarefa_mae_sistema: string | null
          tempo_gasto_minutos: number
          time_id: string | null
          tipo: string
          titulo: string
          updated_at: string
          versao: number
        }
        ComputedFields: never
        Insert: {
          avisado_em?: string | null
          campos_travados?: string[]
          chave_idempotencia?: string | null
          coluna_id?: string | null
          coluna_retida_id?: string | null
          compra_id?: string | null
          concluida_em?: string | null
          conclusao?: string
          created_at?: string
          criado_por_id?: string | null
          cronometro_iniciado_em?: string | null
          descricao?: string | null
          estimativa_minutos?: number | null
          etiquetas?: string[]
          evento_conclusao?: string | null
          fim_previsto?: string | null
          id?: string
          iniciada_em?: string | null
          inicio_previsto?: string | null
          item_id?: string | null
          lembrar_em?: string | null
          motivo_cancelamento?: string | null
          motivo_espera?: string | null
          origem_evento?: string | null
          origem_evento_id?: string | null
          os_id?: string | null
          pedido_id?: string | null
          posicao?: number
          prazo?: string | null
          prioridade?: string
          quadro_id?: string | null
          recurso_id?: string | null
          ref_id?: string | null
          ref_tipo?: string | null
          regra_id?: string | null
          responsavel_id?: string | null
          responsavel_origem?: string | null
          resultado?: string | null
          sistema: string
          sla_horas_uteis?: number | null
          status?: string
          status_mudou_em?: string
          tarefa_mae_id?: string | null
          tarefa_mae_sistema?: string | null
          tempo_gasto_minutos?: number
          time_id?: string | null
          tipo?: string
          titulo: string
          updated_at?: string
          versao?: number
        }
        Update: {
          avisado_em?: string | null
          campos_travados?: string[]
          chave_idempotencia?: string | null
          coluna_id?: string | null
          coluna_retida_id?: string | null
          compra_id?: string | null
          concluida_em?: string | null
          conclusao?: string
          created_at?: string
          criado_por_id?: string | null
          cronometro_iniciado_em?: string | null
          descricao?: string | null
          estimativa_minutos?: number | null
          etiquetas?: string[]
          evento_conclusao?: string | null
          fim_previsto?: string | null
          id?: string
          iniciada_em?: string | null
          inicio_previsto?: string | null
          item_id?: string | null
          lembrar_em?: string | null
          motivo_cancelamento?: string | null
          motivo_espera?: string | null
          origem_evento?: string | null
          origem_evento_id?: string | null
          os_id?: string | null
          pedido_id?: string | null
          posicao?: number
          prazo?: string | null
          prioridade?: string
          quadro_id?: string | null
          recurso_id?: string | null
          ref_id?: string | null
          ref_tipo?: string | null
          regra_id?: string | null
          responsavel_id?: string | null
          responsavel_origem?: string | null
          resultado?: string | null
          sistema?: string
          sla_horas_uteis?: number | null
          status?: string
          status_mudou_em?: string
          tarefa_mae_id?: string | null
          tarefa_mae_sistema?: string | null
          tempo_gasto_minutos?: number
          time_id?: string | null
          tipo?: string
          titulo?: string
          updated_at?: string
          versao?: number
        }
        Relationships: [
          {
            foreignKeyName: "tarefas_coluna_id_fkey"
            columns: ["coluna_id"]
            isOneToOne: false
            referencedRelation: "tarefa_colunas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tarefas_coluna_retida_id_fkey"
            columns: ["coluna_retida_id"]
            isOneToOne: false
            referencedRelation: "tarefa_colunas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tarefas_quadro_id_fkey"
            columns: ["quadro_id"]
            isOneToOne: false
            referencedRelation: "tarefa_quadros"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tarefas_regra_id_fkey"
            columns: ["regra_id"]
            isOneToOne: false
            referencedRelation: "regras_tarefa"
            referencedColumns: ["id"]
          },
        ]
      }
      tax_audit_trail: {
        Row: {
          action: string
          ano: number | null
          created_at: string
          empresa_id: string | null
          id: string
          is_ai_justified: boolean
          mes: number | null
          parameters: Json | null
          prompt: string | null
          response: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          ano?: number | null
          created_at?: string
          empresa_id?: string | null
          id?: string
          is_ai_justified?: boolean
          mes?: number | null
          parameters?: Json | null
          prompt?: string | null
          response?: string | null
          user_id?: string | null
        }
        Update: {
          action?: string
          ano?: number | null
          created_at?: string
          empresa_id?: string | null
          id?: string
          is_ai_justified?: boolean
          mes?: number | null
          parameters?: Json | null
          prompt?: string | null
          response?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "tax_audit_trail_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tax_audit_trail_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_fluxo_caixa"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "tax_audit_trail_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_saldos_contas"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "tax_audit_trail_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_tributario_dashboard"
            referencedColumns: ["empresa_id"]
          },
        ]
      }
      templates_cobranca: {
        Row: {
          assunto: string | null
          ativo: boolean
          canal: string
          corpo: string
          created_at: string | null
          descricao: string | null
          empresa_id: string | null
          etapa: string | null
          id: string
          nome: string
          padrao: boolean | null
          provider: string | null
          tom: string | null
          updated_at: string | null
          variaveis_disponiveis: string[] | null
        }
        ComputedFields: never
        Insert: {
          assunto?: string | null
          ativo?: boolean
          canal: string
          corpo: string
          created_at?: string | null
          descricao?: string | null
          empresa_id?: string | null
          etapa?: string | null
          id?: string
          nome: string
          padrao?: boolean | null
          provider?: string | null
          tom?: string | null
          updated_at?: string | null
          variaveis_disponiveis?: string[] | null
        }
        Update: {
          assunto?: string | null
          ativo?: boolean
          canal?: string
          corpo?: string
          created_at?: string | null
          descricao?: string | null
          empresa_id?: string | null
          etapa?: string | null
          id?: string
          nome?: string
          padrao?: boolean | null
          provider?: string | null
          tom?: string | null
          updated_at?: string | null
          variaveis_disponiveis?: string[] | null
        }
        Relationships: []
      }
      transacoes_bancarias: {
        Row: {
          categoria_id: string | null
          compensacao_aceita_em: string | null
          compensacao_aceita_por: string | null
          compensacao_classificacao: string | null
          compensacao_evidencia_url: string | null
          compensacao_motivo: string | null
          compensacao_regra: string | null
          compensacao_valor: number | null
          conciliacao_parcial: boolean | null
          conciliada: boolean | null
          confirmado_por: string | null
          conta_bancaria_id: string | null
          created_at: string | null
          data: string
          data_confirmacao: string | null
          deleted_at: string | null
          descricao: string
          id: string
          regra_id: string | null
          saldo: number | null
          status: string
          tipo: string
          valor: number
          valor_conciliado: number | null
        }
        ComputedFields: never
        Insert: {
          categoria_id?: string | null
          compensacao_aceita_em?: string | null
          compensacao_aceita_por?: string | null
          compensacao_classificacao?: string | null
          compensacao_evidencia_url?: string | null
          compensacao_motivo?: string | null
          compensacao_regra?: string | null
          compensacao_valor?: number | null
          conciliacao_parcial?: boolean | null
          conciliada?: boolean | null
          confirmado_por?: string | null
          conta_bancaria_id?: string | null
          created_at?: string | null
          data: string
          data_confirmacao?: string | null
          deleted_at?: string | null
          descricao: string
          id?: string
          regra_id?: string | null
          saldo?: number | null
          status?: string
          tipo: string
          valor: number
          valor_conciliado?: number | null
        }
        Update: {
          categoria_id?: string | null
          compensacao_aceita_em?: string | null
          compensacao_aceita_por?: string | null
          compensacao_classificacao?: string | null
          compensacao_evidencia_url?: string | null
          compensacao_motivo?: string | null
          compensacao_regra?: string | null
          compensacao_valor?: number | null
          conciliacao_parcial?: boolean | null
          conciliada?: boolean | null
          confirmado_por?: string | null
          conta_bancaria_id?: string | null
          created_at?: string | null
          data?: string
          data_confirmacao?: string | null
          deleted_at?: string | null
          descricao?: string
          id?: string
          regra_id?: string | null
          saldo?: number | null
          status?: string
          tipo?: string
          valor?: number
          valor_conciliado?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "fk_transacoes_bancarias_categoria"
            columns: ["categoria_id"]
            isOneToOne: false
            referencedRelation: "categorias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transacoes_bancarias_conta_bancaria_id_fkey"
            columns: ["conta_bancaria_id"]
            isOneToOne: false
            referencedRelation: "contas_bancarias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transacoes_bancarias_conta_bancaria_id_fkey"
            columns: ["conta_bancaria_id"]
            isOneToOne: false
            referencedRelation: "vw_saldos_contas"
            referencedColumns: ["conta_bancaria_id"]
          },
          {
            foreignKeyName: "transacoes_bancarias_regra_id_fkey"
            columns: ["regra_id"]
            isOneToOne: false
            referencedRelation: "regras_conciliacao"
            referencedColumns: ["id"]
          },
        ]
      }
      transferencias: {
        Row: {
          cancelado_em: string | null
          chave_pix: string | null
          conta_destino_id: string | null
          conta_origem_id: string | null
          created_at: string | null
          data_transferencia: string | null
          descricao: string | null
          empresa_id: string
          favorecido_nome: string | null
          id: string
          movimentacao_id: string | null
          observacoes: string | null
          pix_chave_destino: string | null
          status: string
          tipo: string | null
          user_id: string | null
          valor: number
        }
        ComputedFields: never
        Insert: {
          cancelado_em?: string | null
          chave_pix?: string | null
          conta_destino_id?: string | null
          conta_origem_id?: string | null
          created_at?: string | null
          data_transferencia?: string | null
          descricao?: string | null
          empresa_id: string
          favorecido_nome?: string | null
          id?: string
          movimentacao_id?: string | null
          observacoes?: string | null
          pix_chave_destino?: string | null
          status?: string
          tipo?: string | null
          user_id?: string | null
          valor: number
        }
        Update: {
          cancelado_em?: string | null
          chave_pix?: string | null
          conta_destino_id?: string | null
          conta_origem_id?: string | null
          created_at?: string | null
          data_transferencia?: string | null
          descricao?: string | null
          empresa_id?: string
          favorecido_nome?: string | null
          id?: string
          movimentacao_id?: string | null
          observacoes?: string | null
          pix_chave_destino?: string | null
          status?: string
          tipo?: string | null
          user_id?: string | null
          valor?: number
        }
        Relationships: [
          {
            foreignKeyName: "fk_transferencias_movimentacao"
            columns: ["movimentacao_id"]
            isOneToOne: false
            referencedRelation: "movimentacoes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transferencias_conta_destino_id_fkey"
            columns: ["conta_destino_id"]
            isOneToOne: false
            referencedRelation: "contas_bancarias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transferencias_conta_destino_id_fkey"
            columns: ["conta_destino_id"]
            isOneToOne: false
            referencedRelation: "vw_saldos_contas"
            referencedColumns: ["conta_bancaria_id"]
          },
          {
            foreignKeyName: "transferencias_conta_origem_id_fkey"
            columns: ["conta_origem_id"]
            isOneToOne: false
            referencedRelation: "contas_bancarias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transferencias_conta_origem_id_fkey"
            columns: ["conta_origem_id"]
            isOneToOne: false
            referencedRelation: "vw_saldos_contas"
            referencedColumns: ["conta_bancaria_id"]
          },
          {
            foreignKeyName: "transferencias_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transferencias_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_fluxo_caixa"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "transferencias_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_saldos_contas"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "transferencias_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_tributario_dashboard"
            referencedColumns: ["empresa_id"]
          },
        ]
      }
      transferencias_canceladas: {
        Row: {
          decidido_em: string | null
          decidido_por: string | null
          empresa_id: string
          id: string
          motivo: string
          motivo_decisao: string | null
          pedido_em: string
          pedido_por: string
          status: string
          transferencia_id: string
          valor: number
        }
        Insert: {
          decidido_em?: string | null
          decidido_por?: string | null
          empresa_id: string
          id?: string
          motivo: string
          motivo_decisao?: string | null
          pedido_em?: string
          pedido_por: string
          status?: string
          transferencia_id: string
          valor: number
        }
        Update: {
          decidido_em?: string | null
          decidido_por?: string | null
          empresa_id?: string
          id?: string
          motivo?: string
          motivo_decisao?: string | null
          pedido_em?: string
          pedido_por?: string
          status?: string
          transferencia_id?: string
          valor?: number
        }
        Relationships: [
          {
            foreignKeyName: "transferencias_canceladas_transferencia_id_fkey"
            columns: ["transferencia_id"]
            isOneToOne: false
            referencedRelation: "transferencias"
            referencedColumns: ["id"]
          },
        ]
      }
      ufs: {
        Row: {
          aliquota_fcp: number
          aliquota_interna_padrao: number
          codigo_ibge: number
          created_at: string
          difal_base_dupla: boolean
          exige_antecipacao: boolean
          id: string
          nome: string
          observacoes: string | null
          possui_fcp: boolean
          regiao: Database["public"]["Enums"]["regiao_brasil"]
          sigla: Database["public"]["Enums"]["uf_brasil"]
          updated_at: string
          vigente_ate: string | null
          vigente_de: string
        }
        ComputedFields: never
        Insert: {
          aliquota_fcp?: number
          aliquota_interna_padrao?: number
          codigo_ibge: number
          created_at?: string
          difal_base_dupla?: boolean
          exige_antecipacao?: boolean
          id?: string
          nome: string
          observacoes?: string | null
          possui_fcp?: boolean
          regiao: Database["public"]["Enums"]["regiao_brasil"]
          sigla: Database["public"]["Enums"]["uf_brasil"]
          updated_at?: string
          vigente_ate?: string | null
          vigente_de?: string
        }
        Update: {
          aliquota_fcp?: number
          aliquota_interna_padrao?: number
          codigo_ibge?: number
          created_at?: string
          difal_base_dupla?: boolean
          exige_antecipacao?: boolean
          id?: string
          nome?: string
          observacoes?: string | null
          possui_fcp?: boolean
          regiao?: Database["public"]["Enums"]["regiao_brasil"]
          sigla?: Database["public"]["Enums"]["uf_brasil"]
          updated_at?: string
          vigente_ate?: string | null
          vigente_de?: string
        }
        Relationships: []
      }
      user_action_audit: {
        Row: {
          action_type: string
          created_at: string | null
          entity_type: string | null
          id: string
          metadata: Json | null
          new_value: Json | null
          old_value: Json | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          action_type: string
          created_at?: string | null
          entity_type?: string | null
          id?: string
          metadata?: Json | null
          new_value?: Json | null
          old_value?: Json | null
          user_id?: string | null
        }
        Update: {
          action_type?: string
          created_at?: string | null
          entity_type?: string | null
          id?: string
          metadata?: Json | null
          new_value?: Json | null
          old_value?: Json | null
          user_id?: string | null
        }
        Relationships: []
      }
      user_active_filters: {
        Row: {
          created_at: string | null
          entity_type: string
          id: string
          payload: NonNullable<Json>
          updated_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          entity_type: string
          id?: string
          payload?: NonNullable<Json>
          updated_at?: string | null
          user_id: string
        }
        Update: {
          created_at?: string | null
          entity_type?: string
          id?: string
          payload?: NonNullable<Json>
          updated_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_active_filters_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_anomalia_preferences: {
        Row: {
          centros_custo_silenciados: string[]
          created_at: string | null
          drawer_acoes: NonNullable<Json>
          id: string
          silenciar_ate: string | null
          tipos_silenciados: string[]
          toast_acoes: NonNullable<Json>
          toast_duracao_segundos: number
          toast_enabled: boolean
          toast_min_severidade: string
          toast_severidades_ativas: string[]
          updated_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          centros_custo_silenciados?: string[]
          created_at?: string | null
          drawer_acoes?: NonNullable<Json>
          id?: string
          silenciar_ate?: string | null
          tipos_silenciados?: string[]
          toast_acoes?: NonNullable<Json>
          toast_duracao_segundos?: number
          toast_enabled?: boolean
          toast_min_severidade?: string
          toast_severidades_ativas?: string[]
          updated_at?: string | null
          user_id: string
        }
        Update: {
          centros_custo_silenciados?: string[]
          created_at?: string | null
          drawer_acoes?: NonNullable<Json>
          id?: string
          silenciar_ate?: string | null
          tipos_silenciados?: string[]
          toast_acoes?: NonNullable<Json>
          toast_duracao_segundos?: number
          toast_enabled?: boolean
          toast_min_severidade?: string
          toast_severidades_ativas?: string[]
          updated_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      user_demonstrativo_preferences: {
        Row: {
          created_at: string | null
          drill_down_estado: NonNullable<Json>
          filtros_por_empresa: NonNullable<Json>
          fonte_padrao: string
          id: string
          modo_padrao: string
          updated_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          drill_down_estado?: NonNullable<Json>
          filtros_por_empresa?: NonNullable<Json>
          fonte_padrao?: string
          id?: string
          modo_padrao?: string
          updated_at?: string | null
          user_id: string
        }
        Update: {
          created_at?: string | null
          drill_down_estado?: NonNullable<Json>
          filtros_por_empresa?: NonNullable<Json>
          fonte_padrao?: string
          id?: string
          modo_padrao?: string
          updated_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      user_devices: {
        Row: {
          browser: string | null
          created_at: string | null
          device_fingerprint: string
          device_name: string | null
          first_seen_at: string | null
          id: string
          ip_address: unknown
          is_trusted: boolean | null
          last_seen_at: string | null
          location_city: string | null
          location_country: string | null
          os: string | null
          user_agent: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          browser?: string | null
          created_at?: string | null
          device_fingerprint: string
          device_name?: string | null
          first_seen_at?: string | null
          id?: string
          ip_address?: unknown
          is_trusted?: boolean | null
          last_seen_at?: string | null
          location_city?: string | null
          location_country?: string | null
          os?: string | null
          user_agent?: string | null
          user_id: string
        }
        Update: {
          browser?: string | null
          created_at?: string | null
          device_fingerprint?: string
          device_name?: string | null
          first_seen_at?: string | null
          id?: string
          ip_address?: unknown
          is_trusted?: boolean | null
          last_seen_at?: string | null
          location_city?: string | null
          location_country?: string | null
          os?: string | null
          user_agent?: string | null
          user_id?: string
        }
        Relationships: []
      }
      user_digest_preferences: {
        Row: {
          ativo: boolean
          created_at: string
          dia_mes: number
          dia_semana: number
          email_alternativo: string | null
          empresas_filtro: string[]
          frequencia: string
          hora_envio: number
          id: string
          max_alertas: number
          severidade_minima: string
          tipos_ignorados: string[]
          ultimo_envio_em: string | null
          ultimo_hash: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          created_at?: string
          dia_mes?: number
          dia_semana?: number
          email_alternativo?: string | null
          empresas_filtro?: string[]
          frequencia?: string
          hora_envio?: number
          id?: string
          max_alertas?: number
          severidade_minima?: string
          tipos_ignorados?: string[]
          ultimo_envio_em?: string | null
          ultimo_hash?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          ativo?: boolean
          created_at?: string
          dia_mes?: number
          dia_semana?: number
          email_alternativo?: string | null
          empresas_filtro?: string[]
          frequencia?: string
          hora_envio?: number
          id?: string
          max_alertas?: number
          severidade_minima?: string
          tipos_ignorados?: string[]
          ultimo_envio_em?: string | null
          ultimo_hash?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      user_empresas: {
        Row: {
          ativo: boolean
          created_at: string
          empresa_id: string
          id: string
          is_default: boolean
          provisioned_via: string
          role: Database["public"]["Enums"]["app_role"]
          scim_external_id: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          created_at?: string
          empresa_id: string
          id?: string
          is_default?: boolean
          provisioned_via?: string
          role?: Database["public"]["Enums"]["app_role"]
          scim_external_id?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          ativo?: boolean
          created_at?: string
          empresa_id?: string
          id?: string
          is_default?: boolean
          provisioned_via?: string
          role?: Database["public"]["Enums"]["app_role"]
          scim_external_id?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_empresas_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_empresas_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_fluxo_caixa"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "user_empresas_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_saldos_contas"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "user_empresas_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_tributario_dashboard"
            referencedColumns: ["empresa_id"]
          },
        ]
      }
      user_filter_presets: {
        Row: {
          created_at: string | null
          empresa_id: string | null
          entity_type: string | null
          filters: NonNullable<Json>
          id: string
          is_default: boolean | null
          name: string
          screen_id: string | null
          updated_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          empresa_id?: string | null
          entity_type?: string | null
          filters?: NonNullable<Json>
          id?: string
          is_default?: boolean | null
          name: string
          screen_id?: string | null
          updated_at?: string | null
          user_id: string
        }
        Update: {
          created_at?: string | null
          empresa_id?: string | null
          entity_type?: string | null
          filters?: NonNullable<Json>
          id?: string
          is_default?: boolean | null
          name?: string
          screen_id?: string | null
          updated_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_filter_presets_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_filter_presets_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_fluxo_caixa"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "user_filter_presets_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_saldos_contas"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "user_filter_presets_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_tributario_dashboard"
            referencedColumns: ["empresa_id"]
          },
        ]
      }
      user_onboarding_progress: {
        Row: {
          created_at: string | null
          id: string
          is_completed: boolean | null
          last_step: string | null
          steps_completed: Json | null
          updated_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          id?: string
          is_completed?: boolean | null
          last_step?: string | null
          steps_completed?: Json | null
          updated_at?: string | null
          user_id: string
        }
        Update: {
          created_at?: string | null
          id?: string
          is_completed?: boolean | null
          last_step?: string | null
          steps_completed?: Json | null
          updated_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      user_passkeys: {
        Row: {
          backed_up: boolean | null
          counter: number
          created_at: string
          credential_id: string
          device_type: string | null
          friendly_name: string | null
          id: string
          last_used_at: string | null
          public_key: string
          transports: string[] | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          backed_up?: boolean | null
          counter?: number
          created_at?: string
          credential_id: string
          device_type?: string | null
          friendly_name?: string | null
          id?: string
          last_used_at?: string | null
          public_key: string
          transports?: string[] | null
          user_id: string
        }
        Update: {
          backed_up?: boolean | null
          counter?: number
          created_at?: string
          credential_id?: string
          device_type?: string | null
          friendly_name?: string | null
          id?: string
          last_used_at?: string | null
          public_key?: string
          transports?: string[] | null
          user_id?: string
        }
        Relationships: []
      }
      user_preferences: {
        Row: {
          created_at: string
          id: string
          key: string
          payload: NonNullable<Json>
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          key: string
          payload?: NonNullable<Json>
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          key?: string
          payload?: NonNullable<Json>
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          assigned_at: string | null
          assigned_by: string | null
          created_at: string | null
          expires_at: string | null
          id: string
          is_active: boolean | null
          notes: string | null
          role: Database["public"]["Enums"]["app_role"]
          updated_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          assigned_at?: string | null
          assigned_by?: string | null
          created_at?: string | null
          expires_at?: string | null
          id?: string
          is_active?: boolean | null
          notes?: string | null
          role?: Database["public"]["Enums"]["app_role"]
          updated_at?: string | null
          user_id: string
        }
        Update: {
          assigned_at?: string | null
          assigned_by?: string | null
          created_at?: string | null
          expires_at?: string | null
          id?: string
          is_active?: boolean | null
          notes?: string | null
          role?: Database["public"]["Enums"]["app_role"]
          updated_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      user_sessions: {
        Row: {
          created_at: string | null
          device_info: string | null
          id: string
          ip_address: unknown
          is_current: boolean
          last_active: string | null
          last_activity: string | null
          revoked: boolean | null
          revoked_at: string | null
          user_agent: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          device_info?: string | null
          id?: string
          ip_address?: unknown
          is_current?: boolean
          last_active?: string | null
          last_activity?: string | null
          revoked?: boolean | null
          revoked_at?: string | null
          user_agent?: string | null
          user_id?: string | null
        }
        Update: {
          created_at?: string | null
          device_info?: string | null
          id?: string
          ip_address?: unknown
          is_current?: boolean
          last_active?: string | null
          last_activity?: string | null
          revoked?: boolean | null
          revoked_at?: string | null
          user_agent?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      vendas_recebidas: {
        Row: {
          conta_receber_id: string | null
          correlation_key: string
          created_at: string
          id: string
          payload: NonNullable<Json>
          pedido_id: string | null
          pedido_numero: string | null
        }
        ComputedFields: never
        Insert: {
          conta_receber_id?: string | null
          correlation_key: string
          created_at?: string
          id?: string
          payload?: NonNullable<Json>
          pedido_id?: string | null
          pedido_numero?: string | null
        }
        Update: {
          conta_receber_id?: string | null
          correlation_key?: string
          created_at?: string
          id?: string
          payload?: NonNullable<Json>
          pedido_id?: string | null
          pedido_numero?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "vendas_recebidas_conta_receber_id_fkey"
            columns: ["conta_receber_id"]
            isOneToOne: false
            referencedRelation: "contas_receber"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vendas_recebidas_conta_receber_id_fkey"
            columns: ["conta_receber_id"]
            isOneToOne: false
            referencedRelation: "vw_contas_receber_painel"
            referencedColumns: ["id"]
          },
        ]
      }
      vendedores: {
        Row: {
          ativo: boolean | null
          created_at: string | null
          email: string | null
          empresa_id: string | null
          id: string
          meta_mensal: number | null
          nome: string
          telefone: string | null
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean | null
          created_at?: string | null
          email?: string | null
          empresa_id?: string | null
          id?: string
          meta_mensal?: number | null
          nome: string
          telefone?: string | null
        }
        Update: {
          ativo?: boolean | null
          created_at?: string | null
          email?: string | null
          empresa_id?: string | null
          id?: string
          meta_mensal?: number | null
          nome?: string
          telefone?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "vendedores_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vendedores_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_fluxo_caixa"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "vendedores_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_saldos_contas"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "vendedores_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_tributario_dashboard"
            referencedColumns: ["empresa_id"]
          },
        ]
      }
      verificacoes_conformidade: {
        Row: {
          checks_aprovados: number | null
          created_at: string | null
          empresa_id: string | null
          id: string
          itens: Json | null
          nivel: string | null
          periodo: string | null
          score: number | null
          status: string | null
          titulo: string
          total_checks: number | null
        }
        ComputedFields: never
        Insert: {
          checks_aprovados?: number | null
          created_at?: string | null
          empresa_id?: string | null
          id?: string
          itens?: Json | null
          nivel?: string | null
          periodo?: string | null
          score?: number | null
          status?: string | null
          titulo: string
          total_checks?: number | null
        }
        Update: {
          checks_aprovados?: number | null
          created_at?: string | null
          empresa_id?: string | null
          id?: string
          itens?: Json | null
          nivel?: string | null
          periodo?: string | null
          score?: number | null
          status?: string | null
          titulo?: string
          total_checks?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "verificacoes_conformidade_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "verificacoes_conformidade_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_fluxo_caixa"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "verificacoes_conformidade_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_saldos_contas"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "verificacoes_conformidade_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_tributario_dashboard"
            referencedColumns: ["empresa_id"]
          },
        ]
      }
      webauthn_challenges: {
        Row: {
          challenge: string
          created_at: string
          expires_at: string
          id: string
          type: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          challenge: string
          created_at?: string
          expires_at: string
          id?: string
          type: string
          user_id?: string | null
        }
        Update: {
          challenge?: string
          created_at?: string
          expires_at?: string
          id?: string
          type?: string
          user_id?: string | null
        }
        Relationships: []
      }
      webauthn_credentials: {
        Row: {
          counter: number | null
          created_at: string
          credential_id: string
          device_name: string | null
          id: string
          last_used_at: string | null
          public_key: string | null
          transports: string[] | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          counter?: number | null
          created_at?: string
          credential_id: string
          device_name?: string | null
          id?: string
          last_used_at?: string | null
          public_key?: string | null
          transports?: string[] | null
          user_id: string
        }
        Update: {
          counter?: number | null
          created_at?: string
          credential_id?: string
          device_name?: string | null
          id?: string
          last_used_at?: string | null
          public_key?: string | null
          transports?: string[] | null
          user_id?: string
        }
        Relationships: []
      }
      webhook_dlq: {
        Row: {
          attempts: number
          created_at: string
          error_message: string | null
          event_type: string | null
          external_id: string | null
          first_failed_at: string
          headers: Json | null
          id: string
          last_attempt_at: string
          notes: string | null
          payload: NonNullable<Json>
          resolved_at: string | null
          resolved_by: string | null
          source: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          created_at?: string
          error_message?: string | null
          event_type?: string | null
          external_id?: string | null
          first_failed_at?: string
          headers?: Json | null
          id?: string
          last_attempt_at?: string
          notes?: string | null
          payload?: NonNullable<Json>
          resolved_at?: string | null
          resolved_by?: string | null
          source: string
          updated_at?: string
        }
        Update: {
          attempts?: number
          created_at?: string
          error_message?: string | null
          event_type?: string | null
          external_id?: string | null
          first_failed_at?: string
          headers?: Json | null
          id?: string
          last_attempt_at?: string
          notes?: string | null
          payload?: NonNullable<Json>
          resolved_at?: string | null
          resolved_by?: string | null
          source?: string
          updated_at?: string
        }
        Relationships: []
      }
      webhook_events: {
        Row: {
          error_message: string | null
          event_type: string
          id: string
          lalamove_order_id: string | null
          processed: boolean | null
          processed_at: string | null
          raw_payload: NonNullable<Json>
          received_at: string
        }
        ComputedFields: never
        Insert: {
          error_message?: string | null
          event_type: string
          id?: string
          lalamove_order_id?: string | null
          processed?: boolean | null
          processed_at?: string | null
          raw_payload: NonNullable<Json>
          received_at?: string
        }
        Update: {
          error_message?: string | null
          event_type?: string
          id?: string
          lalamove_order_id?: string | null
          processed?: boolean | null
          processed_at?: string | null
          raw_payload?: NonNullable<Json>
          received_at?: string
        }
        Relationships: []
      }
      webhook_nonce: {
        Row: {
          created_at: string
          nonce: string
          source: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          nonce: string
          source: string
        }
        Update: {
          created_at?: string
          nonce?: string
          source?: string
        }
        Relationships: []
      }
      webhook_simulation_results: {
        Row: {
          created_at: string | null
          duration_ms: number | null
          error_message: string | null
          id: string
          payload: NonNullable<Json>
          response_body: Json | null
          response_status: number | null
          run_id: string | null
          scenario_name: string
          success: boolean | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          duration_ms?: number | null
          error_message?: string | null
          id?: string
          payload: NonNullable<Json>
          response_body?: Json | null
          response_status?: number | null
          run_id?: string | null
          scenario_name: string
          success?: boolean | null
        }
        Update: {
          created_at?: string | null
          duration_ms?: number | null
          error_message?: string | null
          id?: string
          payload?: NonNullable<Json>
          response_body?: Json | null
          response_status?: number | null
          run_id?: string | null
          scenario_name?: string
          success?: boolean | null
        }
        Relationships: [
          {
            foreignKeyName: "webhook_simulation_results_run_id_fkey"
            columns: ["run_id"]
            isOneToOne: false
            referencedRelation: "webhook_simulation_runs"
            referencedColumns: ["id"]
          },
        ]
      }
      webhook_simulation_runs: {
        Row: {
          created_at: string | null
          created_by: string | null
          error_summary: Json | null
          failure_count: number | null
          finished_at: string | null
          id: string
          mode: string | null
          started_at: string | null
          status: string
          success_count: number | null
          target_function: string | null
          total_scenarios: number | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          created_by?: string | null
          error_summary?: Json | null
          failure_count?: number | null
          finished_at?: string | null
          id?: string
          mode?: string | null
          started_at?: string | null
          status?: string
          success_count?: number | null
          target_function?: string | null
          total_scenarios?: number | null
        }
        Update: {
          created_at?: string | null
          created_by?: string | null
          error_summary?: Json | null
          failure_count?: number | null
          finished_at?: string | null
          id?: string
          mode?: string | null
          started_at?: string | null
          status?: string
          success_count?: number | null
          target_function?: string | null
          total_scenarios?: number | null
        }
        Relationships: []
      }
      webhooks_log: {
        Row: {
          attempts: number
          created_at: string
          dlq_id: string | null
          error_message: string | null
          event_type: string | null
          external_id: string | null
          id: string
          last_error_at: string | null
          last_response: Json | null
          max_attempts: number
          next_retry_at: string | null
          payload: Json | null
          processed_at: string | null
          response: Json | null
          source: string | null
          status: string | null
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          created_at?: string
          dlq_id?: string | null
          error_message?: string | null
          event_type?: string | null
          external_id?: string | null
          id?: string
          last_error_at?: string | null
          last_response?: Json | null
          max_attempts?: number
          next_retry_at?: string | null
          payload?: Json | null
          processed_at?: string | null
          response?: Json | null
          source?: string | null
          status?: string | null
        }
        Update: {
          attempts?: number
          created_at?: string
          dlq_id?: string | null
          error_message?: string | null
          event_type?: string | null
          external_id?: string | null
          id?: string
          last_error_at?: string | null
          last_response?: Json | null
          max_attempts?: number
          next_retry_at?: string | null
          payload?: Json | null
          processed_at?: string | null
          response?: Json | null
          source?: string | null
          status?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "webhooks_log_dlq_id_fkey"
            columns: ["dlq_id"]
            isOneToOne: false
            referencedRelation: "webhook_dlq"
            referencedColumns: ["id"]
          },
        ]
      }
      whatsapp_conversas: {
        Row: {
          cliente_id: string | null
          created_at: string | null
          direcao: string | null
          empresa_id: string | null
          id: string
          intencao_pagamento: boolean | null
          mensagem: string
          resumo_ia: string | null
          sentimento: string | null
          status: string | null
        }
        ComputedFields: never
        Insert: {
          cliente_id?: string | null
          created_at?: string | null
          direcao?: string | null
          empresa_id?: string | null
          id?: string
          intencao_pagamento?: boolean | null
          mensagem: string
          resumo_ia?: string | null
          sentimento?: string | null
          status?: string | null
        }
        Update: {
          cliente_id?: string | null
          created_at?: string | null
          direcao?: string | null
          empresa_id?: string | null
          id?: string
          intencao_pagamento?: boolean | null
          mensagem?: string
          resumo_ia?: string | null
          sentimento?: string | null
          status?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "whatsapp_conversas_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: false
            referencedRelation: "clientes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "whatsapp_conversas_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "whatsapp_conversas_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_fluxo_caixa"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "whatsapp_conversas_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_saldos_contas"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "whatsapp_conversas_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_tributario_dashboard"
            referencedColumns: ["empresa_id"]
          },
        ]
      }
    }
    Views: {
      evento_fila_motivos: {
        Row: {
          destino: string | null
          mais_antiga: string | null
          motivo: string | null
          quantidade: number | null
        }
        ComputedFields: never
        Relationships: []
      }
      evento_fila_saude: {
        Row: {
          ativo: boolean | null
          com_erro: number | null
          destino: string | null
          idade_minutos: number | null
          mortos: number | null
          pendentes: number | null
          sem_destino: number | null
        }
        ComputedFields: never
        Relationships: []
      }
      evento_inbox_sem_tratador: {
        Row: {
          mais_antigo: string | null
          mais_recente: string | null
          origem: string | null
          quantidade: number | null
          tipo: string | null
        }
        ComputedFields: never
        Relationships: []
      }
      evento_rota_entrada: {
        Row: {
          origem: string | null
          testes_recebidos: number | null
          ultimo_teste_recebido_em: string | null
        }
        ComputedFields: never
        Relationships: []
      }
      evento_rota_saude: {
        Row: {
          ativo: boolean | null
          destino: string | null
          situacao: string | null
          ultima_entrega_real_em: string | null
          ultimo_teste_em: string | null
          ultimo_teste_entregue_em: string | null
          ultimo_teste_erro: string | null
          ultimo_teste_status: string | null
        }
        ComputedFields: never
        Relationships: []
      }
      extratos_bancarios_importados: {
        Row: {
          arquivo_origem: string | null
          codigo_transacao: string | null
          conciliado: boolean | null
          conta_bancaria_id: string | null
          created_at: string | null
          data: string | null
          descricao: string | null
          hash_transacao: string | null
          id: string | null
          importado_de: string | null
          importado_em: string | null
          linha_arquivo: number | null
          numero_documento: string | null
          numero_documento_banco: string | null
          saldo: number | null
          tipo: string | null
          user_id: string | null
          valor: number | null
        }
        ComputedFields: never
        Insert: {
          arquivo_origem?: string | null
          codigo_transacao?: string | null
          conciliado?: boolean | null
          conta_bancaria_id?: string | null
          created_at?: string | null
          data?: string | null
          descricao?: string | null
          hash_transacao?: string | null
          id?: string | null
          importado_de?: string | null
          importado_em?: string | null
          linha_arquivo?: number | null
          numero_documento?: string | null
          numero_documento_banco?: string | null
          saldo?: number | null
          tipo?: string | null
          user_id?: string | null
          valor?: number | null
        }
        Update: {
          arquivo_origem?: string | null
          codigo_transacao?: string | null
          conciliado?: boolean | null
          conta_bancaria_id?: string | null
          created_at?: string | null
          data?: string | null
          descricao?: string | null
          hash_transacao?: string | null
          id?: string | null
          importado_de?: string | null
          importado_em?: string | null
          linha_arquivo?: number | null
          numero_documento?: string | null
          numero_documento_banco?: string | null
          saldo?: number | null
          tipo?: string | null
          user_id?: string | null
          valor?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "extrato_bancario_conta_bancaria_id_fkey"
            columns: ["conta_bancaria_id"]
            isOneToOne: false
            referencedRelation: "contas_bancarias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "extrato_bancario_conta_bancaria_id_fkey"
            columns: ["conta_bancaria_id"]
            isOneToOne: false
            referencedRelation: "vw_saldos_contas"
            referencedColumns: ["conta_bancaria_id"]
          },
        ]
      }
      mv_performance_alerts_weekly: {
        Row: {
          alert_count: number | null
          avg_current_ms: number | null
          avg_ratio: number | null
          delta_pct_vs_prev_week: number | null
          distinct_keys: number | null
          max_current_ms: number | null
          max_ratio: number | null
          refreshed_at: string | null
          severity: string | null
          source: string | null
          total_samples: number | null
          week_start: string | null
        }
        ComputedFields: never
        Relationships: []
      }
      tarefa_inbox_sem_tratador: {
        Row: {
          mais_antigo: string | null
          mais_recente: string | null
          origem: string | null
          quantidade: number | null
          tipo: string | null
        }
        ComputedFields: never
        Relationships: []
      }
      v_sefaz_observability: {
        Row: {
          ambiente: Database["public"]["Enums"]["sefaz_ambiente"] | null
          circuit_open: boolean | null
          cnpj: string | null
          max_nsu: number | null
          next_run_at: string | null
          nfe_24h: number | null
          nfe_7d: number | null
          open_alerts: number | null
          retry_count: number | null
          seconds_since_last: number | null
          ultima_consulta: string | null
          ultimo_nsu: number | null
          ultimo_status: string | null
        }
        ComputedFields: never
        Relationships: []
      }
      v_table_bloat: {
        Row: {
          analyze_count: number | null
          autoanalyze_count: number | null
          autovacuum_count: number | null
          dead_ratio_pct: number | null
          dead_rows: number | null
          last_analyze: string | null
          last_autoanalyze: string | null
          last_autovacuum: string | null
          last_vacuum: string | null
          live_rows: number | null
          schemaname: unknown
          table_name: unknown
          table_size_pretty: string | null
          total_size_bytes: number | null
          total_size_pretty: string | null
          vacuum_count: number | null
        }
        ComputedFields: never
        Relationships: []
      }
      vw_auditoria_tributaria_recente: {
        Row: {
          acao: string | null
          criado_em: string | null
          empresa_id: string | null
          empresa_nome: string | null
          entidade_id: string | null
          entidade_tipo: string | null
          id: string | null
          payload_anterior: Json | null
          payload_novo: Json | null
          user_email: string | null
          user_id: string | null
          user_nome: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "auditoria_tributaria_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "auditoria_tributaria_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_fluxo_caixa"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "auditoria_tributaria_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_saldos_contas"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "auditoria_tributaria_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_tributario_dashboard"
            referencedColumns: ["empresa_id"]
          },
        ]
      }
      vw_contas_pagar_painel: {
        Row: {
          anexo_url: string | null
          aprovado_por: string | null
          categoria: string | null
          categoria_id: string | null
          categoria_nome: string | null
          centro_custo_id: string | null
          centro_custo_nome: string | null
          centro_resultado: string | null
          conta_bancaria_id: string | null
          conta_bancaria_nome: string | null
          created_at: string | null
          data_pagamento: string | null
          data_vencimento: string | null
          desconto: number | null
          descricao: string | null
          empresa_id: string | null
          forma_pagamento: string | null
          fornecedor_id: string | null
          fornecedor_nome: string | null
          fornecedor_nome_display: string | null
          fornecedor_nome_fantasia: string | null
          fornecedor_razao_social: string | null
          id: string | null
          juros: number | null
          metadata: Json | null
          multa: number | null
          nao_realizado_motivo: string | null
          numero_documento: string | null
          observacoes: string | null
          ordem_fila: number | null
          parcela_atual: number | null
          prioridade_pagamento: string | null
          recorrente: boolean | null
          status: string | null
          tipo_cobranca: string | null
          total_parcelas: number | null
          updated_at: string | null
          user_id: string | null
          valor: number | null
          valor_pago: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "contas_pagar_categoria_id_fkey"
            columns: ["categoria_id"]
            isOneToOne: false
            referencedRelation: "categorias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contas_pagar_centro_custo_id_fkey"
            columns: ["centro_custo_id"]
            isOneToOne: false
            referencedRelation: "centros_custo"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contas_pagar_conta_bancaria_id_fkey"
            columns: ["conta_bancaria_id"]
            isOneToOne: false
            referencedRelation: "contas_bancarias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contas_pagar_conta_bancaria_id_fkey"
            columns: ["conta_bancaria_id"]
            isOneToOne: false
            referencedRelation: "vw_saldos_contas"
            referencedColumns: ["conta_bancaria_id"]
          },
          {
            foreignKeyName: "contas_pagar_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contas_pagar_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_fluxo_caixa"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "contas_pagar_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_saldos_contas"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "contas_pagar_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_tributario_dashboard"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "contas_pagar_fornecedor_id_fkey"
            columns: ["fornecedor_id"]
            isOneToOne: false
            referencedRelation: "fornecedores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pagamentos_nao_realizados_motivo_fkey"
            columns: ["nao_realizado_motivo"]
            isOneToOne: false
            referencedRelation: "pagamento_nao_realizado_motivos"
            referencedColumns: ["codigo"]
          },
        ]
      }
      vw_contas_receber_painel: {
        Row: {
          anexo_url: string | null
          categoria_id: string | null
          categoria_nome: string | null
          centro_custo_id: string | null
          centro_custo_nome: string | null
          chave_pix: string | null
          cliente_id: string | null
          cliente_nome: string | null
          cliente_nome_display: string | null
          cliente_nome_fantasia: string | null
          cliente_razao_social: string | null
          conta_bancaria_id: string | null
          conta_bancaria_nome: string | null
          created_at: string | null
          data_emissao: string | null
          data_recebimento: string | null
          data_vencimento: string | null
          desconto: number | null
          descricao: string | null
          empresa_id: string | null
          etapa_cobranca: string | null
          forma_recebimento: string | null
          id: string | null
          juros: number | null
          metadata: Json | null
          multa: number | null
          numero_documento: string | null
          numero_parcela_atual: number | null
          observacoes: string | null
          parcela_atual: number | null
          recorrente: boolean | null
          score: number | null
          status: string | null
          tipo_cobranca: string | null
          total_parcelas: number | null
          updated_at: string | null
          user_id: string | null
          valor: number | null
          valor_desconto: number | null
          valor_recebido: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "contas_receber_categoria_id_fkey"
            columns: ["categoria_id"]
            isOneToOne: false
            referencedRelation: "categorias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contas_receber_centro_custo_id_fkey"
            columns: ["centro_custo_id"]
            isOneToOne: false
            referencedRelation: "centros_custo"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contas_receber_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: false
            referencedRelation: "clientes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contas_receber_conta_bancaria_id_fkey"
            columns: ["conta_bancaria_id"]
            isOneToOne: false
            referencedRelation: "contas_bancarias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contas_receber_conta_bancaria_id_fkey"
            columns: ["conta_bancaria_id"]
            isOneToOne: false
            referencedRelation: "vw_saldos_contas"
            referencedColumns: ["conta_bancaria_id"]
          },
          {
            foreignKeyName: "contas_receber_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contas_receber_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_fluxo_caixa"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "contas_receber_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_saldos_contas"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "contas_receber_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_tributario_dashboard"
            referencedColumns: ["empresa_id"]
          },
        ]
      }
      vw_dre_mensal: {
        Row: {
          ano: number | null
          carga_tributaria_pct: number | null
          empresa_id: string | null
          impostos_federais: number | null
          impostos_municipais: number | null
          mes: number | null
          receita_bruta: number | null
          receita_servicos: number | null
          receita_vendas: number | null
          total_tributos: number | null
        }
        ComputedFields: never
        Insert: {
          ano?: number | null
          carga_tributaria_pct?: never
          empresa_id?: string | null
          impostos_federais?: number | null
          impostos_municipais?: number | null
          mes?: number | null
          receita_bruta?: number | null
          receita_servicos?: number | null
          receita_vendas?: number | null
          total_tributos?: number | null
        }
        Update: {
          ano?: number | null
          carga_tributaria_pct?: never
          empresa_id?: string | null
          impostos_federais?: number | null
          impostos_municipais?: number | null
          mes?: number | null
          receita_bruta?: number | null
          receita_servicos?: number | null
          receita_vendas?: number | null
          total_tributos?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "faturamento_mensal_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "faturamento_mensal_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_fluxo_caixa"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "faturamento_mensal_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_saldos_contas"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "faturamento_mensal_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_tributario_dashboard"
            referencedColumns: ["empresa_id"]
          },
        ]
      }
      vw_dso_aging: {
        Row: {
          cliente_id: string | null
          cliente_nome: string | null
          dias_vencido_medio: number | null
          empresa_id: string | null
          faixa_aging: string | null
          qtd_titulos: number | null
          valor_total: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "contas_receber_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: false
            referencedRelation: "clientes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contas_receber_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contas_receber_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_fluxo_caixa"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "contas_receber_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_saldos_contas"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "contas_receber_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_tributario_dashboard"
            referencedColumns: ["empresa_id"]
          },
        ]
      }
      vw_edge_health: {
        Row: {
          error_count: number | null
          error_rate_pct: number | null
          function_name: string | null
          last_call_at: string | null
          p50_ms: number | null
          p95_ms: number | null
          total_calls: number | null
        }
        ComputedFields: never
        Relationships: []
      }
      vw_fluxo_caixa: {
        Row: {
          despesas_previstas: number | null
          dia: string | null
          empresa_id: string | null
          receitas_previstas: number | null
          saldo_dia: number | null
        }
        ComputedFields: never
        Relationships: []
      }
      vw_fluxo_caixa_diario: {
        Row: {
          dia: string | null
          empresa_id: string | null
          entradas_reais: number | null
          id: string | null
          saidas_reais: number | null
          saldo_final: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "movimentacoes_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "movimentacoes_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_fluxo_caixa"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "movimentacoes_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_saldos_contas"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "movimentacoes_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_tributario_dashboard"
            referencedColumns: ["empresa_id"]
          },
        ]
      }
      vw_frontend_performance_24h: {
        Row: {
          avg_value: number | null
          count: number | null
          metric_name: string | null
        }
        ComputedFields: never
        Relationships: []
      }
      vw_gastos_centro_custo: {
        Row: {
          categoria: string | null
          empresa_id: string | null
          mes: string | null
          total_gasto: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "contas_pagar_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contas_pagar_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_fluxo_caixa"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "contas_pagar_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_saldos_contas"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "contas_pagar_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_tributario_dashboard"
            referencedColumns: ["empresa_id"]
          },
        ]
      }
      vw_metricas_cobranca: {
        Row: {
          empresa_id: string | null
          mes: string | null
          prazo_medio_recebimento: number | null
          taxa_recebimento_pct: number | null
          titulos_pendentes: number | null
          titulos_recebidos: number | null
          total_titulos: number | null
          valor_recebido: number | null
          valor_total: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "contas_receber_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contas_receber_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_fluxo_caixa"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "contas_receber_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_saldos_contas"
            referencedColumns: ["empresa_id"]
          },
          {
            foreignKeyName: "contas_receber_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "vw_tributario_dashboard"
            referencedColumns: ["empresa_id"]
          },
        ]
      }
      vw_navegacao_7d: {
        Row: {
          permanencia_media_ms: number | null
          url: string | null
          visitas: number | null
        }
        ComputedFields: never
        Relationships: []
      }
      vw_navegacao_voltar_7d: {
        Row: {
          metodo: string | null
          origem: string | null
          voltas: number | null
        }
        ComputedFields: never
        Relationships: []
      }
      vw_saldos_contas: {
        Row: {
          agencia: string | null
          banco: string | null
          conta_bancaria_id: string | null
          empresa_id: string | null
          numero_conta: string | null
          saldo_atual: number | null
          tipo_conta: string | null
        }
        ComputedFields: never
        Relationships: []
      }
      vw_transferencias_painel: {
        Row: {
          asaas_id: string | null
          chave_pix: string | null
          created_at: string | null
          descricao: string | null
          empresa_id: string | null
          id: string | null
          razao_social: string | null
          status: string | null
          tipo_chave: string | null
          updated_at: string | null
          valor: number | null
        }
        ComputedFields: never
        Relationships: []
      }
      vw_tributario_dashboard: {
        Row: {
          ano: number | null
          cbs: number | null
          competencia: string | null
          empresa_id: string | null
          ibs: number | null
          imposto_seletivo: number | null
          mes: number | null
          razao_social: string | null
          regime_tributario: string | null
          status_apuracao: string | null
          total_tributos: number | null
          tributos_novos: number | null
          tributos_residuais: number | null
        }
        ComputedFields: never
        Relationships: []
      }
      vw_webhooks_recentes: {
        Row: {
          attempts: number | null
          created_at: string | null
          endpoint: string | null
          error_message: string | null
          evento: string | null
          id: string | null
          status_code: string | null
        }
        ComputedFields: never
        Relationships: []
      }
    }
    Functions: {
      acesso_auditar: {
        Args: {
          p_acao: string
          p_antes?: Json
          p_colaborador_id?: string
          p_depois?: Json
          p_entidade: string
          p_entidade_id: string
          p_origem?: string
          p_tenant_id?: string
        }
        Returns: number
      }
      acesso_chefe_id: { Args: { p_time_id: string }; Returns: string }
      acesso_meu_colaborador_id: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      acesso_meu_time_id: { Args: Record<PropertyKey, never>; Returns: string }
      acesso_meus_papeis: {
        Args: { p_sistema?: string }
        Returns: {
          origem: string
          papel: string
          sistema: string
        }[]
      }
      acesso_minha_conta_id: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      acesso_pode: {
        Args: {
          p_acao: string
          p_alvo?: string
          p_entidade: string
          p_escopo?: string
          p_sistema?: string
          p_time?: string
        }
        Returns: boolean
      }
      acesso_tem_papel: {
        Args: { p_papel: string; p_sistema?: string }
        Returns: boolean
      }
      admin_backfill_empresa_id: {
        Args: { _dry_run?: boolean; p_confirmacao?: string }
        Returns: {
          estrategia: string
          pendentes: number
          registros_ajustados: number
          tabela: string
        }[]
      }
      admin_drop_old_partitions: {
        Args: {
          p_confirmacao: string
          p_retention_months: number
          p_table: string
        }
        Returns: Json
      }
      admin_preview_drop_old_partitions: {
        Args: { p_retention_months: number; p_table: string }
        Returns: {
          limite_superior: string
          particao: string
          sera_removida: boolean
          tamanho_bytes: number
        }[]
      }
      admin_run_daily_cleanup: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      admin_tabelas_particionadas: {
        Args: Record<PropertyKey, never>
        Returns: {
          particoes: number
          tabela: string
        }[]
      }
      alterar_modo_fiscal_pedido: {
        Args: {
          p_analise_id: string
          p_modo_fiscal: string
          p_motivo: string
          p_usuario_id: string
        }
        Returns: {
          alertas: NonNullable<Json>
          aprovacao_comercial: Json | null
          callback_em: string | null
          callback_erro: string | null
          callback_status: string
          cliente_email: string | null
          cliente_empresa: string | null
          cliente_id: string | null
          cliente_nome: string | null
          cliente_novo: boolean
          cliente_telefone: string | null
          cnpj: string | null
          correlation_key: string | null
          created_at: string
          dados_cnpja: Json | null
          dados_consulta_financeira: Json | null
          dados_escavador: Json | null
          decidido_em: string | null
          decidido_por: string | null
          empresa_id: string | null
          id: string
          limite_aplicado_em: string | null
          limite_aprovado: number | null
          margem_abaixo_de_2x: boolean | null
          margem_multiplo_custo: number | null
          modo_fiscal: string | null
          modo_fiscal_alinhado: boolean
          modo_fiscal_callback_erro: string | null
          modo_fiscal_callback_status: string
          modo_fiscal_sugerido: string | null
          modo_fiscal_versao: number
          motivo_recusa: string | null
          origem: string
          parcelas_max: number | null
          parecer: string | null
          pedido_numero: string | null
          referencia_externa: string
          sinal_percentual: number | null
          solicitado_em: string | null
          status: string
          updated_at: string
          valor_pedido: number | null
          vendedor_email: string | null
        }
        SetofOptions: {
          from: "*"
          to: "analises_credito"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      anular_devolucao_sinal: {
        Args: { p_devolucao_id: string; p_motivo: string }
        Returns: undefined
      }
      aprovar_solicitacao_pagamento: {
        Args: { p_solicitacao_id: string }
        Returns: Json
      }
      arquivar_audit_logs: {
        Args: { p_financeiro_anos?: number; p_nao_financeiro_dias?: number }
        Returns: number
      }
      arquivar_competencia_financeira: {
        Args: { p_id: string; p_tabela: string }
        Returns: string
      }
      audit_log_venceu_janela: {
        Args: {
          p_created_at: string
          p_financeiro_anos: number
          p_nao_financeiro_dias: number
          p_table_name: string
        }
        Returns: boolean
      }
      auditar_acessos_cross_tenant: { Args: { _horas?: number }; Returns: Json }
      avaliar_regras_duplicidade_pagar: {
        Args: {
          p_novo: Omit<
            Database["public"]["Tables"]["contas_pagar"]["Row"],
            Database["public"]["Tables"]["contas_pagar"]["ComputedFields"]
          >
        }
        Returns: {
          o_campos: string[]
          o_conflito_id: string
          o_origem: string
          o_tempo_minutos: number
        }[]
      }
      avisos_externos_situacao: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      backfill_empresa_id: {
        Args: { _dry_run?: boolean }
        Returns: {
          estrategia: string
          pendentes: number
          registros_ajustados: number
          tabela: string
        }[]
      }
      buscar_fornecedor_do_singu: {
        Args: { p_empresa_id: string; p_termo: string }
        Returns: Json
      }
      cadastrar_chave_pix_fornecedor: {
        Args: {
          p_chave_pix: string
          p_fornecedor_id: string
          p_tipo_chave: string
          p_titular_documento: string
        }
        Returns: string
      }
      calcular_potencial_elisao: {
        Args: { p_empresa_id: string }
        Returns: {
          descricao: string
          ncm_relacionado: string
          tipo_oportunidade: string
          valor_estimado: number
        }[]
      }
      can_access_saved_filter: {
        Args: { p_filter_id: string; p_user_id: string }
        Returns: boolean
      }
      cancelar_liberacao_dupla: {
        Args: { p_conta_pagar_id: string; p_motivo: string }
        Returns: undefined
      }
      cancelar_nfe_estornar_xml_destacado: {
        Args: {
          p_chave_acesso?: string
          p_nota_id: string
          p_protocolo: string
          p_sefaz_confirmado?: boolean
        }
        Returns: Json
      }
      capture_index_usage_snapshot: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      capture_pg_stat_statements_baseline: {
        Args: { p_label: string }
        Returns: {
          captured_at: string
          captured_rows: number
          label: string
        }[]
      }
      capture_slow_queries: {
        Args: { threshold_ms?: number }
        Returns: {
          captured: number
          deleted_old: number
        }[]
      }
      certificado_get_password: {
        Args: { p_cert_id: string; p_master_key: string }
        Returns: string
      }
      certificado_upsert: {
        Args: {
          p_ambiente: Database["public"]["Enums"]["sefaz_ambiente"]
          p_cnpj: string
          p_criado_por: string
          p_empresa_id: string
          p_master_key: string
          p_password: string
          p_pfx_storage_path: string
          p_razao_social: string
          p_uf: string
          p_valido_ate: string
          p_valido_de: string
        }
        Returns: string
      }
      chave_anon_vault: { Args: Record<PropertyKey, never>; Returns: string }
      check_catalogos_tributarios_invariants: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      check_integrity_invariants: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      check_login_lockout: {
        Args: { p_email: string }
        Returns: {
          attempt_count: number
          is_locked: boolean
          remaining_seconds: number
        }[]
      }
      check_login_lockout_v2: {
        Args: { p_email: string; p_ip_address?: unknown }
        Returns: {
          attempt_count: number
          block_reason: string
          is_ip_blocked: boolean
          is_locked: boolean
          remaining_seconds: number
        }[]
      }
      check_nfe_xml_path_invariants: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      claim_frontend_error_alerts: {
        Args: {
          p_cooldown_minutes?: number
          p_limit?: number
          p_threshold?: number
          p_window_minutes?: number
        }
        Returns: {
          assinatura: string
          exemplo_mensagem: string
          is_nova: boolean
          ocorrencias: number
          primeira_ocorrencia: string
          severity: string
          ultima_ocorrencia: string
          urls_distintas: number
          usuarios_afetados: number
        }[]
      }
      claim_silenciamentos_digest: {
        Args: { p_horas?: number; p_min_intervalo_horas?: number }
        Returns: {
          alertas_enviados: number
          assinatura: string
          exemplo_mensagem: string
          horas_restantes: number
          ja_expirou: boolean
          severity: string
          silenciado_ate: string
        }[]
      }
      cleanup_expired_tokens: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      cleanup_log_tables: { Args: Record<PropertyKey, never>; Returns: Json }
      cleanup_old_cron_logs: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      cleanup_old_login_attempts: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      cleanup_pgss_baseline: { Args: { p_days?: number }; Returns: number }
      cleanup_rpc_observability_metrics: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      clear_login_attempts: { Args: { p_email: string }; Returns: undefined }
      close_stale_integrity_alerts:
        | { Args: Record<PropertyKey, never>; Returns: number }
        | {
            Args: { p_domains: string[]; p_grace?: string; p_hour: string }
            Returns: number
          }
      cnpja_check_rate_limit: {
        Args: { _max?: number; _user_id: string; _window_minutes?: number }
        Returns: boolean
      }
      compare_pg_stat_baseline: {
        Args: { p_label?: string }
        Returns: {
          baseline_calls: number
          baseline_mean_ms: number
          baseline_total_ms: number
          calls_delta: number
          current_calls: number
          current_mean_ms: number
          current_total_ms: number
          mean_delta_pct: number
          query: string
          queryid: number
        }[]
      }
      concluir_verificacao_email: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      confirmar_conciliacao: {
        Args: {
          p_ajuste_centavos?: number
          p_conciliacao_id: string
          p_conta_pagar_id?: string
          p_conta_receber_id?: string
          p_transacao_id?: string
          p_user_id: string
        }
        Returns: undefined
      }
      confirmar_conciliacao_manual:
        | {
            Args: {
              p_ajuste_centavos?: number
              p_conta_pagar_id?: string
              p_conta_receber_id?: string
              p_transacao_id: string
            }
            Returns: undefined
          }
        | {
            Args: {
              p_ajuste_centavos?: number
              p_conta_pagar_id?: string
              p_conta_receber_id?: string
              p_transacao_id: string
              p_user_id: string
            }
            Returns: undefined
          }
        | {
            Args: {
              p_ajuste_centavos: number
              p_conta_pagar_id: string
              p_conta_receber_id: string
              p_metadados: Json
              p_transacao_id: string
              p_user_id: string
            }
            Returns: undefined
          }
      confirmar_envio_cobranca: {
        Args: {
          p_erro?: string
          p_fila_id: string
          p_provider?: string
          p_provider_message_id?: string
          p_sucesso?: boolean
        }
        Returns: undefined
      }
      consumir_token_reset_senha: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      contabilizar_movimentacao_registro: {
        Args: {
          m: Omit<
            Database["public"]["Tables"]["movimentacoes"]["Row"],
            Database["public"]["Tables"]["movimentacoes"]["ComputedFields"]
          >
        }
        Returns: string
      }
      criar_acordo_parcelamento:
        | {
            Args: {
              p_acordo: Json
              p_contas_receber_ids: string[]
              p_empresa_id: string
              p_parcelas: Json
            }
            Returns: {
              cliente_email: string | null
              cliente_id: string | null
              cliente_nome: string | null
              cliente_telefone: string | null
              conta_receber_id: string | null
              contas_receber_ids: string[] | null
              created_at: string
              created_by: string | null
              data_primeiro_vencimento: string | null
              desconto_aplicado: number | null
              dia_vencimento: number | null
              empresa_id: string | null
              id: string
              juros_aplicado: number | null
              numero_acordo: string | null
              numero_parcelas: number | null
              observacoes: string | null
              status: string | null
              total_parcelas: number
              updated_at: string | null
              user_id: string
              valor_original: number | null
              valor_parcela: number | null
              valor_total: number
              valor_total_acordo: number | null
            }
            SetofOptions: {
              from: "*"
              to: "acordos_parcelamento"
              isOneToOne: true
              isSetofReturn: false
            }
          }
        | { Args: { p_payload: Json }; Returns: Json }
      decidir_cancelar_transferencia: {
        Args: { p_confirmar: boolean; p_motivo?: string; p_pedido_id: string }
        Returns: Json
      }
      decidir_desfazer_pagamento: {
        Args: { p_confirmar: boolean; p_motivo?: string; p_pedido_id: string }
        Returns: Json
      }
      definir_empresa_padrao: { Args: { _empresa_id: string }; Returns: Json }
      definir_exigencia_fornecedor: {
        Args: {
          p_categoria_id?: string
          p_ligado: boolean
          p_motivo?: string
          p_tipo: string
        }
        Returns: boolean
      }
      delete_cron_job: { Args: { job_id: number }; Returns: boolean }
      desfazer_conciliacao: {
        Args: {
          p_conciliacao_id: string
          p_transacao_id?: string
          p_user_id?: string
        }
        Returns: undefined
      }
      desfazer_conciliacao_manual:
        | { Args: { p_transacao_id: string }; Returns: undefined }
        | {
            Args: { p_transacao_id: string; p_user_id: string }
            Returns: undefined
          }
      detect_query_regressions: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      detectar_duplicidades_financeiras: {
        Args: { p_empresa_id: string; p_tabela?: string }
        Returns: {
          contraparte_id: string
          data_vencimento: string
          entidade_tipo: string
          ids: string[]
          numero_documento: string
          ocorrencias: number
          valor: number
          valor_total: number
        }[]
      }
      drop_old_partitions: {
        Args: { p_retention_months: number; p_table: string }
        Returns: Json
      }
      duplicate_saved_filter: {
        Args: { _new_name?: string; _source_id: string }
        Returns: string
      }
      emitir_token_reset_senha: {
        Args: { p_ttl_minutos?: number; p_user_email: string }
        Returns: string
      }
      emitir_verificacao_email: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      empresa_acessivel: { Args: { _empresa_id: string }; Returns: boolean }
      empresa_membro_ativo: { Args: { _empresa_id: string }; Returns: boolean }
      empresa_padrao_id: { Args: Record<PropertyKey, never>; Returns: string }
      encerrar_ausencia_alcada: { Args: { p_id: string }; Returns: undefined }
      enqueue_webhook_retry: {
        Args: {
          p_error: string
          p_event_type: string
          p_external_id: string
          p_headers?: Json
          p_log_id: string
          p_payload: Json
          p_source: string
        }
        Returns: {
          action: string
          attempts: number
          next_retry_at: string
        }[]
      }
      ensure_monthly_partitions: {
        Args: {
          p_months_back?: number
          p_months_forward?: number
          p_table: string
        }
        Returns: number
      }
      escalate_stale_integrity_alerts:
        | { Args: Record<PropertyKey, never>; Returns: Json }
        | { Args: { p_age?: string }; Returns: Json }
      evento_inbox_processar: {
        Args: { p_evento_id: string; p_processar?: string }
        Returns: Json
      }
      eventos_cron_valido: { Args: { p_token: string }; Returns: boolean }
      eventos_destino_ativar: {
        Args: { p_ativo: boolean; p_nome: string }
        Returns: boolean
      }
      eventos_destino_salvar: {
        Args: {
          p_ativo?: boolean
          p_max_tentativas?: number
          p_nome: string
          p_segredo_env: string
          p_tipos: string[]
          p_url: string
        }
        Returns: string
      }
      eventos_finalizar: {
        Args: {
          p_destino: string
          p_erro?: string
          p_evento_id: string
          p_ok: boolean
        }
        Returns: string
      }
      eventos_painel_destino_ativar: {
        Args: { p_ativo: boolean; p_nome: string }
        Returns: boolean
      }
      eventos_painel_destino_salvar: {
        Args: {
          p_ativo?: boolean
          p_max_tentativas?: number
          p_nome: string
          p_segredo_env: string
          p_tipos: string[]
          p_url: string
        }
        Returns: string
      }
      eventos_painel_destinos: {
        Args: Record<PropertyKey, never>
        Returns: {
          ativo: boolean
          criado_em: string
          entregues: number
          max_tentativas: number
          mortos: number
          nome: string
          pendentes: number
          segredo_env: string
          tipos: string[]
          ultima_entrega_em: string
          ultimo_erro: string
          url: string
        }[]
      }
      eventos_painel_entrada_erros: {
        Args: { p_limite?: number; p_resolvidos?: boolean }
        Returns: {
          erro: string
          evento_id: string
          origem: string
          primeiro_em: string
          processado_em: string
          recebido_em: string
          resolvido_em: string
          tentativas: number
          tipo: string
          ultimo_em: string
        }[]
      }
      eventos_painel_fila: {
        Args: { p_limite?: number; p_status?: string }
        Returns: {
          destino: string
          entregue_em: string
          evento_id: string
          ocorrido_em: string
          origem: string
          proxima_tentativa_em: string
          reservado_em: string
          status: string
          tentativas: number
          tipo: string
          ultimo_erro: string
        }[]
      }
      eventos_painel_reenfileirar: {
        Args: { p_destino: string; p_evento_id: string }
        Returns: string
      }
      eventos_painel_reprocessar_entrada: {
        Args: { p_evento_id: string }
        Returns: boolean
      }
      eventos_painel_resumo: { Args: Record<PropertyKey, never>; Returns: Json }
      eventos_publicar: {
        Args: {
          p_chave_unica?: string
          p_dados?: Json
          p_ids?: Json
          p_origem: string
          p_tipo: string
          p_versao?: number
        }
        Returns: string
      }
      eventos_receber: {
        Args: {
          p_dados: Json
          p_evento_id: string
          p_ids: Json
          p_ocorrido_em: string
          p_origem: string
          p_processar?: string
          p_tipo: string
        }
        Returns: boolean
      }
      eventos_reenfileirar: {
        Args: { p_destino?: string; p_evento_id: string }
        Returns: number
      }
      eventos_reenviar_janela: {
        Args: { p_ate: string; p_de: string; p_destino: string }
        Returns: number
      }
      eventos_reprocessar_entrada: {
        Args: { p_evento_id: string }
        Returns: boolean
      }
      eventos_reprocessar_sem_tratador: {
        Args: { p_desde?: string; p_limite?: number; p_tipo?: string }
        Returns: number
      }
      eventos_republicar_sem_destino: {
        Args: { p_limite?: number; p_tipo?: string }
        Returns: number
      }
      eventos_reservar_lote: { Args: { p_limite?: number }; Returns: Json }
      eventos_rota_testar: {
        Args: { p_destino?: string; p_origem: string }
        Returns: Json
      }
      eventos_segredo_destino: { Args: { p_nome: string }; Returns: string }
      eventos_tratador_do_sistema: {
        Args: { p_evento_id: string }
        Returns: Json
      }
      exec_sql: { Args: { sql: string }; Returns: Json }
      export_asaas_audit_csv: {
        Args: { p_empresa_id: string }
        Returns: string
      }
      faixa_simples_reparticao_valida: {
        Args: { p_reparticao: Json }
        Returns: boolean
      }
      fe_error_signature: {
        Args: { p_component?: string; p_message: string }
        Returns: string
      }
      fn_balancete: {
        Args: {
          p_data_fim: string
          p_data_inicio: string
          p_empresa_id: string
          p_nivel_max?: number
        }
        Returns: {
          aceita_lancamento: boolean
          codigo: string
          conta_id: string
          creditos: number
          debitos: number
          natureza: string
          nivel: number
          nome: string
          saldo_anterior: number
          saldo_final: number
          tipo: string
        }[]
      }
      fn_indices_contabeis:
        | {
            Args: { p_competencia: string; p_empresa_id: string }
            Returns: Json
          }
        | {
            Args: {
              p_data_fim: string
              p_data_inicio: string
              p_empresa_id: string
            }
            Returns: {
              ativo_circulante: number
              ativo_nao_circulante: number
              ativo_total: number
              clientes: number
              cmv: number
              deducoes_receita: number
              dias_periodo: number
              disponibilidades: number
              estoques: number
              fornecedores: number
              imobilizado: number
              lucro_liquido: number
              passivo_circulante: number
              passivo_nao_circulante: number
              patrimonio_liquido: number
              realizavel_lp: number
              receita_bruta: number
              receita_liquida: number
            }[]
          }
      fn_livro_razao: {
        Args: {
          p_conta_id: string
          p_data_fim?: string
          p_data_inicio?: string
          p_empresa_id: string
        }
        Returns: {
          data_lancamento: string
          descricao: string
          saldo_acumulado: number
          tipo: string
          valor: number
        }[]
      }
      fn_norm_conta_codigo: { Args: { p_codigo: string }; Returns: string }
      gate_25_policies_sem_tenant: {
        Args: Record<PropertyKey, never>
        Returns: {
          cmd: string
          policy_name: string
          tabela: string
          vinculo: string
        }[]
      }
      gate_27_secdef_sem_search_path: {
        Args: Record<PropertyKey, never>
        Returns: {
          argumentos: string
          funcao: string
          motivo: string
        }[]
      }
      gate_29_rpc_sem_escopo_empresa: {
        Args: Record<PropertyKey, never>
        Returns: {
          funcao: string
          tabelas: string
        }[]
      }
      gate_30_views_inseguras: {
        Args: Record<PropertyKey, never>
        Returns: {
          motivo: string
          objeto: string
          tipo: string
        }[]
      }
      gate_31_tenant_sem_indice: {
        Args: Record<PropertyKey, never>
        Returns: {
          motivo: string
          tabela: string
        }[]
      }
      gate_32_pii_sem_mascara: {
        Args: Record<PropertyKey, never>
        Returns: {
          coluna: string
          motivo: string
          objeto: string
        }[]
      }
      gate_33_indices_redundantes: {
        Args: Record<PropertyKey, never>
        Returns: {
          indice_equivalente: string
          indice_redundante: string
          motivo: string
          tabela: string
        }[]
      }
      gate_34_indices_nao_utilizados: {
        Args: { _min_dias?: number }
        Returns: {
          dias_observados: number
          indice: string
          tabela: string
          tamanho_kb: number
        }[]
      }
      gate_35_tabelas_sem_retencao: {
        Args: Record<PropertyKey, never>
        Returns: {
          coluna_temporal: string
          tabela: string
          tamanho: string
        }[]
      }
      generate_reconciliation_suggestions: {
        Args: {
          p_empresa_id: string
          p_transaction_date: string
          p_transaction_id?: string
          p_transaction_value: number
        }
        Returns: Json
      }
      gerar_alertas_pendencias_conciliacao: {
        Args: { p_dias_limite?: number }
        Returns: number
      }
      gerar_alertas_vencimento: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      gerar_contas_recorrentes: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      gerar_darf_retencoes: {
        Args: {
          p_codigo_receita: string
          p_competencia: string
          p_data_vencimento: string
          p_descricao_receita: string
          p_empresa_id: string
          p_retencoes_ids: string[]
        }
        Returns: {
          alerta_id: string | null
          codigo_barras: string | null
          codigo_receita: string | null
          competencia: string | null
          created_at: string | null
          data_pagamento: string | null
          data_vencimento: string | null
          descricao_receita: string | null
          empresa_id: string | null
          id: string
          linha_digitavel: string | null
          periodo_apuracao: string | null
          retencoes_ids: string[]
          status: string
          updated_at: string
          valor_juros: number
          valor_multa: number
          valor_principal: number | null
          valor_total: number | null
        }
        SetofOptions: {
          from: "*"
          to: "darfs"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      gerar_numero_acordo: { Args: Record<PropertyKey, never>; Returns: string }
      gerar_sigla_empresa: { Args: { _nome: string }; Returns: string }
      get_acessos_suspeitos: {
        Args: { _horas?: number; _somente_abertos?: boolean }
        Returns: {
          baseline: number | null
          created_at: string
          details: Json | null
          detalhes: NonNullable<Json>
          empresa_id: string | null
          event_type: string | null
          id: string
          ip_address: unknown
          janela_fim: string
          janela_inicio: string
          ocorrencias: number
          revisado_em: string | null
          revisado_por: string | null
          severidade: string
          table_name: string | null
          tipo: string
          user_agent: string | null
          user_email: string | null
          user_id: string | null
        }[]
        SetofOptions: {
          from: "*"
          to: "acessos_suspeitos"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      get_active_uapi_token: {
        Args: Record<PropertyKey, never>
        Returns: {
          access_token: string
          needs_refresh: boolean
          refresh_token: string
          token_age_hours: number
          user_fid: string
        }[]
      }
      get_asaas_payment_stats: { Args: { p_empresa_id: string }; Returns: Json }
      get_bloat_history: {
        Args: { p_days?: number }
        Returns: {
          created_at: string
          dead_ratio_pct: number
          details: string
          id: string
          severity: string
          table_name: string
        }[]
      }
      get_bloat_snapshots: {
        Args: { p_days?: number; p_table_name?: string }
        Returns: {
          autovacuum_count: number
          dead_ratio_pct: number
          dead_rows: number
          last_autovacuum: string
          live_rows: number
          snapshot_date: string
          table_name: string
          total_size_bytes: number
          total_size_pretty: string
        }[]
      }
      get_catalogos_tributarios_health: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      get_catalogos_tributarios_history: {
        Args: { _dias?: number }
        Returns: {
          avisos: number
          criticos: number
          dia: string
          infos: number
          saudavel: boolean
          total_invariantes: number
        }[]
      }
      get_cobertura_fiscal_uf: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      get_cron_jobs: {
        Args: Record<PropertyKey, never>
        Returns: {
          active: boolean
          command: string
          database: string
          jobid: number
          jobname: string
          nodename: string
          nodeport: number
          schedule: string
          username: string
        }[]
      }
      get_cron_run_history: {
        Args: { p_job_name?: string; p_limit?: number }
        Returns: Json
      }
      get_db_gate_findings: {
        Args: { p_gate: string }
        Returns: {
          detalhe: string
          extra: string
          gate: string
          motivo: string
          objeto: string
        }[]
      }
      get_frontend_error_groups: {
        Args: { p_desde?: string; p_limit?: number; p_severity?: string }
        Returns: {
          assinatura: string
          exemplo_mensagem: string
          ocorrencias: number
          primeira_ocorrencia: string
          severity: string
          ultima_ocorrencia: string
          urls_distintas: number
          usuarios_afetados: number
        }[]
      }
      get_frontend_error_occurrences: {
        Args: { p_assinatura: string; p_desde?: string; p_limit?: number }
        Returns: {
          created_at: string
          error_message: string
          error_stack: string
          id: string
          metadata: Json
          severity: string
          url: string
          user_agent: string
          user_id: string
        }[]
      }
      get_integrity_alerts: {
        Args: { p_incluir_resolvidos?: boolean; p_limit?: number }
        Returns: {
          affected_count: number
          alert_hour: string
          created_at: string
          domain: string
          id: string
          invariant: string
          reason: string
          resolved_at: string
          resolved_reason: string
          sample_ids: string[]
          severity: string
        }[]
      }
      get_isolamento_tenant_findings: {
        Args: Record<PropertyKey, never>
        Returns: {
          detalhe: string
          extra: string
          gate: string
          objeto: string
        }[]
      }
      get_lockout_details: {
        Args: { _email: string }
        Returns: {
          is_locked: boolean
          lockout_count: number
          remaining_minutes: number
        }[]
      }
      get_performance_alerts:
        | {
            Args: { p_days?: number; p_severity?: string; p_source?: string }
            Returns: {
              alert_hour: string
              alert_key: string
              baseline_value: number
              created_at: string
              current_value: number
              id: string
              metadata: Json
              query_snippet: string
              ratio: number
              reason: string
              sample_count: number
              severity: string
              source: string
            }[]
          }
        | {
            Args: {
              p_days?: number
              p_incluir_resolvidos?: boolean
              p_severity?: string
              p_source?: string
            }
            Returns: {
              alert_hour: string
              alert_key: string
              baseline_value: number
              created_at: string
              current_value: number
              id: string
              metadata: Json
              query_snippet: string
              ratio: number
              reason: string
              resolved_at: string
              resolved_reason: string
              sample_count: number
              severity: string
              source: string
            }[]
          }
      get_performance_alerts_weekly: {
        Args: { p_weeks?: number }
        Returns: {
          alert_count: number
          avg_current_ms: number
          avg_ratio: number
          delta_pct_vs_prev_week: number
          distinct_keys: number
          max_current_ms: number
          max_ratio: number
          refreshed_at: string
          severity: string
          source: string
          total_samples: number
          week_start: string
        }[]
      }
      get_retencao_politicas_status: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      get_retencoes_pendentes_count: {
        Args: { p_empresa_id: string }
        Returns: number
      }
      get_retention_history: {
        Args: { p_days?: number }
        Returns: {
          completed_at: string
          duration_ms: number
          error_message: string
          executed_at: string
          partitions_dropped: number
          per_table: Json
          skipped: boolean
          success: boolean
          total_deleted: number
        }[]
      }
      get_silenciamentos_expirando: {
        Args: { p_horas?: number }
        Returns: {
          alertas_enviados: number
          assinatura: string
          exemplo_mensagem: string
          horas_restantes: number
          ja_expirou: boolean
          ocorrencias_no_ultimo_alerta: number
          severity: string
          silenciado_ate: string
        }[]
      }
      get_table_bloat: {
        Args: Record<PropertyKey, never>
        Returns: {
          analyze_count: number
          autoanalyze_count: number
          autovacuum_count: number
          dead_ratio_pct: number
          dead_rows: number
          last_analyze: string
          last_autoanalyze: string
          last_autovacuum: string
          last_vacuum: string
          live_rows: number
          schemaname: unknown
          table_name: unknown
          table_size_pretty: string
          total_size_bytes: number
          total_size_pretty: string
          vacuum_count: number
        }[]
      }
      get_ultima_carga_fiscal: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      get_user_permissions: { Args: { user_id: string }; Returns: string[] }
      get_user_roles: { Args: { user_id: string }; Returns: string[] }
      has_any_role: {
        Args: {
          _roles: Database["public"]["Enums"]["app_role"][]
          _user_id: string
        }
        Returns: boolean
      }
      has_permission: {
        Args: { _permission_name: string; _user_id: string }
        Returns: boolean
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      increment_failed_attempts: {
        Args: { _email: string }
        Returns: undefined
      }
      increment_pix_template_uso: {
        Args: { p_template_id: string }
        Returns: undefined
      }
      internal_job_secret: { Args: Record<PropertyKey, never>; Returns: string }
      invocar_digest_conformidade: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      invocar_digest_silenciamentos: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      invocar_regua_cobranca: { Args: { p_dry_run?: boolean }; Returns: number }
      invocar_sincronizar_espelho: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      is_country_allowed_for_login: {
        Args: { _country: string }
        Returns: boolean
      }
      is_country_blocked: { Args: { _country_code: string }; Returns: boolean }
      is_ip_allowed_for_login: { Args: { _ip: unknown }; Returns: boolean }
      is_ip_blocked: { Args: { p_ip_address: unknown }; Returns: boolean }
      is_ip_whitelisted: { Args: { _ip_address: unknown }; Returns: boolean }
      is_known_device: {
        Args: { _fingerprint: string; _user_id: string }
        Returns: boolean
      }
      is_org_membro: {
        Args: { _org_id: string; _user_id: string }
        Returns: boolean
      }
      is_org_responsavel: {
        Args: { _org_id: string; _user_id: string }
        Returns: boolean
      }
      is_token_valid: {
        Args: { p_token_hash: string }
        Returns: {
          expires_in_seconds: number
          is_valid: boolean
          user_id: string
        }[]
      }
      is_user_admin: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_user_locked: { Args: { _email: string }; Returns: boolean }
      liberados_pela_dupla: {
        Args: Record<PropertyKey, never>
        Returns: {
          assinaram: string
          conta_pagar_id: string
          descricao: string
          fornecedor_nome: string
          libera_em: string
          valor: number
        }[]
      }
      listar_auditoria_reset_senha: {
        Args: { p_limite?: number }
        Returns: {
          emitido_em: string
          expira_em: string
          id: string
          ip_origem: string
          token_final: string
          usado_em: string
          user_email: string
        }[]
      }
      log_audit: {
        Args: {
          p_action: string
          p_details?: string
          p_new_data?: Json
          p_old_data?: Json
          p_record_id: string
          p_table_name: string
        }
        Returns: string
      }
      log_rpc_observability_call: {
        Args: {
          _duration_ms: number
          _error_message?: string
          _error_sqlstate?: string
          _function_name: string
          _meta?: Json
          _success: boolean
        }
        Returns: undefined
      }
      log_sso_onboarding_event: {
        Args: {
          _context?: Json
          _email: string
          _error_code?: string
          _error_message?: string
          _event_type: string
          _provider_id?: string
          _success?: boolean
        }
        Returns: undefined
      }
      maintain_monthly_partitions: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      marcar_ausencia_alcada: {
        Args: {
          p_fim: string
          p_inicio: string
          p_motivo?: string
          p_user_id?: string
        }
        Returns: string
      }
      marcar_contas_vencidas: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      mascarar_chave_pix: { Args: { p_chave: string }; Returns: string }
      monitor_table_bloat: { Args: Record<PropertyKey, never>; Returns: Json }
      nfe_apply_manifestacao: {
        Args: {
          p_chave: string
          p_codigo_evento: string
          p_data_evento: string
          p_justificativa: string
          p_motivo_retorno: string
          p_novo_status: Database["public"]["Enums"]["nfe_manifestacao_status"]
          p_protocolo: string
          p_raw?: Json
          p_sequencial: number
          p_status_retorno: string
          p_tipo_evento: string
        }
        Returns: Json
      }
      nfe_create_conta_pagar_from_nfe: {
        Args: {
          p_categoria_id?: string
          p_data_vencimento?: string
          p_nfe_id: string
        }
        Returns: Json
      }
      nfe_link_conta_pagar: {
        Args: { p_conta_pagar_id: string; p_nfe_id: string }
        Returns: Json
      }
      nfe_suggest_contas_pagar: {
        Args: { p_nfe_id: string }
        Returns: {
          conta_pagar_id: string
          data_vencimento: string
          descricao: string
          fornecedor_cnpj: string
          fornecedor_nome: string
          match_motivo: string
          score: number
          status: string
          valor: number
        }[]
      }
      nfe_unlink_conta_pagar: { Args: { p_nfe_id: string }; Returns: Json }
      obter_totais_movimentacoes: {
        Args: {
          p_end: string
          p_search?: string
          p_start: string
          p_tipo?: string
        }
        Returns: {
          total_entradas: number
          total_saidas: number
        }[]
      }
      pagamentos_da_conta: { Args: { p_conta_pagar_id: string }; Returns: Json }
      pagar_darf_retencoes: {
        Args: { p_darf_id: string; p_data_pagamento: string }
        Returns: {
          alerta_id: string | null
          codigo_barras: string | null
          codigo_receita: string | null
          competencia: string | null
          created_at: string | null
          data_pagamento: string | null
          data_vencimento: string | null
          descricao_receita: string | null
          empresa_id: string | null
          id: string
          linha_digitavel: string | null
          periodo_apuracao: string | null
          retencoes_ids: string[]
          status: string
          updated_at: string
          valor_juros: number
          valor_multa: number
          valor_principal: number | null
          valor_total: number | null
        }
        SetofOptions: {
          from: "*"
          to: "darfs"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      pedir_cancelar_transferencia: {
        Args: { p_motivo: string; p_transferencia_id: string }
        Returns: string
      }
      pedir_desfazer_pagamento: {
        Args: { p_motivo: string; p_movimentacao_id: string }
        Returns: string
      }
      pessoas_da_alcada: {
        Args: Record<PropertyKey, never>
        Returns: {
          nome: string
          papeis: string[]
          user_id: string
        }[]
      }
      pode_ver_dado_sensivel: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      processar_fila_cobrancas: {
        Args: { p_limite?: number }
        Returns: {
          canal: string
          cliente_nome: string
          conta_receber_id: string
          destinatario: string
          etapa: string
          fila_id: string
          mensagem: string
        }[]
      }
      processar_regua_cobranca: {
        Args: { p_empresa_id?: string; p_simulate?: boolean }
        Returns: Json
      }
      profile_sensitive_fields_unchanged: {
        Args: {
          _empresa_id: string
          _profile_id: string
          _role: string
          _user_id: string
        }
        Returns: boolean
      }
      promo_tarefas_agenda_saude: {
        Args: Record<PropertyKey, never>
        Returns: {
          agendado: boolean
          ativo: boolean
          nome: string
          ultima_execucao: string
          ultimo_status: string
        }[]
      }
      provisionar_usuario: { Args: { _user_id: string }; Returns: undefined }
      provisionar_usuario_atual: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      pulso: { Args: Record<PropertyKey, never>; Returns: Json }
      purge_old_rows: {
        Args: {
          p_batch?: number
          p_column: string
          p_days: number
          p_max_batches?: number
          p_table: unknown
          p_where?: string
        }
        Returns: number
      }
      quem_pediu_aprovacao: {
        Args: { p_solicitacoes: string[] }
        Returns: {
          nome: string
          solicitacao_id: string
        }[]
      }
      r2top5_limpa_tentativas: { Args: { p_email: string }; Returns: undefined }
      r2top5_registra_tentativa_falha: {
        Args: { p_email: string; p_ip_address?: unknown; p_user_agent?: string }
        Returns: {
          bloqueado: boolean
          motivo: string
          tentativas: number
        }[]
      }
      rate_limit_check: {
        Args: {
          _endpoint: string
          _ip: unknown
          _limit: number
          _user_agent?: string
          _window_seconds?: number
        }
        Returns: {
          contagem: number
          permitido: boolean
        }[]
      }
      recarregar_seeds_fiscais: { Args: { p_motivo?: string }; Returns: Json }
      record_failed_login: {
        Args: { p_email: string; p_ip_address?: unknown }
        Returns: {
          is_now_locked: boolean
          lockout_seconds: number
          total_attempts: number
        }[]
      }
      record_failed_login_v2: {
        Args: { p_email: string; p_ip_address?: unknown; p_user_agent?: string }
        Returns: {
          attempt_count: number
          is_locked: boolean
          is_suspicious: boolean
          lockout_seconds: number
        }[]
      }
      refresh_performance_alerts_weekly: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      registrar_auditoria_config: {
        Args: { _detalhes?: Json; _empresa_id?: string; _tipo_acao: string }
        Returns: undefined
      }
      registrar_bloqueio_duplicidade_pagar_remoto: {
        Args: {
          p_conflito_id: string
          p_dados: Json
          p_documento: string
          p_empresa_id: string
          p_fornecedor_id: string
          p_valor: number
          p_vencimento: string
        }
        Returns: undefined
      }
      registrar_bloqueio_duplicidade_regra_remoto: {
        Args: {
          p_campos: Json
          p_dados: Json
          p_documento: string
          p_empresa_id: string
          p_fornecedor_id: string
          p_motivo: string
          p_valor: number
          p_vencimento: string
        }
        Returns: undefined
      }
      registrar_comprovante_pagamento_pix: {
        Args: {
          p_caminho: string
          p_data_pagamento?: string
          p_mime: string
          p_sha256: string
          p_tamanho_bytes: number
          p_transferencia_id: string
          p_url_assinada: string
          p_url_expira_em: string
        }
        Returns: Json
      }
      registrar_devolucao_sinal: {
        Args: {
          p_conta_receber_id: string
          p_data_prevista?: string
          p_motivo: string
        }
        Returns: Json
      }
      registrar_evento_cobranca: {
        Args: {
          p_canal?: string
          p_conta_id: string
          p_destinatario?: string
          p_evento: string
          p_mensagem?: string
          p_metadata?: Json
        }
        Returns: string
      }
      registrar_evento_pagar: {
        Args: {
          p_conta_id: string
          p_mensagem: string
          p_metadata?: Json
          p_tipo: string
        }
        Returns: undefined
      }
      registrar_evento_receber:
        | {
            Args: {
              p_conta_id: string
              p_detalhes?: Json
              p_evento?: string
              p_mensagem?: string
              p_metadata?: Json
              p_tipo?: string
            }
            Returns: undefined
          }
        | {
            Args: { p_conta_id: string; p_detalhes?: Json; p_evento: string }
            Returns: string
          }
      registrar_nfe_com_creditos: {
        Args: {
          p_creditos?: Json
          p_empresa_id: string
          p_itens?: Json
          p_nota: Json
        }
        Returns: {
          chave_acesso: string | null
          cliente_cnpj: string | null
          cliente_nome: string | null
          created_at: string | null
          data_emissao: string | null
          deleted_at: string | null
          empresa_id: string | null
          id: string
          numero: string | null
          serie: string | null
          status: string | null
          updated_at: string
          v_bc_ibscbs: number | null
          v_cbs: number | null
          v_ibs: number | null
          v_ibs_mun: number | null
          v_ibs_uf: number | null
          v_is: number | null
          valor_desconto: number
          valor_frete: number
          valor_icms: number | null
          valor_produtos: number | null
          valor_total: number | null
          xml_url: string | null
        }
        SetofOptions: {
          from: "*"
          to: "notas_fiscais"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      registrar_pagamento_nao_realizado: {
        Args: { p_conta_pagar_id: string; p_detalhe?: string; p_motivo: string }
        Returns: string
      }
      registrar_pagamento_titulo: {
        Args: {
          p_conta_bancaria_id?: string
          p_conta_pagar_id: string
          p_data?: string
          p_expected_updated_at?: string
          p_observacoes?: string
          p_valor: number
        }
        Returns: undefined
      }
      registrar_recebimento_titulo: {
        Args: {
          p_conta_bancaria_id?: string
          p_conta_receber_id: string
          p_data?: string
          p_expected_updated_at?: string
          p_observacoes?: string
          p_ref_origem?: string
          p_valor: number
        }
        Returns: boolean
      }
      reprocess_dlq: {
        Args: { p_dlq_id: string; p_notes?: string }
        Returns: string
      }
      reprocessar_creditos_nfe: {
        Args: { p_chave_acesso: string; p_creditos: Json }
        Returns: Json
      }
      reprocessar_evento_recebido: {
        Args: { p_evento_id: string }
        Returns: boolean
      }
      reservar_pix_fornecedor: {
        Args: {
          p_chave_informada?: string
          p_confirmar_duplicado?: boolean
          p_conta_pagar_id: string
          p_descricao?: string
          p_empresa_id: string
          p_idempotency_key: string
          p_user_id: string
          p_valor: number
        }
        Returns: Json
      }
      reset_failed_attempts: { Args: { _email: string }; Returns: undefined }
      resolve_integrity_alert:
        | { Args: { p_alert_id: string }; Returns: boolean }
        | {
            Args: { p_alert_id: string; p_resolution: string }
            Returns: boolean
          }
      resolve_sso_providers_for_domain: {
        Args: { p_domain: string }
        Returns: {
          force_sso_for_domains: boolean
          id: string
          nome: string
          ordem: number
          preset: string
          tipo: string
        }[]
      }
      resolver_bloqueio_duplicidade: {
        Args: { p_acao: string; p_bloqueio_id: string; p_observacao?: string }
        Returns: {
          agente: string | null
          campos_conflitantes: Json | null
          cnpj_fornecedor: string | null
          created_at: string | null
          dados_tentativa: Json | null
          empresa_id: string | null
          fornecedor_nome: string | null
          id: string
          ip_origem: string | null
          match_type: string | null
          mes_vencimento: string | null
          motivo: string | null
          motivo_bloqueio: string | null
          nivel_criticidade: string | null
          numero_documento: string | null
          observacao_resolucao: string | null
          resolvido_em: string | null
          resolvido_por: string | null
          status: string | null
          tabela: string | null
          transacao_id: string | null
          usuario_id: string | null
          valor_bloqueado: number | null
        }
        SetofOptions: {
          from: "*"
          to: "bloqueios_duplicidade"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      resolver_pagamento_nao_realizado: {
        Args: { p_id: string; p_resolucao: string }
        Returns: undefined
      }
      rotinas_do_dia: { Args: Record<PropertyKey, never>; Returns: Json }
      run_daily_cleanup: { Args: Record<PropertyKey, never>; Returns: Json }
      run_daily_cleanup_with_logging: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      run_integrity_cycle: { Args: Record<PropertyKey, never>; Returns: Json }
      run_observability_rpc: {
        Args: { _function_name: string }
        Returns: undefined
      }
      saldo_aberto_titulo: {
        Args: { p_conta_pagar_id?: string; p_conta_receber_id?: string }
        Returns: number
      }
      salvar_nfe_autorizada: {
        Args: { p_empresa_id: string; p_itens: Json; p_nota: Json }
        Returns: Json
      }
      sefaz_cursor_advance: {
        Args: {
          p_ambiente: Database["public"]["Enums"]["sefaz_ambiente"]
          p_cnpj: string
          p_erro?: string
          p_max_nsu?: number
          p_novo_nsu: number
          p_status?: string
        }
        Returns: {
          advanced: boolean
          ultimo_nsu: number
        }[]
      }
      sefaz_detect_nsu_gaps: { Args: { p_max_gap?: number }; Returns: number }
      sefaz_detect_stuck_cursors: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      sefaz_process_batch: {
        Args: {
          p_ambiente: string
          p_cnpj: string
          p_docs: Json
          p_empresa_id: string
          p_erro: string
          p_max_nsu: number
          p_novo_nsu: number
          p_status: string
        }
        Returns: Json
      }
      sefaz_run_observability_checks: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      segredo_cron: { Args: { p_chave: string }; Returns: string }
      silenciar_alerta_erro_frontend: {
        Args: { p_assinatura: string; p_horas?: number; p_motivo?: string }
        Returns: {
          alertas_enviados: number
          alerted: boolean | null
          assinatura: string
          count: number | null
          created_at: string
          exemplo_mensagem: string | null
          first_seen: string | null
          id: string
          last_seen: string | null
          ocorrencias_no_ultimo_alerta: number
          primeiro_alerta_em: string
          severity: string
          signature: string
          silenced_until: string | null
          silenciado_ate: string | null
          ultimo_alerta_em: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "frontend_error_alert_state"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      situacao_aprovacao_conta: {
        Args: { p_conta_pagar_id: string; p_dia?: string }
        Returns: Json
      }
      snapshot_table_bloat: { Args: Record<PropertyKey, never>; Returns: Json }
      solicitacao_aprovacao_visivel: {
        Args: {
          p_conta_pagar_id: string
          p_entidade_id: string
          p_entidade_tipo: string
          p_solicitante_id: string
        }
        Returns: boolean
      }
      status_token_reset_senha: {
        Args: Record<PropertyKey, never>
        Returns: {
          emitido_em: string
          expira_em: string
          usado_em: string
          valido: boolean
        }[]
      }
      tarefas_abrir_papel_vago: {
        Args: {
          p_escopo: string
          p_evento_id: string
          p_papel: string
          p_sistema: string
          p_sistema_papel: string
          p_time_id: string
        }
        Returns: string
      }
      tarefas_ajustar_para_janela: {
        Args: {
          p_abre?: string
          p_fecha?: string
          p_feriados?: string[]
          p_fuso?: string
          p_instante: string
        }
        Returns: string
      }
      tarefas_andar_dias_uteis: {
        Args: {
          p_dia: string
          p_feriados: string[]
          p_n: number
          p_sentido: number
        }
        Returns: string
      }
      tarefas_api_atualizar: {
        Args: {
          p_autor_id: string
          p_patch: Json
          p_tarefa_id: string
          p_versao: number
        }
        Returns: Json
      }
      tarefas_api_listar: {
        Args: { p_desde_seq?: number; p_responsavel_id: string }
        Returns: Json
      }
      tarefas_aplicar_acesso: {
        Args: { p_dados: Json; p_evento_id: string; p_tipo: string }
        Returns: Json
      }
      tarefas_aplicar_carteira: {
        Args: { p_dados: Json; p_evento_id: string }
        Returns: Json
      }
      tarefas_aplicar_colaborador: {
        Args: { p_dados: Json; p_tipo: string }
        Returns: Json
      }
      tarefas_aplicar_ferias: {
        Args: { p_dados: Json; p_tipo: string }
        Returns: Json
      }
      tarefas_avaliar_condicao: {
        Args: { p_condicao: Json; p_dados: Json }
        Returns: boolean
      }
      tarefas_avaliar_folha: {
        Args: { c: Json; p_dados: Json }
        Returns: boolean
      }
      tarefas_condicao_data: { Args: { p_valor: Json }; Returns: string }
      tarefas_condicao_valida: {
        Args: { p_cond: Json; p_nivel?: number }
        Returns: boolean
      }
      tarefas_config: {
        Args: { p_chave: string; p_padrao: Json }
        Returns: Json
      }
      tarefas_cronometro: {
        Args: { p_acao: string; p_minutos?: number; p_tarefa_id: string }
        Returns: Json
      }
      tarefas_dados_por_item: {
        Args: { p_dados: Json; p_para_cada: string }
        Returns: Json[]
      }
      tarefas_dia_util: {
        Args: { p_data: string; p_feriados: string[] }
        Returns: boolean
      }
      tarefas_dias_uteis_entre: {
        Args: { p_a: string; p_b: string; p_feriados: string[] }
        Returns: number
      }
      tarefas_disponivel: {
        Args: { p_colaborador_id: string }
        Returns: boolean
      }
      tarefas_eh_dia_util: { Args: { p_data: string }; Returns: boolean }
      tarefas_fechar_papeis_preenchidos: {
        Args: { p_tipo: string }
        Returns: string[]
      }
      tarefas_feriados_do_espelho: {
        Args: { p_cidade?: string; p_uf?: string }
        Returns: string[]
      }
      tarefas_horas_uteis_entre: {
        Args: { p_fim: string; p_inicio: string }
        Returns: number
      }
      tarefas_meu_colaborador_id: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      tarefas_modelo_aviso_aprovar: {
        Args: { p_aprovar?: boolean; p_id: string }
        Returns: Json
      }
      tarefas_modelo_aviso_ligar: {
        Args: { p_ativo: boolean; p_id: string }
        Returns: Json
      }
      tarefas_modelo_aviso_salvar: { Args: { p_modelo: Json }; Returns: Json }
      tarefas_ocupantes: {
        Args: { p_departamento?: string; p_papel: string; p_sistema?: string }
        Returns: string[]
      }
      tarefas_origem: {
        Args: {
          p_criado_por_id: string
          p_regra_id: string
          p_responsavel_id: string
        }
        Returns: string
      }
      tarefas_pode: {
        Args: {
          p_acao: string
          p_criado_por_id: string
          p_responsavel_id: string
          p_time_id: string
        }
        Returns: boolean
      }
      tarefas_pode_aprovar_aviso: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      tarefas_pode_configurar: { Args: { p_time_id: string }; Returns: boolean }
      tarefas_pode_configurar_algum: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      tarefas_pode_mudar_prazo: {
        Args: { p_criado_por_id: string; p_responsavel_id: string }
        Returns: boolean
      }
      tarefas_pode_na_tarefa: {
        Args: { p_acao: string; p_tarefa_id: string }
        Returns: boolean
      }
      tarefas_pode_no_anexo: {
        Args: { p_acao: string; p_caminho: string }
        Returns: boolean
      }
      tarefas_pode_ver_quadro: {
        Args: { p_quadro_id: string }
        Returns: boolean
      }
      tarefas_prazo_da_regra: {
        Args: {
          p_agora?: string
          p_dados: Json
          p_regra: Omit<
            Database["public"]["Tables"]["regras_tarefa"]["Row"],
            Database["public"]["Tables"]["regras_tarefa"]["ComputedFields"]
          >
        }
        Returns: string
      }
      tarefas_prazo_horas_uteis: {
        Args: { p_horas: number; p_inicio: string }
        Returns: string
      }
      tarefas_preencher_modelo: {
        Args: { p_dados: Json; p_modelo: string }
        Returns: string
      }
      tarefas_processar_evento: {
        Args: {
          p_dados: Json
          p_evento_id: string
          p_origem: string
          p_tipo: string
        }
        Returns: Json
      }
      tarefas_proximo_dia_util: {
        Args: { p_data: string; p_feriados: string[] }
        Returns: string
      }
      tarefas_publicar_ponte: {
        Args: {
          p_prazo_anterior: string
          p_status_anterior: string
          t: Omit<
            Database["public"]["Tables"]["tarefas"]["Row"],
            Database["public"]["Tables"]["tarefas"]["ComputedFields"]
          >
        }
        Returns: string
      }
      tarefas_regra_remover: {
        Args: { p_apagar?: boolean; p_id: string }
        Returns: Json
      }
      tarefas_regra_salvar: { Args: { p_regra: Json }; Returns: Json }
      tarefas_regras_ligar: {
        Args: { p_chaves: string[]; p_ligar?: boolean; p_sistema: string }
        Returns: number
      }
      tarefas_regras_semear: { Args: { p_sistema: string }; Returns: Json }
      tarefas_regras_semente: { Args: { p_sistema?: string }; Returns: Json[] }
      tarefas_resolver_responsavel: {
        Args: {
          p_base?: string
          p_dados: Json
          p_quadro_id?: string
          p_resp: Json
          p_time_id: string
        }
        Returns: Json
      }
      tarefas_responsavel_valido: { Args: { p_resp: Json }; Returns: boolean }
      tarefas_robo_acao: {
        Args: {
          a: Json
          p_exec: Omit<
            Database["public"]["Tables"]["tarefa_robo_execucoes"]["Row"],
            Database["public"]["Tables"]["tarefa_robo_execucoes"]["ComputedFields"]
          >
          p_ordem: number
          p_robo: Omit<
            Database["public"]["Tables"]["tarefa_robos"]["Row"],
            Database["public"]["Tables"]["tarefa_robos"]["ComputedFields"]
          >
        }
        Returns: Json
      }
      tarefas_robo_acao_valida: { Args: { a: Json }; Returns: boolean }
      tarefas_robo_enfileirar: {
        Args: {
          p_chave: string
          p_dados?: Json
          p_gatilho: string
          p_robo_id: string
          p_robo_versao: number
          p_tarefa_id: string
        }
        Returns: string
      }
      tarefas_robo_executar: {
        Args: { p_agora?: string; p_execucao_id: string }
        Returns: string
      }
      tarefas_robo_ligar: {
        Args: { p_ativo: boolean; p_id: string }
        Returns: Json
      }
      tarefas_robo_salvar: { Args: { p_robo: Json }; Returns: Json }
      tarefas_robos_reprocessar: {
        Args: { p_execucao_id: string }
        Returns: boolean
      }
      tarefas_robos_rodar: {
        Args: { p_agora?: string; p_limite?: number }
        Returns: Json
      }
      tarefas_rodizio_escolher: {
        Args: {
          p_chave: string
          p_criterio: string
          p_membros: string[]
          p_quadro_id: string
          p_time_id: string
        }
        Returns: string
      }
      tarefas_somar_dias_uteis: {
        Args: { p_feriados: string[]; p_inicio: string; p_n: number }
        Returns: string
      }
      tarefas_somar_horas_uteis: {
        Args: {
          p_abre?: string
          p_fecha?: string
          p_feriados?: string[]
          p_fuso?: string
          p_horas: number
          p_inicio: string
        }
        Returns: string
      }
      tarefas_status_publicacao: {
        Args: { p_retorno: string }
        Returns: string
      }
      tarefas_subtrair_dias_uteis: {
        Args: { p_feriados: string[]; p_fim: string; p_n: number }
        Returns: string
      }
      tarefas_trata_tipo: { Args: { p_tipo: string }; Returns: boolean }
      tarefas_ultimo_dia_util_ate: {
        Args: { p_data: string; p_feriados: string[] }
        Returns: string
      }
      tarefas_valor: { Args: { p_campo: string; p_dados: Json }; Returns: Json }
      tarefas_varrer_atrasos: { Args: { p_agora?: string }; Returns: number }
      testar_aviso_externo: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      toggle_cron_job: {
        Args: { is_active: boolean; job_id: number }
        Returns: boolean
      }
      totais_contas_pagar: {
        Args: { p_centro_custo_id?: string; p_empresa_id?: string }
        Returns: {
          despesas_mes: number
          total_pagar: number
          total_vencidas_pagar: number
        }[]
      }
      totais_contas_receber: {
        Args: { p_centro_custo_id?: string; p_empresa_id?: string }
        Returns: {
          receitas_mes: number
          total_receber: number
          total_vencidas_receber: number
        }[]
      }
      usar_fornecedor_do_singu: {
        Args: { p_empresa_id: string; p_singu_empresa_id: string }
        Returns: string
      }
      use_reset_token: {
        Args: { p_ip_address?: unknown; p_token_hash: string }
        Returns: boolean
      }
      user_role_in_empresa: {
        Args: { _empresa_id: string; _user_id: string }
        Returns: Database["public"]["Enums"]["app_role"]
      }
      validar_catalogos_tributarios: {
        Args: Record<PropertyKey, never>
        Returns: {
          afetados: number
          detalhe: string
          invariante: string
          severidade: string
        }[]
      }
      validar_chave_pix_fornecedor: {
        Args: { p_chave_id: string; p_video_validacao_ref: string }
        Returns: undefined
      }
      verificar_totais_ibscbs_por_id: {
        Args: { p_nota_id: string }
        Returns: undefined
      }
      watch_cron_failures:
        | { Args: Record<PropertyKey, never>; Returns: Json }
        | {
            Args: { p_lookback_minutes?: number; p_stale_hours?: number }
            Returns: Json
          }
      webhook_claim: {
        Args: {
          p_event_type: string
          p_external_id: string
          p_max_attempts?: number
          p_payload: Json
          p_source: string
        }
        Returns: {
          already_processed: boolean
          attempts: number
          id: string
          status: string
        }[]
      }
      webhook_dequeue_retries: {
        Args: { p_limit?: number }
        Returns: {
          attempts: number
          created_at: string
          dlq_id: string | null
          error_message: string | null
          event_type: string | null
          external_id: string | null
          id: string
          last_error_at: string | null
          last_response: Json | null
          max_attempts: number
          next_retry_at: string | null
          payload: Json | null
          processed_at: string | null
          response: Json | null
          source: string | null
          status: string | null
        }[]
        SetofOptions: {
          from: "*"
          to: "webhooks_log"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      webhook_mark_failure: {
        Args: { p_error: string; p_id: string; p_retryable?: boolean }
        Returns: {
          dlq_id: string
          next_retry_at: string
          status: string
          will_retry: boolean
        }[]
      }
      webhook_mark_success: {
        Args: { p_id: string; p_response?: Json }
        Returns: undefined
      }
      webhook_replay: {
        Args: { p_id: string }
        Returns: {
          attempts: number
          created_at: string
          dlq_id: string | null
          error_message: string | null
          event_type: string | null
          external_id: string | null
          id: string
          last_error_at: string | null
          last_response: Json | null
          max_attempts: number
          next_retry_at: string | null
          payload: Json | null
          processed_at: string | null
          response: Json | null
          source: string | null
          status: string | null
        }
        SetofOptions: {
          from: "*"
          to: "webhooks_log"
          isOneToOne: true
          isSetofReturn: false
        }
      }
    }
    Enums: {
      alert_severity: "INFO" | "WARNING" | "CRITICAL"
      alert_type:
        | "DRIVER_BLOCKED"
        | "ROUTE_DEVIATION"
        | "DRIVER_STOPPED"
        | "LATE_DELIVERY"
        | "APPROVAL_REQUIRED"
        | "ORDER_CANCELLED"
      app_role:
        | "admin"
        | "manager"
        | "operator"
        | "viewer"
        | "financeiro"
        | "operacional"
        | "visualizador"
        | "contador"
      approval_priority: "LOW" | "MEDIUM" | "HIGH" | "URGENT" | "CRITICAL"
      approval_status: "PENDING" | "APPROVED" | "REJECTED"
      atividade_economica: "INDUSTRIA" | "COMERCIO" | "SERVICOS" | "MISTA"
      delivery_outcome:
        | "SUCCESS"
        | "FAILED"
        | "DAMAGED"
        | "STOLEN"
        | "LATE"
        | "WRONG_ADDRESS"
        | "CUSTOMER_UNAVAILABLE"
      driver_status:
        | "APPROVED"
        | "PENDING_APPROVAL"
        | "BLOCKED"
        | "WHITELIST"
        | "BLACKLIST"
      incident_severity: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL"
      incident_type:
        | "ROUTE_DEVIATION"
        | "LONG_STOP"
        | "LATE_DELIVERY"
        | "CUSTOMER_COMPLAINT"
        | "DAMAGE"
        | "OTHER"
      nfe_manifestacao_status:
        | "pendente"
        | "ciencia"
        | "confirmada"
        | "desconhecida"
        | "nao_realizada"
      nfe_schema_tipo:
        | "resNFe"
        | "procNFe"
        | "resEvento"
        | "procEventoNFe"
        | "resCTe"
        | "procCTe"
      nivel_risco: "BAIXO" | "MEDIO" | "ALTO"
      order_status:
        | "PENDING"
        | "MATCHED"
        | "ON_GOING"
        | "PICKED_UP"
        | "COMPLETED"
        | "CANCELLED"
        | "REJECTED"
        | "EXPIRED"
      org_papel: "RESPONSAVEL" | "ADMIN" | "MEMBRO" | "LEITOR"
      origem_credito_tributario: "xml_destacado" | "estimado" | "manual"
      prioridade_alerta: "baixa" | "media" | "alta" | "critica"
      regiao_brasil: "NORTE" | "NORDESTE" | "CENTRO_OESTE" | "SUDESTE" | "SUL"
      regime_tributario_enum:
        | "MEI"
        | "SIMPLES"
        | "PRESUMIDO"
        | "REAL"
        | "ARBITRADO"
      sefaz_ambiente: "homologacao" | "producao"
      status_workflow:
        | "IDENTIFICADO"
        | "EM_ANALISE"
        | "APROVADO"
        | "EM_EXECUCAO"
        | "CONCLUIDO"
        | "CANCELADO"
      subscription_frequencia: "imediata" | "horaria" | "diaria"
      tipo_alerta_tributario:
        | "vencimento_apuracao"
        | "vencimento_darf"
        | "vencimento_obrigacao"
        | "prazo_credito"
        | "limite_compensacao"
        | "pendencia_conciliacao"
        | "inconsistencia_fiscal"
        | "atualizacao_legislacao"
        | "split_payment"
        | "retencao_pendente"
        | "nfe_rejeitada"
        | "saldo_negativo"
      tipo_cobranca:
        | "transferencia"
        | "pix"
        | "boleto"
        | "debito_automatico"
        | "cartao_credito"
        | "cartao_debito"
        | "cheque"
        | "dinheiro"
      tipo_destinatario:
        | "CONTRIBUINTE_REVENDA"
        | "CONTRIBUINTE_USO_CONSUMO"
        | "NAO_CONTRIBUINTE"
        | "EXTERIOR"
      uf_brasil:
        | "AC"
        | "AL"
        | "AP"
        | "AM"
        | "BA"
        | "CE"
        | "DF"
        | "ES"
        | "GO"
        | "MA"
        | "MT"
        | "MS"
        | "MG"
        | "PA"
        | "PB"
        | "PR"
        | "PE"
        | "PI"
        | "RJ"
        | "RN"
        | "RS"
        | "RO"
        | "RR"
        | "SC"
        | "SP"
        | "SE"
        | "TO"
      vehicle_type: "MOTORCYCLE" | "CAR" | "VAN" | "TRUCK"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      alert_severity: ["INFO", "WARNING", "CRITICAL"],
      alert_type: [
        "DRIVER_BLOCKED",
        "ROUTE_DEVIATION",
        "DRIVER_STOPPED",
        "LATE_DELIVERY",
        "APPROVAL_REQUIRED",
        "ORDER_CANCELLED",
      ],
      app_role: [
        "admin",
        "manager",
        "operator",
        "viewer",
        "financeiro",
        "operacional",
        "visualizador",
        "contador",
      ],
      approval_priority: ["LOW", "MEDIUM", "HIGH", "URGENT", "CRITICAL"],
      approval_status: ["PENDING", "APPROVED", "REJECTED"],
      atividade_economica: ["INDUSTRIA", "COMERCIO", "SERVICOS", "MISTA"],
      delivery_outcome: [
        "SUCCESS",
        "FAILED",
        "DAMAGED",
        "STOLEN",
        "LATE",
        "WRONG_ADDRESS",
        "CUSTOMER_UNAVAILABLE",
      ],
      driver_status: [
        "APPROVED",
        "PENDING_APPROVAL",
        "BLOCKED",
        "WHITELIST",
        "BLACKLIST",
      ],
      incident_severity: ["LOW", "MEDIUM", "HIGH", "CRITICAL"],
      incident_type: [
        "ROUTE_DEVIATION",
        "LONG_STOP",
        "LATE_DELIVERY",
        "CUSTOMER_COMPLAINT",
        "DAMAGE",
        "OTHER",
      ],
      nfe_manifestacao_status: [
        "pendente",
        "ciencia",
        "confirmada",
        "desconhecida",
        "nao_realizada",
      ],
      nfe_schema_tipo: [
        "resNFe",
        "procNFe",
        "resEvento",
        "procEventoNFe",
        "resCTe",
        "procCTe",
      ],
      nivel_risco: ["BAIXO", "MEDIO", "ALTO"],
      order_status: [
        "PENDING",
        "MATCHED",
        "ON_GOING",
        "PICKED_UP",
        "COMPLETED",
        "CANCELLED",
        "REJECTED",
        "EXPIRED",
      ],
      org_papel: ["RESPONSAVEL", "ADMIN", "MEMBRO", "LEITOR"],
      origem_credito_tributario: ["xml_destacado", "estimado", "manual"],
      prioridade_alerta: ["baixa", "media", "alta", "critica"],
      regiao_brasil: ["NORTE", "NORDESTE", "CENTRO_OESTE", "SUDESTE", "SUL"],
      regime_tributario_enum: [
        "MEI",
        "SIMPLES",
        "PRESUMIDO",
        "REAL",
        "ARBITRADO",
      ],
      sefaz_ambiente: ["homologacao", "producao"],
      status_workflow: [
        "IDENTIFICADO",
        "EM_ANALISE",
        "APROVADO",
        "EM_EXECUCAO",
        "CONCLUIDO",
        "CANCELADO",
      ],
      subscription_frequencia: ["imediata", "horaria", "diaria"],
      tipo_alerta_tributario: [
        "vencimento_apuracao",
        "vencimento_darf",
        "vencimento_obrigacao",
        "prazo_credito",
        "limite_compensacao",
        "pendencia_conciliacao",
        "inconsistencia_fiscal",
        "atualizacao_legislacao",
        "split_payment",
        "retencao_pendente",
        "nfe_rejeitada",
        "saldo_negativo",
      ],
      tipo_cobranca: [
        "transferencia",
        "pix",
        "boleto",
        "debito_automatico",
        "cartao_credito",
        "cartao_debito",
        "cheque",
        "dinheiro",
      ],
      tipo_destinatario: [
        "CONTRIBUINTE_REVENDA",
        "CONTRIBUINTE_USO_CONSUMO",
        "NAO_CONTRIBUINTE",
        "EXTERIOR",
      ],
      uf_brasil: [
        "AC",
        "AL",
        "AP",
        "AM",
        "BA",
        "CE",
        "DF",
        "ES",
        "GO",
        "MA",
        "MT",
        "MS",
        "MG",
        "PA",
        "PB",
        "PR",
        "PE",
        "PI",
        "RJ",
        "RN",
        "RS",
        "RO",
        "RR",
        "SC",
        "SP",
        "SE",
        "TO",
      ],
      vehicle_type: ["MOTORCYCLE", "CAR", "VAN", "TRUCK"],
    },
  },
} as const
