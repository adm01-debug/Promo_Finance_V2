-- Substituição do Bitrix24 pelos sistemas do próprio ecossistema.
--
-- CONTEXTO MEDIDO (produção bwwbeyolnnzppeuhgkcd, 2026-12-21):
--   * as 7 tabelas `bitrix%*` têm 0 linhas;
--   * as 6 colunas de negócio (`clientes.bitrix_contact_id`,
--     `contas_receber.bitrix_deal_id`, `boletos.bitrix_id`,
--     `anomalias_detectadas.bitrix_task_id`, ...) têm 0 valores preenchidos;
--   * `alert_configurations.notify_bitrix24_task` = false nas 3 linhas.
--   Ou seja: o hub nunca foi conectado neste sistema. Nada de negócio mora lá,
--   mas três funções do produto ainda prometiam registrar algo no Bitrix:
--     - PDF tributário  -> Deal + comentário (e a UI oferecia "Abrir no CRM");
--     - SPED ECF/ECD    -> timeline + status do Deal;
--     - anomalia revisada -> Tarefa no Bitrix.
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
--   3. Migra o que existir de `elisao_tarefas_acionaveis` (hoje 0 linhas) para
--      não perder registro histórico caso tenham sido criados.
--   4. Registra o destino `finance` no barramento, para os fatos que nascem
--      aqui poderem ser reentregues/reprocessados pelo painel do barramento.
--
-- NÃO FAZ (de propósito): não remove as colunas `bitrix_*` nem apaga as tabelas
-- `bitrix%*`. Elas ficam vazias e inertes até o cutover das telas (PR seguinte);
-- apagar coluna é irreversível e esta migration não precisa disso para entregar
-- o substituto funcionando. O procedimento de remoção está documentado em
-- docs/migracao/BITRIX24-SUBSTITUICAO.md, seção "Fase 4 - aposentar".

-- 1. Caderno da operação -----------------------------------------------------
CREATE TABLE IF NOT EXISTS public.registro_operacional (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  empresa_id        uuid REFERENCES public.empresas(id) ON DELETE CASCADE,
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
  chave_unica       text UNIQUE,
  concluido_em      timestamptz,
  criado_em         timestamptz NOT NULL DEFAULT now(),
  atualizado_em     timestamptz NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.registro_operacional IS
  'Substituto nativo do "Deal/Tarefa no Bitrix24": cada linha é um fato da operação do Finance (análise tributária, SPED, anomalia, boleto, elisão).';
COMMENT ON COLUMN public.registro_operacional.chave_unica IS
  'Idempotência: o mesmo fato publicado duas vezes devolve o mesmo registro (mesma ideia de chave_unica do barramento de eventos).';

CREATE INDEX IF NOT EXISTS registro_operacional_empresa_idx
  ON public.registro_operacional (empresa_id, criado_em DESC);
CREATE INDEX IF NOT EXISTS registro_operacional_tipo_idx
  ON public.registro_operacional (tipo, status, criado_em DESC);
CREATE INDEX IF NOT EXISTS registro_operacional_origem_idx
  ON public.registro_operacional (origem_tabela, origem_id);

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

-- 2. Publicação do fato no barramento ---------------------------------------
CREATE OR REPLACE FUNCTION public.registro_operacional_publicar(
  p_evento_id      uuid,
  p_tipo           text,
  p_origem         text,
  p_ids            jsonb,
  p_dados          jsonb,
  p_ocorrido_em    timestamptz,
  p_chave_unica    text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  -- Os ids universais (Parte 2.5) entram em `dados` para as regras dos
  -- recebedores os enxergarem como campos, como no envelope do kit de eventos.
  PERFORM public.eventos_publicar(
    p_tipo,
    p_origem,
    coalesce(p_dados, '{}'::jsonb) || coalesce(p_ids, '{}'::jsonb),
    coalesce(p_ids, '{}'::jsonb),
    p_chave_unica
  );
EXCEPTION WHEN undefined_function THEN
  -- Barramento ainda não existir neste ambiente (ex.: banco de teste sem a
  -- migration de eventos): o registro local continua valendo, só não é
  -- propagado. Não é erro de negócio.
  NULL;
END;
$$;

REVOKE ALL ON FUNCTION public.registro_operacional_publicar(
  uuid, text, text, jsonb, jsonb, timestamptz, text) FROM PUBLIC;

COMMENT ON FUNCTION public.registro_operacional_publicar(
  uuid, text, text, jsonb, jsonb, timestamptz, text) IS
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
    WHEN 'concluido'  THEN 'concluido'
    WHEN 'cancelado'  THEN 'cancelado'
    WHEN 'em_andamento' THEN 'em_andamento'
    ELSE 'aberto'
  END,
  'media',
  'elisao_tarefas_acionaveis',
  t.id,
  coalesce(t.economia_associada, t.valor_envolvido),
  jsonb_build_object(
    'tipo_oportunidade', t.tipo_oportunidade,
    'checklist', coalesce(t.checklist, '[]'::jsonb),
    'prazo', t.prazo,
    'migrado_do_bitrix_task_id', t.bitrix_task_id),
  t.responsavel_id,
  CASE WHEN t.status = 'concluido' THEN t.updated_at ELSE NULL END,
  'elisao.tarefa:' || t.id::text
FROM public.elisao_tarefas_acionaveis t
WHERE NOT EXISTS (
  SELECT 1 FROM public.registro_operacional r
  WHERE r.origem_tabela = 'elisao_tarefas_acionaveis' AND r.origem_id = t.id
);

-- 4. Destino do próprio Finance no barramento ------------------------------
-- `evento_destinos` já existe em produção; o destino do Finance permite
-- reprocessar/reenviar os fatos pelo painel do barramento como qualquer outro
-- sistema da malha (não é obrigatório estar ativo para publicar).
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables
             WHERE table_schema = 'public' AND table_name = 'evento_destinos') THEN
    INSERT INTO public.evento_destinos (nome, url, tipos, segredo_env, ativo)
    VALUES (
      'finance',
      '',
      ARRAY['tributario.analise', 'sped.gerado', 'anomalia.revisada',
            'boleto.enviado', 'elisao.tarefa'],
      'PROMO_EVENTOS_FINANCE',
      false)
    ON CONFLICT (nome) DO NOTHING;
  END IF;
END
$$;

-- 5. GRANT + RLS + policy na mesma migration --------------------------------
GRANT SELECT, INSERT, UPDATE, DELETE ON public.registro_operacional TO authenticated;
GRANT SELECT, INSERT ON public.registro_operacional_eventos TO authenticated;
GRANT USAGE, SELECT ON SEQUENCE public.registro_operacional_eventos_id_seq TO authenticated;
GRANT ALL ON public.registro_operacional, public.registro_operacional_eventos
  TO service_role;
GRANT ALL ON SEQUENCE public.registro_operacional_eventos_id_seq TO service_role;

ALTER TABLE public.registro_operacional            ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.registro_operacional_eventos    ENABLE ROW LEVEL SECURITY;

-- Cada usuário vê e mexe apenas no registro das empresas que acessa.
-- `empresa_acessivel` é a função já usada no resto do schema para isso.
DROP POLICY IF EXISTS registro_operacional_membro ON public.registro_operacional;
CREATE POLICY registro_operacional_membro
  ON public.registro_operacional
  FOR ALL
  TO authenticated
  USING (empresa_id IS NULL OR public.empresa_acessivel(empresa_id))
  WITH CHECK (empresa_id IS NULL OR public.empresa_acessivel(empresa_id));

DROP POLICY IF EXISTS registro_operacional_eventos_membro ON public.registro_operacional_eventos;
CREATE POLICY registro_operacional_eventos_membro
  ON public.registro_operacional_eventos
  FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.registro_operacional r
      WHERE r.id = registro_operacional_eventos.registro_id
        AND (r.empresa_id IS NULL OR public.empresa_acessivel(r.empresa_id))
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.registro_operacional r
      WHERE r.id = registro_operacional_eventos.registro_id
        AND (r.empresa_id IS NULL OR public.empresa_acessivel(r.empresa_id))
    )
  );
