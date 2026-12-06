# Versões testadas dos repositórios RFB

Última verificação manual: 06/12/2026, via `git ls-remote --tags --sort=-v:refname` contra cada repositório público.

| Repositório                                       | Tag testada/em uso | Observação                                                               |
| ------------------------------------------------- | ------------------ | ------------------------------------------------------------------------ |
| `ReceitaFederal/calculadora-rtc-regime-regular`   | `1.7.3`            | Base da auditoria ADR-003 (21/11/2026, tag `1.7.2`). Tag `1.7.3` detectada pelo watcher em 30/11/2026. |
| `ReceitaFederal/calculadora-rtc-simples-nacional` | `1.0.2`            | Ainda não integrado a nenhuma Edge Function deste repositório.           |
| `ReceitaFederal/calculadora-rtc-gerador-danfse`   | `1.0.0`            | Ainda não integrado a nenhuma Edge Function deste repositório.           |

O `sync-catalogo-cclasstrib` consome a **API pública de dados abertos**
(`piloto-cbs.tributos.gov.br/servico/calculadora-consumo/api/calculadora/dados-abertos`), não o
repositório em si — a tag acima entra apenas como referência do pacote offline
que documenta o host, não como dependência de produção. Um bump de patch no
repositório não exige mudança na edge function; só uma mudança de contrato da
API exigiria.

Atualizado automaticamente (seção abaixo) por `.github/workflows/rfb-upstream-watch.yml`, que compara a tag mais recente de cada repositório com a tag listada aqui e abre uma issue quando houver divergência ou quando o `CHANGELOG.md` upstream mudar desde a última verificação.

<!-- rfb-upstream-watch: não editar abaixo desta linha manualmente -->
