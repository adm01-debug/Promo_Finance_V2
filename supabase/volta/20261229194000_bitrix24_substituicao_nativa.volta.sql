-- Volta de 20261229194000_bitrix24_substituicao_nativa.sql (PR #1486).
-- Devolve o estado anterior: sem registro operacional, sem eventos, sem a funcao de publicar
-- e sem o acesso novo que o visitante sem login e o usuario logado ganharam.
-- O rascunho automatico desta entrega estava incompleto: dropava indices e 1 funcao, mas deixava
-- as 2 tabelas, as 2 funcoes restantes, o gatilho e as permissoes.
\set ON_ERROR_STOP on

BEGIN;

-- Guarda: nao derruba tabela que ja recebeu registro de verdade.
DO $guarda$
DECLARE
  v_n bigint;
  v_alvo text;
BEGIN
  FOREACH v_alvo IN ARRAY ARRAY[
    'public.registro_operacional',
    'public.registro_operacional_eventos'
  ]
  LOOP
    IF to_regclass(v_alvo) IS NOT NULL THEN
      EXECUTE format('SELECT count(*) FROM %s', v_alvo) INTO v_n;
      IF v_n > 0 THEN
        RAISE EXCEPTION '% tem % linha(s). Volta abortada: nao derruba tabela com dado em uso.', v_alvo, v_n;
      END IF;
    END IF;
  END LOOP;
END
$guarda$;

DROP TRIGGER IF EXISTS registro_operacional_touch ON public.registro_operacional;
DROP FUNCTION IF EXISTS public.registro_operacional_touch();
DROP FUNCTION IF EXISTS public.registro_operacional_publicar(
  p_empresa_id uuid, p_tipo text, p_titulo text, p_descricao text,
  p_origem text, p_origem_id text, p_responsavel_id uuid, p_metadados jsonb,
  p_visibilidade text, p_tags text[], p_criado_por uuid
);
DROP FUNCTION IF EXISTS public.registro_operacional_publicar();

REVOKE ALL ON public.registro_operacional, public.registro_operacional_eventos
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON SEQUENCE public.registro_operacional_eventos_id_seq
  FROM PUBLIC, anon, authenticated;

DROP TABLE IF EXISTS public.registro_operacional_eventos;
DROP TABLE IF EXISTS public.registro_operacional;

COMMIT;
