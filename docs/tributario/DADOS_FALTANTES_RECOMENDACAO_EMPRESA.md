# Recomendação de CNPJ: dados que faltam na tabela `empresas`

O motor `src/lib/tributario/recomendar-empresa.ts` pontua o CNPJ ideal para uma operação
(venda/compra, produto/serviço) usando seis critérios. Cinco deles dependem de dados da empresa.

## O que existe hoje

| Critério no motor | Campo usado | Existe em `empresas`? |
|---|---|---|
| Regime tributário × tipo de operação | `regime_tributario` | **Sim** (`string \| null`) |
| Empresa ativa | `ativo` | **Sim** (`boolean`) |
| UF de destino/origem | `estado` | **Sim** (vem do contexto da operação, não da empresa) |
| RBT12 (limite do Simples) | `rbt12` | **Não** |
| Crédito acumulado de ICMS | `credito_icms` | **Não** |
| Margem média histórica | `margem_media` | **Não** |

Confirmado em `src/integrations/supabase/types.ts` (tabela `empresas`) — não há coluna `rbt12`,
`credito_icms` nem `margem_media`.

## Efeito prático da ausência

- **RBT12 ausente** → o motor não aplica o limite de R$ 4,8M nem o alerta de 90% (R$ 4,32M) do
  Simples. Uma empresa do Simples perto do teto deixa de receber o alerta de desenquadramento e
  pode ser sugerida para operação que a empurra para fora do regime.
- **Crédito de ICMS ausente** → compras não diferenciam empresa com crédito acumulado de empresa
  sem crédito. No Lucro Real/Presumido esse é o critério que mais muda o resultado numa compra.
- **Margem média ausente** → o desempate por rentabilidade histórica não acontece.

## Regime tributário nulo

`empresas.regime_tributario` é `string | null`, e o motor exige um regime. O formulário converte
por `src/lib/tributario/empresa-candidata.ts`: regime fora de
`simples_nacional | lucro_presumido | lucro_real` (ou nulo) vira **Lucro Real com aviso visível**
na escolha. Isso evita sugerir em cima de dado inventado sem esconder a empresa.

## Como fechar cada lacuna

1. **RBT12** — derivável de `contas_receber` (soma dos últimos 12 meses por `empresa_id`, por
   competência de emissão). Não precisa de coluna nova: pode ser calculado no hook que monta as
   candidatas.
2. **Crédito de ICMS** — exige controle de apuração (crédito menos débito por período). Só faz
   sentido com escrituração; hoje não há tabela de apuração de ICMS por empresa.
3. **Margem média** — derivável de receita − custo por operação; depende de rateio de custo por
   empresa, que ainda não existe.

Nenhuma das três pode ser inventada no formulário: alimentar o motor com número estimado faria a
sugestão parecer mais confiável do que é. Até existir a fonte, o motor decide com o que tem.
