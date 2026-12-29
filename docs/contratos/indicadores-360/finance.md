# Fonte `finance` — o que entrega na porta `indicadores-360`

Porta: `GET /functions/v1/indicadores-360` do Supabase do Finance (`bwwbeyolnnzppeuhgkcd`).
Chave no cabeçalho `X-Indicadores-Chave`; `apikey` e `Authorization` do gateway valem com a chave
**publicável** do projeto (pública por desenho, vai em `cabecalhos_publicos`).

Contrato seguido: `docs/contratos/indicadores-360/_modelo.md` e `docs/contratos/cadastros.md` (versão 1.4)
do Promo 360. O código do dono é `supabase/functions/indicadores-360/` e a conta é
`public.indicadores_360_finance(text)`.

Estreia declarada: **05/01/2027** (`public.indicadores_fonte_config`). Antes dela a porta responde sem itens
e o painel mostra "aguardando implantação".

## Já entrega

### `cadastros.empresas`

Toda empresa de `public.empresas`, com `chave` = `id`, `nome` = nome fantasia (ou razão social quando vazio)
e `ativo`. É a lista que o seletor de empresa do painel usa — nada é copiado, o painel só guarda chave e rótulo.

Hoje são **duas** empresas reais. A terceira emissora ainda não foi cadastrada: o dono precisa informar o nome
(pedido 119, item 1). Quando ela entrar, aparece na porta sem mudança de código.

### Indicadores

| Código       | O que é                                                        | De onde sai no Finance                 |
| ------------ | -------------------------------------------------------------- | -------------------------------------- |
| `P04.F4.I01` | A receber em aberto (pendente, vencido e parcial), por empresa | `contas_receber`                       |
| `P04.F4.I02` | A receber vencido, por empresa                                 | `contas_receber`                       |
| `P04.F4.I03` | Recebido no mês, por empresa                                   | `contas_receber` com `status = 'pago'` |
| `P04.F5.I01` | A pagar em aberto, por empresa                                 | `contas_pagar`                         |
| `P04.F5.I02` | A pagar vencido, por empresa                                   | `contas_pagar`                         |
| `P04.F5.I03` | Pago no mês, por empresa                                       | `contas_pagar` com `status = 'pago'`   |
| `P04.F3.I01` | Saldo somado das contas bancárias ativas, por empresa          | `contas_bancarias.saldo_atual`         |
| `P04.F6.I01` | CBS do mês (débitos − créditos), por empresa                   | `apuracoes_tributarias`                |
| `P04.F7.I01` | Despesa paga no mês, por empresa e centro de custo             | `contas_pagar` + `centros_custo`       |

Regras que o Finance respeita:

- **Só a partir da estreia.** Toda conta filtra `data_emissao >= data_de_estreia`; não há carga do passado.
- **Foto não se soma.** Os itens de "em aberto" e "vencido" são `periodo.tipo = agora`; só os de mês
  (`I03`, `P04.F6.I01`, `P04.F7.I01`) são acontecimento.
- **Sem dado não manda zero.** Empresa sem conta na competência simplesmente não gera item.
- **Vencido** é `data_vencimento < hoje` com status ainda em aberto (pendente, vencido ou parcial).
- `referencia_abrir` é caminho relativo do app do Finance (`/contas-a-receber?...`). Para virar link absoluto,
  prefixar com `https://app.promobrindes.com.br` — confirmar com o dono o domínio de produção antes de publicar.

### `dimensoes`

Não é enviado ainda. O `P04.F7.I01` carrega o nome do centro de custo em `recorte.etapa`; para virar rótulo
na tela do painel falta o bloco `dimensoes`, que exige a chave do centro de custo estável (hoje é `uuid`).
Fica para a versão seguinte, avisada no mural.

## Falta entregar

| Código                      | O que falta aqui                                                                           |
| --------------------------- | ------------------------------------------------------------------------------------------ |
| `P04.F8.I01`                | pedido formalizado sem pagamento — depende de o Champions mandar o pedido formalizado      |
| `P04.F8.I02`                | comissão sobre pedido cancelado — depende da comissão apurada que vem do Champions         |
| `P04.F8.I03`                | desconto acima da alçada                                                                   |
| `P04.F8.I04`                | venda abaixo de 2× o custo — depende do custo lançado vindo do Supply                      |
| `P04.F1.*`                  | margem por pedido com receita líquida, impostos e custos lançados                          |
| `P04.F3.I02`                | data da última conciliação por conta (só `conciliacoes` cobre; falta consolidar por conta) |
| `P04.F6.I02` a `I05`        | IBS, IS e residual por tributo e empresa                                                   |
| Seletor de empresa completo | nome da terceira emissora (pedido 119, item 1)                                             |

## Como conferir

```bash
# 1. A chave nasce só pelo servidor: grava-se o SHA-256 em indicadores_chaves_leitura (ninguém logado grava)
# 2. Chamar a porta
curl -s "$SUPABASE_URL/functions/v1/indicadores-360" \
  -H "apikey: $SUPABASE_PUBLISHABLE_KEY" \
  -H "Authorization: Bearer $SUPABASE_PUBLISHABLE_KEY" \
  -H "X-Indicadores-Chave: pfv2_..."
```
