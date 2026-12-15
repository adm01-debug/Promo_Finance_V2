-- Espelho das entidades que NAO pertencem ao Financeiro (ADR-0004).
--
-- Fonte da verdade, por dominio:
--   cliente / transportadora  -> Singu_V2   (pgxfvjmuubtbowutlide)
--   produto / personalizacao  -> Promo_Gifts_V4
--   colaborador / cargo       -> Departamento_Pessoal_V3
--
-- Decisao do dono (2026-12-06): sincronizacao, mao unica, fonte -> financeiro.
-- O Financeiro mantem copia local atualizada por rotina e congela o retrato no
-- fechamento fiscal. Duas verdades sobre o mesmo tema nao podem existir: quem
-- manda no cadastro e a fonte.
--
-- Regras que esta migration respeita:
--   1. O financeiro nunca escreve na fonte.
--   2. A rotina e idempotente (ON CONFLICT DO UPDATE por source_id).
--   3. Registro apagado na fonte vira inativo aqui, nunca e apagado, se tiver
--      movimento financeiro.
--   4. Toda linha carrega source, source_id e synced_at.
--   5. Divergencia vira alarme, nao silencio.

-- ---------------------------------------------------------------------------
-- Controle de sincronizacao
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.sync_fontes (
  fonte             TEXT PRIMARY KEY,
  descricao         TEXT NOT NULL,
  tabela_origem     TEXT NOT NULL,
  ultima_carga      TIMESTAMPTZ,
  ultima_ok         TIMESTAMPTZ,
  ultimo_erro       TEXT,
  total_linhas      INTEGER NOT NULL DEFAULT 0,
  ativo             BOOLEAN NOT NULL DEFAULT true,
  intervalo_minutos INTEGER NOT NULL DEFAULT 60,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);

INSERT INTO public.sync_fontes (fonte, descricao, tabela_origem) VALUES
  ('singu.companies',      'Clientes e fornecedores (empresas)',    'Singu_V2.public.companies'),
  ('singu.contacts',       'Contatos de clientes',                  'Singu_V2.public.contacts'),
  ('promo_gifts.products', 'Catalogo de produtos e personalizacao', 'Promo_Gifts_V4.public.products'),
  ('dp.colaboradores',     'Colaboradores da Promo Brindes',        'Departamento_Pessoal_V3.public.colaboradores'),
  ('dp.cargos',            'Cargos',                                'Departamento_Pessoal_V3.public.cargos')
ON CONFLICT (fonte) DO NOTHING;

ALTER TABLE public.sync_fontes ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "sync_fontes leitura autenticada" ON public.sync_fontes;
CREATE POLICY "sync_fontes leitura autenticada" ON public.sync_fontes
  FOR SELECT TO authenticated
  USING (public.has_any_role(auth.uid(), ARRAY['admin', 'financeiro', 'operacional']::app_role[]));

DROP POLICY IF EXISTS "sync_fontes escrita admin" ON public.sync_fontes;
CREATE POLICY "sync_fontes escrita admin" ON public.sync_fontes
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- ---------------------------------------------------------------------------
-- Espelho de empresas (clientes, fornecedores e transportadoras)
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.espelho_empresas (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  empresa_id UUID NOT NULL REFERENCES public.empresas(id) ON DELETE CASCADE,
  source     TEXT NOT NULL DEFAULT 'singu.companies',
  source_id  UUID NOT NULL,
  papel      TEXT NOT NULL DEFAULT 'cliente'
             CHECK (papel IN ('cliente', 'fornecedor', 'transportadora', 'prospect')),
  nome       TEXT NOT NULL,
  cnpj_cpf   TEXT,
  email      TEXT,
  telefone   TEXT,
  cidade     TEXT,
  estado     TEXT,
  endereco   TEXT,
  site       TEXT,
  tags       TEXT[] DEFAULT '{}',
  ativo      BOOLEAN NOT NULL DEFAULT true,
  dados_fonte JSONB NOT NULL DEFAULT '{}',
  synced_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (empresa_id, source, source_id, papel)
);

CREATE INDEX IF NOT EXISTS idx_espelho_empresas_empresa ON public.espelho_empresas (empresa_id, papel);
CREATE INDEX IF NOT EXISTS idx_espelho_empresas_cnpj ON public.espelho_empresas (cnpj_cpf);
CREATE INDEX IF NOT EXISTS idx_espelho_empresas_source_id ON public.espelho_empresas (source_id);

ALTER TABLE public.espelho_empresas ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "espelho_empresas leitura autenticada" ON public.espelho_empresas;
CREATE POLICY "espelho_empresas leitura autenticada" ON public.espelho_empresas
  FOR SELECT TO authenticated
  USING (
    public.has_any_role(auth.uid(), ARRAY['admin', 'financeiro', 'operacional', 'visualizador']::app_role[])
    AND public.empresa_acessivel(empresa_id)
  );

DROP POLICY IF EXISTS "espelho_empresas escrita admin" ON public.espelho_empresas;
CREATE POLICY "espelho_empresas escrita admin" ON public.espelho_empresas
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin') AND public.empresa_acessivel(empresa_id))
  WITH CHECK (public.has_role(auth.uid(), 'admin') AND public.empresa_acessivel(empresa_id));

-- ---------------------------------------------------------------------------
-- Espelho de contatos
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.espelho_contatos (
  id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  empresa_id         UUID NOT NULL REFERENCES public.empresas(id) ON DELETE CASCADE,
  espelho_empresa_id UUID REFERENCES public.espelho_empresas(id) ON DELETE CASCADE,
  source             TEXT NOT NULL DEFAULT 'singu.contacts',
  source_id          UUID NOT NULL,
  nome               TEXT NOT NULL,
  cargo              TEXT,
  email              TEXT,
  telefone           TEXT,
  whatsapp           TEXT,
  ativo              BOOLEAN NOT NULL DEFAULT true,
  dados_fonte        JSONB NOT NULL DEFAULT '{}',
  synced_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (empresa_id, source, source_id)
);

CREATE INDEX IF NOT EXISTS idx_espelho_contatos_empresa ON public.espelho_contatos (empresa_id);
CREATE INDEX IF NOT EXISTS idx_espelho_contatos_vinculo ON public.espelho_contatos (espelho_empresa_id);

ALTER TABLE public.espelho_contatos ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "espelho_contatos leitura autenticada" ON public.espelho_contatos;
CREATE POLICY "espelho_contatos leitura autenticada" ON public.espelho_contatos
  FOR SELECT TO authenticated
  USING (public.has_any_role(auth.uid(), ARRAY['admin', 'financeiro', 'operacional', 'visualizador']::app_role[])
    AND public.empresa_acessivel(empresa_id));

DROP POLICY IF EXISTS "espelho_contatos escrita admin" ON public.espelho_contatos;
CREATE POLICY "espelho_contatos escrita admin" ON public.espelho_contatos
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin') AND public.empresa_acessivel(empresa_id))
  WITH CHECK (public.has_role(auth.uid(), 'admin') AND public.empresa_acessivel(empresa_id));

-- ---------------------------------------------------------------------------
-- Espelho de produtos e formas de personalizacao
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.espelho_produtos (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  empresa_id            UUID NOT NULL REFERENCES public.empresas(id) ON DELETE CASCADE,
  source                TEXT NOT NULL DEFAULT 'promo_gifts.products',
  source_id             UUID NOT NULL,
  sku                   TEXT NOT NULL,
  nome                  TEXT NOT NULL,
  descricao             TEXT,
  categoria             TEXT,
  preco_base            NUMERIC(14,2),
  custo                 NUMERIC(14,2),
  unidades              TEXT DEFAULT 'un',
  permite_personalizacao BOOLEAN NOT NULL DEFAULT false,
  areas_personalizacao   JSONB NOT NULL DEFAULT '[]',
  opcoes_personalizacao  JSONB NOT NULL DEFAULT '[]',
  cores                 JSONB NOT NULL DEFAULT '[]',
  materiais             JSONB NOT NULL DEFAULT '[]',
  imagem_principal      TEXT,
  ativo                 BOOLEAN NOT NULL DEFAULT true,
  dados_fonte           JSONB NOT NULL DEFAULT '{}',
  synced_at             TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at            TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at            TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (empresa_id, source, source_id)
);

CREATE INDEX IF NOT EXISTS idx_espelho_produtos_empresa ON public.espelho_produtos (empresa_id);
CREATE INDEX IF NOT EXISTS idx_espelho_produtos_sku ON public.espelho_produtos (empresa_id, sku);
CREATE INDEX IF NOT EXISTS idx_espelho_produtos_fonte ON public.espelho_produtos (source_id);

ALTER TABLE public.espelho_produtos ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "espelho_produtos leitura autenticada" ON public.espelho_produtos;
CREATE POLICY "espelho_produtos leitura autenticada" ON public.espelho_produtos
  FOR SELECT TO authenticated
  USING (public.has_any_role(auth.uid(), ARRAY['admin', 'financeiro', 'operacional', 'visualizador']::app_role[])
    AND public.empresa_acessivel(empresa_id));

DROP POLICY IF EXISTS "espelho_produtos escrita admin" ON public.espelho_produtos;
CREATE POLICY "espelho_produtos escrita admin" ON public.espelho_produtos
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin') AND public.empresa_acessivel(empresa_id))
  WITH CHECK (public.has_role(auth.uid(), 'admin') AND public.empresa_acessivel(empresa_id));

-- ---------------------------------------------------------------------------
-- Espelho de colaboradores e cargos (Departamento Pessoal)
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.espelho_colaboradores (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  empresa_id    UUID NOT NULL REFERENCES public.empresas(id) ON DELETE CASCADE,
  source        TEXT NOT NULL DEFAULT 'dp.colaboradores',
  source_id     UUID NOT NULL,
  nome          TEXT NOT NULL,
  matricula     TEXT,
  cpf           TEXT,
  cargo         TEXT,
  departamento  TEXT,
  status        TEXT,
  email         TEXT,
  telefone      TEXT,
  data_admissao DATE,
  data_demissao DATE,
  ativo         BOOLEAN NOT NULL DEFAULT true,
  dados_fonte   JSONB NOT NULL DEFAULT '{}',
  synced_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (empresa_id, source, source_id)
);

CREATE INDEX IF NOT EXISTS idx_espelho_colaboradores_empresa ON public.espelho_colaboradores (empresa_id);
CREATE INDEX IF NOT EXISTS idx_espelho_colaboradores_cargo ON public.espelho_colaboradores (empresa_id, cargo);

ALTER TABLE public.espelho_colaboradores ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "espelho_colaboradores leitura autenticada" ON public.espelho_colaboradores;
CREATE POLICY "espelho_colaboradores leitura autenticada" ON public.espelho_colaboradores
  FOR SELECT TO authenticated
  USING (public.has_any_role(auth.uid(), ARRAY['admin', 'financeiro', 'operacional']::app_role[])
    AND public.empresa_acessivel(empresa_id));

DROP POLICY IF EXISTS "espelho_colaboradores escrita admin" ON public.espelho_colaboradores;
CREATE POLICY "espelho_colaboradores escrita admin" ON public.espelho_colaboradores
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin') AND public.empresa_acessivel(empresa_id))
  WITH CHECK (public.has_role(auth.uid(), 'admin') AND public.empresa_acessivel(empresa_id));

CREATE TABLE IF NOT EXISTS public.espelho_cargos (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  empresa_id   UUID NOT NULL REFERENCES public.empresas(id) ON DELETE CASCADE,
  source       TEXT NOT NULL DEFAULT 'dp.cargos',
  source_id    UUID NOT NULL,
  nome         TEXT NOT NULL,
  departamento TEXT,
  cbo          TEXT,
  salario_base NUMERIC(14,2),
  ativo        BOOLEAN NOT NULL DEFAULT true,
  dados_fonte  JSONB NOT NULL DEFAULT '{}',
  synced_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (empresa_id, source, source_id)
);

CREATE INDEX IF NOT EXISTS idx_espelho_cargos_empresa ON public.espelho_cargos (empresa_id);

ALTER TABLE public.espelho_cargos ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "espelho_cargos leitura autenticada" ON public.espelho_cargos;
CREATE POLICY "espelho_cargos leitura autenticada" ON public.espelho_cargos
  FOR SELECT TO authenticated
  USING (public.has_any_role(auth.uid(), ARRAY['admin', 'financeiro', 'operacional']::app_role[])
    AND public.empresa_acessivel(empresa_id));

DROP POLICY IF EXISTS "espelho_cargos escrita admin" ON public.espelho_cargos;
CREATE POLICY "espelho_cargos escrita admin" ON public.espelho_cargos
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin') AND public.empresa_acessivel(empresa_id))
  WITH CHECK (public.has_role(auth.uid(), 'admin') AND public.empresa_acessivel(empresa_id));

-- ---------------------------------------------------------------------------
-- Gatilho de updated_at nas tabelas do espelho
-- ---------------------------------------------------------------------------

DO $do$
DECLARE
  t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'sync_fontes',
    'espelho_empresas',
    'espelho_contatos',
    'espelho_produtos',
    'espelho_colaboradores',
    'espelho_cargos'
  ] LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS trg_%s_updated_at ON public.%I', t, t);
    EXECUTE format('CREATE TRIGGER trg_%s_updated_at BEFORE UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column()', t, t);
  END LOOP;
END
$do$;

COMMENT ON TABLE public.espelho_empresas IS 'Espelho de Singu_V2.companies. Fonte da verdade do cadastro (ADR-0004). Nao editar aqui.';
COMMENT ON TABLE public.espelho_produtos IS 'Espelho de Promo_Gifts_V4.products, incluindo personalizacao. Nao editar aqui.';
COMMENT ON TABLE public.espelho_colaboradores IS 'Espelho de Departamento_Pessoal_V3.colaboradores. Nao editar aqui.';
COMMENT ON TABLE public.sync_fontes IS 'Controle de sincronizacao das fontes externas. ultimo_erro preenchido = alarme.';
