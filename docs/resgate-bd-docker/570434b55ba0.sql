-- Resgatado de volume Docker orfao (esquema 570434b55ba0); NAO e migration.
-- Itens: TABLE:outbox_chamadas
-- Bancos de origem (exemplos): 7ddd9ff561b9/postgres (+0)

CREATE FUNCTION public.eventos_publicar(p_tipo text, p_origem text, p_dados jsonb DEFAULT '{}'::jsonb, p_ids jsonb DEFAULT '{}'::jsonb, p_chave_unica text DEFAULT NULL::text) RETURNS uuid
    LANGUAGE plpgsql
    AS $$
declare v uuid := gen_random_uuid();
begin
  if nullif(btrim(coalesce(p_chave_unica,'')),'') is null then
    raise exception 'chave_negocio_obrigatoria: %', p_tipo using errcode='22023';
  end if;
  insert into public.outbox_chamadas (tipo, origem, dados, ids, chave) values (p_tipo, p_origem, p_dados, p_ids, p_chave_unica);
  return v;
end; $$;
CREATE TABLE public.outbox_chamadas (
    id bigint NOT NULL,
    tipo text,
    origem text,
    dados jsonb,
    ids jsonb,
    chave text
);
ALTER TABLE ONLY public.outbox_chamadas ALTER COLUMN id SET (pg_attver=22269048);
ALTER TABLE ONLY public.outbox_chamadas ALTER COLUMN tipo SET (pg_attver=22269048);
ALTER TABLE ONLY public.outbox_chamadas ALTER COLUMN origem SET (pg_attver=22269048);
ALTER TABLE ONLY public.outbox_chamadas ALTER COLUMN dados SET (pg_attver=22269048);
ALTER TABLE ONLY public.outbox_chamadas ALTER COLUMN ids SET (pg_attver=22269048);
ALTER TABLE ONLY public.outbox_chamadas ALTER COLUMN chave SET (pg_attver=22269048);
ALTER SEQUENCE public.outbox_chamadas_id_seq OWNED BY public.outbox_chamadas.id;
ALTER TABLE ONLY public.outbox_chamadas ALTER COLUMN id SET DEFAULT nextval('public.outbox_chamadas_id_seq'::regclass);
