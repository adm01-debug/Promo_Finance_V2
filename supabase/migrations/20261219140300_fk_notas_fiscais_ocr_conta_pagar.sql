-- DB_HEALTH query 1: FK sem índice de suporte.
--
-- `notas_fiscais_ocr.conta_pagar_id` referencia `contas_pagar(id)` sem índice
-- líder na coluna. Toda exclusão/atualização de chave em `contas_pagar` precisa
-- varrer `notas_fiscais_ocr` inteira para checar a FK. A tabela é pequena hoje
-- (3 linhas), mas cresce com o volume de OCR e a varredura passa a ser um lock.
CREATE INDEX IF NOT EXISTS idx_notas_fiscais_ocr_conta_pagar_id
  ON public.notas_fiscais_ocr (conta_pagar_id);
