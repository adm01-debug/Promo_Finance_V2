-- Substituição do Bitrix24 pelos sistemas do próprio ecossistema.
--
-- CONTEXTO MEDIDO (produção bwwbeyolnnzppeuhgkcd, 2026-12-21):
--   * as 7 tabelas `bitrix%*` têm 0 linhas;
--   * as 6 colunas de negócio (`clientes.bitrix_contact_id`,
--     `contas_receber.bitrix_deal_id`, `boletos.bitrix_id`,
--     `anomalias_detectadas.bitrix_task_id`, ...) têm 0 valores preenchidos;
--   * `alert_configurations.notify_bitrix24_task` = false nas 3 linhas;
--   * `elisao_tarefas_acionaveis` tem 5 linhas (2 pendentes, 2 em andamento,
--     1 concluida) e nenhuma delas tem `bitrix_task_id` preenchido.
--   Ou seja: o hub nunca foi conectado neste sistema. Nada de negócio mora lá,
--   mas o produto ainda prometia registrar algo no Bitrix:
--     - PDF tributário    -> Deal + comentário (e a UI oferecia "Abrir no CRM");
--     - SPED ECF/ECD      -> timeline + status do Deal + audit_logs;
--     - anomalia revisada -> Tarefa no Bitrix;
--     - boleto gerado     -> aviso ao time (hoje já sai pelo Zapp Web V2);
--     - tarefa de elisão  -> Tarefa "[RECUPERAÇÃO FISCAL]" no Bitrix.
--
-- O QUE ESTA MIGRATION FAZ
--   1. Cria o `registro_operacional` — o caderno da operação dentro do Finance.
--      Cada linha é um FATO do negócio (análise tributária, geração de SPED,
--      anomalia revisada, boleto, elisão), substituindo o "Deal/Tarefa no Bitrix".
--      Com trilha de eventos (`registro_operacional_eventos`) no lugar do
--      comentário de timeline.
--   2. Cria `registro_operacional_publicar` — publica o fato no barramento de
--      eventos (RB-004), que já existe em produção (`eventos_publicar`), para
--      que outros sistemas da malha recebam sem acoplamento direto.
--   3. Migra o que existir de `elisao_tarefas_acionaveis` (5 linhas em
--      produção) para não perder o histórico das ações fiscais em andamento.
--
-- NÃO FAZ (de propósito): não remove as colunas `bitrix_*` nem apaga as tabelas
-- `bitrix%*`. Elas ficam vazias e inertes até o cutover das telas (PR seguinte);
-- apagar coluna é irreversível e esta migration não precisa disso para entregar
-- o substituto funcionando.

-- 1. Caderno da operação -----------------------------------------------------
CREATE TABLE IF NOT EXISTS public.registro_operacional (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  empresa_id        uuid NOT NULL REFERENCES public.empresas(id) ON DELETE CASCADE,
  tipo              text NOT NULL,
  titulo            text NOT NULL,
  resumo            text,
  -- Situação do fato: aberto quando alguém precisa agir, fechado quando concluído.
  status            text NOT NULL DEFAULT 'aberto'
                    CHECK (status IN ('aberto', 'em_andamento', 'concluido', 'cancelado')),
  prioridade        text NOT NULL DEFAULT 'media'
                    CHECK (prioridade IN ('baixa', 'media', 'alta', 'urgente')),
  -- Referências ao objeto de negócio que originou o fato.
  origem_tabela     text,
  origem_id         uuid,
  valor             numeric,
  dados             jsonb NOT NULL DEFAULT '{}'::jsonb,
  responsavel_id    uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  criado_por        uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  -- Par idempotente do barramento: mesmo fato reenviado devolve o mesmo registro.
  chave_unica       text,
  concluido_em      timestamptz,
  criado_em         timestamptz NOT NULL DEFAULT now(),
  atualizado_em     timestamptz NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.registro_operacional IS
  'Substituto nativo do "Deal/Tarefa no Bitrix24": cada linha é um fato da operação do Finance (análise tributária, SPED, anomalia, boleto, elisão).';
COMMENT ON COLUMN public.registro_operacional.chave_unica IS
  'Idempotência: o mesmo fato publicado duas vezes devolve o mesmo registro (mesma ideia de chave_unica do barramento de eventos).';

-- Chave única por empresa, não global: dois tenants podem registrar o mesmo
-- documento (mesmo CNPJ, mesma competência) sem colidir entre si.
CREATE UNIQUE INDEX IF NOT EXISTS registro_operacional_empresa_chave_uidx
  ON public.registro_operacional (empresa_id, chave_unica);
CREATE INDEX IF NOT EXISTS registro_operacional_empresa_idx
  ON public.registro_operacional (empresa_id, criado_em DESC);
CREATE INDEX IF NOT EXISTS registro_operacional_tipo_idx
  ON public.registro_operacional (tipo, status, criado_em DESC);
CREATE INDEX IF NOT EXISTS registro_operacional_origem_idx
  ON public.registro_operacional (origem_tabela, origem_id);
-- FKs para auth.users nascem com indice (gate rls.fk_sem_indice).
CREATE INDEX IF NOT EXISTS registro_operacional_responsavel_idx
  ON public.registro_operacional (responsavel_id);
CREATE INDEX IF NOT EXISTS registro_operacional_criado_por_idx
  ON public.registro_operacional (criado_por);

-- Autor e datas são do banco: quem está logado não escolhe em nome de quem grava.
-- Sem sessão (edge com service_role), vale o autor que a edge informou.
CREATE OR REPLACE FUNCTION public.registro_operacional_carimba()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := (SELECT auth.uid());
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF v_uid IS NOT NULL THEN
      NEW.criado_por := v_uid;
      NEW.criado_em := now();
    END IF;
  ELSE
    NEW.criado_por := OLD.criado_por;
    NEW.criado_em := OLD.criado_em;
  END IF;
  NEW.atualizado_em := now();
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.registro_operacional_carimba() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS registro_operacional_carimba ON public.registro_operacional;
CREATE TRIGGER registro_operacional_carimba
  BEFORE INSERT OR UPDATE ON public.registro_operacional
  FOR EACH ROW EXECUTE FUNCTION public.registro_operacional_carimba();

-- Trilha do registro (substitui o comentário de timeline do Deal).
CREATE TABLE IF NOT EXISTS public.registro_operacional_eventos (
  id            bigserial PRIMARY KEY,
  registro_id   uuid NOT NULL REFERENCES public.registro_operacional(id) ON DELETE CASCADE,
  tipo          text NOT NULL,             -- criado, comentario, status, anexo, evento_recebido
  mensagem      text,
  dados         jsonb NOT NULL DEFAULT '{}'::jsonb,
  autor_id      uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  criado_em     timestamptz NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.registro_operacional_eventos IS
  'Timeline do registro_operacional: substitui o comentário/histórico que morava no Deal do Bitrix24.';

CREATE INDEX IF NOT EXISTS registro_operacional_eventos_registro_idx
  ON public.registro_operacional_eventos (registro_id, criado_em);
CREATE INDEX IF NOT EXISTS registro_operacional_eventos_autor_idx
  ON public.registro_operacional_eventos (autor_id);

CREATE OR REPLACE FUNCTION public.registro_operacional_evento_carimba()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := (SELECT auth.uid());
BEGIN
  IF v_uid IS NOT NULL THEN
    NEW.autor_id := v_uid;
    NEW.criado_em := now();
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.registro_operacional_evento_carimba() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS registro_operacional_evento_carimba ON public.registro_operacional_eventos;
CREATE TRIGGER registro_operacional_evento_carimba
  BEFORE INSERT ON public.registro_operacional_eventos
  FOR EACH ROW EXECUTE FUNCTION public.registro_operacional_evento_carimba();

-- 2. Publicação do fato no barramento ---------------------------------------
CREATE OR REPLACE FUNCTION public.registro_operacional_publicar(
  p_tipo           text,
  p_origem         text,
  p_ids            jsonb,
  p_dados          jsonb,
  p_chave_unica    text
)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  -- Os ids universais (Parte 2.5) entram em `dados` para as regras dos
  -- recebedores os enxergarem como campos, como no envelope do kit de eventos.
  -- A assinatura de 6 argumentos (com a versão do contrato) é a canônica do
  -- kit promo-tarefas 0.23.0, que devolve text: o id quando publica, o motivo
  -- quando não há destino ativo.
  RETURN public.eventos_publicar(
    p_tipo,
    p_origem,
    coalesce(p_dados, '{}'::jsonb) || coalesce(p_ids, '{}'::jsonb),
    coalesce(p_ids, '{}'::jsonb),
    p_chave_unica,
    1
  );
EXCEPTION
  -- Barramento ainda nao existir neste ambiente (ex.: banco de teste sem a
  -- migration de eventos) ou a chamada nao bater com a assinatura real:
  -- o registro local continua valendo, so nao e propagado. Nao e erro de
  -- negocio e nao pode derrubar o fato que o usuario acabou de registrar.
  WHEN undefined_function OR undefined_object THEN
    RETURN NULL;
  WHEN OTHERS THEN
    IF SQLERRM ILIKE '%function%does not exist%' THEN
      RETURN NULL;
    END IF;
    RAISE;
END;
$$;

REVOKE ALL ON FUNCTION public.registro_operacional_publicar(
  text, text, jsonb, jsonb, text) FROM PUBLIC, anon, authenticated;
-- Quem chama é a edge com service_role: a função publica em nome do sistema e não
-- filtra empresa. O padrão do banco dá EXECUTE a `authenticated` em função nova,
-- por isso o REVOKE cita os papéis, e não só PUBLIC.
GRANT EXECUTE ON FUNCTION public.registro_operacional_publicar(
  text, text, jsonb, jsonb, text) TO service_role;

COMMENT ON FUNCTION public.registro_operacional_publicar(
  text, text, jsonb, jsonb, text) IS
  'Publica o fato do registro_operacional no barramento (eventos_publicar) sem quebrar quando o barramento não existe no ambiente.';

-- 3. Histórico da elisão: o que existir vira registro -----------------------
INSERT INTO public.registro_operacional
  (empresa_id, tipo, titulo, resumo, status, prioridade,
   origem_tabela, origem_id, valor, dados, responsavel_id, concluido_em, chave_unica)
SELECT
  t.empresa_id,
  'elisao.tarefa',
  t.titulo,
  t.descricao,
  CASE t.status
    WHEN 'concluida'    THEN 'concluido'
    WHEN 'cancelada'    THEN 'cancelado'
    WHEN 'em_andamento' THEN 'em_andamento'
    ELSE 'aberto'
  END,
  'media',
  'elisao_tarefas_acionaveis',
  t.id,
  coalesce(nullif((to_jsonb(t)->>'economia_associada')::numeric, 0), t.valor_envolvido),
  jsonb_build_object(
    'tipo_oportunidade', t.tipo_oportunidade,
    'checklist', coalesce(t.checklist, '[]'::jsonb),
    'prazo', to_jsonb(t)->'prazo',
    'data_vencimento', to_jsonb(t)->'data_vencimento',
    'status_origem', t.status,
    'tipo_origem', to_jsonb(t)->'tipo',
    'migrado_do_bitrix_task_id', t.bitrix_task_id),
  t.responsavel_id,
  CASE WHEN t.status = 'concluida' THEN t.updated_at ELSE NULL END,
  -- Mesma chave que a edge `registro-operacional` gera por padrão
  -- (`tipo:empresaId:origemId`) para o upsert da tela continuar no mesmo fato.
  'elisao.tarefa:' || t.empresa_id::text || ':' || t.id::text
FROM public.elisao_tarefas_acionaveis t
WHERE t.empresa_id IS NOT NULL
  AND NOT EXISTS (
    SELECT 1 FROM public.registro_operacional r
    WHERE r.origem_tabela = 'elisao_tarefas_acionaveis' AND r.origem_id = t.id
  );

-- 4. GRANT + RLS + policy na mesma migration --------------------------------
-- Ninguém apaga registro nem trilha pela API; a trilha também não se altera.
REVOKE ALL ON public.registro_operacional, public.registro_operacional_eventos FROM PUBLIC, anon, authenticated;
REVOKE ALL ON SEQUENCE public.registro_operacional_eventos_id_seq FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON public.registro_operacional TO authenticated;
GRANT SELECT, INSERT ON public.registro_operacional_eventos TO authenticated;
GRANT USAGE ON SEQUENCE public.registro_operacional_eventos_id_seq TO authenticated;
GRANT ALL ON public.registro_operacional, public.registro_operacional_eventos TO service_role;
GRANT ALL ON SEQUENCE public.registro_operacional_eventos_id_seq TO service_role;

ALTER TABLE public.registro_operacional            ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.registro_operacional_eventos    ENABLE ROW LEVEL SECURITY;

-- Cada usuário vê e mexe apenas no registro das empresas que acessa.
DROP POLICY IF EXISTS registro_operacional_membro ON public.registro_operacional;
CREATE POLICY registro_operacional_membro
  ON public.registro_operacional
  FOR ALL
  TO authenticated
  USING (public.empresa_acessivel(empresa_id))
  WITH CHECK (public.empresa_acessivel(empresa_id));

DROP POLICY IF EXISTS registro_operacional_eventos_membro ON public.registro_operacional_eventos;
CREATE POLICY registro_operacional_eventos_membro
  ON public.registro_operacional_eventos
  FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.registro_operacional r
      WHERE r.id = registro_operacional_eventos.registro_id
        AND public.empresa_acessivel(r.empresa_id)
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.registro_operacional r
      WHERE r.id = registro_operacional_eventos.registro_id
        AND public.empresa_acessivel(r.empresa_id)
    )
  );

-- Visualizador e contador só leem: as mesmas regras restritivas da 20261229160050.
DO $$
DECLARE
  t text;
  c_grava constant text := '(SELECT public.has_any_role((SELECT auth.uid()), ARRAY[''admin'', ''financeiro'', ''operacional'']::public.app_role[]))';
BEGIN
  FOREACH t IN ARRAY ARRAY['registro_operacional', 'registro_operacional_eventos']
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS so_leitura_nao_insere ON public.%I', t);
    EXECUTE format('DROP POLICY IF EXISTS so_leitura_nao_muda ON public.%I', t);
    EXECUTE format('DROP POLICY IF EXISTS so_leitura_nao_apaga ON public.%I', t);
    EXECUTE format('CREATE POLICY so_leitura_nao_insere ON public.%I AS RESTRICTIVE FOR INSERT TO authenticated WITH CHECK (%s)', t, c_grava);
    EXECUTE format('CREATE POLICY so_leitura_nao_muda ON public.%I AS RESTRICTIVE FOR UPDATE TO authenticated USING (%s)', t, c_grava);
    EXECUTE format('CREATE POLICY so_leitura_nao_apaga ON public.%I AS RESTRICTIVE FOR DELETE TO authenticated USING (%s)', t, c_grava);
  END LOOP;
END $$;
