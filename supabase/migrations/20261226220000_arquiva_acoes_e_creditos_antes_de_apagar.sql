-- Guardar tudo (ordem do dono): ações recomendadas e créditos tributários deixam
-- de se perder quando são substituídos.
--
-- Duas rotinas apagam e recriam: a edge `gerar-acoes-recomendadas` (troca as
-- recomendações da empresa) e o RPC `reprocessar_creditos_nfe` (troca os
-- créditos de uma NF-e, inclusive os `estornado`). Em vez de alterar cada
-- escritor, um trigger AFTER DELETE guarda a linha inteira em
-- `registros_arquivados` na mesma transação. Vale para qualquer apagamento das
-- duas tabelas (rotina, tela, cascata ou SQL manual) e nenhum leitor muda: a
-- linha arquivada não está mais na tabela de origem, logo não aparece nem soma.
--
-- Sem coluna `empresa_id` de propósito: o arquivo precisa sobreviver à exclusão
-- da empresa (sem FK). O isolamento é pela empresa gravada no próprio registro.

CREATE TABLE IF NOT EXISTS public.registros_arquivados (
  id            bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  tabela        text        NOT NULL,
  registro_id   uuid        NOT NULL,
  dados         jsonb       NOT NULL,
  arquivado_em  timestamptz NOT NULL DEFAULT now(),
  arquivado_por uuid
);

CREATE INDEX IF NOT EXISTS idx_registros_arquivados_origem
  ON public.registros_arquivados (tabela, registro_id);

ALTER TABLE public.registros_arquivados ENABLE ROW LEVEL SECURITY;

-- Só o trigger escreve; ninguém altera nem apaga pela API.
REVOKE ALL ON public.registros_arquivados FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON public.registros_arquivados TO authenticated, service_role;

DROP POLICY IF EXISTS registros_arquivados_select_admin ON public.registros_arquivados;
CREATE POLICY registros_arquivados_select_admin ON public.registros_arquivados
  FOR SELECT TO authenticated
  USING (
    public.has_role((SELECT auth.uid()), 'admin'::public.app_role)
    AND public.empresa_acessivel(NULLIF(dados->>'empresa_id', '')::uuid)
  );

COMMENT ON TABLE public.registros_arquivados IS
  'Cópia permanente das linhas removidas de acoes_recomendadas e creditos_tributarios.';

CREATE OR REPLACE FUNCTION public.arquivar_linha_removida()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_catalog'
AS $function$
BEGIN
  INSERT INTO public.registros_arquivados (tabela, registro_id, dados, arquivado_por)
  VALUES (TG_TABLE_NAME, OLD.id, to_jsonb(OLD), auth.uid());
  RETURN OLD;
END;
$function$;

REVOKE ALL ON FUNCTION public.arquivar_linha_removida() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_arquivar_removida ON public.acoes_recomendadas;
CREATE TRIGGER trg_arquivar_removida
  AFTER DELETE ON public.acoes_recomendadas
  FOR EACH ROW EXECUTE FUNCTION public.arquivar_linha_removida();

DROP TRIGGER IF EXISTS trg_arquivar_removida ON public.creditos_tributarios;
CREATE TRIGGER trg_arquivar_removida
  AFTER DELETE ON public.creditos_tributarios
  FOR EACH ROW EXECUTE FUNCTION public.arquivar_linha_removida();

-- Arquivo permanente: isento de retenção (Gate #35).
INSERT INTO public.retencao_politicas (tabela, coluna, dias, filtro, motivo) VALUES
  ('public.registros_arquivados', NULL, NULL, NULL, 'Arquivo permanente de registros substituídos: nada é apagado')
ON CONFLICT (tabela) DO NOTHING;
