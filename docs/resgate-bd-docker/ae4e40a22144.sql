-- Resgatado de volume Docker orfao (esquema ae4e40a22144); NAO e migration.
-- Itens: TABLE:logs_tecnicos
-- Bancos de origem (exemplos): 2e646768fc35/postgres (+0)

CREATE TABLE public.logs_tecnicos (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    created_at timestamp with time zone DEFAULT now()
);
ALTER TABLE ONLY public.logs_tecnicos ALTER COLUMN id SET (pg_attver=22344488);
ALTER TABLE ONLY public.logs_tecnicos ALTER COLUMN created_at SET (pg_attver=22344488);
ALTER TABLE ONLY public.logs_tecnicos
    ADD CONSTRAINT logs_tecnicos_pkey PRIMARY KEY (id);
