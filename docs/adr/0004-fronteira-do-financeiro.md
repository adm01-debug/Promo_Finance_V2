# ADR-0004 — Promo_Finance_V2 é dono só do financeiro

- **Status:** aceito
- **Data:** 2026-12-06
- **Decisor:** dono do produto

## Contexto

O dono declarou, em 2026-12-06, de onde vem cada informação de cliente do
ecossistema. Sem isso registrado, agentes de IA recriam a mesma entidade aqui
(`clientes`, `fornecedores`, `transportadoras`), e cada cópia vira uma versão
divergente do mesmo cliente.

Estado medido no repositório em 2026-12-06:

- `Promo_Finance_V2` tem `public.clientes` e `public.fornecedores` próprias
  (`20251214170739_b7e0e8b0...sql:247` e `:275`) e **nenhuma tabela de
  transportadora** — `transportadora` só aparece em telas do Bling
  (`src/components/bling/BlingLogisticaPanel.tsx`) e em textos tributários.
- `Singu_V2` é dono de `public.companies` e `public.contacts`
  (`supabase/migrations/20260109144945_baseline_tabelas_fundadoras.sql:45` e
  `:91`), no projeto Supabase `pgxfvjmuubtbowutlide`.
- Nenhum dos dois repositórios referencia o outro: não existe integração.

## Decisão

| Domínio                                   | Fonte da verdade          | Banco                  | O Financeiro faz   |
| ----------------------------------------- | ------------------------- | ---------------------- | ------------------ |
| Clientes — empresas e contatos            | `Singu_V2`                | `pgxfvjmuubtbowutlide` | **espelha** (sync) |
| Transportadoras — empresas e contatos     | `Singu_V2`                | `pgxfvjmuubtbowutlide` | **espelha** (sync) |
| Produtos e personalização                 | `Promo_Gifts_V4`          | catálogo próprio       | **espelha** (sync) |
| Colaboradores e cargos                    | `Departamento_Pessoal_V3` | projeto DP             | **espelha** (sync) |
| Financeiro (títulos, lançamentos, fiscal) | `Promo_Finance_V2`        | `bwwbeyolnnzppeuhgkcd` | **é dono**         |

Como o dado chega aqui: **sincronização — espelho por rotina**. A fonte
publica; o Financeiro mantém cópia local atualizada por rotina agendada e
congela o retrato no fechamento fiscal.

Consequências que valem como regra para qualquer agente:

1. **Não criar** tabela de cliente, transportadora, produto, colaborador ou cargo nova no
   `Promo_Finance_V2`. A entidade já tem dono: Singu_V2 (cliente e
   transportadora), Promo_Gifts_V4 (produto) e Departamento_Pessoal_V3
   (colaborador e cargo).
2. `public.clientes` e `public.fornecedores` existentes são **dívida
   declarada**, não autorização para novas cópias. Sair delas é trabalho
   futuro (ver "Não decidido").
3. Dado que já saiu em documento fiscal é **imutável**: nota emitida não pode
   mudar porque o nome do cliente mudou no CRM. O Financeiro precisa guardar o
   retrato do momento da emissão, não a referência viva.
4. Cadastro duplicado dentro do Financeiro é **divergência a corrigir**, não
   fonte de verdade.

## Decisão de integração: sincronização (espelho por rotina)

Escolhida pelo dono em 2026-12-06. O motivo é que **duas verdades sobre o
mesmo fornecedor é o pior cenário**: se o Financeiro ler o CRM em tempo real,
uma mudança no Singu muda um documento financeiro já fechado. Com espelho, o
Financeiro tem uma cópia sua, atualizada por rotina, e o fechamento fiscal
congela o retrato daquele momento.

Descartadas, e por quê:

- **Leitura direta** — nunca fica defasada, mas uma indisponibilidade do CRM
  vira uma indisponibilidade do financeiro, e impede o congelamento fiscal
  exigido pela consequência 3.
- **Referência por ID** — guarda só o identificador e busca o resto sob
  demanda. Não protege contra alteração retroativa: muda o nome no Singu,
  muda o nome no documento histórico.

### Contrato de sincronização

| Item           | Cliente e transportadora                 | Produto            | Colaborador e cargo                                   |
| -------------- | ---------------------------------------- | ------------------ | ----------------------------------------------------- |
| Fonte          | `Singu_V2` (`companies`, `contacts`)     | `Promo_Gifts_V4`   | `Departamento_Pessoal_V3` (`colaboradores`, `cargos`) |
| Chave estável  | id da fonte, guardado como `*_source_id` | id do SKU          | id do colaborador/cargo                               |
| Direção        | fonte → Financeiro, **mão única**        | idem               | idem                                                  |
| Rotina         | agendada, incremental por `updated_at`   | idem               | idem                                                  |
| Conflito       | fonte vence sempre                       | fonte vence sempre | fonte vence sempre                                    |
| Retrato fiscal | cópia congelada na emissão, **imutável** | idem               | idem                                                  |

Regras que a implementação tem que respeitar:

1. O Financeiro **nunca escreve** na fonte. O fluxo é mão única: fonte →
   Financeiro.
2. A rotina é **idempotente**: rodar duas vezes não duplica nem corrompe.
3. Registro apagado na fonte **não é apagado** aqui se já tiver movimento
   financeiro — vira inativo. Apagar quebraria histórico.
4. Toda linha espelhada carrega `source`, `source_id` e `synced_at`, para
   auditoria e para detectar defasagem.
5. Divergência entre espelho e fonte é **alarme**, não silêncio.

### Não decidido ainda

A cadência da rotina (minutos ou horas), se a primeira carga é total ou por
janela, e se a sincronização roda como cron do Supabase ou como workflow.
Essas três dependem de medição de volume, que ainda não foi feita.

## Referências

- `docs/adr/0001-fonte-da-verdade-migracao.md` — critério geral de fonte da verdade.
- `Promo_Finance_V2/supabase/migrations/20251214170739_b7e0e8b0-39a4-42c5-844e-0a57a5e3916d.sql`
- `Singu_V2/supabase/migrations/20260109144945_baseline_tabelas_fundadoras.sql`
- `Departamento_Pessoal_V3/supabase/migrations/20250102000000_dp_production.sql:4` — `public.colaboradores`
- `Departamento_Pessoal_V3/supabase/migrations/20260306004534_e06d975c-bcbb-4658-9bbe-0a16c707ac52.sql:38` — `public.cargos`
