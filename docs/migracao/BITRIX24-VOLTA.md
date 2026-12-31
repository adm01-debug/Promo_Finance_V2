# Volta das migrações da substituição do Bitrix24 (#1492)

Ensaio e ciclo (aplicar, repetir, voltar, reaplicar) no banco descartável. Cada
arquivo que cria objeto tem a sua volta escrita aqui, na ordem inversa.

## Por que a ordem importa

As três migrações de dados **só criam** objetos; nenhuma altera tabela existente.
A volta é o `DROP` de tudo o que nasceu, na ordem inversa das dependências.

```sql
-- 203900 (porta dos indicadores 360)
DROP FUNCTION IF EXISTS public.indicadores_360_finance(text);
DROP TABLE    IF EXISTS public.indicadores_fonte_config;
DROP TABLE    IF EXISTS public.indicadores_chaves_leitura;

-- 203000 (registro operacional)
DROP FUNCTION IF EXISTS public.registro_operacional_publicar(text, text, jsonb, jsonb, text);
DROP TABLE    IF EXISTS public.registro_operacional_eventos;
DROP TABLE    IF EXISTS public.registro_operacional;
DROP FUNCTION IF EXISTS public.registro_operacional_evento_carimba();
DROP FUNCTION IF EXISTS public.registro_operacional_carimba();
```

## 203600 — vw_navegacao_7d e vw_navegacao_voltar_7d: NÃO se apagam

As duas views **já existiam** antes desta migração. Vieram junto com o hook
`useNavegacao7d` (N-151/N-152, branch
`claude/feat-recupera-funil-offline-261224-2350`) e o painel de navegação do
front as consulta pelo nome. A migração só reescreve a definição com
`CREATE OR REPLACE VIEW`.

Portanto **a volta não faz `DROP`** destas views: dropar quebraria o painel de
navegação, que não é desta entrega. O arquivo
`supabase/migrations/20261229203600_vw_navegacao_7d.volta.sql` registra isso.

## Ordem completa da volta

1. `20261229203900` — função dos indicadores 360 e as duas tabelas de indicadores
2. `20261229203000` — publicação e tabelas do registro operacional
3. `20261229203600` — **nada** (views preexistentes)
