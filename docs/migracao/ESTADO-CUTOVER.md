# Estado do cutover — origem → destino

Registro do ponto em que o sistema parou de depender do projeto Supabase de origem.

## Situação verificada em 2026-12-17

| Evidência | Onde | Leitura |
|---|---|---|
| `index.html:44` aponta para `bwwbey…` | `index.html` | **Cutover executado** — o app publicado já conversa só com o destino |
| Projeto de destino | `bwwbeynzppeuhgkcd` | 1.254 migrations no repositório |
| Edge Functions | `docs/ops/edge-functions-matrix.md` | 123 funções, todas com `verify_jwt` declarado |
| Smoke de Edge | `scripts/edge-deploy/smoke-functions.mjs` | não-mutante: preflight CORS + 401 anônimo |

## O que ainda depende de verificação no banco

Itens marcados **NÃO VERIFICÁVEL SEM BANCO** em
`docs/auditoria/AUDITORIA_PLANEJADO_X_IMPLEMENTADO_2026-11-20.md`: ledger de migrations (E04/E44),
recriação de crons (E26/E27), grants (E12), partições de log (E34) e dados (E51-E55).

Esses não são bloqueios de código: exigem conexão ao projeto de origem, que não existe mais
como fonte de verdade. A convergência continuou por migrations incrementais no destino.
