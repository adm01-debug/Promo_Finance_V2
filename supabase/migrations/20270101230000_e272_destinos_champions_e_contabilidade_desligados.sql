-- E272: cria os destinos `champions` e `contabilidade` no barramento, DESLIGADOS.
--
-- Medido em producao (bwwbeyolnnzppeuhgkcd, 01/01/2027): public.evento_destinos tem
-- UM destino, `supply` (ativo, com pagamento.efetuado e nf.autorizada). Nao existem
-- `champions` nem `contabilidade`. A 20270101090000 (que so acrescentava tipo) foi
-- tirada da #1528 e virou esta entrega propria, depois dela.
--
-- Nada aqui liga destino nem grava segredo: os dois nascem `ativo = false` e
-- `segredo_env` guarda somente o NOME da variavel que a edge le; o valor do
-- segredo nunca passa pelo banco. Destino desligado nao recebe entrega nenhuma
-- (eventos_publicar e o despachante filtram por d.ativo). Ligar e passo separado,
-- pela tela do Barramento ou por eventos_destino_ativar(nome, true), depois de
-- colocar o segredo no cofre e o receptor no ar.
--
-- So usa colunas que existem em producao hoje (sem as colunas do kit 0.23.4):
--   nome, url, tipos, segredo_env, ativo, max_tentativas.
-- `on conflict (nome) do nothing`: se o destino ja existir, fica exatamente como
-- esta (nao pisa ativo, url, tipos nem segredo). O `supply` nao e tocado.
-- Urls: a do Champions e o projeto dele em producao; a de contabilidade aponta
-- para o proprio Finance (e modulo interno, nao tem outro projeto). O caminho
-- /functions/v1/eventos-inbox e o mesmo do supply.

insert into public.evento_destinos (nome, url, tipos, segredo_env, ativo, max_tentativas)
values
  ('champions',
   'https://usyxfpqlsspldubptrdl.supabase.co/functions/v1/eventos-inbox',
   array['nf.autorizada', 'pagamento.efetuado']::text[],
   'PROMO_EVENTOS_CHAMPIONS', false, 8),
  ('contabilidade',
   'https://bwwbeyolnnzppeuhgkcd.supabase.co/functions/v1/eventos-inbox',
   array['nf.autorizada', 'pagamento.efetuado']::text[],
   'PROMO_EVENTOS_CONTABILIDADE', false, 8)
on conflict (nome) do nothing;
