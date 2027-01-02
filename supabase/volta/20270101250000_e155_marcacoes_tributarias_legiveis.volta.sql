-- Desfaz a 20270101250000. Só remove a função de leitura; a trilha não é tocada.
DROP FUNCTION IF EXISTS public.marcacoes_tributarias(uuid[]);
