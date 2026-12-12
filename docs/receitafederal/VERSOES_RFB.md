# Versões testadas dos repositórios RFB

Última verificação manual: 14/12/2026, via `git ls-remote --tags --sort=-v:refname` contra cada
repositório público e `GET /dados-abertos/versao` na API pública (ver seção "Impacto da 1.7.3").

| Repositório                                       | Tag testada/em uso | Observação                                                               |
| ------------------------------------------------- | ------------------ | ------------------------------------------------------------------------ |
| `ReceitaFederal/calculadora-rtc-regime-regular`   | `1.7.3`            | Base da auditoria ADR-003 (21/11/2026, tag `1.7.2`). Tag `1.7.3` detectada pelo watcher em 30/11/2026; impacto revisado em 14/12/2026 — ver seção "Impacto da 1.7.3". |
| `ReceitaFederal/calculadora-rtc-simples-nacional` | `1.0.2`            | Ainda não integrado a nenhuma Edge Function deste repositório.           |
| `ReceitaFederal/calculadora-rtc-gerador-danfse`   | `1.0.0`            | Ainda não integrado a nenhuma Edge Function deste repositório.           |

O `sync-catalogo-cclasstrib` consome a **API pública de dados abertos**
(`piloto-cbs.tributos.gov.br/servico/calculadora-consumo/api/calculadora/dados-abertos`), não o
repositório em si — a tag acima entra apenas como referência do pacote offline
que documenta o host, não como dependência de produção. Um bump de patch no
repositório não exige mudança na edge function; só uma mudança de contrato da
API exigiria.

Atualizado automaticamente (seção abaixo) por `.github/workflows/rfb-upstream-watch.yml`, que compara a tag mais recente de cada repositório com a tag listada aqui e abre uma issue quando houver divergência ou quando o `CHANGELOG.md` upstream mudar desde a última verificação.

## Impacto da 1.7.3 (DB `V0074`) neste repositório

Revisão de 14/12/2026 para fechar a issue `rfb-upstream` aberta pelo watcher em 30/11/2026
(`calculadora-rtc-regime-regular`: tag `1.7.2` → `1.7.3`, `CHANGELOG.md` mudou).

**O que a 1.7.3 mudou.** O `CHANGELOG.md` upstream registra `[1.7.3] - 2026-11-26` com uma
única alteração: a migração Flyway `V0074` **adia a virada de vigência** de 30/11/2026 para
06/12/2026 (fim) e de 01/12/2026 para 07/12/2026 (início) nas tabelas `CLASSIF_NBS_INDOP_LC`
e `INDICADOR_OPERACAO_IBS_CBS`. Não há mudança de contrato de rota nem de nome/tipo de campo.

**Prova do estado ao vivo** (`GET /dados-abertos/versao`, 14/12/2026):

```
{"ambiente":"apr","dataVersaoDb":"2026-11-26","descricaoVersaoApp":"1.7.3-a286b4b3",
 "descricaoVersaoDb":"Ajusta as vigências das tabelas CLASSIF_NBS_INDOP_LC e INDICADOR_OPERACAO_IBS_CBS.",
 "versaoApp":"1.7.3-a286b4b3","versaoDb":"V0074"}
```

**Impacto no código: nenhum.** Três razões, cada uma verificada:

1. Nenhum arquivo deste repositório referencia `CLASSIF_NBS_INDOP_LC` ou
   `INDICADOR_OPERACAO_IBS_CBS` (`grep -rn` em `src/`, `supabase/` e `docs/` = 0 ocorrências): as
   tabelas afetadas servem ao cálculo da calculadora, que este repositório não executa (hospedar a
   calculadora foi descartado pelo ADR-004).
2. O contrato consumido pelas etapas 79/80 não mudou. `GET /classificacoes-tributarias/cbs-ibs`
   com `data=2026-12-06`, `data=2026-12-07` e `data=2026-12-14` devolveu 170 classificações e o
   conjunto é **idêntico campo a campo** entre as três datas (comparação por `codigo` em
   14/12/2026): a mudança de vigência não altera o catálogo publicado por essa rota.
3. A edge function não tem versão fixa: `sync-catalogo-cclasstrib/index.ts:110-134` lê
   `versaoDb` da resposta de `/versao` em tempo de execução e só aborta se a versão oficial for
   **menor** que a gravada localmente (`compararVersao(versaoDb, versaoLocal) < 0`). Subir de
   `V0073` para `V0074` apenas grava o novo `versao_oficial` no histórico de sincronização.

**Conclusão.** Bump de patch sem mudança de contrato: nada a alterar em `src/` ou `supabase/`.
O único efeito é que o `versaoDb` publicado passou de `V0073` para `V0074` — registrado também em
`docs/receitafederal/DADOS_ABERTOS_RFB.md`, que citava `V0073` como valor observado em 24/11/2026.

<!-- rfb-upstream-watch: não editar abaixo desta linha manualmente -->
