-- A tela lê e preenche o código de barras do boleto na conta a pagar, mas a coluna não existia:
-- conta com o campo preenchido não era salva. Contas a receber já tem a mesma coluna.
ALTER TABLE public.contas_pagar ADD COLUMN IF NOT EXISTS codigo_barras text;
COMMENT ON COLUMN public.contas_pagar.codigo_barras IS 'Código de barras ou linha digitável do boleto a pagar.';
