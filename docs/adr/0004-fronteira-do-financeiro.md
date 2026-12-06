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

| Domínio | Fonte da verdade | Banco | O Financeiro faz |
| --- | --- | --- | --- |
| Clientes — empresas e contatos | `Singu_V2` | `pgxfvjmuubtbowutlide` | referencia |
| Transportadoras — empresas e contatos | `Singu_V2` | `pgxfvjmuubtbowutlide` | referencia |
| Produtos e personalização | `Promo_Gifts_V4` | catálogo próprio | referencia |
| Colaboradores e cargos | `Departamento_Pessoal_V3` | projeto DP | referencia |
| Financeiro (títulos, lançamentos, fiscal) | `Promo_Finance_V2` | `bwwbeyolnnzppeuhgkcd` | **é dono** |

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

## Não decidido

Como trazer o dado do Singu para cá. As três opções estão abertas e a escolha
depende do dono, porque muda o comportamento do sistema:

- **Espelho com snapshot** — sync periódica; o Financeiro guarda cópia e
  congela o retrato no fechamento fiscal. Não depende do Singu estar no ar.
  É o único que preserva o item 3 acima por construção.
- **Leitura direta** — o Financeiro consulta o Singu em tempo real. Nunca fica
  defasado, mas uma indisponibilidade do CRM para o financeiro.
- **Referência por ID** — guarda só `singu_company_id` e busca o resto
  sob demanda. Meio-termo; não protege contra alteração retroativa.

Nada de código de integração é escrito antes desta decisão.

## Referências

- `docs/adr/0001-fonte-da-verdade-migracao.md` — critério geral de fonte da verdade.
- `Promo_Finance_V2/supabase/migrations/20251214170739_b7e0e8b0-39a4-42c5-844e-0a57a5e3916d.sql`
- `Singu_V2/supabase/migrations/20260109144945_baseline_tabelas_fundadoras.sql`
- `Departamento_Pessoal_V3/supabase/migrations/20250102000000_dp_production.sql:4` — `public.colaboradores`
- `Departamento_Pessoal_V3/supabase/migrations/20260306004534_e06d975c-bcbb-4658-9bbe-0a16c707ac52.sql:38` — `public.cargos`