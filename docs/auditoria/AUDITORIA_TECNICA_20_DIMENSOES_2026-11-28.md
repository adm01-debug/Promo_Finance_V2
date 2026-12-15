# Auditoria técnica — 20 dimensões — 2026-11-28

> Base: `main` @ `9e700e1`. Banco de produção consultado só para leitura.
> Método: 4 agentes de levantamento (front, edge functions, CI/testes/docs, regras de negócio), consultas diretas ao banco, API do GitHub e advisors do Supabase. Depois, 9 verificadores céticos tentaram derrubar os achados críticos (43 checagens).
> **Este repositório é público.** Os achados de segurança e de controle financeiro (arquivos, funções e como corrigir) ficam fora daqui até as correções entrarem em produção. O relatório completo está com o dono.
> Retrato de 2026-11-28, não fonte de verdade: em conflito, `AGENTS.md` e o código vencem.

## Nota geral: 5,0 / 10

A base técnica é boa: RLS em todas as tabelas, dinheiro em `numeric` no banco, CI com vários gates e observabilidade nas 114 edge functions. O ponto fraco são os controles de identidade, de aprovação e de rastreabilidade dos fluxos financeiros: parte deles foi construída e ainda não está ativa em produção. O uso real é de piloto (1 empresa, dezenas de títulos, nenhum PIX), então os riscos são, em grande parte, latentes.

## Inventário

| Item | Valor |
|---|---|
| Stack (lockfile) | React 19.3, Vite 8.3, TS 5.9, Tailwind 3.4, shadcn/ui, TanStack Query 5.90, Zod 4.6 |
| Código | 2.161 arquivos .ts/.tsx em `src/`, ~338 mil linhas (sem o `types.ts` gerado) |
| Edge functions | 114 (Deno) |
| Banco | Postgres 17.6; 271 tabelas, 17 views, 220 funções, 175 triggers, 596 policies, 262 FKs, 758 índices, 39 crons ativos |
| Migrations | 1.091 no repo; 1.084 no ledger de produção |
| CI | 21 workflows; CI principal de 32 a 40 min |
| Integrações | Asaas, Bling, SEFAZ DF-e, Open Finance, n8n, WhatsApp, Resend, IA, CNPJá, Bitrix24 (vai ser desligado) |
| Ambientes | Produção na Vercel e no Supabase Cloud; staging não comprovado |

## Placar

Pesos: ×3 Segurança, Autenticação, Autorização e Integridade de dados. ×2 Banco, Tipagem, Validação, Testes e Arquitetura. ×1 as demais.

| # | Dimensão | Peso | Nota | Principal lacuna para 10/10 |
|---|---|---|---|---|
| 1 | Arquitetura | ×2 | 6 | Não há camada de dados: o acesso ao banco está espalhado em 315 arquivos |
| 2 | Autenticação | ×3 | 3 | Controles de identidade incompletos em produção (detalhe fora do repo) |
| 3 | Autorização | ×3 | 5 | Regras de aprovação precisam ser garantidas no servidor em todos os fluxos |
| 4 | Banco de dados | ×2 | 6 | Ledger de migrations divergente; funções desatualizadas em produção |
| 5 | CI/CD | ×1 | 6,5 | CI de 35 min, nenhum aviso de falha, proteção de environments a revisar |
| 6 | Integridade de dados | ×3 | 3 | Trilha de auditoria e controle de concorrência incompletos nos fluxos financeiros |
| 7 | Documentação | ×1 | 5 | Documentos centrais desatualizados (stack, "estado atual" de agosto, catálogo de funções) |
| 8 | Infraestrutura / DevOps | ×1 | 5 | Recuperação de desastre nunca ensaiada, staging não comprovado, sem IaC |
| 9 | Logging / Monitoring | ×1 | 5 | Monitor de integridade inoperante; alertas acumulados sem tratamento |
| 10 | Observabilidade | ×1 | 5 | Sem SLO, alertas sem ação definida, nenhuma feature flag |
| 11 | Lógica de negócio | ×1 | 4 | Dinheiro somado em float no front; leitor de boleto e CNPJ alfanumérico |
| 12 | Manutenibilidade | ×1 | 6 | 48 arquivos órfãos, 9 formatadores de moeda, dependências atrasadas |
| 13 | Operacionalidade | ×1 | 5 | Sem feature flags; circuit breaker em 2 de 59 integrações; migrations sem volta |
| 14 | Performance | ×1 | 6 | Listagens sem paginação server-side (truncamento silencioso com volume) |
| 15 | Qualidade de código | ×1 | 6 | CI aceita warnings; 105 `catch` vazios |
| 16 | Segurança | ×3 | 4 | Achados tratados fora do repositório público até a correção |
| 17 | Testes | ×2 | 6 | Testes de isolamento entre empresas fora do CI; 18 de 29 E2E em quarentena; sem teste de carga |
| 18 | Tipagem | ×2 | 7 | 156 `as unknown as`; testes não passam pelo type-check |
| 19 | Validação | ×2 | 5 | Validação de valores no servidor incompleta; CNPJ alfanumérico rejeitado |
| 20 | Operações (processos) | ×1 | 6 | Sem post-mortem, sem aviso de falha, CHANGELOG parado em 2025 |
| | **Nota geral ponderada** | 33 | **5,0** | 164,5 pontos ÷ 33 de peso |

## Pontos fortes verificados
- RLS ativa em 271 de 271 tabelas; nenhuma tabela com RLS e sem policy; isolamento por `empresa_acessivel()`.
- 100% das tabelas com PK; 262 FKs, todas indexadas; dinheiro em `numeric`; nenhum `timestamp` sem fuso; views com `security_invoker`.
- Funções SECURITY DEFINER com `search_path` fixo.
- CI com gitleaks, `bun audit` bloqueante, CodeQL, dependency-review, actionlint e zizmor; deploy de banco e de funções só com aprovação do dono.
- Observabilidade padronizada nas 114 edge functions (request id, logger JSON, redação de PII); CORS por allowlist; webhooks com HMAC.
- Nenhum segredo no código nem no bundle; 0 alertas abertos de Dependabot e de secret scanning.
- TypeScript `strict`, quase zero `any`, `types.ts` regenerado toda semana.

## Lacunas não sensíveis (podem ser tratadas abertamente)
- **Documentação:** `ARCHITECTURE.md` cita React 18/Vite 5 e uma pasta `src/services` que não existe. `EDGE_FUNCTIONS_CATALOG.md` lista 87 funções, mas são 114. `ESTADO_ATUAL.md` tem data mais recente em 16/08/2026. A versão do Node diverge entre README, CONTRIBUTING e DEPLOYMENT. Há 19 relatórios e planos antigos na raiz.
- **Ledger de migrations:** 2 migrations estão aplicadas fora do ledger e outras ainda pendentes. O próximo `prod-migrate` falha até reconciliar. A tela "Análise de Crédito (1ª venda)" depende de uma tabela que ainda não existe em produção.
- **Leitor de boleto:** `src/lib/barcode-parser.ts` não trata o reinício do fator de vencimento (22/02/2025), então o vencimento não é preenchido. Boletos de concessionária (48 dígitos) usam o layout errado.
- **CNPJ alfanumérico** (Receita, desde jul/2026): validadores, máscaras e funções de NF-e removem as letras.
- **Régua de cobrança:** as réguas cadastradas estão com execução automática desligada e sem dias de disparo, e um job antigo e redundante falha todo dia.
- **Dinheiro e datas no front:** somas em float (`toFixed`, `parseFloat`, `reduce`). O helper em centavos é usado em um arquivo só. A prévia de parcelamento difere do valor gravado. Há datas de vencimento convertidas em UTC.
- **Performance:** só 14 `.range()` contra 831 `.from()`, debounce raro e virtualização em 3 telas.
- **Qualidade:** CI com `lint` em vez de `lint:strict`, 105 `catch` vazios, 48 arquivos órfãos, 9 formatadores de moeda, dependências com major atrasada.
- **Testes:** 18 de 29 E2E em quarentena; nenhum teste de carga; cobertura mínima de 66% sem ratchet.
- **Infra/operação:** ensaio de DR nunca registrado; staging não comprovado; zero feature flags; circuit breaker em 2 de 59 integrações; nenhum post-mortem; CHANGELOG parado em 1.0.0.

## Roadmap

Estimativa de nota: cerca de 6,2 depois dos Quick Wins e cerca de 7,5 depois das duas sprints.

- **Quick Wins (1 a 3 dias):** endurecer autenticação e acesso; ativar a trilha de auditoria dos fluxos financeiros; reativar o monitor de integridade e limpar alertas acumulados; travas de concorrência na baixa de títulos; corrigir o leitor de boleto; desligar as integrações do Bitrix24 por kill-switch.
- **Sprint 1 (1 a 2 semanas):** regras de aprovação garantidas no servidor; reconciliar o ledger e aplicar as migrations pendentes; idempotência de pagamentos antes de ativar o Asaas; soft delete com trava de período fechado; FITID na importação OFX; CNPJ alfanumérico; testes de isolamento no CI; aviso de falha de CI; configurar a régua de cobrança.
- **Sprint 2 (2 a 4 semanas):** camada de dados e paginação server-side; dinheiro em centavos com um helper único e varredura de fuso; ensaio de restore e staging real; arquivar relatórios antigos e atualizar a documentação central; `lint:strict` e regras type-aware; E2E fora da quarentena e CI abaixo de 15 min; desligamento completo do Bitrix24; enxugar o custo do próprio monitoramento.

## Bitrix24: desligamento
O Bitrix24 sai do ecossistema (decisão do dono em 2026-11-28). O que depende dele hoje:
- 6 edge functions dedicadas e outras 4 que citam Bitrix.
- 7 tabelas `bitrix24_*`/`bitrix_*` e 15 colunas de vínculo, em `clientes`, `contas_receber`, `boletos`, `anomalias_detectadas`, `alert_configurations` e `elisao_tarefas_acionaveis`.
- 46 arquivos do front.
- Uso nos últimos 30 dias: 6 chamadas.

Ordem de desligamento: kill-switch e undeploy → remoção do código → migration apagando tabelas e colunas, depois de definir quem assume o CRM.

## Não auditável nesta rodada
- Headers ao vivo e LCP real: domínio bloqueado pelo proxy da sessão.
- Deploys e erros de runtime na Vercel: a API negou acesso.
- Configuração de Auth e PITR pela API de gestão do Supabase.
- Lint, tsc e testes locais: usei o CI de main, verde nas 5 últimas runs.
- Workflows do n8n.
