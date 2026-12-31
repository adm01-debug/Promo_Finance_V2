# Recomendação de CNPJ: dados que faltam na tabela `empresas`

O motor `src/lib/tributario/recomendar-empresa.ts` pontua o CNPJ ideal para uma operação
(venda/compra, produto/serviço) usando seis critérios. Cinco deles dependem de dados da empresa.

## O que existe hoje

| Critério no motor | Campo usado | Existe em `empresas`? |
|---|---|---|
| Regime tributário × tipo de operação | `regime_tributario` | **Sim** (`string \| null`) |
| Empresa ativa | `ativo` | **Sim** (`boolean`) |
| UF de destino/origem | `estado` | **Sim** (vem do contexto da operação, não da empresa) |
| RBT12 (limite do Simples) | `rbt12` | **N.o** — derivado do caixa real |
| Cr.dito acumulado de ICMS | `credito_icms` | **Sim** (campo cadastral) |
| Margem média histórica | `margem_media` | **Não** — derivada do caixa |

Estado em 2026-12-17: `empresas.credito_icms` passou a existir (campo cadastral);
`rbt12` e `margem_media` continuam fora da tabela e são derivados do caixa real.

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

1. **RBT12** — **RESOLVIDO**. `useRbt12PorEmpresa` lê `contas_receber` e soma o caixa
   efetivamente recebido nos últimos 12 meses (`rbt12PorRecebimentos`, em
   `src/lib/tributario/rbt12-por-empresa.ts`). A simulação de regime continua tendo
   prioridade, porque é declaração explícita do usuário; o caixa real só preenche quem
   nunca simulou. Nenhuma coluna nova.
2. **Crédito de ICMS** — **RESOLVIDO** como campo cadastral (`empresas.credito_icms`).
   Não há fonte derivável: `operacoes_icms` e `notas_fiscais_itens` estão vazias em
   produção e `notas_fiscais` não tem CFOP nem marcador de entrada/saída. Apuração
   automática (crédito menos débito por período) continua dependendo de escrituração.

3. **Margem média** — **RESOLVIDO**. `useMargemPorEmpresa` calcula
   `(receita recebida - despesa paga) / receita recebida` dos últimos 12 meses por
   empresa (`margemPorEmpresa`, em `src/lib/tributario/margem-por-empresa.ts`). O rateio
   é no nível que o dado permite: despesa lançada na empresa, não por operação.

Nada aqui é número inventado: as três lacunas foram fechadas com dado real — RBT12 e
margem vêm do caixa lançado, e o crédito de ICMS é declarado no cadastro.
