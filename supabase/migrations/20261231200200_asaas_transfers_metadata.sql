--- ============================================================================
--- asaas_transfers.metadata: a coluna que o PIX do fornecedor grava e nunca existiu
--- ============================================================================
--- Causa: public.reservar_pix_fornecedor() (e as 4 reescritas dela) faz
---   INSERT INTO public.asaas_transfers (..., metadata) VALUES (..., jsonb_build_object(...))
--- mas a coluna `metadata` nunca foi criada em nenhuma das 1315 migrations. Resultado:
---   ERROR: column "metadata" of relation "asaas_transfers" does not exist
--- em TODO PIX novo a fornecedor. O `ON CONFLICT DO NOTHING` não salva: o erro é de
--- compilação do INSERT, não de conflito. Prova no replay: asaas_transfers com 0 linhas
--- e o teste assinatura_dupla_na_ausencia falhando no passo 15 ("outra pessoa envia").
---
--- Correção mínima: criar a coluna com o tipo que o código já grava (jsonb), nullable,
--- sem default, para não alterar nenhuma linha existente nem o formato de retorno.
--- Idempotente: ADD COLUMN IF NOT EXISTS.
---
--- Não reescreve nenhuma função: as 5 versões de reservar_pix_fornecedor voltam a
--- funcionar sem tocar no dinheiro delas.

ALTER TABLE public.asaas_transfers
  ADD COLUMN IF NOT EXISTS metadata jsonb;

COMMENT ON COLUMN public.asaas_transfers.metadata IS
  'Marcas da reserva do PIX a fornecedor. Hoje: {"duplicidade_confirmada": bool}.';
