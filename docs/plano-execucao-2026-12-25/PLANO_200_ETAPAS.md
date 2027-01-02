# Plano de execução em 200 etapas — Promo Finance V2

> Plano gerado em 2026-12-25 a partir da auditoria "Planejado × Não executado". Este documento só planeja: nenhuma etapa foi executada, nenhum código, banco, CI ou PR de implementação foi alterado.

## 1. Cabeçalho

| Campo                        | Valor                                                                                                                                                                                                 |
| ---------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Sistema                      | Promo Finance V2 (inclui o módulo Tributário)                                                                                                                                                         |
| Repositório                  | `adm01-debug/Promo_Finance_V2` · base `main` · público                                                                                                                                                |
| Auditoria usada              | `docs/auditoria/orfaos-e-pendencias-2026-12-14/` (README + `itens-213.csv` + `orfaos.csv` + `rotas-sem-menu.csv`) e `docs/auditoria/ORFAOS_CLASSIFICADOS_2026-12-17.md`, que sucede a parte de órfãos |
| HEAD auditado                | `786aad68d` (14/12; a auditoria registra revarreduras em `0ce6c919b` e `83ef2262a` e uma atualização em 24/12 pela #1363)                                                                             |
| HEAD conferido pelo plano    | `479ab2a06` (25/12 02:34 -03) — 131 commits e 506 arquivos depois do HEAD auditado, conferidos item a item no código e por consulta somente-leitura em produção                                       |
| HEAD no fechamento do plano  | `c42dd8c80` (25/12; 1 commit a mais, a #1331, que só acrescenta o gate de colisão de migration)                                                                                                       |
| Itens da auditoria           | 213 no total · 68 resolvidos na própria auditoria · 145 abertos em 14/12                                                                                                                              |
| Itens em aberto em 25/12     | **126** (19 dos 145 foram resolvidos depois da auditoria) + **13 órfãos** de código (2 bloqueados, 10 substituídos, 1 morto)                                                                          |
| Etapas                       | **200** — E001–E005 preparação · E006–E190 execução em 9 ondas · E191–E200 fechamento                                                                                                                 |
| Etapas R3 (aprovação humana) | 78                                                                                                                                                                                                    |
| Decisões pendentes           | 32 (seção 3)                                                                                                                                                                                          |
| Agentes executores           | agentes de IA, sem nome definido                                                                                                                                                                      |

**Por que 200 etapas:** a conta por item deu mais que 200; etapas de mesmo arquivo e mesmo tipo foram agrupadas e migration + aplicação ficaram na mesma etapa (neste repositório as duas são a mesma PR), sem etapa de enchimento.

**Auditorias existentes e por que esta foi a usada.** O repositório tem uma linhagem de cinco documentos sobre o mesmo assunto. Cada um sucede o anterior; o plano usa o último e trata os outros como linhagem substituída:

| Documento                                                                   | Tamanho         | HEAD               | Situação                                                                                                       |
| --------------------------------------------------------------------------- | --------------- | ------------------ | -------------------------------------------------------------------------------------------------------------- |
| `docs/AUDITORIA_PLANEJADO_X_EXECUTADO_2026-10-12.md` (PR 149)               | 149 KB          | `1897442`          | substituída — o próprio cabeçalho diz "documento histórico — não trate os PARCIAL daqui como fila de trabalho" |
| `docs/auditoria/AUDITORIA_PLANEJADO_X_IMPLEMENTADO_2026-11-20.md` (PR 480)  | 597 KB          | `a406e99`          | substituída — o cabeçalho diz que "não deve ser usada como lista de pendências"                                |
| `docs/auditoria/AUDITORIA_PENDENCIAS_DOCS_2026-12-05.md` + `.itens.json.gz` | 53 KB + 235 KB  | `1a48b2d`          | substituída — 1.589 entradas (≈760 únicas) que a auditoria de 14/12 consolidou em 213 itens                    |
| `docs/auditoria/orfaos-e-pendencias-2026-12-14/`                            | 453 KB + anexos | `786aad68d`        | **usada** — 213 itens com veredito de um segundo agente ("cético") e conferência em produção                   |
| `docs/auditoria/ORFAOS_CLASSIFICADOS_2026-12-17.md`                         | 39 KB           | varredura de 17/12 | **usada** para os órfãos (43 arquivos, por grafo de imports)                                                   |

**Arquivos lidos (autoverificação, item 1).**

| Arquivo                                                                             | Tamanho                    | Leitura                                                                                                                                                     |
| ----------------------------------------------------------------------------------- | -------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `orfaos-e-pendencias-2026-12-14/README.md`                                          | 453.100 bytes · 692 linhas | linhas 1–239, 528–602 e 674–693 lidas direto; as tabelas das Partes 2 e 4 (linhas 240–527 e 603–673) foram lidas pelo CSV abaixo, que traz as mesmas linhas |
| `orfaos-e-pendencias-2026-12-14/itens-213.csv`                                      | 231.604 bytes · 213 itens  | 145 abertos: todas as colunas; 68 resolvidos: chave, título, situação e PR                                                                                  |
| `orfaos-e-pendencias-2026-12-14/orfaos.csv`                                         | 14.942 bytes · 55 linhas   | inteiro                                                                                                                                                     |
| `orfaos-e-pendencias-2026-12-14/rotas-sem-menu.csv`                                 | 4.413 bytes · 11 linhas    | inteiro                                                                                                                                                     |
| `orfaos-e-pendencias-2026-12-14/evidencia-grep-orfaos.txt` e `metodo/` (6 arquivos) | 17.963 + 7.802 bytes       | lidos em parte — são o log bruto de `grep` e os scripts do método; não trazem itens                                                                         |
| `ORFAOS_CLASSIFICADOS_2026-12-17.md`                                                | 38.797 bytes               | inteiro                                                                                                                                                     |
| `AUDITORIA_PENDENCIAS_DOCS_2026-12-05.md`                                           | 53.460 bytes · 823 linhas  | inteiro (linhagem)                                                                                                                                          |
| Auditorias de 12/10 e 20/11                                                         | 149 KB e 597 KB            | só cabeçalho e estrutura (linhagem substituída)                                                                                                             |

**Limites deste plano — o que não foi verificado e por quê.**

- **Cauda da auditoria de 05/12.** As entradas de 05/12 que não viraram um dos 213 itens (na maioria de severidade média ou baixa) não foram mapeadas uma a uma: não existe tabela de correspondência entre os IDs de 05/12 e as chaves de 14/12, e nada ali foi reconferido desde `1a48b2d`. Ficam fora do plano; a E200 registra se algo delas reaparecer.
- **Não reconferidos em 25/12** (mantêm o estado da auditoria; a primeira ação da etapa é confirmar): BD-05, BD-06, BD-09, BD-20, CI-16, INT-08, SEG-35. Motivo: dependem de listar secrets e funções implantadas, dos advisors do painel ou de um banco de replay, que o planejador não acessa. Reconferidos só em parte: BD-16 (as chaves que faltam e os embeds foram vistos; o SCIM não foi chamado ao vivo) e FIS-17 (só o vazio das quatro tabelas).
- **Deploy das Edge Functions:** não foi possível listar as funções implantadas; toda afirmação "está em produção" sobre função vem do banco (logs e crons), não do código implantado. A E004 mede isso.
- **Órfãos novos depois da auditoria:** em 25/12 o gate de órfãos (`src/lib/arquitetura/orfaos-conhecidos.json`) lista 5 arquivos de `compras/` e 1 de `arquitetura/` que não estavam na varredura de 17/12 (a #1299 desligou a tela de pedido de compra). Não são escopo deste plano, porque não estão na auditoria.
- **Outros documentos fora do escopo:** `docs/AUDITORIA_TECNICA_20261223.md` (qualidade técnica em 20 dimensões) e `docs/auditoria/atualizacao-2026-12-14/RESUMO.md` (três planos de 22/11) não são auditoria "planejado × não executado" e não geram etapa.
- **Repositório público:** as etapas de segurança citam o ID e não repetem o detalhe da falha. Os números de produção medidos pelo planejador em 25/12 para itens de segurança não foram publicados aqui.
- **Consultas em produção:** o planejador só executou `SELECT`. Nada foi alterado.

## 2. Resumo para o dono

1. O plano parte da auditoria de 14/12 (213 itens). Em 25/12, 126 seguem abertos e 19 já foram resolvidos depois dela; entram ainda 13 arquivos órfãos.
2. Onda 1 tira as promessas falsas: botões que sempre falham, "sucesso" simulado, documentação que anuncia NF-e e Open Finance.
3. Onda 2 corrige o cálculo de imposto (base, alíquotas, crédito, direção das notas, CNPJ alfanumérico).
4. Onda 3 põe para rodar o que está parado: deploy das funções, migrations pendentes, fila de cobrança, baixa do Asaas, rotinas agendadas e alertas.
5. Ondas 4 e 5 ligam ou removem o que ficou solto e fazem o repositório voltar a descrever o banco de produção, com o CI barrando o que hoje passa.
6. Onda 6 fecha o isolamento entre empresas e protege os acessos de produção.
7. Onda 7 trata títulos, caixa, cobrança e contabilidade: estorno, trava de período, numeração de boleto, extrato sem duplicar.
8. Ondas 8 e 9 completam o fiscal e a NF-e e limpam as sobras que só saem com sua aprovação.
9. Depende de você: 32 decisões (seção 3) e a aprovação de cada etapa de risco R3 (banco, CI, segredo), pedida na própria PR.
10. As cinco que mais destravam: credenciais (D01), emissor de NF-e (D05), rotinas automáticas (D03), certificado A1 (D04) e staging (D26).

## 3. Decisões pendentes

Decisões e insumos que só o dono pode dar. Os executores são agentes de IA: não há etapa de "coleta de decisão"; responda de uma vez, pelo número. Etapa bloqueada só começa depois da resposta. As decisões estão em ordem de quanto destravam. Aprovação de etapa R3 (banco, CI, segredo) não é decisão de negócio: ela é pedida na própria PR, etapa a etapa.

**D01 — Credenciais de produção que só você tem (Asaas, Bling, e-mail, consulta de CNPJ, IA, monitoramento, Vercel)**

- Itens afetados: INT-03, INT-08, CI-16, IA-01, CI-06
- Opções: (A) cadastrar agora o que a etapa E003 mostrar que falta — sem contrato novo; destrava boleto/PIX, Bling, e-mails, IA e a conferência do deploy. (B) deixar sem credencial — custo zero, e essas integrações continuam paradas.
- Recomendação: (A) para o que a empresa usa hoje; o que não usa mais (a auditoria cita o Bitrix24) sai da lista de obrigatórios em vez de ganhar credencial.
- Etapas bloqueadas: E038–E039, E056, E184
- Esperam junto, por dependerem dessas: E044–E045, E124, E149–E150, E176–E178, E182
- Se não houver resposta: a E003 só lista os nomes que faltam; nada é cadastrado e as etapas bloqueadas esperam.

**D05 — Por onde a empresa vai emitir NF-e com IBS/CBS (o grupo é obrigatório desde 03/08/2026)**

- Itens afetados: NF-02, NF-03, NF-05, NF-06, ORF-A01, ORF-A02
- Opções: (A) SEFAZ direto pelo sistema — sem mensalidade, maior esforço e homologação própria. (B) Bling — já integrado para outras funções; depende de o Bling enviar o grupo IBS/CBS. (C) NFe.io — mensalidade, menor esforço. (D) não emitir pelo Finance — as telas de emissão saem.
- Recomendação: (B) se a empresa já emite pelo Bling hoje (menor mudança de rotina); se não, (C). Não recomendo (A) agora: é o maior esforço e exige homologação própria e certificado.
- Etapas bloqueadas: E175–E178
- Se não houver resposta: vale só o caminho seguro: a E006 corrige a documentação que promete emissão; as telas continuam bloqueando o envio.

**D03 — Quais rotinas automáticas devem rodar sozinhas e quais funções sem uso podem ser apagadas**

- Itens afetados: OBS-03, OBS-11, COB-01
- Opções: Para cada rotina (relatório diário de anomalias, despacho de alertas, relatórios agendados, resumo financeiro diário, análise preditiva, token de mapa): (A) ligar — roda todo dia, envia e-mail e pode consumir IA; (B) apagar a função. Para a fila manual de cobrança, que hoje nada alimenta: (A) aposentar — a régua automática já envia e registra direto; (B) passar a alimentar e agendar a fila.
- Recomendação: ligar o relatório de anomalias, o despacho de alertas e os relatórios agendados (são avisos que hoje não saem); resumo diário e análise preditiva só depois do teto de IA (D25); apagar o token de mapa se nenhuma tela usar mapa; aposentar a fila manual de cobrança.
- Etapas bloqueadas: E041–E042, E044, E182
- Esperam junto, por dependerem dessas: E045
- Se não houver resposta: nenhuma rotina é agendada, nenhuma função é apagada e a fila manual fica como está.

**D04 — Certificado digital A1 de cada empresa**

- Itens afetados: NF-04, NF-09
- Opções: (A) cadastrar o .pfx e a senha na tela Certificados Digitais — as notas de fornecedor passam a entrar sozinhas no contas a pagar. (B) não cadastrar — a captação segue parada desde julho e o alerta de hora em hora continua.
- Recomendação: (A).
- Etapas bloqueadas: E050
- Esperam junto, por dependerem dessas: E176–E178
- Se não houver resposta: a captação continua parada; a E050 fica bloqueada.

**D26 — Ambiente de ensaio (staging) antes de produção**

- Itens afetados: BD-20, CI-14
- Opções: (A) criar um projeto Supabase de staging (mensalidade de um projeto a mais) — mudanças de banco e de função são ensaiadas antes e o CI deixa de bater em produção. (B) não criar — tudo continua indo direto para produção.
- Recomendação: (A).
- Etapas bloqueadas: E077, E090
- Se não houver resposta: as etapas de staging ficam bloqueadas e o check de integração continua chamando produção.

**D28 — Como reconciliar o banco do repositório com o de produção**

- Itens afetados: BD-05
- Opções: (A) baseline novo a partir do banco real de produção — o histórico antigo de migrations é arquivado. (B) corrigir objeto a objeto mantendo as 1.267 migrations.
- Recomendação: (A), depois da medição da E066; resolve de uma vez a pendência das migrations 001–003 (D29).
- Etapas bloqueadas: E068
- Esperam junto, por dependerem dessas: E189
- Se não houver resposta: a E066 mede e a E067 liga o alarme de diferença; a reconciliação (E068) espera.

**D08 — Cobrança por WhatsApp: quem envia a mensagem**

- Itens afetados: COB-03
- Opções: (A) Meta Cloud API oficial — custo por conversa e modelos de mensagem aprovados pela Meta. (B) enviar pelo Zapp Web V2 da própria empresa — sem provedor novo; ⚠️ confirmar na execução se ele aceita envio por API. (C) manter manual, por link.
- Recomendação: (B) se o Zapp Web V2 aceitar envio por API; se não, (A).
- Etapas bloqueadas: E149–E150
- Se não houver resposta: a cobrança por WhatsApp continua manual, por link.

**D10 — Boleto pelo Banco Inter**

- Itens afetados: COB-12
- Opções: (A) fazer — você confirma a conta PJ, cria a aplicação com o escopo de boleto e entrega client_id, client_secret e o certificado; começa no sandbox. (B) não fazer agora — o Asaas segue como emissor.
- Recomendação: (A) só se o Inter for hoje o banco de cobrança da empresa, começando pelo sandbox; se não, (B).
- Etapas bloqueadas: E152–E154
- Se não houver resposta: nada do Inter é construído.

**D17 — Papéis por empresa (ADR-003): admin e financeiro valem para todas as empresas ou só para a sua**

- Itens afetados: SEG-09
- Opções: (A) papel por empresa — quem é admin de uma não enxerga as outras; exige mudança no banco e nas funções fiscais. (B) manter papel global.
- Recomendação: (A): hoje há uma empresa só, então a mudança não atrapalha ninguém e evita vazamento quando entrar a segunda.
- Etapas bloqueadas: E102–E104
- Se não houver resposta: o ADR continua "proposto" e nada muda.

**D19 — Segundo fator (MFA) obrigatório para admin e aprovador**

- Itens afetados: SEG-34
- Opções: (A) obrigatório — com a senha roubada ninguém aprova pagamento sem o segundo fator; cada admin configura o app autenticador uma vez. (B) manter opcional.
- Recomendação: (A).
- Etapas bloqueadas: E115–E116
- Se não houver resposta: o MFA continua opcional.

**D14 — Fechamento contábil: quando um mês fecha e quem pode reabrir**

- Itens afetados: CT-01
- Opções: (A) fechamento automático num dia fixo do mês seguinte. (B) fechamento manual por competência, feito pelo financeiro/contador. Nos dois casos: quem reabre e se exige motivo.
- Recomendação: (B), com reabertura só por admin e motivo registrado.
- Etapas bloqueadas: E141–E142
- Se não houver resposta: lançamentos de meses já entregues ao contador continuam alteráveis.

**D21 — Repositório público com credenciais no histórico**

- Itens afetados: SEG-03
- Opções: (A) trocar as credenciais do histórico e ligar as verificações extras de segredo, mantendo o repositório público. (B) além disso, tornar o repositório privado — repositório privado passa a consumir minutos pagos de GitHub Actions.
- Recomendação: (A) já — a troca das credenciais não depende da visibilidade; (B) se o custo de Actions couber.
- Etapas bloqueadas: E097–E098
- Se não houver resposta: o repositório segue público e a troca das credenciais segue sem registro.

**D06 — Obrigações acessórias pelo sistema: gerar DCTF e PER/DCOMP e transmitir a apuração**

- Itens afetados: FIS-20, FIS-21
- Opções: (A) não fazer agora — continuam feitas fora do sistema; as telas ficam honestas (E007 e E008). (B) fazer — exige especificação fiscal, integração com a Receita/eSocial e certificado digital.
- Recomendação: (A).
- Etapas bloqueadas: E165–E166
- Se não houver resposta: vale (A): as telas deixam de fingir e nada novo é construído.

**D02 — Para onde vão os alertas quando uma rotina quebra ou o sistema sai do ar**

- Itens afetados: OBS-04, OBS-12
- Opções: (A) canal do Slack e um e-mail de alerta — sem custo. (B) só e-mail. (C) além disso, um monitor externo de disponibilidade (pode ter mensalidade).
- Recomendação: (A), mais (C) em plano gratuito.
- Etapas bloqueadas: E046, E055
- Se não houver resposta: o alerta de `main` vermelha vira issue no GitHub (E054); os demais avisos continuam só dentro do sistema.

**D25 — Teto mensal de gasto com IA (é a D11 da matriz antiga)**

- Itens afetados: IA-02
- Opções: Definir um valor mensal. Ao chegar no teto: (A) bloquear as chamadas de IA até o mês virar; (B) só avisar.
- Recomendação: teto com aviso em 80% e bloqueio em 100%; o valor é seu.
- Etapas bloqueadas: E124
- Se não houver resposta: o limite por requisição continua valendo; o custo total segue sem teto.

**D11 — API pública para parceiros**

- Itens afetados: INT-17
- Opções: (A) não ter API pública agora — a tela de documentação e a emissão de chaves saem. (B) ter — é projeto novo e exige especificação.
- Recomendação: (A): nenhuma chave foi emitida até hoje.
- Etapas bloqueadas: E014, E183
- Se não houver resposta: a tela continua documentando uma API que não existe.

**D15 — Quem lança pode pagar? (segregação de funções abaixo da alçada e sem fornecedor)**

- Itens afetados: CP-09
- Opções: (A) exigir segunda pessoa também nos pagamentos sem fornecedor. (B) exigir segunda pessoa em todo pagamento, de qualquer valor. (C) manter como está.
- Recomendação: (A): fecha a brecha sem travar a equipe pequena nos pagamentos de baixo valor.
- Etapas bloqueadas: E136
- Se não houver resposta: pagamentos pequenos ou sem fornecedor continuam podendo ser lançados e pagos pela mesma pessoa.

**D29 — Sobras no banco: tabelas soltas de log e as migrations 001–003**

- Itens afetados: BD-17, BD-18
- Opções: Tabelas de log soltas: (A) apagar depois de backup; (B) converter em partições de verdade. Migrations 001–003: (A) resolver junto com o baseline (D28); (B) renomear/remover agora e reparar o registro de produção.
- Recomendação: (A) nos dois casos.
- Etapas bloqueadas: E187–E189
- Se não houver resposta: as 10 tabelas soltas e as 3 migrations fora do padrão ficam como estão.

**D22 — Login com Google**

- Itens afetados: SEG-27
- Opções: (A) migrar para o Google nativo do Supabase — você cria as credenciais no Google Cloud. (B) manter pelo serviço da Lovable — se ele cair, o botão para.
- Recomendação: (A).
- Etapas bloqueadas: E112
- Se não houver resposta: o botão continua dependendo da Lovable (hoje ninguém entra por Google).

**D23 — Proteções de login no painel do Supabase: bloqueio de tentativas no servidor e senha vazada**

- Itens afetados: SEG-33, SEG-35
- Opções: (A) ligar as duas — são configurações do painel Auth. (B) deixar como está.
- Recomendação: (A).
- Etapas bloqueadas: E114, E117
- Se não houver resposta: a E117 só confere o estado, se houver acesso; nada é ligado.

**D24 — Desligar os modos antigos de autenticação dos webhooks**

- Itens afetados: INT-05, INT-10
- Opções: (A) desligar depois que o reenvio assinar no formato novo (E121) e o N8N mandar só a assinatura nova. (B) manter os dois modos.
- Recomendação: (A).
- Etapas bloqueadas: E122
- Se não houver resposta: os modos antigos continuam aceitos.

**D20 — Conta de teste automatizado em produção**

- Itens afetados: SEG-21
- Opções: (A) mover a conta para uma empresa fictícia. (B) remover a conta — os testes contra produção param. (C) manter lendo a empresa real.
- Recomendação: (A).
- Etapas bloqueadas: E109
- Se não houver resposta: a conta de teste continua lendo a empresa real.

**D18 — Asaas: uma conta para o grupo ou uma por empresa**

- Itens afetados: SEG-24
- Opções: (A) conta única — o saldo é do grupo e a decisão fica registrada. (B) conta e chave por empresa.
- Recomendação: (A) enquanto houver uma empresa só; rever ao criar a segunda.
- Etapas bloqueadas: E111
- Se não houver resposta: a consulta de saldo continua sem vínculo de empresa.

**D27 — Teste de restauração do backup**

- Itens afetados: BD-09
- Opções: (A) fazer um teste em projeto temporário, medindo o tempo — custo de algumas horas de um projeto extra. (B) não testar.
- Recomendação: (A).
- Etapas bloqueadas: E078
- Se não houver resposta: a E197 documenta o procedimento; a prova de que o backup restaura continua faltando.

**D07 — Open Finance (extrato automático do banco)**

- Itens afetados: CX-07
- Opções: (A) contratar um provedor homologado — mensalidade e integração. (B) não contratar agora — o extrato continua entrando por arquivo.
- Recomendação: (B), até a conciliação por arquivo estar redonda (E144–E146).
- Etapas bloqueadas: E180
- Se não houver resposta: vale (B): a E006 tira a promessa da documentação.

**D09 — Cobrança por SMS**

- Itens afetados: COB-09
- Opções: (A) contratar Twilio ou Zenvia — custo por SMS. (B) não usar SMS — o canal sai da tela.
- Recomendação: (B): nenhum SMS saiu até hoje, e WhatsApp e e-mail cobrem a cobrança.
- Etapas bloqueadas: E151
- Se não houver resposta: a tela continua oferecendo um canal que sempre falha.

**D16 — Nota de crédito**

- Itens afetados: CP-06
- Opções: (A) não fazer agora — o estorno (E132 e E133) resolve a baixa feita por engano. (B) fazer — exige regra: quando gera, de qual título abate e qual o efeito fiscal.
- Recomendação: (A).
- Etapas bloqueadas: E134
- Se não houver resposta: vale (A).

**D30 — Proteção da branch principal**

- Itens afetados: GOV-05
- Opções: (A) manter o agente mergeando com CI verde e acrescentar histórico linear e merge só por squash. (B) exigir revisão humana em toda PR — isso desliga o merge automático dos agentes.
- Recomendação: (A).
- Etapas bloqueadas: E093
- Se não houver resposta: a proteção fica como está.

**D12 — Página /status**

- Itens afetados: SEG-26
- Opções: (A) só para admin logado. (B) continuar pública.
- Recomendação: (A).
- Etapas bloqueadas: E013
- Se não houver resposta: a página continua pública.

**D13 — E-mail de suporte que aparece nos botões de ajuda**

- Itens afetados: UX-02
- Opções: Informar o endereço real (um que alguém leia).
- Recomendação: usar uma caixa compartilhada do financeiro, não um e-mail pessoal.
- Etapas bloqueadas: E011
- Se não houver resposta: os botões continuam apontando para um endereço que não existe.

**D31 — Regime tributário e CNAE principal da empresa no cadastro**

- Itens afetados: REL-03
- Opções: Preencher os dois campos no cadastro da empresa (dado de negócio).
- Recomendação: preencher.
- Etapas bloqueadas: E155
- Se não houver resposta: o comparativo setorial continua vazio.

**D32 — As 12 decisões antigas da matriz (D1–D12 de `MATRIZ_DECISOES.md`)**

- Itens afetados: GOV-04
- Opções: Responder as 12 de uma vez. Quatro já estão neste bloco: baseline do banco (D28), NF-e (D05), orçamento de IA (D25) e staging (D26).
- Recomendação: responder junto com este bloco e registrar na matriz (E196).
- Etapas bloqueadas: E196
- Se não houver resposta: a matriz continua com as 12 em aberto.

## 4. Regras globais de execução

Valem para todo executor. Quem executa lê esta seção e a própria etapa — nada mais é pressuposto.

1. Uma etapa por vez por agente. Marque a etapa como "em andamento — <agente> — <data/hora>" na coluna `status` do CSV antes de começar; não pegue etapa já marcada por outro.
2. Antes de começar: liste as PRs abertas no repositório (`github_graphql` com `pullRequests(states:OPEN){ nodes { number files { nodes { path } } } }`). Se existir PR aberta tocando os mesmos arquivos, **pare e reporte** — não trabalhe em cima dela.
3. Branch nova a partir da `main` atualizada, nome único: `claude/<tipo>-E<NNN>-<slug>-<AAMMDD-HHMM>` (tipo = fix | feat | chore | infra | docs). Nunca commit na `main`. Nunca escrever em branch de outro agente.
4. Diff mínimo: só o que a etapa pede. Achou outro problema? Anote em "Achados fora de escopo" (seção 9). Não corrija.
5. Commits curtos em PT-BR com prefixo do tipo. PR com: etapa (`E<NNN>`), IDs da auditoria, o que mudou, o que foi verificado de verdade.
6. Risco R3 (DDL, deleção, RLS/permissões, segredo, CI, infra, custo, arquitetura): abrir PR e **não mergear** sem aprovação humana registrada.
7. Nunca afirmar que testou/validou algo que não rodou. Se não conseguiu verificar, marque o item como `não verificado — motivo`.
8. Ao concluir: marque os checkboxes, anexe as evidências, atualize o inventário e o status da etapa (`✅ concluída` / `⛔ bloqueada — motivo` / `↩️ revertida`).
9. As restrições do dono prevalecem sobre este plano: nunca commitar na `main`; PR sempre; merge em repositório com deploy automático é produção; DDL ou migration em produção, CI/workflows, segredos, Dockerfile/stack, deleção de dado e mudança de arquitetura ou de custo só com aprovação dele; segredo nunca entra em código, commit ou resposta; escrita no GitHub pelo conector `GITHUB - MCP - FOREVER` (ou por `git push` quando o repositório é fonte autorizada da sessão, como diz `docs/agentes/fluxo-git.md`).

Como este repositório funciona (necessário para cumprir os checklists):

- **Leia antes da primeira branch:** `AGENTS.md`, `docs/agentes/fluxo-git.md` e, se mexer em CI, `docs/agentes/github-ci.md`.
- **Inventário** = a matriz de rastreabilidade (seção 7) + a coluna `status` de `plano_200_etapas.csv`. "Inventário atualizado: X → resolvido (Exxx)" significa editar os dois na PR da etapa.
- **Deploy do front:** merge na `main` publica na Vercel (time `promo-brindes-2027`). "Deploy confirmado" = id do deploy de produção com estado pronto.
- **Deploy de Edge Function:** só pelo workflow `functions-deploy.yml` (manual, environment `Production-Ops`, com aprovação do dono). Mergear a PR não publica a função.
- **Banco de produção:** projeto Supabase `bwwbeyolnnzppeuhgkcd`. DDL só com aprovação: arquivo em `supabase/migrations/` com timestamp estritamente maior que o último + aplicação registrada no ledger. Nunca `supabase_apply_migration` fora do fluxo do `AGENTS.md`. `CREATE INDEX` sem `CONCURRENTLY`; views com `security_invoker = true`; isolamento por `empresa_acessivel(empresa_id)`.
- **Etapa bloqueada não para o resto:** só espera quem depende dela. As verificações de onda e as etapas E191–E200 rodam quando cada etapa anterior estiver `✅ concluída`, `⛔ bloqueada — motivo` ou `↩️ revertida`, e registram as bloqueadas.
- **Etapas de banco de uma mesma onda não rodam em paralelo:** o gate de colisão de migration (#1331) reprova timestamp fora de ordem.
- **Comandos de verificação local:** `bun run test:run` · `bun run type-check` · `bun run lint:strict` · `bun run test:e2e`.
- **Marcas usadas nas etapas:** `🔄` = o arquivo mudou ou há PR aberta depois da auditoria; revalide antes. `⚠️ confirmar na execução` = fato que o planejador não confirmou; confirmar é item do checklist.
- **Repositório público:** as etapas de segurança citam o ID da auditoria e não repetem o detalhe da falha; o executor abre o item em `itens-213.csv`. Não descreva falha de segurança aberta em PR, commit ou issue além do que a auditoria já publica.

## 5. Mapa de ondas

| Onda       | Objetivo de negócio                                                                             | Etapas         | Depende de                                                            | Paralelismo                                                                                            |
| ---------- | ----------------------------------------------------------------------------------------------- | -------------- | --------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| Preparação | Confirmar o terreno: HEAD, acessos e as três medições que destravam o resto                     | E001–E005 (5)  | —                                                                     | sequencial                                                                                             |
| Onda 1     | Nenhuma tela ou documento promete o que o sistema não faz                                       | E006–E016 (11) | E001, E004                                                            | paralelizáveis entre si conforme o campo "Onda / ordem" de cada etapa; a verificação E016 fecha a onda |
| Onda 2     | O imposto calculado e mostrado bate com a regra oficial                                         | E017–E033 (17) | E001, E005                                                            | paralelizáveis entre si conforme o campo "Onda / ordem" de cada etapa; a verificação E033 fecha a onda |
| Onda 3     | As rotinas, integrações e deploys que deveriam rodar passam a rodar e a avisar quando falham    | E034–E057 (24) | E001, E003–E005                                                       | paralelizáveis entre si conforme o campo "Onda / ordem" de cada etapa; a verificação E057 fecha a onda |
| Onda 4     | O que foi construído e ficou solto é ligado ou sai do código                                    | E058–E065 (8)  | E001, E004–E005, E034                                                 | paralelizáveis entre si conforme o campo "Onda / ordem" de cada etapa; a verificação E065 fecha a onda |
| Onda 5     | O banco do repositório volta a ser o de produção e o CI passa a barrar o que hoje escapa        | E066–E094 (29) | E001–E002, E005, E036                                                 | paralelizáveis entre si conforme o campo "Onda / ordem" de cada etapa; a verificação E094 fecha a onda |
| Onda 6     | Cada empresa só vê e altera o que é dela, e o acesso de produção fica protegido                 | E095–E125 (31) | E002, E005, E039, E043, E083                                          | paralelizáveis entre si conforme o campo "Onda / ordem" de cada etapa; a verificação E125 fecha a onda |
| Onda 7     | Títulos, caixa, cobrança e contabilidade fecham sem duplicar, sem sumir e com rastro            | E126–E160 (35) | E005, E031, E034, E038, E043, E053                                    | paralelizáveis entre si conforme o campo "Onda / ordem" de cada etapa; a verificação E160 fecha a onda |
| Onda 8     | Obrigações fiscais e NF-e: completar o que falta e executar o que depender das decisões do dono | E161–E181 (21) | E006–E008, E021–E022, E024, E029, E032, E038, E050                    | paralelizáveis entre si conforme o campo "Onda / ordem" de cada etapa; a verificação E181 fecha a onda |
| Onda 9     | Limpar as sobras que só saem com aprovação: funções, chaves, colunas e tabelas sem uso          | E182–E190 (9)  | E014, E038, E044, E068                                                | paralelizáveis entre si conforme o campo "Onda / ordem" de cada etapa; a verificação E190 fecha a onda |
| Fechamento | Corrigir a documentação que a auditoria apontou como falsa e fechar o inventário                | E191–E200 (10) | E016, E033, E056–E057, E065, E078, E094, E122, E125, E160, E181, E190 | sequencial                                                                                             |

### Diagramas de dependência por onda

Um diagrama por onda. Seta cheia = dependência dentro da onda; seta tracejada = dependência de etapa de outra onda (nó arredondado).

**Preparação**

```mermaid
graph LR
  E001["E001 · Revalidar o HEAD e as PRs abertas contra o in…"]
  E002["E002 · Confirmar os acessos e as ferramentas dos exe…"]
  E003["E003 · Listar os nomes dos secrets das Edge Function…"]
  E004["E004 · Medir a defasagem entre as Edge Functions imp…"]
  E005["E005 · Medir a defasagem entre o ledger de migration…"]
  E002 --> E003
  E002 --> E004
```

**Onda 1**

```mermaid
graph LR
  E006["E006 · Documentação deixa de anunciar Open Finance e…"]
  E007["E007 · Apuração mensal: botão Transmitir fica desabi…"]
  E008["E008 · Exportação SPED sem processamento simulado e …"]
  E009["E009 · Aviso de modo offline sem promessa de sincron…"]
  E010["E010 · Erro em uma tela deixa de derrubar o sistema …"]
  E011["E011 · Botões de ajuda passam a usar o e-mail real d…"]
  E012["E012 · Portal do cliente: confirmar que o link envia…"]
  E013["E013 · Página /status só para administrador logado"]
  E014["E014 · Retirar a tela que documenta uma API pública …"]
  E015["E015 · Resolver achado de auditoria e justificar div…"]
  E016["E016 · Verificação da Onda 1 em produção"]
  E001 -.-> E009
  E010 --> E011
  E004 -.-> E012
  E006 --> E016
  E007 --> E016
  E008 --> E016
  E009 --> E016
  E010 --> E016
  E011 --> E016
  E012 --> E016
  E013 --> E016
  E014 --> E016
  E015 --> E016
  E001(["E001 · Preparação"])
  E004(["E004 · Preparação"])
```

**Onda 2**

```mermaid
graph LR
  E017["E017 · Split payment deixa de gravar 'processado' co…"]
  E018["E018 · Notas fiscais ganham a direção (entrada ou sa…"]
  E019["E019 · Apuração de IBS/CBS soma como débito só as no…"]
  E020["E020 · Base de cálculo oficial completa: abate o ISS…"]
  E021["E021 · Motor de IBS/CBS usa a base oficial em vez do…"]
  E022["E022 · Reduções de alíquota por regime vêm do catálo…"]
  E023["E023 · Split, retenção na fonte e crédito leem a alí…"]
  E024["E024 · Edges de cálculo de IVA e de projeção da refo…"]
  E025["E025 · Calculadoras tributárias usam as alíquotas de…"]
  E026["E026 · Alíquota de IBS resolvida por UF e município"]
  E027["E027 · Um helper único de centavos e datas fiscais s…"]
  E028["E028 · Crédito de IBS/CBS arredondado e calculado co…"]
  E029["E029 · Cadastro de empresa valida o dígito verificad…"]
  E030["E030 · Consulta de CNPJ aceita CNPJ alfanumérico (fu…"]
  E031["E031 · Cache de consulta de CNPJ aceita CNPJ alfanum…"]
  E032["E032 · Faixas do Simples Nacional: corrigir as 14 re…"]
  E033["E033 · Verificação da Onda 2 em produção"]
  E005 -.-> E018
  E018 --> E019
  E020 --> E021
  E017 --> E023
  E023 --> E024
  E023 --> E025
  E025 --> E026
  E027 --> E028
  E001 -.-> E030
  E030 --> E031
  E005 -.-> E032
  E017 --> E033
  E018 --> E033
  E019 --> E033
  E020 --> E033
  E021 --> E033
  E022 --> E033
  E023 --> E033
  E024 --> E033
  E025 --> E033
  E026 --> E033
  E027 --> E033
  E028 --> E033
  E029 --> E033
  E030 --> E033
  E031 --> E033
  E032 --> E033
  E001(["E001 · Preparação"])
  E005(["E005 · Preparação"])
```

**Onda 3**

```mermaid
graph LR
  E034["E034 · Publicar as Edge Functions defasadas e as que…"]
  E035["E035 · Deploy de Edge Function guiado pelo que mudou…"]
  E036["E036 · Aplicar em produção as migrations já mergeada…"]
  E037["E037 · Alarme automático quando há migration mergead…"]
  E038["E038 · Cadastrar as credenciais e os secrets que fal…"]
  E039["E039 · IA em produção: confirmar a chave, publicar a…"]
  E040["E040 · Tirar a chave antiga da Lovable dos três arqu…"]
  E041["E041 · Tela de cobrança deixa de oferecer o disparo …"]
  E042["E042 · Aposentar a função e a RPC da fila manual de …"]
  E043["E043 · Pagamento recebido pelo Asaas dá baixa pelo c…"]
  E044["E044 · Agendar as rotinas automáticas aprovadas pelo…"]
  E045["E045 · Métrica diária de SLO grava a contagem real d…"]
  E046["E046 · Alerta de rotina quebrada chega a um canal fo…"]
  E047["E047 · Indicador de saúde da operação volta a ser ca…"]
  E048["E048 · Recarga diária das tabelas fiscais de referên…"]
  E049["E049 · Catálogos da Receita: conferir se já existe e…"]
  E050["E050 · Captação de notas de fornecedor volta a andar…"]
  E051["E051 · Lista de clientes e fornecedores do banco ext…"]
  E052["E052 · Função de sugestões de conciliação deixa de s…"]
  E053["E053 · Botão de sugestões de conciliação devolve o r…"]
  E054["E054 · Aviso automático quando a main fica vermelha …"]
  E055["E055 · Monitor externo avisa quando o sistema sai do…"]
  E056["E056 · CI confere o deploy da Vercel depois do merge…"]
  E057["E057 · Verificação da Onda 3 em produção"]
  E004 -.-> E034
  E034 --> E035
  E005 -.-> E036
  E036 --> E037
  E003 -.-> E038
  E003 -.-> E039
  E034 --> E039
  E001 -.-> E040
  E001 -.-> E041
  E041 --> E042
  E001 -.-> E043
  E034 --> E044
  E038 --> E044
  E044 --> E045
  E003 -.-> E046
  E005 -.-> E047
  E005 -.-> E048
  E034 --> E050
  E001 -.-> E051
  E005 -.-> E052
  E052 --> E053
  E001 -.-> E054
  E046 --> E055
  E003 -.-> E056
  E034 --> E057
  E035 --> E057
  E036 --> E057
  E037 --> E057
  E038 --> E057
  E039 --> E057
  E040 --> E057
  E041 --> E057
  E042 --> E057
  E043 --> E057
  E044 --> E057
  E045 --> E057
  E046 --> E057
  E047 --> E057
  E048 --> E057
  E049 --> E057
  E050 --> E057
  E051 --> E057
  E052 --> E057
  E053 --> E057
  E054 --> E057
  E055 --> E057
  E056 --> E057
  E001(["E001 · Preparação"])
  E003(["E003 · Preparação"])
  E004(["E004 · Preparação"])
  E005(["E005 · Preparação"])
```

**Onda 4**

```mermaid
graph LR
  E058["E058 · Remover os 11 arquivos órfãos que já foram su…"]
  E059["E059 · Remover a checagem de aprovação duplicada que…"]
  E060["E060 · Confirmação de envio na régua de cobrança e r…"]
  E061["E061 · Selo de situação cadastral no cadastro de cli…"]
  E062["E062 · Rascunho automático também na edição de títul…"]
  E063["E063 · Login por passkey usa a verificação do servid…"]
  E064["E064 · Baseline do repositório deixa de recriar a vi…"]
  E065["E065 · Verificação da Onda 4 em produção"]
  E001 -.-> E058
  E001 -.-> E059
  E001 -.-> E060
  E001 -.-> E061
  E004 -.-> E063
  E034 -.-> E063
  E005 -.-> E064
  E058 --> E065
  E059 --> E065
  E060 --> E065
  E061 --> E065
  E062 --> E065
  E063 --> E065
  E064 --> E065
  E001(["E001 · Preparação"])
  E004(["E004 · Preparação"])
  E005(["E005 · Preparação"])
  E034(["E034 · Onda 3"])
```

**Onda 5**

```mermaid
graph LR
  E066["E066 · Medir a diferença de objetos, colunas e regra…"]
  E067["E067 · Alarme no CI quando um objeto do banco difere…"]
  E068["E068 · Executar a decisão de baseline do banco"]
  E069["E069 · Alinhar as colunas e os tipos que divergem en…"]
  E070["E070 · Histórico de cobrança de boletos: levantar as…"]
  E071["E071 · Chaves estrangeiras no histórico de boletos e…"]
  E072["E072 · Provisionamento SCIM deixa de depender de um …"]
  E073["E073 · Remover a sobrecarga ambígua do vigia de roti…"]
  E074["E074 · Repositório passa a versionar o corpo real da…"]
  E075["E075 · Testes de banco das funções de dinheiro rodan…"]
  E076["E076 · Funções de dinheiro versionadas por domínio e…"]
  E077["E077 · Ambiente de staging: segredos, migração de en…"]
  E078["E078 · Teste de restauração do backup, com o tempo m…"]
  E079["E079 · Gates de integridade do banco no CI — lote 1"]
  E080["E080 · Gates de integridade do banco no CI — lote 2"]
  E081["E081 · E2E de contas a pagar e de relatórios sem ass…"]
  E082["E082 · Specs E2E em quarentena voltam ao gate de PR"]
  E083["E083 · Validação das funções usa zod por npm:, não p…"]
  E084["E084 · Demais imports por CDN trocados e trava que i…"]
  E085["E085 · E2E roda contra o build de produção e a cober…"]
  E086["E086 · Matriz de contratos das funções vira gate: a …"]
  E087["E087 · Testes de contrato HTTP para os proxies de in…"]
  E088["E088 · Checagem de tipos Deno cobre as funções finan…"]
  E089["E089 · Checagem de tipos Deno cobre todas as funções…"]
  E090["E090 · Check de integração deixa de chamar a produção"]
  E091["E091 · E2E de cobrança e da reforma tributária perco…"]
  E092["E092 · Endereço do Supabase vem de um único helper"]
  E093["E093 · Proteção da main ajustada conforme a decisão …"]
  E094["E094 · Verificação da Onda 5 em produção"]
  E005 -.-> E066
  E066 --> E067
  E036 -.-> E068
  E066 --> E068
  E066 --> E069
  E070 --> E071
  E071 --> E073
  E001 -.-> E074
  E073 --> E074
  E075 --> E076
  E002 -.-> E078
  E075 --> E079
  E079 --> E080
  E080 --> E082
  E081 --> E082
  E083 --> E084
  E081 --> E085
  E082 --> E086
  E086 --> E087
  E084 --> E088
  E088 --> E089
  E077 --> E090
  E089 --> E090
  E085 --> E091
  E066 --> E094
  E067 --> E094
  E068 --> E094
  E069 --> E094
  E070 --> E094
  E071 --> E094
  E072 --> E094
  E073 --> E094
  E074 --> E094
  E075 --> E094
  E076 --> E094
  E077 --> E094
  E078 --> E094
  E079 --> E094
  E080 --> E094
  E081 --> E094
  E082 --> E094
  E083 --> E094
  E084 --> E094
  E085 --> E094
  E086 --> E094
  E087 --> E094
  E088 --> E094
  E089 --> E094
  E090 --> E094
  E091 --> E094
  E092 --> E094
  E093 --> E094
  E001(["E001 · Preparação"])
  E002(["E002 · Preparação"])
  E005(["E005 · Preparação"])
  E036(["E036 · Onda 3"])
```

**Onda 6**

```mermaid
graph LR
  E095["E095 · Workflows passam a ler os segredos de produçã…"]
  E096["E096 · Apagar as cópias de repositório dos segredos …"]
  E097["E097 · Verificações extras de segredo ligadas e visi…"]
  E098["E098 · Troca das credenciais do histórico registrada…"]
  E099["E099 · Revogar a execução anônima das funções que nã…"]
  E100["E100 · Funções novas deixam de nascer liberadas a to…"]
  E101["E101 · Guarda na função de registro de auditoria e r…"]
  E102["E102 · ADR-003 com a decisão do dono registrada"]
  E103["E103 · Funções fiscais respeitam o papel por empresa"]
  E104["E104 · Papéis por empresa no banco"]
  E105["E105 · Papel de contador só lê"]
  E106["E106 · Testes negativos das funções públicas — webho…"]
  E107["E107 · Testes negativos das demais funções públicas …"]
  E108["E108 · Lista de exceções e trava de filtro por empre…"]
  E109["E109 · Conta de teste automatizado deixa de ler a em…"]
  E110["E110 · Teste automatizado de recusa entre empresas n…"]
  E111["E111 · Consulta de saldo do Asaas conforme a decisão…"]
  E112["E112 · Login com Google pelo provedor nativo do Supa…"]
  E113["E113 · Política de segurança de conteúdo sem unsafe-…"]
  E114["E114 · Bloqueio de tentativas de login feito no serv…"]
  E115["E115 · Segundo fator obrigatório para admin e aprova…"]
  E116["E116 · Operações sensíveis exigem segundo fator tamb…"]
  E117["E117 · Proteção contra senha vazada: conferir e ligar"]
  E118["E118 · Levantar as funções que dependem de ignorar o…"]
  E119["E119 · Isolamento forçado nas tabelas financeiras"]
  E120["E120 · Isolamento forçado nas demais tabelas"]
  E121["E121 · Reenvio de webhook passa a assinar com data e…"]
  E122["E122 · Desligar os modos antigos de autenticação dos…"]
  E123["E123 · Webhook do Asaas usa a autenticação unificada"]
  E124["E124 · Teto mensal de gasto com IA"]
  E125["E125 · Verificação da Onda 6 em produção"]
  E095 --> E096
  E097 --> E098
  E005 -.-> E099
  E099 --> E100
  E100 --> E101
  E102 --> E103
  E101 --> E104
  E103 --> E104
  E106 --> E107
  E107 --> E108
  E043 -.-> E111
  E101 --> E114
  E101 --> E116
  E115 --> E116
  E002 -.-> E117
  E101 --> E118
  E118 --> E119
  E119 --> E120
  E083 -.-> E122
  E121 --> E122
  E043 -.-> E123
  E039 -.-> E124
  E095 --> E125
  E096 --> E125
  E097 --> E125
  E098 --> E125
  E099 --> E125
  E100 --> E125
  E101 --> E125
  E102 --> E125
  E103 --> E125
  E104 --> E125
  E105 --> E125
  E106 --> E125
  E107 --> E125
  E108 --> E125
  E109 --> E125
  E110 --> E125
  E111 --> E125
  E112 --> E125
  E113 --> E125
  E114 --> E125
  E115 --> E125
  E116 --> E125
  E117 --> E125
  E118 --> E125
  E119 --> E125
  E120 --> E125
  E121 --> E125
  E122 --> E125
  E123 --> E125
  E124 --> E125
  E002(["E002 · Preparação"])
  E005(["E005 · Preparação"])
  E039(["E039 · Onda 3"])
  E043(["E043 · Onda 3"])
  E083(["E083 · Onda 5"])
```

**Onda 7**

```mermaid
graph LR
  E126["E126 · Relatório de prazo de recebimento usa o vocab…"]
  E127["E127 · Front deixa de testar status de título que nã…"]
  E128["E128 · Acordo de parcelamento dá baixa pela rotina ú…"]
  E129["E129 · Aceitar sugestão de conciliação dá baixa pela…"]
  E130["E130 · Banco recusa a exclusão física de títulos e g…"]
  E131["E131 · Cancelar título exige motivo, na tela individ…"]
  E132["E132 · Rotina de estorno de baixa manual"]
  E133["E133 · Estorno disponível nas telas de contas a paga…"]
  E134["E134 · Nota de crédito: registrar a decisão e, se ap…"]
  E135["E135 · Tentativa de duplicidade em contas a pagar fi…"]
  E136["E136 · Pagamento exige segunda pessoa conforme a dec…"]
  E137["E137 · Indicadores de contas a pagar e a receber vêm…"]
  E138["E138 · Tabela de indexadores oficiais do Banco Centr…"]
  E139["E139 · Sincronização diária de SELIC, IPCA e PTAX co…"]
  E140["E140 · Juros de atraso e DARF usam a SELIC oficial"]
  E141["E141 · Trava de período contábil fechado no banco"]
  E142["E142 · Tela para fechar e reabrir o período contábil"]
  E143["E143 · Lançamento contábil automático único por orig…"]
  E144["E144 · Chave única de extrato por empresa e conta ba…"]
  E145["E145 · Importação de extrato idempotente"]
  E146["E146 · Conciliação sem o corte silencioso de 500 tra…"]
  E147["E147 · Numeração de boleto gerada no banco, única po…"]
  E148["E148 · Emissão de boleto usa a numeração do banco"]
  E149["E149 · Envio de cobrança por WhatsApp pelo provedor …"]
  E150["E150 · Régua de cobrança envia pelo WhatsApp e regis…"]
  E151["E151 · Canal SMS conforme a decisão: retirar da tela…"]
  E152["E152 · Banco Inter: estrutura de dados e credenciais"]
  E153["E153 · Banco Inter: emissão de boleto"]
  E154["E154 · Banco Inter: baixa automática pelo aviso de p…"]
  E155["E155 · Comparativo setorial com o regime e o CNAE da…"]
  E156["E156 · Evento do Bling atribuído à empresa certa"]
  E157["E157 · Consulta de CNPJ com provedor reserva e chave…"]
  E158["E158 · Estado de integração indisponível guardado no…"]
  E159["E159 · Painel de saúde das integrações"]
  E160["E160 · Verificação da Onda 7 em produção"]
  E005 -.-> E126
  E043 -.-> E128
  E053 -.-> E129
  E128 --> E129
  E126 --> E130
  E130 --> E131
  E130 --> E132
  E131 --> E133
  E132 --> E133
  E133 --> E134
  E132 --> E135
  E135 --> E136
  E131 --> E137
  E135 --> E138
  E034 -.-> E139
  E138 --> E139
  E139 --> E140
  E138 --> E141
  E141 --> E142
  E138 --> E143
  E143 --> E144
  E144 --> E145
  E144 --> E147
  E147 --> E148
  E038 -.-> E149
  E149 --> E150
  E147 --> E152
  E152 --> E153
  E129 --> E154
  E153 --> E154
  E031 -.-> E157
  E147 --> E158
  E158 --> E159
  E126 --> E160
  E127 --> E160
  E128 --> E160
  E129 --> E160
  E130 --> E160
  E131 --> E160
  E132 --> E160
  E133 --> E160
  E134 --> E160
  E135 --> E160
  E136 --> E160
  E137 --> E160
  E138 --> E160
  E139 --> E160
  E140 --> E160
  E141 --> E160
  E142 --> E160
  E143 --> E160
  E144 --> E160
  E145 --> E160
  E146 --> E160
  E147 --> E160
  E148 --> E160
  E149 --> E160
  E150 --> E160
  E151 --> E160
  E152 --> E160
  E153 --> E160
  E154 --> E160
  E155 --> E160
  E156 --> E160
  E157 --> E160
  E158 --> E160
  E159 --> E160
  E005(["E005 · Preparação"])
  E031(["E031 · Onda 2"])
  E034(["E034 · Onda 3"])
  E038(["E038 · Onda 3"])
  E043(["E043 · Onda 3"])
  E053(["E053 · Onda 3"])
```

**Onda 8**

```mermaid
graph LR
  E161["E161 · SPED Contribuições: bloco de documentos fisca…"]
  E162["E162 · SPED Contribuições: blocos de serviços e de d…"]
  E163["E163 · SPED Contribuições: um gerador só e validação…"]
  E164["E164 · EFD-IBS/CBS: conferir se a Receita já publico…"]
  E165["E165 · DCTF e PER/DCOMP: registrar a decisão e, se a…"]
  E166["E166 · Transmissão da apuração: registrar a decisão …"]
  E167["E167 · Monofasia e diferimento de IBS/CBS no motor"]
  E168["E168 · Compras governamentais no motor de IBS/CBS"]
  E169["E169 · Regime de IBS/CBS do Simples no cadastro da e…"]
  E170["E170 · Simples Nacional na reforma: alíquotas efetiv…"]
  E171["E171 · Regime de IBS/CBS do Simples no formulário da…"]
  E172["E172 · Alertas tributários de crédito perdido, monof…"]
  E173["E173 · Um núcleo só do motor tributário para a tela …"]
  E174["E174 · Remover o motor espelhado e os testes de pari…"]
  E175["E175 · Registro da decisão do emissor de NF-e (ADR)"]
  E176["E176 · Função de emissão de NF-e com o grupo IBS/CBS"]
  E177["E177 · Formulário de NF-e emite de verdade, com a pr…"]
  E178["E178 · Cancelamento, inutilização e contingência rea…"]
  E179["E179 · Assinatura da manifestação do destinatário co…"]
  E180["E180 · Open Finance: registrar a decisão e, se aprov…"]
  E181["E181 · Verificação da Onda 8 em produção"]
  E024 -.-> E161
  E161 --> E162
  E008 -.-> E163
  E162 --> E163
  E008 -.-> E165
  E164 --> E165
  E007 -.-> E166
  E165 --> E166
  E021 -.-> E167
  E022 -.-> E167
  E167 --> E168
  E032 -.-> E169
  E168 --> E170
  E169 --> E170
  E029 -.-> E171
  E170 --> E171
  E162 --> E172
  E167 --> E172
  E170 --> E173
  E172 --> E173
  E173 --> E174
  E006 -.-> E175
  E038 -.-> E176
  E050 -.-> E176
  E175 --> E176
  E171 --> E177
  E176 --> E177
  E177 --> E178
  E006 -.-> E180
  E161 --> E181
  E162 --> E181
  E163 --> E181
  E164 --> E181
  E165 --> E181
  E166 --> E181
  E167 --> E181
  E168 --> E181
  E169 --> E181
  E170 --> E181
  E171 --> E181
  E172 --> E181
  E173 --> E181
  E174 --> E181
  E175 --> E181
  E176 --> E181
  E177 --> E181
  E178 --> E181
  E179 --> E181
  E180 --> E181
  E006(["E006 · Onda 1"])
  E007(["E007 · Onda 1"])
  E008(["E008 · Onda 1"])
  E021(["E021 · Onda 2"])
  E022(["E022 · Onda 2"])
  E024(["E024 · Onda 2"])
  E029(["E029 · Onda 2"])
  E032(["E032 · Onda 2"])
  E038(["E038 · Onda 3"])
  E050(["E050 · Onda 3"])
```

**Onda 9**

```mermaid
graph LR
  E182["E182 · Remover as funções sem invocador que o dono m…"]
  E183["E183 · Desativar a emissão de chaves de API que nenh…"]
  E184["E184 · Apagar do Vault os dois segredos de enfeite d…"]
  E185["E185 · Tabelas tributárias com dois desenhos: descob…"]
  E186["E186 · Remover das quatro tabelas tributárias as col…"]
  E187["E187 · Tabelas soltas de log: backup e plano do dest…"]
  E188["E188 · Executar o destino aprovado das tabelas solta…"]
  E189["E189 · Migrations 001–003 tratadas conforme a decisão"]
  E190["E190 · Verificação da Onda 9 em produção"]
  E044 -.-> E182
  E014 -.-> E183
  E038 -.-> E184
  E185 --> E186
  E187 --> E188
  E068 -.-> E189
  E188 --> E189
  E182 --> E190
  E183 --> E190
  E184 --> E190
  E185 --> E190
  E186 --> E190
  E187 --> E190
  E188 --> E190
  E189 --> E190
  E014(["E014 · Onda 1"])
  E038(["E038 · Onda 3"])
  E044(["E044 · Onda 3"])
  E068(["E068 · Onda 5"])
```

**Fechamento**

```mermaid
graph LR
  E191["E191 · Regras para agentes com a stack real e índice…"]
  E192["E192 · README de workflows e evidência de CI com os …"]
  E193["E193 · Inventário de segredos aponta para o lugar ce…"]
  E194["E194 · Documento de deploy descreve como a Vercel pu…"]
  E195["E195 · Regra de segurança do retorno do N8N descreve…"]
  E196["E196 · Matriz de decisões antigas (D1–D12) atualizad…"]
  E197["E197 · Procedimento de restauração escrito e estado …"]
  E198["E198 · Reconciliar o inventário: todo ID em aberto v…"]
  E199["E199 · Relatório final de cobertura"]
  E200["E200 · Mini-auditoria só dos itens tocados"]
  E016 -.-> E191
  E033 -.-> E191
  E057 -.-> E191
  E065 -.-> E191
  E094 -.-> E191
  E125 -.-> E191
  E160 -.-> E191
  E181 -.-> E191
  E190 -.-> E191
  E191 --> E192
  E192 --> E193
  E056 -.-> E194
  E193 --> E194
  E122 -.-> E195
  E194 --> E195
  E195 --> E196
  E078 -.-> E197
  E196 --> E197
  E197 --> E198
  E198 --> E199
  E199 --> E200
  E016(["E016 · Onda 1"])
  E033(["E033 · Onda 2"])
  E056(["E056 · Onda 3"])
  E057(["E057 · Onda 3"])
  E065(["E065 · Onda 4"])
  E078(["E078 · Onda 5"])
  E094(["E094 · Onda 5"])
  E122(["E122 · Onda 6"])
  E125(["E125 · Onda 6"])
  E160(["E160 · Onda 7"])
  E181(["E181 · Onda 8"])
  E190(["E190 · Onda 9"])
```

## 6. As 200 etapas

---

## Preparação — Confirmar o terreno: HEAD, acessos e as três medições que destravam o resto (E001–E005)

### E001 — Revalidar o HEAD e as PRs abertas contra o inventário

- **Rastreio:** COB-01, FIS-35, IA-01, COB-06, COB-07, COB-03, SEG-05, SEG-23, SEG-32, OBS-11, OBS-03, UX-04, INT-17, FIS-08, FIS-26, CP-13, CP-14, UX-01, BD-14, OBS-12, BD-08, INT-16, CP-03 (auditoria 14/12)
- **Onda / ordem:** Preparação · sem dependência de etapa anterior · sequencial
- **Objetivo de negócio:** ninguém executa etapa em cima de evidência vencida nem por cima da PR de outro agente.
- **Tipo:** verificação (somente leitura) · **Risco:** R0 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** O plano foi conferido no HEAD `479ab2a06` (25/12). A `main` recebe vários merges por dia de outras sessões. Em 25/12 havia 17 PRs abertas; tocam itens do plano: #1356, #1364 e #1369 (FIS-35), #1366 (UX-04; #1362, #1326 e #1370 mexem nos mesmos arquivos), #1359 e #1337 (IA-01), #1338 (BD-14) e #1333 (OBS-12). Os 23 IDs do rastreio são os marcados `🔄` na matriz.
- **Escopo — fazer:**
  1. `git fetch origin main && git log --oneline --stat 479ab2a06..origin/main` e guardar a saída.
  2. Cruzar os arquivos alterados com o campo "Arquivos/objetos esperados" das etapas e marcar `🔄 revalidar` na coluna `status` do CSV das etapas atingidas.
  3. Listar as PRs abertas com a consulta da regra global 2 e anotar, por etapa, a PR que toca os mesmos arquivos.
- **Escopo — NÃO fazer:** não reauditar o sistema inteiro; não alterar código; não fechar, comentar nem atualizar PR de outro agente.
- **Arquivos/objetos esperados:** `docs/plano-execucao-2026-12-25/plano_200_etapas.csv` (coluna `status`)
- **Checklist de conclusão:**
  - [ ] Saída do `git log --stat 479ab2a06..origin/main` anexada
  - [ ] Lista das PRs abertas, com os arquivos de cada uma, anexada
  - [ ] Etapas atingidas marcadas `🔄 revalidar` no CSV, ou registro de que nenhuma foi atingida
  - [ ] Resultado registrado nesta etapa + decisão de fluxo (seguir para a etapa indicada ou fechar o item)
  - [ ] Inventário atualizado: coluna `status` do CSV reflete o resultado desta revalidação
- **Evidência a anexar no fechamento:** saídas do checklist e a decisão de fluxo.
- **Rollback:** não se aplica (somente leitura).
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E002 — Confirmar os acessos e as ferramentas dos executores e ler as restrições do dono

- **Rastreio:** INT-08, CI-16, SEG-35, BD-09 (auditoria 14/12)
- **Onda / ordem:** Preparação · sem dependência de etapa anterior · sequencial
- **Objetivo de negócio:** saber antes de começar o que os agentes conseguem verificar sozinhos e o que precisa do dono.
- **Tipo:** verificação (somente leitura) · **Risco:** R0 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** A auditoria marcou INT-08, CI-16 e SEG-35 como não verificáveis por falta de acesso: listar secrets e funções implantadas devolveu "You do not have permission" e os advisors do painel não responderam. BD-09 depende do painel (retenção/PITR).
- **Escopo — fazer:**
  1. Ler `AGENTS.md`, `docs/agentes/fluxo-git.md` e `docs/agentes/github-ci.md`.
  2. Testar e registrar, um a um: escrita no GitHub; `SELECT 1` em produção; listagem das Edge Functions implantadas; listagem dos nomes dos secrets das funções; advisors do Supabase; deploys do projeto na Vercel; runs do GitHub Actions.
  3. Para cada acesso negado, registrar quais etapas ficam bloqueadas (E003, E004, E034, E038, E117 dependem deles) e pedir o acesso ao dono.
- **Escopo — NÃO fazer:** não criar token, não alterar permissão, não pedir valor de segredo; só nomes e estados.
- **Arquivos/objetos esperados:** `docs/plano-execucao-2026-12-25/plano_200_etapas.csv` (coluna `status`); `AGENTS.md`; `docs/agentes/fluxo-git.md`; `docs/agentes/github-ci.md`
- **Checklist de conclusão:**
  - [ ] Tabela acesso × resultado (ok / 403 / inexistente) registrada nesta etapa
  - [ ] Cada acesso negado tem a lista de etapas que bloqueia e o pedido ao dono registrado
  - [ ] Resultado registrado nesta etapa + decisão de fluxo (seguir para a etapa indicada ou fechar o item)
  - [ ] Inventário atualizado: etapas sem acesso marcadas `⛔ bloqueada — falta acesso <qual>` no CSV
- **Evidência a anexar no fechamento:** saídas do checklist e a decisão de fluxo.
- **Rollback:** não se aplica (somente leitura).
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E003 — Listar os nomes dos secrets das Edge Functions em produção

- **Rastreio:** INT-08, CI-16, INT-03, IA-01 (auditoria 14/12)
- **Onda / ordem:** Preparação · depois de E002 · sequencial
- **Objetivo de negócio:** saber quais integrações estão de fato sem credencial em produção.
- **Tipo:** verificação (somente leitura) · **Risco:** R0 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** A auditoria não conseguiu listar os secrets (INT-08, CI-16). `PENDENCIAS.md:118-131` lista 29 secrets esperados pelo deploy em lote; `env.manifest.json` é o inventário que o repositório declara como autoritativo. Pelo banco, Asaas e Bling nunca rodaram em produção (`asaas_config` = 0, `bling_tokens` = 0; reconferido em 25/12). O código de IA passou a usar o provedor DeepSeek (#1270).
- **Escopo — fazer:**
  1. Listar só os nomes dos secrets das funções (`supabase secrets list` ou Management API).
  2. Comparar com `env.manifest.json` (escopo edge) e com `PENDENCIAS.md:118-131`.
  3. Montar a tabela nome × presente/ausente e marcar os ausentes que derrubam função: chave de IA, e-mail (Resend), Asaas, Bling, consulta de CNPJ, Sentry, Slack e e-mail de alerta — ⚠️ confirmar os nomes exatos no manifest.
- **Escopo — NÃO fazer:** nunca exibir, copiar ou registrar valor de segredo; não cadastrar nada nesta etapa.
- **Arquivos/objetos esperados:** `env.manifest.json`; `PENDENCIAS.md`; secrets das Edge Functions do projeto `bwwbeyolnnzppeuhgkcd` (só nomes)
- **Checklist de conclusão:**
  - [ ] Lista de nomes anexada, sem nenhum valor
  - [ ] Diferença manifest × produção registrada (ausentes e sobrando)
  - [ ] Fluxo: ausentes → E038; chave de IA presente → E039 segue; `VERCEL_TOKEN` ausente no GitHub → E056 bloqueada por D01
  - [ ] Resultado registrado nesta etapa + decisão de fluxo (seguir para a etapa indicada ou fechar o item)
  - [ ] Inventário atualizado: INT-08 e CI-16 → verificados (E003); a pendência passa a ser a lista de ausentes
- **Evidência a anexar no fechamento:** saídas do checklist e a decisão de fluxo.
- **Rollback:** não se aplica (somente leitura).
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E004 — Medir a defasagem entre as Edge Functions implantadas e a `main`

- **Rastreio:** OBS-01, CP-14, SEG-39 (auditoria 14/12)
- **Onda / ordem:** Preparação · depois de E002 · sequencial
- **Objetivo de negócio:** saber quais correções já mergeadas ainda não chegaram às funções em produção.
- **Tipo:** verificação (somente leitura) · **Risco:** R0 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** OBS-01: em 13/12 uma função falhou em produção por um erro que a `main` já tinha corrigido (#969) — o código implantado era anterior. O deploy de função é manual (`functions-deploy.yml`). Em 24/12 a auditoria registra pendente a publicação de `overlay-rejeicoes-auditoria`. Não se sabe se `portal-cliente` (CP-14, #1310) e `webauthn-registro`/`webauthn-autenticacao` (SEG-39, #854) estão implantadas.
- **Escopo — fazer:**
  1. Listar as funções implantadas com a data da última publicação.
  2. Para cada pasta de `supabase/functions/`, obter a data do último commit na `main` (`git log -1 --format=%cI -- supabase/functions/<nome>`).
  3. Montar duas listas: "não implantadas" e "implantadas mais antigas que a `main`".
- **Escopo — NÃO fazer:** não implantar nada nesta etapa; não disparar o `functions-deploy.yml`.
- **Arquivos/objetos esperados:** `supabase/functions/` (128 pastas em 25/12); funções implantadas no projeto `bwwbeyolnnzppeuhgkcd`
- **Checklist de conclusão:**
  - [ ] Tabela função × data do deploy × data do último commit anexada
  - [ ] Listas "não implantadas" e "defasadas" registradas
  - [ ] Fluxo: listas não vazias → E034; vazias → OBS-01 fecha aqui
  - [ ] Resultado registrado nesta etapa + decisão de fluxo (seguir para a etapa indicada ou fechar o item)
  - [ ] Inventário atualizado: OBS-01 → medido (E004); fecha em E034 se houver defasagem
- **Evidência a anexar no fechamento:** saídas do checklist e a decisão de fluxo.
- **Rollback:** não se aplica (somente leitura).
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E005 — Medir a defasagem entre o ledger de migrations de produção e a `main`

- **Rastreio:** BD-08, BD-05 (auditoria 14/12)
- **Onda / ordem:** Preparação · sem dependência de etapa anterior · sequencial
- **Objetivo de negócio:** saber quais mudanças de banco foram mergeadas e não aplicadas (ou aplicadas e não registradas).
- **Tipo:** verificação (somente leitura) · **Risco:** R0 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** BD-08: nenhum gate barra migration mergeada e não aplicada. Medido em 25/12: 1.267 arquivos em `supabase/migrations/` contra 1.262 versões no ledger (maior versão `20261224002200`); fora do ledger: `20261224000800`, `20261224000990`, `20261224001100` e `20261225010000`; o timestamp `20261224000700` é usado por dois arquivos.
- **Escopo — fazer:**
  1. `SELECT version FROM supabase_migrations.schema_migrations ORDER BY 1` e `ls supabase/migrations`.
  2. Gerar a lista A (no repositório, fora do ledger) e a lista B (no ledger, fora do repositório).
  3. Para cada item de A, conferir por `SELECT` em catálogo se o objeto já existe em produção (aplicado à mão sem registro).
- **Escopo — NÃO fazer:** não aplicar migration; não inserir nem apagar linha do ledger.
- **Arquivos/objetos esperados:** `supabase/migrations/`; tabela `supabase_migrations.schema_migrations`
- **Checklist de conclusão:**
  - [ ] Listas A e B anexadas, com a situação de cada item de A (objeto existe / não existe em produção)
  - [ ] Fluxo: A não vazia → E036; A vazia → segue direto para E037
  - [ ] Resultado registrado nesta etapa + decisão de fluxo (seguir para a etapa indicada ou fechar o item)
  - [ ] Inventário atualizado: BD-08 → medido (E005); fecha em E037
- **Evidência a anexar no fechamento:** saídas do checklist e a decisão de fluxo.
- **Rollback:** não se aplica (somente leitura).
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

---

## Onda 1 — Nenhuma tela ou documento promete o que o sistema não faz (E006–E016)

### E006 — Documentação deixa de anunciar Open Finance e emissão de NF-e como funcionando

- **Rastreio:** CX-07, NF-02 (auditoria 14/12)
- **Onda / ordem:** Onda 1 · sem dependência de etapa anterior · paralelizável com E007, E008, E009
- **Objetivo de negócio:** quem lê a documentação para de contar com duas funções que o sistema não entrega.
- **Tipo:** documentação · **Risco:** R0 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** `CHANGELOG.md:91` e `docs/FUNCIONALIDADES_SISTEMA.md:122,219` afirmam a integração Open Finance, mas a edge `open-finance` responde 503 ("não homologado"). `CHANGELOG.md:87` lista "Emissão de NFe (SEFAZ)", mas `NovaNFeForm.tsx:255-258` bloqueia o envio. Reconferido em 25/12.
- **Escopo — fazer:**
  1. Em `CHANGELOG.md:87` e `:91`, marcar as duas linhas como não disponíveis, citando a decisão pendente (D05 e D07).
  2. Em `docs/FUNCIONALIDADES_SISTEMA.md:122` e `:219`, trocar o ✅ de Open Finance pelo estado real.
- **Escopo — NÃO fazer:** não mexer na edge `open-finance` nem nas telas de NF-e; não reescrever o resto do changelog.
- **Arquivos/objetos esperados:** `CHANGELOG.md`; `docs/FUNCIONALIDADES_SISTEMA.md`
- **Checklist de conclusão:**
  - [ ] `git grep -n "Emissão de NFe (SEFAZ)" CHANGELOG.md` → a linha traz a marca de indisponível
  - [ ] `git grep -n -i "open finance" CHANGELOG.md docs/FUNCIONALIDADES_SISTEMA.md` → nenhuma linha com ✅ ou afirmando funcionamento
  - [ ] CI da PR verde e PR mergeada na `main`
  - [ ] Inventário atualizado: CX-07 e NF-02 → documentação corrigida (E006); seguem abertos até E180 e E178
- **Evidência a anexar no fechamento:** link da PR e saídas do checklist.
- **Rollback:** reverter a PR.
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E007 — Apuração mensal: botão Transmitir fica desabilitado, com aviso

- **Rastreio:** FIS-21 (auditoria 14/12)
- **Onda / ordem:** Onda 1 · sem dependência de etapa anterior · paralelizável com E006, E008, E009
- **Objetivo de negócio:** o usuário para de clicar num botão que falha sempre.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** `useApuracoesTributarias.ts:372-379` sempre lança "Transmissão indisponível", e `ApuracaoMensal.tsx:341-354` mantém o botão ativo (reconferido em 25/12). O PER/DCOMP já foi corrigido do jeito certo: botão `disabled` em `PerDcompTable.tsx:105-110`.
- **Escopo — fazer:**
  1. Desabilitar o botão Transmitir em `ApuracaoMensal.tsx` com o mesmo padrão do PER/DCOMP e texto de ajuda "transmissão indisponível no sistema".
  2. Teste de componente: o botão renderiza `disabled`.
- **Escopo — NÃO fazer:** não implementar transmissão (depende de D06, E166); não remover a trava do hook.
- **Arquivos/objetos esperados:** `src/components/reforma-tributaria/ApuracaoMensal.tsx`; teste novo em `src/components/reforma-tributaria/__tests__/` ⚠️ confirmar pasta
- **Checklist de conclusão:**
  - [ ] Teste novo passa: botão Transmitir `disabled`
  - [ ] `git grep -n "Transmissão indisponível" src/hooks/useApuracoesTributarias.ts` → a trava do hook continua lá
  - [ ] CI da PR verde (checks obrigatórios da `main`)
  - [ ] PR mergeada na `main` (squash)
  - [ ] Deploy de produção na Vercel confirmado (id do deploy registrado)
  - [ ] Em produção: a tela Apuração Mensal mostra o botão Transmitir desabilitado (captura de tela anexada)
  - [ ] Inventário atualizado: FIS-21 → botão honesto (E007); a transmissão real segue em E166
- **Evidência a anexar no fechamento:** link da PR, id do deploy da Vercel, saídas do checklist e a prova em produção.
- **Rollback:** reverter a PR (a Vercel publica a reversão).
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E008 — Exportação SPED sem processamento simulado e sem "sucesso" para arquivo que não pode ser transmitido

- **Rastreio:** FIS-14, FIS-20 (auditoria 14/12)
- **Onda / ordem:** Onda 1 · sem dependência de etapa anterior · paralelizável com E006, E007, E009
- **Objetivo de negócio:** a tela para de dizer que gerou com sucesso um arquivo que a Receita rejeitaria.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** `ExportacaoSPED.tsx:98-107` tem "Simular processamento" com `setTimeout`; `:155` mostra `toast.success` para o EFD-Contribuições, e `:161-164` só acrescenta um aviso "não transmita". O gerador produz só os blocos 0, M e 9 (FIS-14). EFD-IBS/CBS, DCTF e PER/DCOMP estão `disponivel: false` (`:42,54,60`).
- **Escopo — fazer:**
  1. Remover a simulação de processamento (o `setTimeout`).
  2. Trocar o `toast.success` do EFD-Contribuições por aviso de arquivo incompleto, enquanto a E163 não for concluída.
  3. Teste de componente: gerar EFD-Contribuições não chama `toast.success`.
- **Escopo — NÃO fazer:** não completar o gerador aqui (E161–E163); não ligar DCTF nem PER/DCOMP; não alterar a edge `exportar-sped-contribuicoes`.
- **Arquivos/objetos esperados:** `src/components/reforma-tributaria/ExportacaoSPED.tsx`
- **Checklist de conclusão:**
  - [ ] `git grep -n "setTimeout" src/components/reforma-tributaria/ExportacaoSPED.tsx` → 0
  - [ ] Teste novo passa: sem `toast.success` para arquivo incompleto
  - [ ] CI da PR verde (checks obrigatórios da `main`)
  - [ ] PR mergeada na `main` (squash)
  - [ ] Deploy de produção na Vercel confirmado (id do deploy registrado)
  - [ ] Em produção: gerar o EFD-Contribuições mostra o aviso de arquivo incompleto, não "sucesso" (captura de tela anexada)
  - [ ] Inventário atualizado: FIS-14 e FIS-20 → tela honesta (E008); seguem abertos até E163 e E165
- **Evidência a anexar no fechamento:** link da PR, id do deploy da Vercel, saídas do checklist e a prova em produção.
- **Rollback:** reverter a PR (a Vercel publica a reversão).
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E009 — Aviso de modo offline sem promessa de sincronização que não existe

- **Rastreio:** UX-04 (auditoria 14/12)
- **Onda / ordem:** Onda 1 · depois de E001 · paralelizável com E007, E008, E010
- **Objetivo de negócio:** quem trabalha sem internet deixa de acreditar que o que fez será enviado depois.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** `OfflineBanner.tsx:49` usa `setTimeout(2000)` como "sincronização" e `:89` promete "Suas alterações serão sincronizadas"; não há fila offline (reconferido em 25/12). A #1288 criou só a página offline.
- **Escopo — fazer:**
  1. Se nenhuma PR cobrir o item: remover o botão que simula sincronização e trocar o texto por um aviso de que alterações feitas sem conexão não são salvas.
  2. Teste de componente cobrindo o novo texto e a ausência do botão.
- **Escopo — NÃO fazer:** não construir fila offline nesta etapa; não mexer no service worker.
- **Arquivos/objetos esperados:** `src/components/offline/OfflineBanner.tsx`
- **Checklist de conclusão:**
  - [ ] 🔄 Revalidado antes de começar: a PR #1366 (fila offline, UX-04) estava aberta em 25/12 — se foi mergeada, conferir este checklist e fechar como resolvido por terceiros; se segue aberta, aplicar a regra global 2
  - [ ] `git grep -n "serão sincronizadas" src/components/offline` → 0, ou existe fila real com teste que prova o envio
  - [ ] `git grep -n "setTimeout(" src/components/offline/OfflineBanner.tsx` → nenhuma simulação de sincronização
  - [ ] CI da PR verde (checks obrigatórios da `main`)
  - [ ] PR mergeada na `main` (squash)
  - [ ] Deploy de produção na Vercel confirmado (id do deploy registrado)
  - [ ] Em produção: com a rede desligada, o aviso não promete sincronização (captura de tela anexada)
  - [ ] Inventário atualizado: UX-04 → resolvido (E009)
- **Evidência a anexar no fechamento:** link da PR, id do deploy da Vercel, saídas do checklist e a prova em produção.
- **Rollback:** reverter a PR (a Vercel publica a reversão).
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E010 — Erro em uma tela deixa de derrubar o sistema inteiro (barreira de erro por grupo de rotas)

- **Rastreio:** UX-02 (auditoria 14/12)
- **Onda / ordem:** Onda 1 · sem dependência de etapa anterior · paralelizável com E007, E008, E009
- **Objetivo de negócio:** um erro em uma tela não tira o usuário de todas as outras.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** `App.tsx:148-175` tem um único `ErrorBoundary` para o app todo, sem barreira por rota (reconferido em 25/12).
- **Escopo — fazer:**
  1. Envolver cada grupo de rotas de `src/routes/*Routes.tsx` em um `ErrorBoundary` próprio, mantendo o global como última barreira.
  2. Teste: componente que lança erro dentro de uma rota não desmonta o layout nem a barra lateral.
- **Escopo — NÃO fazer:** não trocar o e-mail de suporte aqui (E011); não redesenhar a tela de erro.
- **Arquivos/objetos esperados:** `src/App.tsx`; `src/routes/financeiroRoutes.tsx` e os demais `*Routes.tsx` ⚠️ confirmar quais; `src/components/error/ErrorBoundary.tsx`
- **Checklist de conclusão:**
  - [ ] Teste novo passa: erro em rota não derruba o layout
  - [ ] CI da PR verde (checks obrigatórios da `main`)
  - [ ] PR mergeada na `main` (squash)
  - [ ] Deploy de produção na Vercel confirmado (id do deploy registrado)
  - [ ] Em produção: o gate E2E crítico do commit de merge está verde e o deploy não registra erro de runtime na primeira hora (log da Vercel anexado)
  - [ ] Inventário atualizado: UX-02 → barreira por rota feita (E010); falta o e-mail de suporte (E011)
- **Evidência a anexar no fechamento:** link da PR, id do deploy da Vercel, saídas do checklist e a prova em produção.
- **Rollback:** reverter a PR (a Vercel publica a reversão).
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E011 — Botões de ajuda passam a usar o e-mail real de suporte

- **Rastreio:** UX-02 (auditoria 14/12)
- **Onda / ordem:** Onda 1 · depois de E010 · paralelizável com E009, E012, E013
- **Objetivo de negócio:** o pedido de ajuda do usuário chega a alguém.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** D13 (E-mail de suporte que aparece nos botões de ajuda) — etapa bloqueada até a resposta
- **Contexto mínimo (da auditoria):** `ErrorBoundary.tsx:194` abre `mailto:suporte@empresa.com` (endereço inexistente) e `ProtectedRoute.tsx:81` monta `mailto:?subject=` sem destinatário.
- **Escopo — fazer:**
  1. Criar uma constante única com o endereço informado pelo dono (D13) e usá-la nos dois pontos.
- **Escopo — NÃO fazer:** não inventar endereço; não mexer na lógica das barreiras de erro.
- **Arquivos/objetos esperados:** `src/components/error/ErrorBoundary.tsx`; `src/components/auth/ProtectedRoute.tsx`
- **Checklist de conclusão:**
  - [ ] `git grep -n "suporte@empresa.com" src` → 0
  - [ ] `git grep -n "mailto:?subject" src` → 0
  - [ ] CI da PR verde (checks obrigatórios da `main`)
  - [ ] PR mergeada na `main` (squash)
  - [ ] Deploy de produção na Vercel confirmado (id do deploy registrado)
  - [ ] Em produção: o botão de ajuda abre o e-mail com o endereço informado em D13 (captura de tela anexada)
  - [ ] Inventário atualizado: UX-02 → resolvido (E011)
- **Evidência a anexar no fechamento:** link da PR, id do deploy da Vercel, saídas do checklist e a prova em produção.
- **Rollback:** reverter a PR (a Vercel publica a reversão).
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E012 — Portal do cliente: confirmar que o link enviado abre em produção

- **Rastreio:** CP-14 (auditoria 14/12)
- **Onda / ordem:** Onda 1 · depois de E004 · paralelizável com E009, E011, E014
- **Objetivo de negócio:** o cliente que recebe o link do portal vê seus títulos, e não uma página quebrada.
- **Tipo:** verificação (somente leitura) · **Risco:** R0 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** Em 14/12 nada consumia os tokens. A #1310 (23/12) criou a rota `/portal/:token` (`App.tsx:109`) e a edge `portal-cliente`. Em 25/12 `portal_cliente_tokens` tinha 0 linhas e a publicação da edge não estava confirmada.
- **Escopo — fazer:**
  1. Conferir na tabela da E004 se `portal-cliente` está implantada.
  2. Chamar a função sem token e registrar o status HTTP (404 de função inexistente ≠ erro de token inválido).
  3. Abrir `/portal/<token inválido>` em produção e registrar o que a página mostra.
- **Escopo — NÃO fazer:** não gerar token para cliente real; não alterar a rota nem a edge.
- **Arquivos/objetos esperados:** `src/App.tsx` (rota `/portal/:token`); `supabase/functions/portal-cliente/`; tabela `portal_cliente_tokens`
- **Checklist de conclusão:**
  - [ ] Status HTTP da função registrado e diferente de 404 de função inexistente
  - [ ] Página `/portal/<token inválido>` mostra mensagem de link inválido, não erro genérico (captura de tela)
  - [ ] Fluxo: função ausente → E034 publica e este checklist é repetido; função presente → CP-14 fecha
  - [ ] Resultado registrado nesta etapa + decisão de fluxo (seguir para a etapa indicada ou fechar o item)
  - [ ] Inventário atualizado: CP-14 → resolvido (E012), ou → aguardando deploy (E034)
- **Evidência a anexar no fechamento:** saídas do checklist e a decisão de fluxo.
- **Rollback:** não se aplica (somente leitura).
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E013 — Página /status só para administrador logado

- **Rastreio:** SEG-26 (auditoria 14/12)
- **Onda / ordem:** Onda 1 · sem dependência de etapa anterior · paralelizável com E011, E014, E015
- **Objetivo de negócio:** o estado interno do sistema deixa de ser visível a qualquer pessoa na internet.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** D12 (Página /status) — etapa bloqueada até a resposta
- **Contexto mínimo (da auditoria):** Item SEG-26 da auditoria: a rota `/status` está no layout público (`App.tsx`, bloco das rotas públicas) com o comentário de que a decisão está pendente; o plano N-004 pede rota protegida de admin.
- **Escopo — fazer:**
  1. Mover a rota `/status` para dentro de `ProtectedRoute` com exigência de papel admin (opção A da D12).
  2. Teste de rota: visitante sem sessão em `/status` é levado ao login.
- **Escopo — NÃO fazer:** não alterar a edge de health; não mexer em outras rotas públicas.
- **Arquivos/objetos esperados:** `src/App.tsx`; `src/pages/StatusPage.tsx`
- **Checklist de conclusão:**
  - [ ] Teste novo passa: `/status` sem sessão redireciona para o login
  - [ ] CI da PR verde (checks obrigatórios da `main`)
  - [ ] PR mergeada na `main` (squash)
  - [ ] Deploy de produção na Vercel confirmado (id do deploy registrado)
  - [ ] Em produção: `/status` em janela anônima não mostra o painel (captura de tela anexada)
  - [ ] Inventário atualizado: SEG-26 → resolvido (E013)
- **Evidência a anexar no fechamento:** link da PR, id do deploy da Vercel, saídas do checklist e a prova em produção.
- **Rollback:** reverter a PR (a Vercel publica a reversão).
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E014 — Retirar a tela que documenta uma API pública que não existe

- **Rastreio:** INT-17 (auditoria 14/12)
- **Onda / ordem:** Onda 1 · sem dependência de etapa anterior · paralelizável com E012, E013, E015
- **Objetivo de negócio:** nenhum parceiro tenta integrar com um endereço que não existe.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** D11 (API pública para parceiros) — etapa bloqueada até a resposta
- **Contexto mínimo (da auditoria):** `src/components/api/DocumentacaoAPI.tsx:10-11` documenta `https://api.promobrindes.com/api/contas-receber`, que não existe; o componente é montado em `src/pages/Configuracoes.tsx:349,393`. A #1010 só ligou o botão a `/admin/api`. Nenhuma chave foi emitida (auditoria).
- **Escopo — fazer:**
  1. Remover o componente `DocumentacaoAPI` de `Configuracoes.tsx` e o arquivo (opção A da D11).
  2. Ajustar o teste/registro de abas de Configurações, se houver.
- **Escopo — NÃO fazer:** não remover a emissão de chaves nem a edge `api-keys-manage` aqui (E183); não criar API.
- **Arquivos/objetos esperados:** `src/components/api/DocumentacaoAPI.tsx`; `src/pages/Configuracoes.tsx`
- **Checklist de conclusão:**
  - [ ] `git grep -n "api.promobrindes.com" src` → 0
  - [ ] `git grep -n "DocumentacaoAPI" src` → 0
  - [ ] CI da PR verde (checks obrigatórios da `main`)
  - [ ] PR mergeada na `main` (squash)
  - [ ] Deploy de produção na Vercel confirmado (id do deploy registrado)
  - [ ] Em produção: Configurações não mostra mais a documentação de API (captura de tela anexada)
  - [ ] Inventário atualizado: INT-17 → tela retirada (E014); a emissão de chaves segue em E183
- **Evidência a anexar no fechamento:** link da PR, id do deploy da Vercel, saídas do checklist e a prova em produção.
- **Rollback:** reverter a PR (a Vercel publica a reversão).
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E015 — Resolver achado de auditoria e justificar divergência passam a ficar gravados

- **Rastreio:** UX-01 (auditoria 14/12)
- **Onda / ordem:** Onda 1 · sem dependência de etapa anterior · paralelizável com E012, E013, E014
- **Objetivo de negócio:** o que o usuário marca como resolvido ou justificado não some ao recarregar e deixa rastro.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** Das 5 ações de UX-01, três já persistem (#858 e #1093). Restam duas (reconferido em 25/12): `useAuditoriaCompliance.ts:206-213` (`resolverAchamento` só muda o estado local) e `useConciliacaoTributaria.ts:197-203` (`justificarDivergencia` só muda o estado local). Existem as tabelas `auditoria_tributaria` e `divergencias_conciliacao` nos tipos gerados.
- **Escopo — fazer:**
  1. Gravar a resolução do achado e a justificativa da divergência em tabela existente — ⚠️ confirmar na execução se as colunas de `auditoria_tributaria` e `divergencias_conciliacao` servem.
  2. Ao recarregar, as telas leem o que foi gravado.
  3. Testes: resolver e justificar chamam a gravação e o estado volta após novo carregamento.
- **Escopo — NÃO fazer:** não criar tabela nem coluna (se as existentes não servirem, parar: a etapa vira R3 e precisa de aprovação); não mexer nas três ações já corrigidas.
- **Arquivos/objetos esperados:** `src/hooks/useAuditoriaCompliance.ts`; `src/hooks/useConciliacaoTributaria.ts`; tabelas `auditoria_tributaria` e `divergencias_conciliacao` ⚠️ confirmar colunas
- **Checklist de conclusão:**
  - [ ] Teste novo passa para as duas ações (gravação chamada; estado recuperado)
  - [ ] Colunas usadas confirmadas por `SELECT column_name FROM information_schema.columns` e registradas na PR
  - [ ] CI da PR verde (checks obrigatórios da `main`)
  - [ ] PR mergeada na `main` (squash)
  - [ ] Deploy de produção na Vercel confirmado (id do deploy registrado)
  - [ ] Em produção: resolver um achado e justificar uma divergência, recarregar a página e os dois continuam marcados (captura de tela + `SELECT` da linha gravada)
  - [ ] Inventário atualizado: UX-01 → resolvido (E015)
- **Evidência a anexar no fechamento:** link da PR, id do deploy da Vercel, saídas do checklist e a prova em produção.
- **Rollback:** reverter a PR (a Vercel publica a reversão).
- **Se travar:** Se as tabelas existentes não tiverem colunas para isso, não criar migration aqui: marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E016 — Verificação da Onda 1 em produção

- **Rastreio:** IDs verificados na onda: CX-07, NF-02, FIS-21, FIS-14, FIS-20, UX-04, UX-02, CP-14, SEG-26, INT-17, UX-01 (auditoria 14/12)
- **Onda / ordem:** Onda 1 · depois de E006–E015 · sequencial
- **Objetivo de negócio:** confirmar em produção que nenhuma das promessas falsas tratadas continua no ar antes de liberar a onda seguinte.
- **Tipo:** verificação (somente leitura) · **Risco:** R0 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** Fecha a Onda 1 (E006–E015).
- **Escopo — fazer:**
  1. Repetir em produção o item de comportamento do checklist de cada etapa concluída da onda.
  2. Conferir que nenhuma etapa da onda está "em andamento" e que cada bloqueada tem o motivo (decisão D11, D12 ou D13).
  3. Registrar o resultado, etapa a etapa, nesta etapa.
- **Escopo — NÃO fazer:** não corrigir nada aqui: regressão reabre a etapa de origem.
- **Arquivos/objetos esperados:** `docs/plano-execucao-2026-12-25/plano_200_etapas.csv`
- **Checklist de conclusão:**
  - [ ] `git grep -n -E "suporte@empresa.com|api.promobrindes.com" src` → 0, ou a etapa correspondente está `⛔ bloqueada` por decisão
  - [ ] Telas Apuração Mensal, Exportação SPED e aviso offline conferidas em produção (capturas anexadas)
  - [ ] Toda etapa E006–E015 está `✅ concluída` ou `⛔ bloqueada — motivo` no CSV
  - [ ] Resultado registrado nesta etapa + decisão de fluxo (seguir para a etapa indicada ou fechar o item)
  - [ ] Inventário atualizado: situação de cada ID da onda conferida na matriz
- **Evidência a anexar no fechamento:** saídas do checklist e a decisão de fluxo.
- **Rollback:** não se aplica (somente leitura).
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

**Resultado em 2027-01-02 (parcial):** E006, E007, E010, E011 e E013 conferidas no código. E008, E009, E014 e E015 estavam incompletas e foram corrigidas (E015 depende de publicar a migration `20270101250000`). E012: a função responde (405/422, e não 404) e a mensagem de link inválido foi corrigida; a página em produção não abriu (`503 DEPLOYMENT_PAUSED`). E016 segue pendente até o site voltar e a conferência em produção ser feita.

---

## Onda 2 — O imposto calculado e mostrado bate com a regra oficial (E017–E033)

### E017 — Split payment deixa de gravar "processado" com protocolo fabricado

- **Rastreio:** FIS-04 (auditoria 14/12)
- **Onda / ordem:** Onda 2 · sem dependência de etapa anterior · paralelizável com E018, E019, E020
- **Objetivo de negócio:** o sistema para de registrar como feita uma retenção de imposto que nunca aconteceu.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** `useSplitPayment.ts:157-164` grava status `processado` com protocolo `SP<data-hora>` montado no navegador, acionado pelo botão de `SplitPaymentPanel.tsx:337`; `useOperacoesTributaveis.ts:241-243` liga o split para vendas a partir de 2026. O motor já desligou o split (`calcular-tributos.ts:110-113`). Reconferido em 25/12.
- **Escopo — fazer:**
  1. O botão Processar deixa de gravar `processado` e de gerar protocolo; o painel informa que o split payment ainda não está vigente.
  2. `useOperacoesTributaveis.ts` deixa de marcar a operação como sujeita a split, seguindo o motor.
  3. Teste: acionar Processar não grava status `processado`.
- **Escopo — NÃO fazer:** não apagar registros já gravados (deleção de dado é R3); não implementar split payment real; não mexer no motor.
- **Arquivos/objetos esperados:** `src/hooks/useSplitPayment.ts`; `src/components/reforma-tributaria/SplitPaymentPanel.tsx`; `src/hooks/useOperacoesTributaveis.ts`
- **Checklist de conclusão:**
  - [ ] `git grep -n "SP\${" src/hooks/useSplitPayment.ts` → 0 (nenhum protocolo montado no cliente)
  - [ ] Teste novo passa: nenhuma gravação com status `processado`
  - [ ] CI da PR verde (checks obrigatórios da `main`)
  - [ ] PR mergeada na `main` (squash)
  - [ ] Deploy de produção na Vercel confirmado (id do deploy registrado)
  - [ ] Em produção: o painel de Split Payment não gera protocolo (captura de tela) e nenhuma linha nova com protocolo iniciado por `SP` aparece após o deploy — ⚠️ confirmar na execução o nome da tabela que o hook grava
  - [ ] Inventário atualizado: FIS-04 → resolvido (E017)
- **Evidência a anexar no fechamento:** link da PR, id do deploy da Vercel, saídas do checklist e a prova em produção.
- **Rollback:** reverter a PR (a Vercel publica a reversão).
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E018 — Notas fiscais ganham a direção (entrada ou saída), com as notas existentes preenchidas

- **Rastreio:** FIS-03 (auditoria 14/12)
- **Onda / ordem:** Onda 2 · depois de E005 · paralelizável com E017, E020, E021
- **Objetivo de negócio:** o sistema passa a saber se uma nota é compra ou venda, base para não cobrar imposto sobre compra.
- **Tipo:** banco-DDL · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim (registrada antes de aplicar/mergear)
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** `notas_fiscais` não tem coluna de direção (`information_schema`, reconferido em 25/12). Por isso a apuração soma `v_cbs`/`v_ibs` de todas as notas como débito. Em 14/12 nenhuma das 5 notas tinha esses valores preenchidos: a falha é de lógica e ainda não aparece em valor.
- **Escopo — fazer:**
  1. Migration: coluna de direção com `CHECK` (entrada/saída).
  2. Preencher as notas existentes com regra explícita na PR — ⚠️ confirmar na execução como distinguir (ex.: XML importado de compra = entrada) — e só então tornar a coluna obrigatória.
  3. A importação de XML de compra (`registrar_nfe_com_creditos`, que rejeita chave desconhecida) passa a gravar "entrada" — ⚠️ confirmar a assinatura.
  4. Regenerar `src/integrations/supabase/types.ts`.
- **Escopo — NÃO fazer:** não alterar a apuração aqui (E019); não tocar em outras colunas da tabela.
- **Arquivos/objetos esperados:** `supabase/migrations/<novo>_notas_fiscais_direcao.sql`; tabela `public.notas_fiscais`; função `public.registrar_nfe_com_creditos` ⚠️ confirmar; `src/integrations/supabase/types.ts`
- **Checklist de conclusão:**
  - [ ] PR aberta com a migration (timestamp maior que o último da `main`) e o SQL de rollback no corpo — sem mergear
  - [ ] Estado anterior registrado na PR (consultas de antes; backup do dado afetado, se houver)
  - [ ] Aprovação humana registrada na PR (quem/quando) antes de aplicar
  - [ ] `SELECT count(*) FROM notas_fiscais WHERE <coluna de direção> IS NULL` → 0
  - [ ] Contagem por direção (`GROUP BY`) bate com a prevista na PR
  - [ ] Migration aplicada em produção e versão presente no ledger (`supabase_migrations.schema_migrations`)
  - [ ] CI da PR verde e PR mergeada na `main`
- **Evidência a anexar no fechamento:** link da PR, registro da aprovação, consultas de antes e depois e a versão no ledger.
- **Rollback:** executar o SQL de rollback da PR (com a mesma aprovação) e reverter a PR.
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E019 — Apuração de IBS/CBS soma como débito só as notas de saída

- **Rastreio:** FIS-03 (auditoria 14/12)
- **Onda / ordem:** Onda 2 · depois de E018 · paralelizável com E017, E020, E021
- **Objetivo de negócio:** o crédito das compras deixa de aparecer como imposto a pagar.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** `useApuracoesTributarias.ts:38-46` soma `v_cbs`/`v_ibs` de todas as notas do mês, sem filtro de direção. Depende da coluna criada na E018.
- **Escopo — fazer:**
  1. Filtrar por direção = saída na soma de débitos; notas de entrada alimentam o crédito, não o débito.
  2. Teste: mês com uma nota de entrada e uma de saída → o débito é só o da saída.
- **Escopo — NÃO fazer:** não mudar alíquotas nem o cálculo de crédito (E028).
- **Arquivos/objetos esperados:** `src/hooks/useApuracoesTributarias.ts`
- **Checklist de conclusão:**
  - [ ] Teste novo passa (entrada não vira débito)
  - [ ] CI da PR verde (checks obrigatórios da `main`)
  - [ ] PR mergeada na `main` (squash)
  - [ ] Deploy de produção na Vercel confirmado (id do deploy registrado)
  - [ ] Em produção: o total de débitos da Apuração Mensal confere com `SELECT sum(v_cbs)+sum(v_ibs) FROM notas_fiscais` filtrado por direção = saída no mesmo mês (consulta e captura de tela)
  - [ ] Inventário atualizado: FIS-03 → resolvido (E019)
- **Evidência a anexar no fechamento:** link da PR, id do deploy da Vercel, saídas do checklist e a prova em produção.
- **Rollback:** reverter a PR (a Vercel publica a reversão).
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E020 — Base de cálculo oficial completa: abate o ISSQN e soma o imposto de importação

- **Rastreio:** FIS-06 (auditoria 14/12)
- **Onda / ordem:** Onda 2 · sem dependência de etapa anterior · paralelizável com E018, E019, E022
- **Objetivo de negócio:** a base do IBS/CBS calculada pelo sistema bate com a da nota oficial.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** `src/lib/reforma-tributaria/base-calculo.ts:52-62` não abate `vISSQN` nem soma `vII` (`grep` = 0). O arquivo só é importado por `NovaNFeForm.tsx:20`.
- **Escopo — fazer:**
  1. Incluir `vISSQN` (abatimento) e `vII` (soma) na função de base, citando na PR o dispositivo da LC 214/2025 ou da nota técnica usado — ⚠️ confirmar a fonte normativa na execução.
  2. Teste com frete, seguro, desconto, ISSQN e II conferindo o resultado com a fórmula citada.
- **Escopo — NÃO fazer:** não ligar a base ao motor aqui (E021); não alterar alíquotas.
- **Arquivos/objetos esperados:** `src/lib/reforma-tributaria/base-calculo.ts`
- **Checklist de conclusão:**
  - [ ] `git grep -c -E "vISSQN|vII" src/lib/reforma-tributaria/base-calculo.ts` ≥ 2
  - [ ] Teste novo passa e a PR cita a fonte normativa
  - [ ] CI da PR verde (checks obrigatórios da `main`)
  - [ ] PR mergeada na `main` (squash)
  - [ ] Deploy de produção na Vercel confirmado (id do deploy registrado)
  - [ ] Em produção: o formulário de nova NF-e mostra, para o caso de exemplo da PR, a mesma base do teste (captura de tela)
  - [ ] Inventário atualizado: FIS-06 → base completa (E020); falta ligar ao motor (E021)
- **Evidência a anexar no fechamento:** link da PR, id do deploy da Vercel, saídas do checklist e a prova em produção.
- **Rollback:** reverter a PR (a Vercel publica a reversão).
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E021 — Motor de IBS/CBS usa a base oficial em vez do valor cru da operação

- **Rastreio:** FIS-06 (auditoria 14/12)
- **Onda / ordem:** Onda 2 · depois de E020 · paralelizável com E019, E022, E023
- **Objetivo de negócio:** frete, seguro e descontos entram na conta e a calculadora bate com a nota.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** `src/lib/reforma-tributaria/calcular-tributos.ts:51-54` usa `valorBase = dados.valorOperacao`; `base-calculo.ts` não está ligado ao motor (reconferido em 25/12).
- **Escopo — fazer:**
  1. `calcular-tributos.ts` passa a obter a base pela função de `base-calculo.ts`.
  2. Teste: operação com frete, seguro e desconto → IBS/CBS do motor igual ao da pré-validação da nota.
  3. ⚠️ Confirmar na execução se alguma Edge Function espelha este cálculo; se espelhar, registrar em "Achados fora de escopo".
- **Escopo — NÃO fazer:** não alterar o catálogo de alíquotas (E023–E026); não unificar motores (E173).
- **Arquivos/objetos esperados:** `src/lib/reforma-tributaria/calcular-tributos.ts`
- **Checklist de conclusão:**
  - [ ] `git grep -n "valorBase = dados.valorOperacao" src/lib/reforma-tributaria/calcular-tributos.ts` → 0
  - [ ] Teste novo passa (motor = pré-validação da nota)
  - [ ] CI da PR verde (checks obrigatórios da `main`)
  - [ ] PR mergeada na `main` (squash)
  - [ ] Deploy de produção na Vercel confirmado (id do deploy registrado)
  - [ ] Em produção: a calculadora e o formulário de NF-e mostram o mesmo IBS/CBS para o caso de exemplo (capturas de tela)
  - [ ] Inventário atualizado: FIS-06 → resolvido (E021)
- **Evidência a anexar no fechamento:** link da PR, id do deploy da Vercel, saídas do checklist e a prova em produção.
- **Rollback:** reverter a PR (a Vercel publica a reversão).
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E022 — Reduções de alíquota por regime vêm do catálogo oficial (cClassTrib), não de tabela fixa

- **Rastreio:** FIS-07 (auditoria 14/12)
- **Onda / ordem:** Onda 2 · sem dependência de etapa anterior · paralelizável com E020, E021, E023
- **Objetivo de negócio:** operações com benefício fiscal deixam de sair com redução errada.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** `src/types/reforma-tributaria/regimes.ts:37-40` mantém ZFM com redução 100/100; `:139-142` cooperativas 40%; `:155`, `:165` e `:175` citam o "Art. 127" onde a auditoria aponta o 128. O arquivo não muda desde `81d3613ea`. A tabela `catalogo_cclasstrib` e o hook `useCatalogoCclasstrib.ts` existem, mas não estão ligados ao cálculo.
- **Escopo — fazer:**
  1. Resolver o percentual de redução pelo `catalogo_cclasstrib` — ⚠️ confirmar na execução as colunas de redução da tabela.
  2. Deixar `regimes.ts` só com o rótulo do regime e corrigir as referências de artigo conforme o catálogo.
  3. Teste: três regimes com redução conferidos contra o catálogo.
- **Escopo — NÃO fazer:** não alterar a carga do catálogo (jobs `sync-*`); não mexer no motor além da origem da redução.
- **Arquivos/objetos esperados:** `src/types/reforma-tributaria/regimes.ts`; `src/hooks/useCatalogoCclasstrib.ts`; tabela `catalogo_cclasstrib` (leitura)
- **Checklist de conclusão:**
  - [ ] Teste novo passa (redução = valor do catálogo para 3 regimes)
  - [ ] A PR lista, linha a linha, cada referência de artigo alterada e a linha do catálogo que a sustenta
  - [ ] CI da PR verde (checks obrigatórios da `main`)
  - [ ] PR mergeada na `main` (squash)
  - [ ] Deploy de produção na Vercel confirmado (id do deploy registrado)
  - [ ] Em produção: a calculadora aplica, para um regime com benefício, a redução que consta em `SELECT` da linha correspondente de `catalogo_cclasstrib` (consulta + captura de tela)
  - [ ] Inventário atualizado: FIS-07 → resolvido (E022)
- **Evidência a anexar no fechamento:** link da PR, id do deploy da Vercel, saídas do checklist e a prova em produção.
- **Rollback:** reverter a PR (a Vercel publica a reversão).
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E023 — Split, retenção na fonte e crédito leem a alíquota da fonte única

- **Rastreio:** FIS-08 (auditoria 14/12)
- **Onda / ordem:** Onda 2 · depois de E017 · paralelizável com E020, E021, E022
- **Objetivo de negócio:** projeção, retenção, split e crédito passam a usar a mesma alíquota.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** Alíquotas próprias e divergentes: `useSplitPayment.ts:34-42` (0,088/0,178), `useRetencoesFonte.ts:78-79` (8,8/17,8) e `useCreditosTributarios.ts:316` (0,088). A referência do sistema é outra (`src/config/reforma-tributaria.ts:29,32`), e a #1207 tornou o catálogo oficial a fonte única (`src/lib/tributario/catalogos/aliquotas-referencia.ts`). Reconferido em 25/12.
- **Escopo — fazer:**
  1. Trocar os literais dos três hooks pela leitura da fonte única.
  2. Teste por hook: a alíquota usada é a da fonte única para o ano informado.
- **Escopo — NÃO fazer:** não alterar os valores do catálogo; não tocar nas edges (E024).
- **Arquivos/objetos esperados:** `src/hooks/useSplitPayment.ts`; `src/hooks/useRetencoesFonte.ts`; `src/hooks/useCreditosTributarios.ts`
- **Checklist de conclusão:**
  - [ ] 🔄 Revalidado antes de começar: a #1207 mexeu na fonte de alíquotas depois da auditoria — confirmar qual módulo é hoje a fonte única antes de trocar os literais
  - [ ] `git grep -n -E "0\.088|0\.178|8\.8|17\.8" src/hooks/useSplitPayment.ts src/hooks/useRetencoesFonte.ts src/hooks/useCreditosTributarios.ts` → 0
  - [ ] Testes novos passam
  - [ ] CI da PR verde (checks obrigatórios da `main`)
  - [ ] PR mergeada na `main` (squash)
  - [ ] Deploy de produção na Vercel confirmado (id do deploy registrado)
  - [ ] Em produção: a tela de retenções mostra, para o ano corrente, a mesma alíquota de CBS/IBS da aba Alíquotas de Referência (capturas de tela)
  - [ ] Inventário atualizado: FIS-08 → hooks corrigidos (E023); faltam as edges (E024)
- **Evidência a anexar no fechamento:** link da PR, id do deploy da Vercel, saídas do checklist e a prova em produção.
- **Rollback:** reverter a PR (a Vercel publica a reversão).
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E024 — Edges de cálculo de IVA e de projeção da reforma leem a alíquota da fonte única

- **Rastreio:** FIS-08 (auditoria 14/12)
- **Onda / ordem:** Onda 2 · depois de E023 · paralelizável com E022, E025, E026
- **Objetivo de negócio:** o servidor calcula com a mesma alíquota que a tela mostra.
- **Tipo:** edge-function · **Risco:** R2 · **Esforço:** M · **Aprovação humana:** só no deploy da função (`Production-Ops`)
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** `supabase/functions/calculo-iva/index.ts:9-18` fixa CBS 8,8 de 2027 a 2033 e `supabase/functions/projecao-reforma/index.ts:31-86` usa 8,8/17,7 (reconferido em 25/12).
- **Escopo — fazer:**
  1. As duas funções passam a ler a alíquota do catálogo/cronograma oficial em vez de constantes.
  2. Teste de cada função com dois anos diferentes.
- **Escopo — NÃO fazer:** não trocar os imports por CDN aqui (E083/E084); não alterar o contrato de resposta.
- **Arquivos/objetos esperados:** `supabase/functions/calculo-iva/index.ts`; `supabase/functions/projecao-reforma/index.ts`
- **Checklist de conclusão:**
  - [ ] `git grep -n -E "8\.8|17\.7|17\.8" supabase/functions/calculo-iva/index.ts supabase/functions/projecao-reforma/index.ts` → 0 literais de alíquota
  - [ ] Testes das duas funções passam
  - [ ] CI da PR verde (checks obrigatórios da `main`)
  - [ ] PR mergeada na `main` (squash)
  - [ ] Função implantada pelo `functions-deploy.yml` com aprovação em `Production-Ops` (id do run registrado)
  - [ ] Em produção: chamada autenticada a `calculo-iva` para 2027 devolve a alíquota igual à de `catalogo_aliquota_referencia` (resposta e `SELECT` anexados)
  - [ ] Inventário atualizado: FIS-08 → resolvido (E024)
- **Evidência a anexar no fechamento:** link da PR, id do run do `functions-deploy.yml`, saídas do checklist e a resposta real da função em produção.
- **Rollback:** reverter a PR e reimplantar a versão anterior da função pelo `functions-deploy.yml`.
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E025 — Calculadoras tributárias usam as alíquotas de referência do catálogo

- **Rastreio:** FIS-26 (auditoria 14/12)
- **Onda / ordem:** Onda 2 · depois de E023 · paralelizável com E022, E024, E027
- **Objetivo de negócio:** a calculadora deixa de usar alíquota fixa quando o catálogo oficial já está carregado.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** `catalogo_aliquota_referencia` tinha 57 linhas em 14/12 e é alimentada pela edge `sync-aliquota-referencia`; em 25/12 o hook `useAliquotasReferencia` e `aliquotas-referencia.ts` existem, mas só `AliquotasReferenciaTab.tsx` os usa.
- **Escopo — fazer:**
  1. Ligar as calculadoras à leitura do catálogo, com aviso visível quando a alíquota for assumida por falta de linha.
  2. Teste: com linha no catálogo a calculadora usa a do catálogo; sem linha, mostra o aviso.
- **Escopo — NÃO fazer:** não resolver por UF/município aqui (E026); não alterar a carga do catálogo.
- **Arquivos/objetos esperados:** `src/lib/tributario/catalogos/aliquotas-referencia.ts`; componentes das calculadoras em `src/components/tributario/calculadora/` e `src/pages/tributario/` ⚠️ confirmar quais
- **Checklist de conclusão:**
  - [ ] 🔄 Revalidado antes de começar: a #1207 criou o hook e a aba depois da auditoria — partir do que já existe
  - [ ] Teste novo passa (catálogo tem prioridade; aviso quando falta)
  - [ ] A PR lista as calculadoras ligadas
  - [ ] CI da PR verde (checks obrigatórios da `main`)
  - [ ] PR mergeada na `main` (squash)
  - [ ] Deploy de produção na Vercel confirmado (id do deploy registrado)
  - [ ] Em produção: a calculadora mostra a alíquota de uma linha conhecida de `catalogo_aliquota_referencia` (consulta + captura de tela)
  - [ ] Inventário atualizado: FIS-26 → calculadoras ligadas (E025); falta UF/município (E026)
- **Evidência a anexar no fechamento:** link da PR, id do deploy da Vercel, saídas do checklist e a prova em produção.
- **Rollback:** reverter a PR (a Vercel publica a reversão).
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E026 — Alíquota de IBS resolvida por UF e município

- **Rastreio:** FIS-26 (auditoria 14/12)
- **Onda / ordem:** Onda 2 · depois de E025 · paralelizável com E024, E027, E028
- **Objetivo de negócio:** o imposto calculado considera o lugar da operação.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** A auditoria registra que não há resolução de alíquota por UF/município (FIS-26).
- **Escopo — fazer:**
  1. Resolver a alíquota pela UF e pelo município da operação a partir do catálogo — ⚠️ confirmar na execução se o catálogo traz essas dimensões; se não trouxer, parar e registrar.
  2. Teste com duas UFs distintas.
- **Escopo — NÃO fazer:** não criar tabela nem carregar dado novo (se o catálogo não tiver UF/município, a etapa bloqueia).
- **Arquivos/objetos esperados:** `src/lib/tributario/catalogos/aliquotas-referencia.ts`; tabela `catalogo_aliquota_referencia` (leitura)
- **Checklist de conclusão:**
  - [ ] Colunas de UF/município confirmadas por `information_schema` e registradas na PR
  - [ ] Teste novo passa (duas UFs, alíquotas do catálogo)
  - [ ] CI da PR verde (checks obrigatórios da `main`)
  - [ ] PR mergeada na `main` (squash)
  - [ ] Deploy de produção na Vercel confirmado (id do deploy registrado)
  - [ ] Em produção: a calculadora devolve alíquotas diferentes para duas UFs que diferem no catálogo (capturas de tela + `SELECT`)
  - [ ] Inventário atualizado: FIS-26 → resolvido (E026)
- **Evidência a anexar no fechamento:** link da PR, id do deploy da Vercel, saídas do checklist e a prova em produção.
- **Rollback:** reverter a PR (a Vercel publica a reversão).
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E027 — Um helper único de centavos e datas fiscais sem deslocamento de fuso

- **Rastreio:** FIS-16 (auditoria 14/12)
- **Onda / ordem:** Onda 2 · sem dependência de etapa anterior · paralelizável com E025, E026, E029
- **Objetivo de negócio:** o arredondamento é o mesmo em todo módulo e nenhum vencimento sai um dia fora.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** `emCentavos` está duplicado em `src/lib/nfe/pre-validar-ibscbs.ts:77` e em mais três arquivos (pré-validação da nota, conferência de recebimento e conciliação de extrato). `src/lib/tributario/obrigacoes/calendario.ts:16` e `src/lib/tributario/darf/tabelas.ts:192,202` usam `toISOString().slice(0,10)`. Reconferido em 25/12.
- **Escopo — fazer:**
  1. Criar o helper central de centavos e trocar as quatro cópias por ele.
  2. Trocar `toISOString().slice(0,10)` nos dois arquivos por formatação de data local.
  3. Testes: arredondamento de casos de meio centavo; vencimento calculado às 22h de Brasília não muda de dia.
- **Escopo — NÃO fazer:** não alterar regra de cálculo; não mexer em arquivos fora dos seis citados.
- **Arquivos/objetos esperados:** `src/lib/nfe/pre-validar-ibscbs.ts`; as outras três cópias de `emCentavos` ⚠️ confirmar caminhos com `git grep -n emCentavos src`; `src/lib/tributario/obrigacoes/calendario.ts`; `src/lib/tributario/darf/tabelas.ts`
- **Checklist de conclusão:**
  - [ ] `git grep -n -E "(const|function) emCentavos" src` → 1 definição
  - [ ] `git grep -n "toISOString().slice(0" src/lib/tributario/obrigacoes/calendario.ts src/lib/tributario/darf/tabelas.ts` → 0
  - [ ] Testes novos passam
  - [ ] CI da PR verde (checks obrigatórios da `main`)
  - [ ] PR mergeada na `main` (squash)
  - [ ] Deploy de produção na Vercel confirmado (id do deploy registrado)
  - [ ] Em produção: o calendário de obrigações mostra o vencimento do mês corrente no dia esperado (captura de tela comparada à data legal citada na PR)
  - [ ] Inventário atualizado: FIS-16 → resolvido (E027)
- **Evidência a anexar no fechamento:** link da PR, id do deploy da Vercel, saídas do checklist e a prova em produção.
- **Rollback:** reverter a PR (a Vercel publica a reversão).
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E028 — Crédito de IBS/CBS arredondado e calculado com a alíquota de origem

- **Rastreio:** FIS-23 (auditoria 14/12)
- **Onda / ordem:** Onda 2 · depois de E027 · paralelizável com E026, E029, E030
- **Objetivo de negócio:** o crédito deixa de sair com centavos divergentes na apuração.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** `src/lib/reforma-tributaria/creditos.ts:24-25` multiplica sem arredondar e usa a alíquota do ano (`obterAliquotasTransicao`), não a de origem; `:33` mantém `naoCumulatividadePlena: true` fixo. Os tributos residuais já foram arredondados (commit `0fc1e66f2`).
- **Escopo — fazer:**
  1. Arredondar com o helper da E027 e usar a alíquota da operação de origem.
  2. Teste com crédito de nota de ano anterior.
- **Escopo — NÃO fazer:** não alterar as regras de aproveitamento de crédito; não mexer nos residuais já corrigidos.
- **Arquivos/objetos esperados:** `src/lib/reforma-tributaria/creditos.ts`
- **Checklist de conclusão:**
  - [ ] Teste novo passa (crédito em centavos inteiros; alíquota de origem)
  - [ ] CI da PR verde (checks obrigatórios da `main`)
  - [ ] PR mergeada na `main` (squash)
  - [ ] Deploy de produção na Vercel confirmado (id do deploy registrado)
  - [ ] Em produção: a tela de créditos mostra valores com duas casas e o total confere com a soma das linhas (captura de tela)
  - [ ] Inventário atualizado: FIS-23 → resolvido (E028)
- **Evidência a anexar no fechamento:** link da PR, id do deploy da Vercel, saídas do checklist e a prova em produção.
- **Rollback:** reverter a PR (a Vercel publica a reversão).
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E029 — Cadastro de empresa valida o dígito verificador do CNPJ

- **Rastreio:** FIS-22 (auditoria 14/12)
- **Onda / ordem:** Onda 2 · sem dependência de etapa anterior · paralelizável com E027, E028, E030
- **Objetivo de negócio:** uma empresa do grupo não é cadastrada com CNPJ inválido.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** Cliente e fornecedor já validam (`validateCnpjCpf`, `masks.ts:134`). A empresa não: `src/components/empresas/empresa-form-model.ts:56` só confere o tamanho (reconferido em 25/12).
- **Escopo — fazer:**
  1. Usar `validateCnpjCpf` no esquema do formulário de empresa.
  2. Teste: CNPJ com dígito errado é recusado; CNPJ alfanumérico válido é aceito.
- **Escopo — NÃO fazer:** não alterar a máscara nem os formulários de cliente e fornecedor.
- **Arquivos/objetos esperados:** `src/components/empresas/empresa-form-model.ts`
- **Checklist de conclusão:**
  - [ ] Teste novo passa (dígito errado recusado)
  - [ ] CI da PR verde (checks obrigatórios da `main`)
  - [ ] PR mergeada na `main` (squash)
  - [ ] Deploy de produção na Vercel confirmado (id do deploy registrado)
  - [ ] Em produção: o formulário de empresa recusa um CNPJ com dígito errado (captura de tela)
  - [ ] Inventário atualizado: FIS-22 → resolvido (E029)
- **Evidência a anexar no fechamento:** link da PR, id do deploy da Vercel, saídas do checklist e a prova em produção.
- **Rollback:** reverter a PR (a Vercel publica a reversão).
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E030 — Consulta de CNPJ aceita CNPJ alfanumérico (função e hook)

- **Rastreio:** FIS-15 (auditoria 14/12)
- **Onda / ordem:** Onda 2 · depois de E001 · paralelizável com E028, E029, E032
- **Objetivo de negócio:** clientes e fornecedores com o CNPJ novo deixam de falhar na consulta.
- **Tipo:** edge-function · **Risco:** R2 · **Esforço:** P · **Aprovação humana:** só no deploy da função (`Production-Ops`)
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** `supabase/functions/cnpja-lookup/index.ts:23` remove as letras e `:27` exige 14 dígitos; `src/hooks/useCnpjaLookup.ts` também remove as letras. O front já aceita letras (`brazilian-validators/cnpj.ts:8-26`). Reconferido em 25/12.
- **Escopo — fazer:**
  1. Normalizar o CNPJ preservando letras maiúsculas e validar pelo formato alfanumérico na função e no hook.
  2. Teste da função e do hook com um CNPJ alfanumérico válido.
- **Escopo — NÃO fazer:** não alterar a constraint do banco aqui (E031); não mexer na regra de cache.
- **Arquivos/objetos esperados:** `supabase/functions/cnpja-lookup/index.ts`; `src/hooks/useCnpjaLookup.ts`
- **Checklist de conclusão:**
  - [ ] 🔄 Revalidado antes de começar: a PR #1356 (cnpja-lookup, `somenteCache`) estava aberta em 25/12 e toca o mesmo arquivo — se segue aberta, aplicar a regra global 2
  - [ ] `git grep -n "replace(/\\D/g" supabase/functions/cnpja-lookup/index.ts src/hooks/useCnpjaLookup.ts` → 0
  - [ ] Testes novos passam
  - [ ] CI da PR verde (checks obrigatórios da `main`)
  - [ ] PR mergeada na `main` (squash)
  - [ ] Função implantada pelo `functions-deploy.yml` com aprovação em `Production-Ops` (id do run registrado)
  - [ ] Em produção: a consulta de um CNPJ alfanumérico de teste não devolve erro de formato (resposta da função anexada)
  - [ ] Inventário atualizado: FIS-15 → função e hook corrigidos (E030); falta a constraint (E031)
- **Evidência a anexar no fechamento:** link da PR, id do run do `functions-deploy.yml`, saídas do checklist e a resposta real da função em produção.
- **Rollback:** reverter a PR e reimplantar a versão anterior da função pelo `functions-deploy.yml`.
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E031 — Cache de consulta de CNPJ aceita CNPJ alfanumérico (constraint)

- **Rastreio:** FIS-15 (auditoria 14/12)
- **Onda / ordem:** Onda 2 · depois de E030 · paralelizável com E027, E028, E029
- **Objetivo de negócio:** o resultado da consulta de um CNPJ novo pode ser guardado.
- **Tipo:** banco-DDL · **Risco:** R3 · **Esforço:** P · **Aprovação humana:** sim (registrada antes de aplicar/mergear)
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** Em produção a constraint é `cnpja_cache_cnpj_check CHECK (cnpj ~ '^[0-9]{14}$')` (reconferido em 25/12).
- **Escopo — fazer:**
  1. Migration que troca a constraint por uma que aceite o formato alfanumérico (12 posições alfanuméricas + 2 dígitos).
- **Escopo — NÃO fazer:** não alterar outras colunas nem limpar o cache.
- **Arquivos/objetos esperados:** `supabase/migrations/<novo>_cnpja_cache_cnpj_alfanumerico.sql`; constraint `cnpja_cache_cnpj_check`
- **Checklist de conclusão:**
  - [ ] PR aberta com a migration (timestamp maior que o último da `main`) e o SQL de rollback no corpo — sem mergear
  - [ ] Estado anterior registrado na PR (consultas de antes; backup do dado afetado, se houver)
  - [ ] Aprovação humana registrada na PR (quem/quando) antes de aplicar
  - [ ] `SELECT pg_get_constraintdef(oid) FROM pg_constraint WHERE conname = 'cnpja_cache_cnpj_check'` → expressão aceita letras nas 12 primeiras posições
  - [ ] `SELECT count(*) FROM cnpja_cache` igual antes e depois
  - [ ] Migration aplicada em produção e versão presente no ledger (`supabase_migrations.schema_migrations`)
  - [ ] CI da PR verde e PR mergeada na `main`
  - [ ] Inventário atualizado: FIS-15 → resolvido (E031)
- **Evidência a anexar no fechamento:** link da PR, registro da aprovação, consultas de antes e depois e a versão no ledger.
- **Rollback:** executar o SQL de rollback da PR (com a mesma aprovação) e reverter a PR.
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E032 — Faixas do Simples Nacional: corrigir as 14 repartições inválidas e validar a regra

- **Rastreio:** FIS-33 (auditoria 14/12)
- **Onda / ordem:** Onda 2 · depois de E005 · paralelizável com E028, E029, E030
- **Objetivo de negócio:** o imposto do Simples deixa de ser distorcido por tabelas de repartição erradas.
- **Tipo:** banco-dado · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim (registrada antes de aplicar/mergear)
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** `faixas_simples_reparticao_soma_chk` está `NOT VALID` em `faixas_simples_nacional` (`convalidated = false`, reconferido em 25/12); 14 das 30 faixas falham em `faixa_simples_reparticao_valida(reparticao)`.
- **Escopo — fazer:**
  1. Listar as 14 linhas inválidas e guardar o estado atual na PR.
  2. Corrigir cada uma com os percentuais dos Anexos da LC 123/2006, citando o anexo e a faixa linha a linha na PR.
  3. `ALTER TABLE ... VALIDATE CONSTRAINT faixas_simples_reparticao_soma_chk`.
- **Escopo — NÃO fazer:** não alterar alíquotas nominais nem faixas de receita; não tocar nas 16 linhas válidas.
- **Arquivos/objetos esperados:** `supabase/migrations/<novo>_faixas_simples_reparticao.sql`; tabela `faixas_simples_nacional`; constraint `faixas_simples_reparticao_soma_chk`
- **Checklist de conclusão:**
  - [ ] PR aberta com a migration (timestamp maior que o último da `main`) e o SQL de rollback no corpo — sem mergear
  - [ ] Estado anterior registrado na PR (consultas de antes; backup do dado afetado, se houver)
  - [ ] Aprovação humana registrada na PR (quem/quando) antes de aplicar
  - [ ] `SELECT count(*) FROM faixas_simples_nacional WHERE NOT faixa_simples_reparticao_valida(reparticao)` → 0
  - [ ] `SELECT convalidated FROM pg_constraint WHERE conname = 'faixas_simples_reparticao_soma_chk'` → true
  - [ ] Migration aplicada em produção e versão presente no ledger (`supabase_migrations.schema_migrations`)
  - [ ] CI da PR verde e PR mergeada na `main`
  - [ ] Inventário atualizado: FIS-33 → resolvido (E032)
- **Evidência a anexar no fechamento:** link da PR, registro da aprovação, backup do dado, consultas de antes e depois e a versão no ledger.
- **Rollback:** restaurar o dado a partir do backup registrado na PR e reverter a PR.
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E033 — Verificação da Onda 2 em produção

- **Rastreio:** IDs verificados na onda: FIS-04, FIS-03, FIS-06, FIS-07, FIS-08, FIS-26, FIS-16, FIS-23, FIS-22, FIS-15, FIS-33 (auditoria 14/12)
- **Onda / ordem:** Onda 2 · depois de E017–E032 · sequencial
- **Objetivo de negócio:** confirmar em produção que o imposto calculado bate com a regra antes de liberar a onda seguinte.
- **Tipo:** verificação (somente leitura) · **Risco:** R0 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** Fecha a Onda 2 (E017–E032).
- **Escopo — fazer:**
  1. Repetir em produção o item de comportamento do checklist de cada etapa concluída da onda.
  2. Rodar um caso único (operação com frete, benefício e crédito) na calculadora, no formulário de NF-e e na função `calculo-iva` e comparar os três resultados.
  3. Registrar o resultado, etapa a etapa, nesta etapa.
- **Escopo — NÃO fazer:** não corrigir nada aqui: divergência reabre a etapa de origem.
- **Arquivos/objetos esperados:** `docs/plano-execucao-2026-12-25/plano_200_etapas.csv`
- **Checklist de conclusão:**
  - [ ] Os três resultados do caso único são iguais (valores anexados)
  - [ ] `SELECT count(*) FROM faixas_simples_nacional WHERE NOT faixa_simples_reparticao_valida(reparticao)` → 0, ou E032 está `⛔ bloqueada`
  - [ ] Toda etapa E017–E032 está `✅ concluída` ou `⛔ bloqueada — motivo` no CSV
  - [ ] Resultado registrado nesta etapa + decisão de fluxo (seguir para a etapa indicada ou fechar o item)
  - [ ] Inventário atualizado: situação de cada ID da onda conferida na matriz
- **Evidência a anexar no fechamento:** saídas do checklist e a decisão de fluxo.
- **Rollback:** não se aplica (somente leitura).
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

---

## Onda 3 — As rotinas, integrações e deploys que deveriam rodar passam a rodar e a avisar quando falham (E034–E057)

### E034 — Publicar as Edge Functions defasadas e as que nunca foram implantadas

- **Rastreio:** OBS-01, CP-14 (auditoria 14/12)
- **Onda / ordem:** Onda 3 · depois de E004 · paralelizável com E036, E037, E040
- **Objetivo de negócio:** as correções já entregues na `main` passam a valer de fato nas funções em produção.
- **Tipo:** segredo/configuração · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim (registrada antes de aplicar/mergear)
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** OBS-01: o código implantado estava atrás da `main` (erro de 13/12 já corrigido pela #969). A publicação é manual, pelo `functions-deploy.yml`, com aprovação no environment `Production-Ops`. A auditoria registra em 24/12 a publicação pendente de `overlay-rejeicoes-auditoria`. A E004 entrega as listas "não implantadas" e "defasadas".
- **Escopo — fazer:**
  1. Para cada função das duas listas da E004, disparar o `functions-deploy.yml` e aguardar a aprovação do dono.
  2. Refazer a medição da E004 depois dos deploys.
  3. Repetir o checklist da E012 para `portal-cliente`.
- **Escopo — NÃO fazer:** não alterar código de função; não publicar função que não esteja na `main`; não mexer no workflow (E035).
- **Arquivos/objetos esperados:** `.github/workflows/functions-deploy.yml` (execução, sem alteração); funções implantadas no projeto `bwwbeyolnnzppeuhgkcd`
- **Checklist de conclusão:**
  - [ ] Aprovação humana registrada (quem/quando) antes de alterar a configuração
  - [ ] Estado anterior registrado (só nomes e estados, nunca valor de segredo)
  - [ ] Um run verde do `functions-deploy.yml` por função das listas (ids registrados)
  - [ ] Nova medição pelo método da E004 → listas "não implantadas" e "defasadas" vazias
  - [ ] Em produção: `portal-cliente` responde sem 404 de função inexistente (checklist da E012 repetido)
  - [ ] Em produção: no dia seguinte, `calcular-slo-metrics-diario` não registra erro de chave duplicada (log da função)
  - [ ] Inventário atualizado: OBS-01 → resolvido (E034)
  - [ ] Inventário atualizado: CP-14 → resolvido (E034)
- **Evidência a anexar no fechamento:** registro da aprovação, estado antes e depois (sem valor de segredo) e a prova do comportamento.
- **Rollback:** republicar a versão anterior da função afetada pelo `functions-deploy.yml` a partir do commit anterior.
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E035 — Deploy de Edge Function guiado pelo que mudou no merge e com teste de fumaça depois

- **Rastreio:** CI-10 (auditoria 14/12)
- **Onda / ordem:** Onda 3 · depois de E034 · paralelizável com E036, E037, E038
- **Objetivo de negócio:** função mergeada não fica dias fora do ar esperando alguém lembrar, e função quebrada não vai ao ar em silêncio.
- **Tipo:** CI/workflow · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim (registrada antes de aplicar/mergear)
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** `functions-deploy.yml:3-4` só dispara por `workflow_dispatch`, sem deploy por diff, e os passos (`:175-212`) não têm teste pós-deploy. A lista de opções já foi corrigida (#885). Em 13/12 havia dois runs parados aguardando aprovação.
- **Escopo — fazer:**
  1. Acrescentar um gatilho que, a cada merge na `main`, detecta as pastas de `supabase/functions/` alteradas e abre o deploy só delas, mantendo a aprovação do environment `Production-Ops`.
  2. Acrescentar o passo de fumaça: chamar a função publicada e falhar se a resposta for 404 ou 5xx.
- **Escopo — NÃO fazer:** não retirar a aprovação do dono do deploy; não mexer em segredos; não alterar outros workflows.
- **Arquivos/objetos esperados:** `.github/workflows/functions-deploy.yml`
- **Checklist de conclusão:**
  - [ ] PR aberta com a mudança — sem mergear
  - [ ] Aprovação humana registrada na PR (quem/quando) antes do merge
  - [ ] Merge de ensaio que altera uma função gera um run de deploy, pendente de aprovação, só para ela (id registrado)
  - [ ] O run aprovado executa o passo de fumaça e o log mostra o status HTTP conferido
  - [ ] CI da PR verde e PR mergeada na `main`
  - [ ] Primeiro run do workflow alterado na `main` verde (id do run registrado)
  - [ ] Inventário atualizado: CI-10 → resolvido (E035)
- **Evidência a anexar no fechamento:** link da PR, registro da aprovação e id do run verde na `main`.
- **Rollback:** reverter a PR do workflow.
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E036 — Aplicar em produção as migrations já mergeadas e ainda não aplicadas

- **Rastreio:** BD-08 (auditoria 14/12)
- **Onda / ordem:** Onda 3 · depois de E005 · paralelizável com E034, E035, E038
- **Objetivo de negócio:** o banco de produção fica igual ao que a `main` descreve.
- **Tipo:** segredo/configuração · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim (registrada antes de aplicar/mergear)
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** BD-08: migration pode ser mergeada e ficar sem aplicar. A E005 entrega a lista A (no repositório, fora do ledger). Em 25/12 a lista tinha 4 versões e o timestamp `20261224000700` estava em dois arquivos.
- **Escopo — fazer:**
  1. Apresentar ao dono a lista A, uma a uma, com o que cada migration faz.
  2. Aplicar as aprovadas pelo `prod-migrate.yml` (environment `Production-Ops`) ou pelo fluxo de DDL do `AGENTS.md`.
  3. Para o timestamp repetido: renomear o segundo arquivo para um timestamp livre, em PR desta etapa — ⚠️ confirmar na execução o que o gate de colisão (#1331) exige.
- **Escopo — NÃO fazer:** não aplicar migration fora da lista A; não editar o conteúdo de migration já aplicada; não inserir linha no ledger à mão.
- **Arquivos/objetos esperados:** `supabase/migrations/` (lista A da E005); tabela `supabase_migrations.schema_migrations`; `.github/workflows/prod-migrate.yml` (execução, sem alteração)
- **Checklist de conclusão:**
  - [ ] Aprovação humana registrada (quem/quando) antes de alterar a configuração
  - [ ] Estado anterior registrado (só nomes e estados, nunca valor de segredo)
  - [ ] Cada versão aprovada da lista A consta em `SELECT version FROM supabase_migrations.schema_migrations`
  - [ ] `ls supabase/migrations | cut -d_ -f1 | sort | uniq -d` → vazio (nenhum timestamp repetido)
  - [ ] Nova medição pelo método da E005 → lista A vazia ou só com as versões que o dono recusou, com o motivo registrado
- **Evidência a anexar no fechamento:** registro da aprovação, estado antes e depois (sem valor de segredo) e a prova do comportamento.
- **Rollback:** executar o SQL inverso de cada migration aplicada (registrado antes de aplicar) e retirar a versão do ledger com a mesma aprovação.
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E037 — Alarme automático quando há migration mergeada e não aplicada

- **Rastreio:** BD-08 (auditoria 14/12)
- **Onda / ordem:** Onda 3 · depois de E036 · paralelizável com E035, E038, E039
- **Objetivo de negócio:** uma mudança de banco não fica dias sem chegar à produção sem que ninguém saiba.
- **Tipo:** CI/workflow · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim (registrada antes de aplicar/mergear)
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** `migration-ledger.yml:10-11` e `prod-migrate.yml:16-17` só rodam por `workflow_dispatch`; `schema-drift.yml` é semanal ou manual e tem o job "Paridade migrations locais ↔ aplicadas em prod" (linha 177), sem gatilho em PR ou pós-merge. A #1331 (mergeada em 25/12) barra timestamp colidente ou fora de ordem, não migration sem aplicar.
- **Escopo — fazer:**
  1. Rodar a checagem de paridade em todo `push` na `main` e falhar quando houver versão do repositório fora do ledger.
  2. Teste do script de paridade com uma versão fictícia fora do ledger.
- **Escopo — NÃO fazer:** não aplicar migration automaticamente; não mexer em segredos nem no environment.
- **Arquivos/objetos esperados:** `.github/workflows/schema-drift.yml`; `.github/workflows/migration-ledger.yml`
- **Checklist de conclusão:**
  - [ ] PR aberta com a mudança — sem mergear
  - [ ] Aprovação humana registrada na PR (quem/quando) antes do merge
  - [ ] Run em `push` na `main` com o ledger em dia fica verde (id registrado)
  - [ ] Teste com versão fictícia fora do ledger falha (saída anexada)
  - [ ] CI da PR verde e PR mergeada na `main`
  - [ ] Primeiro run do workflow alterado na `main` verde (id do run registrado)
  - [ ] Inventário atualizado: BD-08 → resolvido (E037)
- **Evidência a anexar no fechamento:** link da PR, registro da aprovação e id do run verde na `main`.
- **Rollback:** reverter a PR do workflow.
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E038 — Cadastrar as credenciais e os secrets que faltam em produção

- **Rastreio:** INT-03, INT-08, CI-16 (auditoria 14/12)
- **Onda / ordem:** Onda 3 · depois de E003 · paralelizável com E036, E037, E039
- **Objetivo de negócio:** boleto, PIX, Bling, e-mail e consulta de CNPJ passam a rodar com credencial real.
- **Tipo:** segredo/configuração · **Risco:** R3 · **Esforço:** P · **Aprovação humana:** sim (registrada antes de aplicar/mergear)
- **Decisão pendente:** D01 (Credenciais de produção que só você tem (Asaas, Bling, e-mail, consulta de CNPJ, IA, monitoramento, Vercel)) — etapa bloqueada até a resposta
- **Contexto mínimo (da auditoria):** INT-03: pelo banco, Asaas e Bling nunca rodaram em produção (`asaas_config` = 0, `bling_tokens` = 0; em 30 dias os proxies só registraram 401). INT-08 e CI-16: não foi possível confirmar os secrets. A E003 entrega a lista dos ausentes.
- **Escopo — fazer:**
  1. O dono cadastra os secrets ausentes da lista da E003 direto no painel (o valor não passa pelo agente).
  2. O agente refaz a listagem de nomes e roda um teste de fumaça por integração configurada.
- **Escopo — NÃO fazer:** nunca receber, exibir ou gravar valor de segredo; não cadastrar credencial de integração que o dono marcou como "não usar".
- **Arquivos/objetos esperados:** secrets das Edge Functions do projeto `bwwbeyolnnzppeuhgkcd` (só nomes); `env.manifest.json` (leitura)
- **Checklist de conclusão:**
  - [ ] Aprovação humana registrada (quem/quando) antes de alterar a configuração
  - [ ] Estado anterior registrado (só nomes e estados, nunca valor de segredo)
  - [ ] Nova listagem de nomes: nenhum obrigatório do manifest ausente, fora os marcados "não usar" em D01
  - [ ] Em produção: `asaas-proxy` e `bling-proxy` deixam de responder erro de credencial ausente em chamada autenticada de teste (status registrados)
  - [ ] Inventário atualizado: INT-08 → resolvido (E038)
  - [ ] Inventário atualizado: CI-16 → resolvido (E038)
  - [ ] Inventário atualizado: INT-03 → credenciais cadastradas (E038); os dois placeholders do Vault seguem em E184
- **Evidência a anexar no fechamento:** registro da aprovação, estado antes e depois (sem valor de segredo) e a prova do comportamento.
- **Rollback:** voltar a configuração ao estado anterior registrado.
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E039 — IA em produção: confirmar a chave, publicar as funções e testar uma chamada real

- **Rastreio:** IA-01 (auditoria 14/12)
- **Onda / ordem:** Onda 3 · depois de E003, E034 · paralelizável com E037, E038, E040
- **Objetivo de negócio:** OCR de notas, copilotos e previsões voltam a responder.
- **Tipo:** segredo/configuração · **Risco:** R3 · **Esforço:** P · **Aprovação humana:** sim (registrada antes de aplicar/mergear)
- **Decisão pendente:** D01 (Credenciais de produção que só você tem (Asaas, Bling, e-mail, consulta de CNPJ, IA, monitoramento, Vercel)) — etapa bloqueada até a resposta
- **Contexto mínimo (da auditoria):** IA-01: em 14/12 a IA estava fora do ar em produção por falta de chave. A #1270 (22/12) migrou as funções de IA para o provedor DeepSeek; não foi possível confirmar o secret nem a publicação (reconferido em 25/12: nenhum arquivo cita mais o gateway antigo).
- **Escopo — fazer:**
  1. Conferir pela E003/E038 que o nome do secret da chave de IA existe.
  2. Conferir pela medição da E004/E034 que as funções de IA foram publicadas depois da #1270.
  3. Fazer uma chamada autenticada de teste a uma função de IA sem efeito de gravação — ⚠️ escolher e registrar qual.
- **Escopo — NÃO fazer:** não registrar valor de chave; não alterar código das funções; não chamar IA com dado de cliente real.
- **Arquivos/objetos esperados:** secrets das Edge Functions (só nomes); funções de IA em `supabase/functions/` (leitura)
- **Checklist de conclusão:**
  - [ ] 🔄 Revalidado antes de começar: o código mudou depois da auditoria (#1270): partir do provedor atual, não do OpenRouter citado no item
  - [ ] Aprovação humana registrada (quem/quando) antes de alterar a configuração
  - [ ] Estado anterior registrado (só nomes e estados, nunca valor de segredo)
  - [ ] Nome do secret da chave de IA presente na listagem
  - [ ] Funções de IA com data de publicação posterior a 22/12 na medição
  - [ ] Em produção: a chamada de teste devolve 200 com conteúdo gerado (resposta anexada, sem dado pessoal)
  - [ ] Inventário atualizado: IA-01 → IA respondendo em produção (E039); o resíduo de código segue em E040
- **Evidência a anexar no fechamento:** registro da aprovação, estado antes e depois (sem valor de segredo) e a prova do comportamento.
- **Rollback:** voltar a configuração ao estado anterior registrado.
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E040 — Tirar a chave antiga da Lovable dos três arquivos que ainda a leem

- **Rastreio:** IA-01 (auditoria 14/12)
- **Onda / ordem:** Onda 3 · depois de E001 · paralelizável com E038, E039, E041
- **Objetivo de negócio:** nenhuma função depende mais de uma chave que não existe no projeto.
- **Tipo:** edge-function · **Risco:** R2 · **Esforço:** P · **Aprovação humana:** só no deploy da função (`Production-Ops`)
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** Em 25/12, `git grep -l LOVABLE_API_KEY supabase/functions` devolve três arquivos: `comparar-benchmark-setorial/index.ts`, `convidar-contador/index.ts` e `prever-carga-tributaria/index.ts`.
- **Escopo — fazer:**
  1. Trocar a leitura da chave antiga pelo provedor atual (IA) ou pelo serviço de e-mail atual (convite), conforme o uso de cada arquivo.
  2. Teste de cada função cobrindo a ausência da chave.
- **Escopo — NÃO fazer:** não mudar o comportamento funcional das três funções; não tocar nas demais funções de IA.
- **Arquivos/objetos esperados:** `supabase/functions/comparar-benchmark-setorial/index.ts`; `supabase/functions/convidar-contador/index.ts`; `supabase/functions/prever-carga-tributaria/index.ts`
- **Checklist de conclusão:**
  - [ ] 🔄 Revalidado antes de começar: as PRs #1337 (convite do contador via Resend) e #1359 estavam abertas em 25/12 e tocam estes arquivos — se seguem abertas, aplicar a regra global 2
  - [ ] `git grep -l "LOVABLE_API_KEY" supabase/functions` → vazio
  - [ ] Testes das três funções passam
  - [ ] CI da PR verde (checks obrigatórios da `main`)
  - [ ] PR mergeada na `main` (squash)
  - [ ] Função implantada pelo `functions-deploy.yml` com aprovação em `Production-Ops` (id do run registrado)
  - [ ] Em produção: chamada autenticada de teste a `prever-carga-tributaria` devolve 200 (resposta anexada)
  - [ ] Inventário atualizado: IA-01 → resolvido (E040)
- **Evidência a anexar no fechamento:** link da PR, id do run do `functions-deploy.yml`, saídas do checklist e a resposta real da função em produção.
- **Rollback:** reverter a PR e reimplantar a versão anterior da função pelo `functions-deploy.yml`.
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E041 — Tela de cobrança deixa de oferecer o disparo de uma fila que nada alimenta

- **Rastreio:** COB-01 (auditoria 14/12)
- **Onda / ordem:** Onda 3 · depois de E001 · paralelizável com E039, E040, E043
- **Objetivo de negócio:** a equipe para de clicar em "processar fila" achando que cobranças vão sair.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** D03 (Quais rotinas automáticas devem rodar sozinhas e quais funções sem uso podem ser apagadas) — etapa bloqueada até a resposta
- **Contexto mínimo (da auditoria):** COB-01: `fila_cobrancas` tem 0 linhas e nenhum código insere nela (reconferido em 25/12); só há leitura (`useReguaCobranca.ts:161`) e a edge `processar-fila-cobrancas`. Depois da auditoria (#1060, #1065) a própria tela passou a tratar a fila como legada (`FilaCobrancasPanel.tsx:278`): a régua automática envia e registra direto em `execucoes_regua_cobranca`.
- **Escopo — fazer:**
  1. Retirar o botão de disparo manual da fila, mantendo a lista "Fila manual (histórico)" (opção A da D03).
  2. Teste de componente: o painel não renderiza o botão de disparo.
- **Escopo — NÃO fazer:** não apagar a tabela nem o histórico; não alterar a régua automática; não remover a edge aqui (E042).
- **Arquivos/objetos esperados:** `src/components/cobranca/FilaCobrancasPanel.tsx`; `src/hooks/useReguaCobranca.ts`
- **Checklist de conclusão:**
  - [ ] 🔄 Revalidado antes de começar: a tela mudou depois da auditoria (#1060, #1065) — confirmar que a fila continua sem escritor (`SELECT count(*) FROM fila_cobrancas` = 0)
  - [ ] Teste novo passa: sem botão de disparo da fila
  - [ ] `git grep -n "processar-fila-cobrancas" src` → 0 chamadas
  - [ ] CI da PR verde (checks obrigatórios da `main`)
  - [ ] PR mergeada na `main` (squash)
  - [ ] Deploy de produção na Vercel confirmado (id do deploy registrado)
  - [ ] Em produção: a aba de cobranças mostra o log da régua automática e não oferece o disparo da fila (captura de tela)
  - [ ] Inventário atualizado: COB-01 → botão retirado (E041); a função e a RPC seguem em E042
- **Evidência a anexar no fechamento:** link da PR, id do deploy da Vercel, saídas do checklist e a prova em produção.
- **Rollback:** reverter a PR (a Vercel publica a reversão).
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E042 — Aposentar a função e a RPC da fila manual de cobrança

- **Rastreio:** COB-01 (auditoria 14/12)
- **Onda / ordem:** Onda 3 · depois de E041 · paralelizável com E039, E040, E043
- **Objetivo de negócio:** sai de produção uma rotina que nunca rodou e que ainda precisa ser mantida.
- **Tipo:** banco-DDL · **Risco:** R3 · **Esforço:** P · **Aprovação humana:** sim (registrada antes de aplicar/mergear)
- **Decisão pendente:** D03 (Quais rotinas automáticas devem rodar sozinhas e quais funções sem uso podem ser apagadas) — etapa bloqueada até a resposta
- **Contexto mínimo (da auditoria):** Depois da E041 nada chama a edge `processar-fila-cobrancas` nem a RPC `processar_fila_cobrancas(p_limite)` (existe em produção; migration `20261219120000`). Não há cron da fila.
- **Escopo — fazer:**
  1. Remover a pasta da função e a sua entrada em `supabase/config.toml` e na lista do `functions-deploy.yml`.
  2. Migration que remove a RPC `processar_fila_cobrancas`.
  3. Despublicar a função em produção.
- **Escopo — NÃO fazer:** não apagar a tabela `fila_cobrancas` nem `execucoes_cobranca` (histórico de 2026-07); não mexer em `executar-regua-cobranca`.
- **Arquivos/objetos esperados:** `supabase/functions/processar-fila-cobrancas/`; `supabase/config.toml`; `.github/workflows/functions-deploy.yml`; `supabase/migrations/<novo>_remove_processar_fila_cobrancas.sql`
- **Checklist de conclusão:**
  - [ ] PR aberta com a migration (timestamp maior que o último da `main`) e o SQL de rollback no corpo — sem mergear
  - [ ] Estado anterior registrado na PR (consultas de antes; backup do dado afetado, se houver)
  - [ ] Aprovação humana registrada na PR (quem/quando) antes de aplicar
  - [ ] `SELECT count(*) FROM pg_proc WHERE proname = 'processar_fila_cobrancas'` → 0
  - [ ] `ls supabase/functions | grep -c processar-fila-cobrancas` → 0
  - [ ] Em produção: a função não aparece mais entre as implantadas (medição pelo método da E004)
  - [ ] Migration aplicada em produção e versão presente no ledger (`supabase_migrations.schema_migrations`)
  - [ ] CI da PR verde e PR mergeada na `main`
  - [ ] Inventário atualizado: COB-01 → resolvido (E042)
- **Evidência a anexar no fechamento:** link da PR, registro da aprovação, consultas de antes e depois e a versão no ledger.
- **Rollback:** restaurar a pasta e a RPC a partir da PR revertida e republicar a função.
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E043 — Pagamento recebido pelo Asaas dá baixa pelo caixa, pela mesma rotina das telas

- **Rastreio:** COB-06, CP-03 (auditoria 14/12)
- **Onda / ordem:** Onda 3 · depois de E001 · paralelizável com E041, E042, E044
- **Objetivo de negócio:** boleto ou PIX pago entra no caixa uma vez só, com o valor realmente recebido.
- **Tipo:** edge-function · **Risco:** R2 · **Esforço:** M · **Aprovação humana:** só no deploy da função (`Production-Ops`)
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** COB-06: as #1229 e #1233 já gravam o pagamento que chega sem título local. Falta a baixa: em 25/12 `asaas-webhook/index.ts` (trecho por volta de `:203-207`) ainda faz `UPDATE` direto em `contas_receber` com `valor_recebido` = valor do boleto, sem movimentação de caixa; `handle_asaas_payment_settlement` não existe em produção. É um dos três escritores diretos apontados no CP-03.
- **Escopo — fazer:**
  1. O webhook passa a chamar `registrar_recebimento_titulo`, usando o id do pagamento Asaas como `p_ref_origem` (isso torna a baixa idempotente).
  2. Testes: evento repetido não baixa duas vezes; título cancelado não vira pago; valor recebido é o do evento.
- **Escopo — NÃO fazer:** não criar função nova no banco; não mexer na autenticação do webhook (E123); não alterar o registro de pagamento sem título.
- **Arquivos/objetos esperados:** `supabase/functions/asaas-webhook/index.ts`; função `public.registrar_recebimento_titulo` (leitura)
- **Checklist de conclusão:**
  - [ ] 🔄 Revalidado antes de começar: o arquivo mudou depois da auditoria (#1229, #1233) — reler o trecho da baixa antes de alterar
  - [ ] `git grep -n "valor_recebido" supabase/functions/asaas-webhook/index.ts` → nenhuma escrita direta em `contas_receber`
  - [ ] Testes novos passam (idempotência, cancelado, valor)
  - [ ] CI da PR verde (checks obrigatórios da `main`)
  - [ ] PR mergeada na `main` (squash)
  - [ ] Função implantada pelo `functions-deploy.yml` com aprovação em `Production-Ops` (id do run registrado)
  - [ ] Em produção: um evento de pagamento de teste gera uma movimentação com a referência do pagamento e o título fica `pago` (`SELECT` anexado) — só verificável com credencial Asaas (D01); sem ela marcar `não verificado — sem credencial`
  - [ ] Inventário atualizado: COB-06 → resolvido (E043)
  - [ ] Inventário atualizado: CP-03 → escritor do webhook eliminado (E043); faltam E128 e E129
- **Evidência a anexar no fechamento:** link da PR, id do run do `functions-deploy.yml`, saídas do checklist e a resposta real da função em produção.
- **Rollback:** reverter a PR e reimplantar a versão anterior da função pelo `functions-deploy.yml`.
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E044 — Agendar as rotinas automáticas aprovadas pelo dono

- **Rastreio:** OBS-03, OBS-11 (auditoria 14/12)
- **Onda / ordem:** Onda 3 · depois de E034, E038 · paralelizável com E041, E043, E046
- **Objetivo de negócio:** relatórios, resumos e alertas aprovados passam a sair sozinhos.
- **Tipo:** banco-DDL · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim (registrada antes de aplicar/mergear)
- **Decisão pendente:** D03 (Quais rotinas automáticas devem rodar sozinhas e quais funções sem uso podem ser apagadas) — etapa bloqueada até a resposta
- **Contexto mínimo (da auditoria):** Em 25/12 `cron.job` tinha 49 jobs e nenhum para: `relatorio-diario-anomalias`, `gerar-alertas-dispatcher`, `executar-relatorios`, `gerar-resumo-financeiro-diario` e `executar-analise-preditiva`. OBS-11 lista como sem invocador, em 25/12: `relatorio-diario-anomalias`, `get-mapbox-token`, `executar-analise-preditiva` e `gerar-alertas-dispatcher` (`n8n-dispatch` ganhou referência no front).
- **Escopo — fazer:**
  1. Migration com `cron.schedule` para cada rotina aprovada em D03, no padrão dos jobs existentes (chamada interna com segredo de cron).
  2. Acompanhar a primeira execução de cada uma.
- **Escopo — NÃO fazer:** não agendar rotina não aprovada; não agendar as que consomem IA antes de D25; não alterar o código das funções.
- **Arquivos/objetos esperados:** `supabase/migrations/<novo>_agenda_rotinas_aprovadas.sql`; `cron.job`
- **Checklist de conclusão:**
  - [ ] PR aberta com a migration (timestamp maior que o último da `main`) e o SQL de rollback no corpo — sem mergear
  - [ ] Estado anterior registrado na PR (consultas de antes; backup do dado afetado, se houver)
  - [ ] Aprovação humana registrada na PR (quem/quando) antes de aplicar
  - [ ] `SELECT jobname, schedule FROM cron.job WHERE jobname IN (<rotinas aprovadas>)` → uma linha por rotina
  - [ ] Primeira execução de cada rotina com `status = 'succeeded'` em `cron.job_run_details` e resposta 2xx no log da função
  - [ ] Migration aplicada em produção e versão presente no ledger (`supabase_migrations.schema_migrations`)
  - [ ] CI da PR verde e PR mergeada na `main`
  - [ ] Inventário atualizado: OBS-11 → funções aprovadas ligadas (E044); as recusadas seguem em E182
- **Evidência a anexar no fechamento:** link da PR, registro da aprovação, consultas de antes e depois e a versão no ledger.
- **Rollback:** `SELECT cron.unschedule('<jobname>')` para cada job criado e reverter a PR.
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E045 — Métrica diária de SLO grava a contagem real de rotinas com sucesso e com falha

- **Rastreio:** OBS-03 (auditoria 14/12)
- **Onda / ordem:** Onda 3 · depois de E044 · paralelizável com E041, E043, E046
- **Objetivo de negócio:** o indicador diário de saúde das rotinas deixa de sair zerado.
- **Tipo:** banco-DDL · **Risco:** R3 · **Esforço:** P · **Aprovação humana:** sim (registrada antes de aplicar/mergear)
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** O cron `calcular-slo-metrics-diario` existe (#922) e em 25/12 `slo_metrics_diarias` tinha 12 linhas. A auditoria aponta que `get_cron_run_history` exige `has_role(auth.uid(),'admin')`; chamada pela função (sem usuário), a linha grava `cron_jobs_sucesso = 0` e `cron_jobs_falha = 0`.
- **Escopo — fazer:**
  1. Ajustar a guarda da RPC para aceitar também a chamada interna da função — ⚠️ confirmar na execução a assinatura e a guarda atuais.
  2. Conferir a linha do dia seguinte.
- **Escopo — NÃO fazer:** não abrir a RPC para usuário comum; não alterar o agendamento.
- **Arquivos/objetos esperados:** `supabase/migrations/<novo>_slo_cron_history_chamada_interna.sql`; função `public.get_cron_run_history`; tabela `slo_metrics_diarias`
- **Checklist de conclusão:**
  - [ ] 🔄 Revalidado antes de começar: conferir primeiro se as linhas recentes de `slo_metrics_diarias` ainda saem com as duas contagens zeradas; se não, fechar como resolvido por terceiros
  - [ ] PR aberta com a migration (timestamp maior que o último da `main`) e o SQL de rollback no corpo — sem mergear
  - [ ] Estado anterior registrado na PR (consultas de antes; backup do dado afetado, se houver)
  - [ ] Aprovação humana registrada na PR (quem/quando) antes de aplicar
  - [ ] `SELECT data, cron_jobs_sucesso, cron_jobs_falha FROM slo_metrics_diarias ORDER BY data DESC LIMIT 1` no dia seguinte → soma das duas colunas > 0
  - [ ] Usuário sem papel admin continua recebendo erro ao chamar a RPC (teste registrado)
  - [ ] Migration aplicada em produção e versão presente no ledger (`supabase_migrations.schema_migrations`)
  - [ ] CI da PR verde e PR mergeada na `main`
  - [ ] Inventário atualizado: OBS-03 → resolvido (E045)
- **Evidência a anexar no fechamento:** link da PR, registro da aprovação, consultas de antes e depois e a versão no ledger.
- **Rollback:** executar o SQL de rollback da PR (com a mesma aprovação) e reverter a PR.
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E046 — Alerta de rotina quebrada chega a um canal fora do sistema

- **Rastreio:** OBS-04 (auditoria 14/12)
- **Onda / ordem:** Onda 3 · depois de E003 · paralelizável com E044, E045, E047
- **Objetivo de negócio:** quando um cron quebra, alguém é avisado.
- **Tipo:** segredo/configuração · **Risco:** R3 · **Esforço:** P · **Aprovação humana:** sim (registrada antes de aplicar/mergear)
- **Decisão pendente:** D02 (Para onde vão os alertas quando uma rotina quebra ou o sistema sai do ar) — etapa bloqueada até a resposta
- **Contexto mínimo (da auditoria):** `monitor-health/index.ts:130-191` já notifica por Slack (`SLACK_WEBHOOK_URL`) e por e-mail (`RESEND_API_KEY` + `ALERTS_EMAIL_TO`) desde a #431; sem os secrets, o aviso vai só para o console (`:190`). O cron `monitor-health-check` roda.
- **Escopo — fazer:**
  1. O dono cadastra os secrets do canal escolhido em D02.
  2. Provocar um alerta de teste — ⚠️ usar o modo de teste da função, se existir; senão registrar o primeiro alerta real.
- **Escopo — NÃO fazer:** não alterar o código do monitor; não registrar o endereço do webhook em PR, log ou resposta.
- **Arquivos/objetos esperados:** secrets `SLACK_WEBHOOK_URL` e `ALERTS_EMAIL_TO` (só nomes); `supabase/functions/monitor-health/index.ts` (leitura)
- **Checklist de conclusão:**
  - [ ] Aprovação humana registrada (quem/quando) antes de alterar a configuração
  - [ ] Estado anterior registrado (só nomes e estados, nunca valor de segredo)
  - [ ] Nomes dos secrets do canal presentes na listagem
  - [ ] Em produção: o alerta de teste chega ao canal escolhido (captura de tela, sem expor o endereço do webhook)
  - [ ] Inventário atualizado: OBS-04 → resolvido (E046)
- **Evidência a anexar no fechamento:** registro da aprovação, estado antes e depois (sem valor de segredo) e a prova do comportamento.
- **Rollback:** voltar a configuração ao estado anterior registrado.
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E047 — Indicador de saúde da operação volta a ser calculado (chave única e limpeza da duplicata)

- **Rastreio:** OBS-07 (auditoria 14/12)
- **Onda / ordem:** Onda 3 · depois de E005 · paralelizável com E046, E049, E050
- **Objetivo de negócio:** o indicador diário de saúde da operação, parado desde julho, volta a ser gravado.
- **Tipo:** banco-dado · **Risco:** R3 · **Esforço:** P · **Aprovação humana:** sim (registrada antes de aplicar/mergear)
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** Em produção `health_scores_operacionais` não tem a chave única (`empresa_id`, `snapshot_data`): o upsert de `calcular-health-score-operacional/index.ts:309-311` falha todo dia e a função responde 200. Última linha: 2026-07-28 (reconferido em 25/12).
- **Escopo — fazer:**
  1. Listar as duplicatas de (`empresa_id`, `snapshot_data`), guardar o backup na PR e remover as excedentes.
  2. Migration que cria a chave única.
- **Escopo — NÃO fazer:** não alterar o cálculo do indicador; não apagar linha que não seja duplicata.
- **Arquivos/objetos esperados:** `supabase/migrations/<novo>_health_scores_unique.sql`; tabela `health_scores_operacionais`
- **Checklist de conclusão:**
  - [ ] PR aberta com a migration (timestamp maior que o último da `main`) e o SQL de rollback no corpo — sem mergear
  - [ ] Estado anterior registrado na PR (consultas de antes; backup do dado afetado, se houver)
  - [ ] Aprovação humana registrada na PR (quem/quando) antes de aplicar
  - [ ] `SELECT count(*) FROM (SELECT 1 FROM health_scores_operacionais GROUP BY empresa_id, snapshot_data HAVING count(*) > 1) d` → 0
  - [ ] `SELECT count(*) FROM pg_constraint WHERE conrelid = 'public.health_scores_operacionais'::regclass AND contype = 'u'` ≥ 1
  - [ ] No dia seguinte: `SELECT max(snapshot_data) FROM health_scores_operacionais` = data corrente
  - [ ] Migration aplicada em produção e versão presente no ledger (`supabase_migrations.schema_migrations`)
  - [ ] CI da PR verde e PR mergeada na `main`
  - [ ] Inventário atualizado: OBS-07 → resolvido (E047)
- **Evidência a anexar no fechamento:** link da PR, registro da aprovação, backup do dado, consultas de antes e depois e a versão no ledger.
- **Rollback:** restaurar o dado a partir do backup registrado na PR e reverter a PR.
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E048 — Recarga diária das tabelas fiscais de referência deixa de ser uma rotina vazia

- **Rastreio:** FIS-31 (auditoria 14/12)
- **Onda / ordem:** Onda 3 · depois de E005 · paralelizável com E046, E049, E050
- **Objetivo de negócio:** as tabelas fiscais de referência voltam a ser recarregadas, e o monitor para de mostrar sucesso falso.
- **Tipo:** banco-DDL · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim (registrada antes de aplicar/mergear)
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** Em produção `recarregar_seeds_fiscais(p_motivo text)` é um stub que só devolve `status: ok` (reconferido em 25/12); o cron `recarregar-seeds-fiscais-diario` a chama e aparece verde. `CREATE OR REPLACE` não consegue renomear `p_motivo` para `p_origem` (corpo real em `20260825110000:3402`), e `20260826050000:112` referencia `p_motivo`. A #936 só religou o agendamento.
- **Escopo — fazer:**
  1. Migration com `DROP` + `CREATE` da função com o corpo real, mantendo o nome de parâmetro que os chamadores usam — ⚠️ confirmar qual — e reaplicando os `GRANT`.
  2. Acompanhar a execução seguinte do cron.
- **Escopo — NÃO fazer:** não alterar o agendamento; não mudar o conteúdo dos seeds.
- **Arquivos/objetos esperados:** `supabase/migrations/<novo>_recarregar_seeds_fiscais_real.sql`; função `public.recarregar_seeds_fiscais`; tabela `catalogos_fiscais_cargas`
- **Checklist de conclusão:**
  - [ ] PR aberta com a migration (timestamp maior que o último da `main`) e o SQL de rollback no corpo — sem mergear
  - [ ] Estado anterior registrado na PR (consultas de antes; backup do dado afetado, se houver)
  - [ ] Aprovação humana registrada na PR (quem/quando) antes de aplicar
  - [ ] `SELECT pg_get_functiondef(p.oid) FROM pg_proc p WHERE proname = 'recarregar_seeds_fiscais'` não contém "Seed fiscal registrado via vault/cron"
  - [ ] Depois da execução seguinte do cron: `SELECT max(updated_at) FROM catalogos_fiscais_cargas` é posterior à aplicação
  - [ ] Migration aplicada em produção e versão presente no ledger (`supabase_migrations.schema_migrations`)
  - [ ] CI da PR verde e PR mergeada na `main`
  - [ ] Inventário atualizado: FIS-31 → resolvido (E048)
- **Evidência a anexar no fechamento:** link da PR, registro da aprovação, consultas de antes e depois e a versão no ledger.
- **Rollback:** executar o SQL de rollback da PR (com a mesma aprovação) e reverter a PR.
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E049 — Catálogos da Receita: conferir se já existe endereço de produção e sair do ambiente piloto

- **Rastreio:** FIS-30 (auditoria 14/12)
- **Onda / ordem:** Onda 3 · sem dependência de etapa anterior · paralelizável com E047, E048, E050
- **Objetivo de negócio:** os catálogos fiscais passam a vir da fonte definitiva assim que ela existir.
- **Tipo:** verificação (somente leitura) · **Risco:** R0 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** `_shared/rfb-dados-abertos.ts:16-17` e `sync-catalogo-cclasstrib/index.ts:40-41` apontam para o host piloto da Receita; os 5 jobs `sync-*` rodam e carregam dado. Bloqueio externo: a Receita ainda não tinha publicado endereço de produção (auditoria). O repositório tem o workflow `rfb-upstream-watch.yml`.
- **Escopo — fazer:**
  1. Conferir a fonte oficial citada em `sync-catalogo-cclasstrib/index.ts:8-11` e registrar se há endereço de produção, com a data.
  2. Se houver: trocar o host nos dois arquivos em PR desta etapa (edge, com deploy aprovado) e conferir a carga seguinte.
  3. Se não houver: registrar a data da conferência e encerrar.
- **Escopo — NÃO fazer:** não trocar o host por suposição; não alterar a lógica dos jobs.
- **Arquivos/objetos esperados:** `supabase/functions/_shared/rfb-dados-abertos.ts`; `supabase/functions/sync-catalogo-cclasstrib/index.ts`
- **Checklist de conclusão:**
  - [ ] Conferência registrada: existe / não existe endereço de produção (fonte e data)
  - [ ] Se existe: `git grep -n "piloto-cbs" supabase/functions` → 0, PR mergeada, função publicada e a carga seguinte conclui (`SELECT max(carregado_em) FROM catalogo_aliquota_referencia`)
  - [ ] Se não existe: etapa marcada `⛔ bloqueada — aguardando a Receita` no CSV
  - [ ] Resultado registrado nesta etapa + decisão de fluxo (seguir para a etapa indicada ou fechar o item)
  - [ ] Inventário atualizado: FIS-30 → resolvido (E049)
  - [ ] Inventário atualizado: FIS-30 → resolvido (E049) ou → bloqueado por terceiro, com a data da conferência
- **Evidência a anexar no fechamento:** saídas do checklist e a decisão de fluxo.
- **Rollback:** não se aplica (somente leitura).
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E050 — Captação de notas de fornecedor volta a andar depois do cadastro do certificado A1

- **Rastreio:** NF-04, NF-09 (auditoria 14/12)
- **Onda / ordem:** Onda 3 · depois de E034 · paralelizável com E048, E049, E051
- **Objetivo de negócio:** as notas emitidas contra a empresa voltam a entrar sozinhas no contas a pagar.
- **Tipo:** verificação (somente leitura) · **Risco:** R0 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** D04 (Certificado digital A1 de cada empresa) — etapa bloqueada até a resposta
- **Contexto mínimo (da auditoria):** A estrutura está pronta (`empresas_certificados`, tela Certificados Digitais, edge `nfe-upload-certificado`). Em 25/12: `empresas_certificados` = 0; `sefaz_dfe_cursor` parado em 2026-07-29; 72 alertas `cursor_stalled` em três dias; o cron `sefaz-dfe-dispatcher-15min` roda sem certificado.
- **Escopo — fazer:**
  1. Depois que o dono cadastrar o certificado na tela (D04), conferir a tabela de certificados.
  2. Acompanhar dois ciclos do dispatcher e conferir o cursor e os alertas.
- **Escopo — NÃO fazer:** não receber o arquivo .pfx nem a senha; não alterar as funções de captação.
- **Arquivos/objetos esperados:** tabelas `empresas_certificados`, `sefaz_dfe_cursor` e `integrity_alerts` (leitura)
- **Checklist de conclusão:**
  - [ ] `SELECT count(*) FROM empresas_certificados` ≥ 1
  - [ ] `SELECT max(ultima_consulta) FROM sefaz_dfe_cursor` posterior ao cadastro do certificado
  - [ ] Nenhum alerta `cursor_stalled` novo nas 6 horas seguintes (`SELECT` em `integrity_alerts` — ⚠️ confirmar nomes de coluna)
  - [ ] Resultado registrado nesta etapa + decisão de fluxo (seguir para a etapa indicada ou fechar o item)
  - [ ] Inventário atualizado: NF-04 → resolvido (E050)
  - [ ] Inventário atualizado: NF-09 → resolvido (E050)
- **Evidência a anexar no fechamento:** saídas do checklist e a decisão de fluxo.
- **Rollback:** não se aplica (somente leitura).
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E051 — Lista de clientes e fornecedores do banco externo abre sem estourar o tempo

- **Rastreio:** INT-16 (auditoria 14/12)
- **Onda / ordem:** Onda 3 · depois de E001 · paralelizável com E049, E050, E052
- **Objetivo de negócio:** a lista de fornecedores do sistema externo abre sempre, e rápido.
- **Tipo:** edge-function · **Risco:** R2 · **Esforço:** M · **Aprovação humana:** só no deploy da função (`Production-Ops`)
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** A #987 trocou a contagem exata por estimada em `external-data/index.ts` (em 25/12, `count: 'planned'` na linha 312). Em 14/12, 4 de 8 chamadas de fornecedores ainda terminaram em `statement timeout` (~8,5 s). A telemetria não foi remedida em 25/12.
- **Escopo — fazer:**
  1. Medir a telemetria dos últimos 7 dias da consulta de fornecedores.
  2. Se ainda houver timeout: enxugar a consulta (colunas e filtro) e paginar na função.
  3. Medir de novo depois da publicação.
- **Escopo — NÃO fazer:** não criar índice no banco externo (é R3 e outro sistema); não alterar o contrato de resposta.
- **Arquivos/objetos esperados:** `supabase/functions/external-data/index.ts`
- **Checklist de conclusão:**
  - [ ] 🔄 Revalidado antes de começar: medir antes de alterar — se a telemetria de 7 dias não tiver timeout, fechar como resolvido por terceiros
  - [ ] Telemetria de antes e de depois anexada
  - [ ] Teste da função cobrindo a paginação
  - [ ] CI da PR verde (checks obrigatórios da `main`)
  - [ ] PR mergeada na `main` (squash)
  - [ ] Função implantada pelo `functions-deploy.yml` com aprovação em `Production-Ops` (id do run registrado)
  - [ ] Em produção: 20 aberturas seguidas da lista de fornecedores sem `statement timeout` (telemetria anexada)
  - [ ] Inventário atualizado: INT-16 → resolvido (E051)
- **Evidência a anexar no fechamento:** link da PR, id do run do `functions-deploy.yml`, saídas do checklist e a resposta real da função em produção.
- **Rollback:** reverter a PR e reimplantar a versão anterior da função pelo `functions-deploy.yml`.
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E052 — Função de sugestões de conciliação deixa de ser um stub vazio

- **Rastreio:** CX-06 (auditoria 14/12)
- **Onda / ordem:** Onda 3 · depois de E005 · paralelizável com E050, E051, E054
- **Objetivo de negócio:** a conciliação bancária passa a sugerir pareamentos de verdade.
- **Tipo:** banco-DDL · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim (registrada antes de aplicar/mergear)
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** Em produção `generate_reconciliation_suggestions` é `RETURN jsonb_build_array()` — um stub (reconferido em 25/12).
- **Escopo — fazer:**
  1. Migration com o corpo real: parear transações bancárias pendentes com títulos em aberto por valor e data, sempre dentro da mesma empresa.
  2. A regra de tolerância (valor e dias) não está na auditoria: usar a mesma da baixa automática já existente e registrar a regra na PR — ⚠️ confirmar na execução.
  3. Teste pgTAP: uma transação e um título de mesmo valor geram uma sugestão; título de outra empresa não gera.
- **Escopo — NÃO fazer:** não aceitar sugestão automaticamente; não alterar a edge aqui (E053).
- **Arquivos/objetos esperados:** `supabase/migrations/<novo>_generate_reconciliation_suggestions_real.sql`; função `public.generate_reconciliation_suggestions`; `supabase/tests/sql/` (teste novo)
- **Checklist de conclusão:**
  - [ ] PR aberta com a migration (timestamp maior que o último da `main`) e o SQL de rollback no corpo — sem mergear
  - [ ] Estado anterior registrado na PR (consultas de antes; backup do dado afetado, se houver)
  - [ ] Aprovação humana registrada na PR (quem/quando) antes de aplicar
  - [ ] `SELECT pg_get_functiondef(p.oid) FROM pg_proc p WHERE proname = 'generate_reconciliation_suggestions'` não contém "Basic stub"
  - [ ] Teste pgTAP novo passa (pareia na mesma empresa; não pareia entre empresas)
  - [ ] Migration aplicada em produção e versão presente no ledger (`supabase_migrations.schema_migrations`)
  - [ ] CI da PR verde e PR mergeada na `main`
  - [ ] Inventário atualizado: CX-06 → função real (E052); falta a edge (E053)
- **Evidência a anexar no fechamento:** link da PR, registro da aprovação, consultas de antes e depois e a versão no ledger.
- **Rollback:** executar o SQL de rollback da PR (com a mesma aprovação) e reverter a PR.
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E053 — Botão de sugestões de conciliação devolve o resultado real

- **Rastreio:** CX-06 (auditoria 14/12)
- **Onda / ordem:** Onda 3 · depois de E052 · paralelizável com E051, E054, E055
- **Objetivo de negócio:** o botão para de dizer que funcionou quando nada foi sugerido.
- **Tipo:** edge-function · **Risco:** R2 · **Esforço:** P · **Aprovação humana:** só no deploy da função (`Production-Ops`)
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** `asaas-proxy/index.ts:1446-1453` chama a RPC, descarta o retorno e responde `{ ok: true }`; a ação é disparada por `useAsaas.ts:319`.
- **Escopo — fazer:**
  1. A ação devolve a lista vinda da RPC e propaga o erro quando a RPC falha.
  2. A tela mostra a quantidade real, inclusive "nenhuma sugestão".
  3. Teste da ação: resposta traz a lista; erro vira erro.
- **Escopo — NÃO fazer:** não alterar as outras ações do `asaas-proxy`; não mexer em `aceitar_sugestao_conciliacao` (E129).
- **Arquivos/objetos esperados:** `supabase/functions/asaas-proxy/index.ts`; `src/hooks/useAsaas.ts`
- **Checklist de conclusão:**
  - [ ] Teste novo passa (lista real; erro propagado)
  - [ ] CI da PR verde (checks obrigatórios da `main`)
  - [ ] PR mergeada na `main` (squash)
  - [ ] Função implantada pelo `functions-deploy.yml` com aprovação em `Production-Ops` (id do run registrado)
  - [ ] Em produção: acionar "gerar sugestões" mostra a quantidade real, e não um sucesso genérico (captura de tela)
  - [ ] Inventário atualizado: CX-06 → resolvido (E053)
- **Evidência a anexar no fechamento:** link da PR, id do run do `functions-deploy.yml`, saídas do checklist e a resposta real da função em produção.
- **Rollback:** reverter a PR e reimplantar a versão anterior da função pelo `functions-deploy.yml`.
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E054 — Aviso automático quando a `main` fica vermelha e auditoria pós-merge religada

- **Rastreio:** OBS-12 (auditoria 14/12)
- **Onda / ordem:** Onda 3 · depois de E001 · paralelizável com E052, E053, E055
- **Objetivo de negócio:** um merge que quebra a `main` não passa despercebido.
- **Tipo:** CI/workflow · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim (registrada antes de aplicar/mergear)
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** `ci.yml` não tem nenhuma notificação (`grep` de slack/notify/issues = 0); os `if: failure()` só publicam artefatos. O job de auditoria pós-merge depende de `vars.ENABLE_PRODUCTION_SIMULATION_AUDIT` (`ci.yml:1214` em 25/12), valor não legível pelo planejador.
- **Escopo — fazer:**
  1. Abrir issue automática quando um check obrigatório reprova na `main`, reaproveitando o padrão de issue que já existe no repositório.
  2. Com aprovação do dono, ligar a variável `ENABLE_PRODUCTION_SIMULATION_AUDIT`.
- **Escopo — NÃO fazer:** não adicionar canal externo aqui (E055); não mexer nos checks obrigatórios.
- **Arquivos/objetos esperados:** `.github/workflows/ci.yml`; variável de repositório `ENABLE_PRODUCTION_SIMULATION_AUDIT`
- **Checklist de conclusão:**
  - [ ] 🔄 Revalidado antes de começar: a PR #1333 (issue automática quando check reprova na `main`) estava aberta em 25/12 — se foi mergeada, conferir este checklist; se segue aberta, aplicar a regra global 2
  - [ ] PR aberta com a mudança — sem mergear
  - [ ] Aprovação humana registrada na PR (quem/quando) antes do merge
  - [ ] Falha forçada em branch de ensaio abre a issue (link registrado)
  - [ ] O job de auditoria pós-merge roda no merge seguinte (id do run)
  - [ ] CI da PR verde e PR mergeada na `main`
  - [ ] Primeiro run do workflow alterado na `main` verde (id do run registrado)
  - [ ] Inventário atualizado: OBS-12 → alarme de `main` vermelha (E054); falta o monitor externo (E055)
- **Evidência a anexar no fechamento:** link da PR, registro da aprovação e id do run verde na `main`.
- **Rollback:** reverter a PR do workflow.
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E055 — Monitor externo avisa quando o sistema sai do ar

- **Rastreio:** OBS-12 (auditoria 14/12)
- **Onda / ordem:** Onda 3 · depois de E046 · paralelizável com E053, E054, E056
- **Objetivo de negócio:** se a produção cair, o aviso vem de fora, mesmo que o próprio sistema esteja mudo.
- **Tipo:** segredo/configuração · **Risco:** R3 · **Esforço:** P · **Aprovação humana:** sim (registrada antes de aplicar/mergear)
- **Decisão pendente:** D02 (Para onde vão os alertas quando uma rotina quebra ou o sistema sai do ar) — etapa bloqueada até a resposta
- **Contexto mínimo (da auditoria):** OBS-12: não há monitor de disponibilidade externo. Pode ter custo (decisão D02).
- **Escopo — fazer:**
  1. Configurar o monitor escolhido em D02 para a URL de produção e para o health público.
  2. Disparar o alerta de teste do serviço.
- **Escopo — NÃO fazer:** não contratar plano pago sem a resposta de D02; não expor URL interna.
- **Arquivos/objetos esperados:** serviço de monitoramento externo escolhido em D02; canal de alerta da E046
- **Checklist de conclusão:**
  - [ ] Aprovação humana registrada (quem/quando) antes de alterar a configuração
  - [ ] Estado anterior registrado (só nomes e estados, nunca valor de segredo)
  - [ ] Monitor ativo para as duas URLs (nome do serviço e intervalo registrados)
  - [ ] Alerta de teste recebido no canal de D02 (captura de tela)
  - [ ] Inventário atualizado: OBS-12 → resolvido (E055)
- **Evidência a anexar no fechamento:** registro da aprovação, estado antes e depois (sem valor de segredo) e a prova do comportamento.
- **Rollback:** voltar a configuração ao estado anterior registrado.
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E056 — CI confere o deploy da Vercel depois do merge e testa o Preview da PR

- **Rastreio:** CI-06 (auditoria 14/12)
- **Onda / ordem:** Onda 3 · depois de E003 · paralelizável com E052, E053, E055
- **Objetivo de negócio:** um deploy quebrado ou bloqueado na Vercel passa a acusar no CI.
- **Tipo:** CI/workflow · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim (registrada antes de aplicar/mergear)
- **Decisão pendente:** D01 (Credenciais de produção que só você tem (Asaas, Bling, e-mail, consulta de CNPJ, IA, monitoramento, Vercel)) — etapa bloqueada até a resposta
- **Contexto mínimo (da auditoria):** Nenhum workflow verifica o deploy da Vercel nem testa o Preview: "vercel" só aparece em comentários do `ci.yml` e em `ignoreCommand`. Não existe o secret `VERCEL_TOKEN` (reconferido em 25/12).
- **Escopo — fazer:**
  1. Job pós-merge que consulta o deploy de produção do commit e falha se ele não ficar pronto.
  2. Job de PR que roda o teste de fumaça contra a URL de Preview.
- **Escopo — NÃO fazer:** não mudar o projeto nem as configurações da Vercel; não registrar o token em arquivo.
- **Arquivos/objetos esperados:** `.github/workflows/ci.yml`; secret `VERCEL_TOKEN` (só o nome)
- **Checklist de conclusão:**
  - [ ] PR aberta com a mudança — sem mergear
  - [ ] Aprovação humana registrada na PR (quem/quando) antes do merge
  - [ ] Run pós-merge mostra no log o id e o estado do deploy conferido
  - [ ] PR de ensaio roda o teste de fumaça contra o Preview (id do run)
  - [ ] CI da PR verde e PR mergeada na `main`
  - [ ] Primeiro run do workflow alterado na `main` verde (id do run registrado)
  - [ ] Inventário atualizado: CI-06 → CI confere o deploy (E056); a correção da documentação segue em E194
- **Evidência a anexar no fechamento:** link da PR, registro da aprovação e id do run verde na `main`.
- **Rollback:** reverter a PR do workflow.
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E057 — Verificação da Onda 3 em produção

- **Rastreio:** IDs verificados na onda: OBS-01, CP-14, CI-10, BD-08, INT-03, INT-08, CI-16, IA-01, COB-01, COB-06, CP-03, OBS-03, OBS-11, OBS-04, OBS-07, FIS-31, FIS-30, NF-04, NF-09, INT-16, CX-06, OBS-12, CI-06 (auditoria 14/12)
- **Onda / ordem:** Onda 3 · depois de E034–E056 · sequencial
- **Objetivo de negócio:** confirmar que as rotinas, integrações e deploys tratados estão rodando antes de liberar a onda seguinte.
- **Tipo:** verificação (somente leitura) · **Risco:** R0 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** Fecha a Onda 3 (E034–E056).
- **Escopo — fazer:**
  1. Repetir em produção o item de comportamento do checklist de cada etapa concluída da onda.
  2. Refazer as medições da E004 (funções) e da E005 (ledger).
  3. Registrar o resultado, etapa a etapa, e o motivo de cada bloqueada (D01, D02, D03, D04).
- **Escopo — NÃO fazer:** não corrigir nada aqui: falha reabre a etapa de origem.
- **Arquivos/objetos esperados:** `docs/plano-execucao-2026-12-25/plano_200_etapas.csv`
- **Checklist de conclusão:**
  - [ ] Medições da E004 e da E005 refeitas: listas vazias, ou cada item restante tem etapa bloqueada com motivo
  - [ ] `SELECT jobname FROM cron.job` contém as rotinas aprovadas em D03 e cada uma tem execução com sucesso nas últimas 24 h
  - [ ] Toda etapa E034–E056 está `✅ concluída` ou `⛔ bloqueada — motivo` no CSV
  - [ ] Resultado registrado nesta etapa + decisão de fluxo (seguir para a etapa indicada ou fechar o item)
  - [ ] Inventário atualizado: situação de cada ID da onda conferida na matriz
- **Evidência a anexar no fechamento:** saídas do checklist e a decisão de fluxo.
- **Rollback:** não se aplica (somente leitura).
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

---

## Onda 4 — O que foi construído e ficou solto é ligado ou sai do código (E058–E065)

### E058 — Remover os 11 arquivos órfãos que já foram substituídos

- **Rastreio:** ORF-B01, ORF-B02, ORF-B03, ORF-B04, ORF-B05, ORF-B06, ORF-B07, ORF-B08, ORF-B09, ORF-B10, ORF-C01 (órfãos 17/12)
- **Onda / ordem:** Onda 4 · depois de E001 · paralelizável com E059, E060, E061
- **Objetivo de negócio:** o código deixa de carregar arquivos mortos que confundem quem mantém o sistema.
- **Tipo:** código-front · **Risco:** R0 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** A varredura de 17/12 lista 10 arquivos substituídos (categoria B) e 1 morto (C, "não ligar"); todos existem em 25/12. As PRs de remoção anteriores (#990, #1021, #1026) fecharam sem merge. O gate de órfãos (#1252) usa `src/lib/arquitetura/orfaos-conhecidos.json`.
- **Escopo — fazer:**
  1. Apagar os 11 arquivos listados na matriz (ORF-B01 a ORF-B10 e ORF-C01) e os testes que só cobrem esses arquivos.
  2. Regenerar a lista do gate com `bun run scripts/gerar-orfaos-conhecidos.ts`.
  3. Rodar `bun run type-check` e `bun run test:run`.
- **Escopo — NÃO fazer:** não apagar os 34 arquivos da categoria D (intencionais); não tocar nos órfãos bloqueados (ORF-A01, ORF-A02); não apagar os arquivos de `compras/` que entraram na lista depois da auditoria.
- **Arquivos/objetos esperados:** `src/components/auth/PermissionGate.hoc.tsx`; `src/components/contabilidade/sped-ecd-atoms.tsx`; `src/components/contabilidade/sped-ecd-types.ts`; `src/components/layout/page-transition.constants.ts`; `src/components/reforma-tributaria/KPIComparativo.tsx`; `src/components/reforma-tributaria/ObrigacoesAcessorias.helpers.ts`; `src/components/reforma-tributaria/ObrigacoesAcessorias.types.ts`; `src/components/tributario/calculadora/schemas.ts`; `src/hooks/usePrefetchRoutes.tsx`; `src/pages/tributario/oportunidades-elisao/CatalogoTab.tsx`; `src/hooks/useGlobalFilterSync.ts`; `src/lib/arquitetura/orfaos-conhecidos.json`
- **Checklist de conclusão:**
  - [ ] 🔄 Revalidado antes de começar: confirmar com `git grep` que nenhum dos 11 ganhou importador depois de 17/12; o que tiver ganhado sai da etapa
  - [ ] `git ls-files` dos 11 caminhos → vazio
  - [ ] `src/lib/arquitetura/orfaos-conhecidos.json` não lista nenhum dos 11
  - [ ] `bun run type-check` e `bun run test:run` verdes (saída anexada)
  - [ ] CI da PR verde (checks obrigatórios da `main`)
  - [ ] PR mergeada na `main` (squash)
  - [ ] Deploy de produção na Vercel confirmado (id do deploy registrado)
  - [ ] Em produção: deploy pronto e gate E2E crítico do commit de merge verde
  - [ ] Inventário atualizado: ORF-B01 → resolvido (E058)
  - [ ] Inventário atualizado: ORF-B02 → resolvido (E058)
  - [ ] Inventário atualizado: ORF-B03 → resolvido (E058)
  - [ ] Inventário atualizado: ORF-B04 → resolvido (E058)
  - [ ] Inventário atualizado: ORF-B05 → resolvido (E058)
  - [ ] Inventário atualizado: ORF-B06 → resolvido (E058)
  - [ ] Inventário atualizado: ORF-B07 → resolvido (E058)
  - [ ] Inventário atualizado: ORF-B08 → resolvido (E058)
  - [ ] Inventário atualizado: ORF-B09 → resolvido (E058)
  - [ ] Inventário atualizado: ORF-B10 → resolvido (E058)
  - [ ] Inventário atualizado: ORF-C01 → resolvido (E058)
- **Evidência a anexar no fechamento:** link da PR, id do deploy da Vercel, saídas do checklist e a prova em produção.
- **Rollback:** reverter a PR (a Vercel publica a reversão).
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E059 — Remover a checagem de aprovação duplicada que ninguém usa

- **Rastreio:** CP-13 (auditoria 14/12)
- **Onda / ordem:** Onda 4 · depois de E001 · paralelizável com E058, E060, E061
- **Objetivo de negócio:** sobra uma regra só para "precisa de aprovação", a que as telas usam.
- **Tipo:** código-front · **Risco:** R0 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** CP-13: a edição de nível do fluxo de aprovação foi ligada pela #1064 (`useUpdateFluxoNivel` em `ConfiguracaoAprovacaoCard.tsx`). Resta `useVerificarAprovacaoNecessaria` (`useAprovacoes.ts:552`), sem nenhum uso: a checagem por valor foi refeita inline em `useContasPagarLogic.ts:187-190`.
- **Escopo — fazer:**
  1. Remover `useVerificarAprovacaoNecessaria` de `useAprovacoes.ts` e o teste que só o cobre, se houver.
- **Escopo — NÃO fazer:** não alterar a checagem inline nem o fluxo de aprovação.
- **Arquivos/objetos esperados:** `src/hooks/useAprovacoes.ts`
- **Checklist de conclusão:**
  - [ ] 🔄 Revalidado antes de começar: a #1064 mudou o arquivo depois da auditoria — confirmar que o hook continua sem uso
  - [ ] `git grep -n "useVerificarAprovacaoNecessaria" src` → 0
  - [ ] `bun run type-check` verde
  - [ ] CI da PR verde (checks obrigatórios da `main`)
  - [ ] PR mergeada na `main` (squash)
  - [ ] Deploy de produção na Vercel confirmado (id do deploy registrado)
  - [ ] Em produção: deploy pronto e a tela de aprovações abre sem erro (captura de tela)
  - [ ] Inventário atualizado: CP-13 → resolvido (E059)
- **Evidência a anexar no fechamento:** link da PR, id do deploy da Vercel, saídas do checklist e a prova em produção.
- **Rollback:** reverter a PR (a Vercel publica a reversão).
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E060 — Confirmação de envio na régua de cobrança e remoção do hook de etapa duplicado

- **Rastreio:** COB-07 (auditoria 14/12)
- **Onda / ordem:** Onda 4 · depois de E001 · paralelizável com E058, E059, E061
- **Objetivo de negócio:** a equipe passa a registrar o que foi de fato enviado ao cliente.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** COB-07: o painel de status e de vencidas foi feito (#1065: `ReguaStatusPanel.tsx`). Restam, em 25/12: `useConfirmarEnvio` (`useReguaCobranca.ts`) sem nenhuma tela e `useUpdateEtapaCobranca` (`useCobrancas.ts`), duplicado de `useAtualizarEtapaRegua` (`useReguaEtapas.ts:73`), que é o que as telas usam.
- **Escopo — fazer:**
  1. Ligar `useConfirmarEnvio` a uma ação "confirmar envio" na lista de disparos.
  2. Remover `useUpdateEtapaCobranca`.
  3. Teste: confirmar envio chama a gravação.
- **Escopo — NÃO fazer:** não alterar o executor da régua; não mexer no editor de etapas.
- **Arquivos/objetos esperados:** `src/hooks/useReguaCobranca.ts`; `src/hooks/useCobrancas.ts`; `src/components/cobranca/FilaCobrancasPanel.tsx`
- **Checklist de conclusão:**
  - [ ] 🔄 Revalidado antes de começar: as #1060 e #1065 mudaram a tela depois da auditoria — partir do estado atual
  - [ ] `git grep -n "useConfirmarEnvio" src` → ao menos um uso fora do arquivo do hook
  - [ ] `git grep -n "useUpdateEtapaCobranca" src` → 0
  - [ ] Teste novo passa
  - [ ] CI da PR verde (checks obrigatórios da `main`)
  - [ ] PR mergeada na `main` (squash)
  - [ ] Deploy de produção na Vercel confirmado (id do deploy registrado)
  - [ ] Em produção: confirmar um envio na tela grava o status (captura de tela + `SELECT` da linha)
  - [ ] Inventário atualizado: COB-07 → resolvido (E060)
- **Evidência a anexar no fechamento:** link da PR, id do deploy da Vercel, saídas do checklist e a prova em produção.
- **Rollback:** reverter a PR (a Vercel publica a reversão).
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E061 — Selo de situação cadastral no cadastro de cliente e de fornecedor: confirmar em produção

- **Rastreio:** FIS-35 (auditoria 14/12)
- **Onda / ordem:** Onda 4 · depois de E001 · paralelizável com E059, E060, E062
- **Objetivo de negócio:** o financeiro vê no cadastro se o cliente ou fornecedor está inapto ou baixado antes de faturar ou pagar.
- **Tipo:** verificação (somente leitura) · **Risco:** R0 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** FIS-35: as #1163 e #1340 puseram `SituacaoCadastralBadge` em `ClienteFormFields.tsx` e `FornecedorDadosBasicos.tsx`. Em 25/12 havia três PRs abertas sobre o mesmo ponto: #1356 (corrige a leitura só do cache, descrita como "quebrada em produção"), #1364 (teste) e #1369 (selo).
- **Escopo — fazer:**
  1. Registrar o estado das PRs #1356, #1364 e #1369.
  2. Com elas resolvidas, abrir em produção um cliente e um fornecedor com CNPJ já consultado e conferir o selo.
- **Escopo — NÃO fazer:** não trabalhar por cima das PRs abertas (regra global 2); não gastar cota de consulta de CNPJ em teste.
- **Arquivos/objetos esperados:** `src/components/shared/SituacaoCadastralBadge.tsx`; formulários de cliente e de fornecedor (leitura)
- **Checklist de conclusão:**
  - [ ] Estado das três PRs registrado (mergeada / fechada / aberta)
  - [ ] Em produção: o selo aparece nos dois cadastros, sem erro no console (capturas de tela)
  - [ ] Fluxo: PR ainda aberta → etapa `⛔ bloqueada — PR de outro agente`; tudo certo → FIS-35 fecha
  - [ ] Resultado registrado nesta etapa + decisão de fluxo (seguir para a etapa indicada ou fechar o item)
  - [ ] Inventário atualizado: FIS-35 → resolvido (E061)
- **Evidência a anexar no fechamento:** saídas do checklist e a decisão de fluxo.
- **Rollback:** não se aplica (somente leitura).
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E062 — Rascunho automático também na edição de títulos e nos demais formulários

- **Rastreio:** UX-03 (auditoria 14/12)
- **Onda / ordem:** Onda 4 · sem dependência de etapa anterior · paralelizável com E060, E061, E063
- **Objetivo de negócio:** quem está preenchendo não perde o que digitou quando a sessão expira.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** Em sessão expirada (401) o código faz `signOut` e troca a página (`edge-function-error.ts:221-232`). Já existe o rascunho automático `useRascunhoFormulario` (debounce de 800 ms), mas só na criação de contas a pagar e a receber. A auditoria aponta o que falta: a edição e os outros formulários (boleto, cliente etc.).
- **Escopo — fazer:**
  1. Usar `useRascunhoFormulario` na edição de contas a pagar e a receber.
  2. Usar o mesmo hook nos formulários de boleto, cliente e fornecedor.
  3. Teste por formulário: remontar o formulário recupera o que foi digitado.
- **Escopo — NÃO fazer:** não alterar o tratamento do 401; não guardar no rascunho campo sensível (senha, token).
- **Arquivos/objetos esperados:** `src/hooks/useRascunhoFormulario.ts`; formulários de edição de contas a pagar/receber, boleto, cliente e fornecedor ⚠️ confirmar caminhos
- **Checklist de conclusão:**
  - [ ] `git grep -l "useRascunhoFormulario" src` lista os formulários da etapa
  - [ ] Testes novos passam (rascunho recuperado)
  - [ ] CI da PR verde (checks obrigatórios da `main`)
  - [ ] PR mergeada na `main` (squash)
  - [ ] Deploy de produção na Vercel confirmado (id do deploy registrado)
  - [ ] Em produção: digitar na edição de um título, recarregar a página e o digitado volta (captura de tela)
  - [ ] Inventário atualizado: UX-03 → resolvido (E062)
- **Evidência a anexar no fechamento:** link da PR, id do deploy da Vercel, saídas do checklist e a prova em produção.
- **Rollback:** reverter a PR (a Vercel publica a reversão).
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E063 — Login por passkey usa a verificação do servidor

- **Rastreio:** SEG-39 (auditoria 14/12)
- **Onda / ordem:** Onda 4 · depois de E004, E034 · paralelizável com E061, E062, E064
- **Objetivo de negócio:** entrar sem senha passa a funcionar para quem cadastrou a passkey.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** Item SEG-39: o servidor novo já existe (#854: edges `webauthn-registro` e `webauthn-autenticacao`, tabelas `user_passkeys` e `webauthn_challenges`). O login ainda passa pelo hook antigo (`Auth.hooks.ts:9,65` → `useWebAuthn.ts`); o detalhe está no item da auditoria e não é repetido aqui (repositório público). A publicação das duas edges não foi confirmada (E004).
- **Escopo — fazer:**
  1. O login passa a usar o fluxo do servidor (`usePasskeys`).
  2. Remover o hook antigo e a flag.
  3. Regenerar `src/integrations/supabase/types.ts` para incluir a RPC que falta.
- **Escopo — NÃO fazer:** não alterar as edges nem as tabelas; não tornar a passkey obrigatória.
- **Arquivos/objetos esperados:** `src/pages/Auth.hooks.ts`; `src/hooks/useWebAuthn.ts`; `src/hooks/usePasskeys.ts`; `src/integrations/supabase/types.ts`
- **Checklist de conclusão:**
  - [ ] `git grep -n "WEBAUTHN_SERVER_VERIFICATION_DISPONIVEL" src` → 0
  - [ ] Teste do fluxo de login por passkey passa
  - [ ] CI da PR verde (checks obrigatórios da `main`)
  - [ ] PR mergeada na `main` (squash)
  - [ ] Deploy de produção na Vercel confirmado (id do deploy registrado)
  - [ ] Em produção: uma conta de teste cadastra a passkey e entra sem senha (captura de tela + linha em `user_passkeys`)
  - [ ] Inventário atualizado: SEG-39 → resolvido (E063)
- **Evidência a anexar no fechamento:** link da PR, id do deploy da Vercel, saídas do checklist e a prova em produção.
- **Rollback:** reverter a PR (a Vercel publica a reversão).
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E064 — Baseline do repositório deixa de recriar a view de teste `mcp_probe`

- **Rastreio:** SEG-40 (auditoria 14/12)
- **Onda / ordem:** Onda 4 · depois de E005 · paralelizável com E061, E062, E063
- **Objetivo de negócio:** um banco recriado a partir do repositório não volta com um objeto de teste fora do padrão.
- **Tipo:** banco-DDL · **Risco:** R3 · **Esforço:** P · **Aprovação humana:** sim (registrada antes de aplicar/mergear)
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** Item SEG-40 (severidade baixa): produção não tem a view; `20260825100000_reconciliar_schema_completo.sql:10929-10934` ainda a cria, e nenhuma migration posterior a remove.
- **Escopo — fazer:**
  1. Migration `DROP VIEW IF EXISTS public.mcp_probe` (sem efeito em produção).
- **Escopo — NÃO fazer:** não editar a migration antiga; não tocar em outras views.
- **Arquivos/objetos esperados:** `supabase/migrations/<novo>_drop_mcp_probe.sql`
- **Checklist de conclusão:**
  - [ ] PR aberta com a migration (timestamp maior que o último da `main`) e o SQL de rollback no corpo — sem mergear
  - [ ] Estado anterior registrado na PR (consultas de antes; backup do dado afetado, se houver)
  - [ ] Aprovação humana registrada na PR (quem/quando) antes de aplicar
  - [ ] `SELECT count(*) FROM pg_views WHERE schemaname = 'public' AND viewname = 'mcp_probe'` → 0
  - [ ] O job de replay do zero no CI termina sem a view — ⚠️ confirmar na execução o nome do job
  - [ ] Migration aplicada em produção e versão presente no ledger (`supabase_migrations.schema_migrations`)
  - [ ] CI da PR verde e PR mergeada na `main`
  - [ ] Inventário atualizado: SEG-40 → resolvido (E064)
- **Evidência a anexar no fechamento:** link da PR, registro da aprovação, consultas de antes e depois e a versão no ledger.
- **Rollback:** executar o SQL de rollback da PR (com a mesma aprovação) e reverter a PR.
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E065 — Verificação da Onda 4 em produção

- **Rastreio:** IDs verificados na onda: CP-13, COB-07, FIS-35, UX-03, SEG-39, SEG-40 (auditoria 14/12) · ORF-B01, ORF-B02, ORF-B03, ORF-B04, ORF-B05, ORF-B06, ORF-B07, ORF-B08, ORF-B09, ORF-B10, ORF-C01 (órfãos 17/12)
- **Onda / ordem:** Onda 4 · depois de E058–E064 · sequencial
- **Objetivo de negócio:** confirmar que o que foi ligado funciona e que o que foi removido não fazia falta.
- **Tipo:** verificação (somente leitura) · **Risco:** R0 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** Fecha a Onda 4 (E058–E064).
- **Escopo — fazer:**
  1. Repetir em produção o item de comportamento do checklist de cada etapa concluída da onda.
  2. Rodar o gate de órfãos na `main` e conferir a lista.
  3. Registrar o resultado, etapa a etapa.
- **Escopo — NÃO fazer:** não corrigir nada aqui: falha reabre a etapa de origem.
- **Arquivos/objetos esperados:** `docs/plano-execucao-2026-12-25/plano_200_etapas.csv`
- **Checklist de conclusão:**
  - [ ] Gate de órfãos verde na `main` e a lista não contém nenhum dos 11 arquivos da E058 (saída anexada)
  - [ ] Telas de aprovações, régua de cobrança e login conferidas em produção (capturas anexadas)
  - [ ] Toda etapa E058–E064 está `✅ concluída` ou `⛔ bloqueada — motivo` no CSV
  - [ ] Resultado registrado nesta etapa + decisão de fluxo (seguir para a etapa indicada ou fechar o item)
  - [ ] Inventário atualizado: situação de cada ID da onda conferida na matriz
- **Evidência a anexar no fechamento:** saídas do checklist e a decisão de fluxo.
- **Rollback:** não se aplica (somente leitura).
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

---

## Onda 5 — O banco do repositório volta a ser o de produção e o CI passa a barrar o que hoje escapa (E066–E094)

### E066 — Medir a diferença de objetos, colunas e regras entre o repositório e a produção

- **Rastreio:** BD-05, BD-06, BD-12 (auditoria 14/12)
- **Onda / ordem:** Onda 5 · depois de E005 · paralelizável com E070, E071, E072
- **Objetivo de negócio:** saber o tamanho real da diferença entre o banco que o código descreve e o que está no ar.
- **Tipo:** verificação (somente leitura) · **Risco:** R0 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** BD-05: `schema-drift.yml` só compara tipos TypeScript e versões do ledger (jobs nas linhas 26 e 177), não objetos. BD-06: a diferença total de colunas e tipos não foi remedida — precisa de um banco recriado pelo repositório. BD-12: a extensão das constraints divergentes também não. Produção em 25/12: 318 tabelas e 650 policies em `public`.
- **Escopo — fazer:**
  1. Recriar o banco a partir de `supabase/migrations/` em ambiente descartável (local ou CI).
  2. Comparar com produção, só por leitura de catálogo: tabelas, colunas e tipos, constraints, índices, policies, views e funções (assinatura e hash do corpo).
  3. Gravar o relatório por categoria, com contagem e lista.
- **Escopo — NÃO fazer:** não alterar produção; não corrigir nenhuma diferença nesta etapa.
- **Arquivos/objetos esperados:** `supabase/migrations/` (leitura); `docs/plano-execucao-2026-12-25/evidencias/drift-objetos.md` (novo)
- **Checklist de conclusão:**
  - [ ] Relatório com contagem por categoria anexado
  - [ ] Lista de colunas/tipos divergentes (BD-06) e de constraints divergentes (BD-12) no relatório
  - [ ] Fluxo: colunas divergentes > 0 → E069; = 0 → BD-06 fecha aqui
  - [ ] Resultado registrado nesta etapa + decisão de fluxo (seguir para a etapa indicada ou fechar o item)
  - [ ] Inventário atualizado: BD-06 → medido (E066); fecha aqui se a lista de colunas vier vazia
- **Evidência a anexar no fechamento:** saídas do checklist e a decisão de fluxo.
- **Rollback:** não se aplica (somente leitura).
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E067 — Alarme no CI quando um objeto do banco difere entre o repositório e a produção

- **Rastreio:** BD-05 (auditoria 14/12)
- **Onda / ordem:** Onda 5 · depois de E066 · paralelizável com E068, E069, E070
- **Objetivo de negócio:** uma mudança feita direto no banco, fora do git, passa a ser detectada.
- **Tipo:** CI/workflow · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim (registrada antes de aplicar/mergear)
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** `schema-drift.yml` (semanal ou manual) não compara objetos. O método da E066 dá a comparação.
- **Escopo — fazer:**
  1. Levar a comparação de objetos da E066 para o `schema-drift.yml`, com saída por categoria.
  2. Falhar quando a contagem de divergências subir em relação ao baseline commitado.
- **Escopo — NÃO fazer:** não dar ao workflow permissão de escrita no banco; não mexer em outros workflows.
- **Arquivos/objetos esperados:** `.github/workflows/schema-drift.yml`; `scripts/integrity/` (script novo de comparação)
- **Checklist de conclusão:**
  - [ ] PR aberta com a mudança — sem mergear
  - [ ] Aprovação humana registrada na PR (quem/quando) antes do merge
  - [ ] Run manual do workflow mostra a contagem por categoria (id registrado)
  - [ ] Teste com um objeto fictício divergente faz o script falhar (saída anexada)
  - [ ] CI da PR verde e PR mergeada na `main`
  - [ ] Primeiro run do workflow alterado na `main` verde (id do run registrado)
- **Evidência a anexar no fechamento:** link da PR, registro da aprovação e id do run verde na `main`.
- **Rollback:** reverter a PR do workflow.
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E068 — Executar a decisão de baseline do banco

- **Rastreio:** BD-05 (auditoria 14/12)
- **Onda / ordem:** Onda 5 · depois de E036, E066 · paralelizável com E067, E070, E072
- **Objetivo de negócio:** criar um ambiente novo pelo código passa a gerar um banco igual ao de produção.
- **Tipo:** banco-DDL · **Risco:** R3 · **Esforço:** G · **Aprovação humana:** sim (registrada antes de aplicar/mergear)
- **Decisão pendente:** D28 (Como reconciliar o banco do repositório com o de produção) — etapa bloqueada até a resposta
- **Contexto mínimo (da auditoria):** BD-05: tabelas, policies, views, funções, FKs e índices divergem entre repositório e produção, e parte foi feita fora do git. A reconciliação exige a decisão D28 (baseline novo ou correção objeto a objeto).
- **Escopo — fazer:**
  1. Opção A (recomendada em D28): gerar o baseline a partir do schema de produção, arquivar as migrations antigas fora de `supabase/migrations/` e registrar a versão do baseline no ledger, com backup do ledger.
  2. Recriar o banco pelo baseline e repetir a comparação da E066.
- **Escopo — NÃO fazer:** não alterar dado nem estrutura de produção além do registro no ledger; não apagar as migrations antigas (arquivar).
- **Arquivos/objetos esperados:** `supabase/migrations/` (baseline novo); pasta de arquivo das migrations antigas ⚠️ definir na PR; tabela `supabase_migrations.schema_migrations`
- **Checklist de conclusão:**
  - [ ] PR aberta com a migration (timestamp maior que o último da `main`) e o SQL de rollback no corpo — sem mergear
  - [ ] Estado anterior registrado na PR (consultas de antes; backup do dado afetado, se houver)
  - [ ] Aprovação humana registrada na PR (quem/quando) antes de aplicar
  - [ ] Backup do ledger anterior anexado à PR
  - [ ] Comparação da E066 refeita → 0 divergência de objeto
  - [ ] Job de replay do zero no CI verde
  - [ ] Migration aplicada em produção e versão presente no ledger (`supabase_migrations.schema_migrations`)
  - [ ] CI da PR verde e PR mergeada na `main`
  - [ ] Inventário atualizado: BD-05 → resolvido (E068)
- **Evidência a anexar no fechamento:** link da PR, registro da aprovação, consultas de antes e depois e a versão no ledger.
- **Rollback:** restaurar o ledger a partir do backup e reverter a PR (as migrations antigas voltam da pasta de arquivo).
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E069 — Alinhar as colunas e os tipos que divergem entre o repositório e a produção

- **Rastreio:** BD-06 (auditoria 14/12)
- **Onda / ordem:** Onda 5 · depois de E066 · paralelizável com E067, E070, E072
- **Objetivo de negócio:** o código e o banco passam a concordar sobre cada coluna, inclusive as numéricas e fiscais.
- **Tipo:** banco-DDL · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim (registrada antes de aplicar/mergear)
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** BD-06 não pôde ser verificado na auditoria. A E066 entrega a lista. Se a D28 for respondida com baseline novo (opção A), a E068 absorve esta etapa.
- **Escopo — fazer:**
  1. Para cada coluna da lista da E066, decidir na PR qual lado está certo (a produção é a referência, salvo tipo numérico inadequado) e escrever a migration de alinhamento.
  2. Regenerar `src/integrations/supabase/types.ts`.
- **Escopo — NÃO fazer:** não alterar coluna fora da lista; não converter tipo com perda de dado sem backup.
- **Arquivos/objetos esperados:** `supabase/migrations/<novo>_alinha_colunas.sql`; `src/integrations/supabase/types.ts`
- **Checklist de conclusão:**
  - [ ] PR aberta com a migration (timestamp maior que o último da `main`) e o SQL de rollback no corpo — sem mergear
  - [ ] Estado anterior registrado na PR (consultas de antes; backup do dado afetado, se houver)
  - [ ] Aprovação humana registrada na PR (quem/quando) antes de aplicar
  - [ ] Comparação da E066 refeita → lista de colunas/tipos vazia
  - [ ] `bun run type-check` verde depois de regenerar os tipos
  - [ ] Migration aplicada em produção e versão presente no ledger (`supabase_migrations.schema_migrations`)
  - [ ] CI da PR verde e PR mergeada na `main`
  - [ ] Inventário atualizado: BD-06 → resolvido (E069)
- **Evidência a anexar no fechamento:** link da PR, registro da aprovação, consultas de antes e depois e a versão no ledger.
- **Rollback:** executar o SQL de rollback da PR (com a mesma aprovação) e reverter a PR.
- **Se travar:** Se a D28 for (A), fechar esta etapa como absorvida pela E068 e registrar. marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E070 — Histórico de cobrança de boletos: levantar as linhas órfãs e propor o destino de cada uma

- **Rastreio:** BD-12, BD-15 (auditoria 14/12)
- **Onda / ordem:** Onda 5 · sem dependência de etapa anterior · paralelizável com E068, E069, E072
- **Objetivo de negócio:** saber o que fazer com registros de histórico que apontam para boletos que não existem.
- **Tipo:** verificação (somente leitura) · **Risco:** R0 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** Em produção `historico_cobrancas_boletos` tem 6 linhas e nenhuma FK; a auditoria mediu 6 de 6 com `boleto_id` inexistente em `boletos`. O repositório declara a FK (`20260509114452:16-17`).
- **Escopo — fazer:**
  1. `SELECT` das 6 linhas e tentativa de identificar o boleto certo pelo título (`conta_receber_id`).
  2. Propor, linha a linha: religar ao boleto certo ou apagar.
  3. Levar a proposta ao dono (apagar dado é R3).
- **Escopo — NÃO fazer:** não alterar nem apagar nenhuma linha nesta etapa.
- **Arquivos/objetos esperados:** tabelas `historico_cobrancas_boletos` e `boletos` (leitura)
- **Checklist de conclusão:**
  - [ ] Relatório das 6 linhas com o destino proposto para cada uma
  - [ ] Resposta do dono sobre o destino registrada
  - [ ] Fluxo: destino aprovado → E071
  - [ ] Resultado registrado nesta etapa + decisão de fluxo (seguir para a etapa indicada ou fechar o item)
  - [ ] Inventário atualizado: BD-12 e BD-15 → levantamento feito (E070); fecham em E071
- **Evidência a anexar no fechamento:** saídas do checklist e a decisão de fluxo.
- **Rollback:** não se aplica (somente leitura).
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E071 — Chaves estrangeiras no histórico de boletos e na auditoria financeira

- **Rastreio:** BD-12, BD-15, BD-16 (auditoria 14/12)
- **Onda / ordem:** Onda 5 · depois de E070 · paralelizável com E067, E072, E075
- **Objetivo de negócio:** o histórico de cobrança e a trilha de auditoria deixam de apontar para registros que não existem.
- **Tipo:** banco-dado · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim (registrada antes de aplicar/mergear)
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** Produção (reconferido em 25/12): `historico_cobrancas_boletos` com 0 FK e 6 linhas; `auditoria_financeira` com 0 FK e 0 linhas. BD-16: `useHistoricoBoletos.ts:25` (`boletos!inner`) e `useAuditoriaLancamentos.ts:39` (`profiles!user_id`) dependem de FK que não existe.
- **Escopo — fazer:**
  1. Aplicar o destino aprovado na E070 para as linhas órfãs, com backup na PR.
  2. Migration com as FKs de `historico_cobrancas_boletos` e de `auditoria_financeira` e os índices que elas pedem — ⚠️ confirmar na execução a qual tabela o `user_id` deve apontar para os embeds funcionarem.
  3. Regenerar `src/integrations/supabase/types.ts`.
- **Escopo — NÃO fazer:** não criar FK para coluna polimórfica (`registro_id`); não tocar em outras tabelas.
- **Arquivos/objetos esperados:** `supabase/migrations/<novo>_fk_historico_boletos_auditoria.sql`; tabelas `historico_cobrancas_boletos` e `auditoria_financeira`; `src/integrations/supabase/types.ts`
- **Checklist de conclusão:**
  - [ ] PR aberta com a migration (timestamp maior que o último da `main`) e o SQL de rollback no corpo — sem mergear
  - [ ] Estado anterior registrado na PR (consultas de antes; backup do dado afetado, se houver)
  - [ ] Aprovação humana registrada na PR (quem/quando) antes de aplicar
  - [ ] `SELECT conrelid::regclass, count(*) FROM pg_constraint WHERE contype = 'f' AND conrelid IN ('public.historico_cobrancas_boletos'::regclass, 'public.auditoria_financeira'::regclass) GROUP BY 1` → as duas tabelas aparecem
  - [ ] `SELECT count(*) FROM historico_cobrancas_boletos h LEFT JOIN boletos b ON b.id = h.boleto_id WHERE b.id IS NULL` → 0
  - [ ] Em produção: as telas de histórico global de boletos e de auditoria de lançamentos carregam sem erro de relação (resposta da API anexada)
  - [ ] Migration aplicada em produção e versão presente no ledger (`supabase_migrations.schema_migrations`)
  - [ ] CI da PR verde e PR mergeada na `main`
  - [ ] Inventário atualizado: BD-12 → resolvido (E071)
  - [ ] Inventário atualizado: BD-15 → resolvido (E071)
  - [ ] Inventário atualizado: BD-16 → embeds de boletos e auditoria corrigidos (E071); falta o SCIM (E072)
- **Evidência a anexar no fechamento:** link da PR, registro da aprovação, backup do dado, consultas de antes e depois e a versão no ledger.
- **Rollback:** restaurar o dado a partir do backup registrado na PR e reverter a PR.
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E072 — Provisionamento SCIM deixa de depender de um vínculo que o banco não tem

- **Rastreio:** BD-16 (auditoria 14/12)
- **Onda / ordem:** Onda 5 · sem dependência de etapa anterior · paralelizável com E070, E071, E073
- **Objetivo de negócio:** o provisionamento automático de usuários para de falhar com erro de relação.
- **Tipo:** edge-function · **Risco:** R2 · **Esforço:** P · **Aprovação humana:** só no deploy da função (`Production-Ops`)
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** `scim-server/index.ts:394-836` usa `profiles!inner` a partir de `user_empresas`, cujas FKs vão para `users` e `empresas`, não para `profiles`. A auditoria não testou ao vivo.
- **Escopo — fazer:**
  1. Reescrever as consultas sem o embed inexistente (duas consultas ou relacionamento que exista).
  2. Teste de contrato das rotas de listagem e leitura.
- **Escopo — NÃO fazer:** não criar FK nova para resolver; não alterar o contrato SCIM.
- **Arquivos/objetos esperados:** `supabase/functions/scim-server/index.ts`
- **Checklist de conclusão:**
  - [ ] `git grep -n "profiles!inner" supabase/functions/scim-server/index.ts` → 0
  - [ ] Teste de contrato passa
  - [ ] CI da PR verde (checks obrigatórios da `main`)
  - [ ] PR mergeada na `main` (squash)
  - [ ] Função implantada pelo `functions-deploy.yml` com aprovação em `Production-Ops` (id do run registrado)
  - [ ] Em produção: uma listagem SCIM autenticada devolve 200 (resposta anexada, sem dado pessoal)
  - [ ] Inventário atualizado: BD-16 → resolvido (E072)
- **Evidência a anexar no fechamento:** link da PR, id do run do `functions-deploy.yml`, saídas do checklist e a resposta real da função em produção.
- **Rollback:** reverter a PR e reimplantar a versão anterior da função pelo `functions-deploy.yml`.
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E073 — Remover a sobrecarga ambígua do vigia de rotinas e alinhar a assinatura do filtro salvo

- **Rastreio:** BD-13 (auditoria 14/12)
- **Onda / ordem:** Onda 5 · depois de E071 · paralelizável com E072, E075, E076
- **Objetivo de negócio:** uma chamada ao vigia de rotinas deixa de poder falhar por ambiguidade, e o repositório passa a descrever a função como ela é.
- **Tipo:** banco-DDL · **Risco:** R3 · **Esforço:** P · **Aprovação humana:** sim (registrada antes de aplicar/mergear)
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** Produção tem duas sobrecargas de `watch_cron_failures` (sem argumentos e com `p_lookback_minutes`, `p_stale_hours`); o cron usa a segunda. `can_access_saved_filter` é (`p_user_id`, `p_filter_id`) em produção e (`_filter_id`, `_user_id`) no repositório (`20261130043000:22`). Reconferido em 25/12.
- **Escopo — fazer:**
  1. Migration que remove a sobrecarga sem argumentos de `watch_cron_failures`.
  2. Migration que deixa o repositório com a assinatura de produção de `can_access_saved_filter` — ⚠️ confirmar os chamadores antes.
  3. Regenerar os tipos.
- **Escopo — NÃO fazer:** não alterar o corpo do vigia; não mexer no agendamento.
- **Arquivos/objetos esperados:** `supabase/migrations/<novo>_bd13_sobrecargas.sql`; funções `watch_cron_failures` e `can_access_saved_filter`; `src/integrations/supabase/types.ts`
- **Checklist de conclusão:**
  - [ ] PR aberta com a migration (timestamp maior que o último da `main`) e o SQL de rollback no corpo — sem mergear
  - [ ] Estado anterior registrado na PR (consultas de antes; backup do dado afetado, se houver)
  - [ ] Aprovação humana registrada na PR (quem/quando) antes de aplicar
  - [ ] `SELECT count(*) FROM pg_proc WHERE proname = 'watch_cron_failures'` → 1
  - [ ] `SELECT pg_get_function_identity_arguments(oid) FROM pg_proc WHERE proname = 'can_access_saved_filter'` igual ao declarado na migration
  - [ ] Execução seguinte do cron do vigia com sucesso em `cron.job_run_details`
  - [ ] Migration aplicada em produção e versão presente no ledger (`supabase_migrations.schema_migrations`)
  - [ ] CI da PR verde e PR mergeada na `main`
  - [ ] Inventário atualizado: BD-13 → resolvido (E073)
- **Evidência a anexar no fechamento:** link da PR, registro da aprovação, consultas de antes e depois e a versão no ledger.
- **Rollback:** executar o SQL de rollback da PR (com a mesma aprovação) e reverter a PR.
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E074 — Repositório passa a versionar o corpo real das funções de limpeza

- **Rastreio:** BD-14 (auditoria 14/12)
- **Onda / ordem:** Onda 5 · depois de E001, E073 · paralelizável com E072, E075, E076
- **Objetivo de negócio:** se o banco for recriado pelo código, a limpeza de tokens, tentativas de login e logs continua funcionando.
- **Tipo:** banco-DDL · **Risco:** R3 · **Esforço:** P · **Aprovação humana:** sim (registrada antes de aplicar/mergear)
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** `20260619150007:4-16` versiona `cleanup_expired_tokens`, `cleanup_old_login_attempts`, `cleanup_old_cron_logs` e `run_daily_cleanup` como stubs; a produção tem o corpo real das quatro (reconferido em 25/12).
- **Escopo — fazer:**
  1. Migration `CREATE OR REPLACE` das quatro funções com o corpo copiado de produção (`pg_get_functiondef`).
- **Escopo — NÃO fazer:** não mudar o comportamento em produção (a migration tem de ser um no-op lá); não mexer nos crons.
- **Arquivos/objetos esperados:** `supabase/migrations/<novo>_cleanup_funcoes_corpo_real.sql`
- **Checklist de conclusão:**
  - [ ] 🔄 Revalidado antes de começar: a PR #1338 (`cleanup_old_cron_logs` real) estava aberta em 25/12 — se foi mergeada, cobrir só as funções que faltarem; se segue aberta, aplicar a regra global 2
  - [ ] PR aberta com a migration (timestamp maior que o último da `main`) e o SQL de rollback no corpo — sem mergear
  - [ ] Estado anterior registrado na PR (consultas de antes; backup do dado afetado, se houver)
  - [ ] Aprovação humana registrada na PR (quem/quando) antes de aplicar
  - [ ] Para as quatro funções: `md5(pg_get_functiondef(oid))` em produção igual antes e depois
  - [ ] No banco recriado pelo repositório, o corpo das quatro não é mais stub (`SELECT 0` / `'{}'`)
  - [ ] Migration aplicada em produção e versão presente no ledger (`supabase_migrations.schema_migrations`)
  - [ ] CI da PR verde e PR mergeada na `main`
  - [ ] Inventário atualizado: BD-14 → resolvido (E074)
- **Evidência a anexar no fechamento:** link da PR, registro da aprovação, consultas de antes e depois e a versão no ledger.
- **Rollback:** executar o SQL de rollback da PR (com a mesma aprovação) e reverter a PR.
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E075 — Testes de banco das funções de dinheiro rodando no CI

- **Rastreio:** BD-19 (auditoria 14/12)
- **Onda / ordem:** Onda 5 · sem dependência de etapa anterior · paralelizável com E073, E074, E077
- **Objetivo de negócio:** conciliação, acordos e recorrência não quebram em produção sem um teste avisar antes.
- **Tipo:** CI/workflow · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim (registrada antes de aplicar/mergear)
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** `supabase/tests/sql/` tem 21 arquivos e os workflows rodam 5 (reconferido em 25/12). A auditoria registra um pgTAP de conciliação desligado e apontando para a função legada, e nenhum para acordos ou recorrência.
- **Escopo — fazer:**
  1. Ligar no `ci.yml` os pgTAP existentes que passam hoje.
  2. Escrever pgTAP para as funções atuais de conciliação, acordos e recorrência.
  3. Corrigir ou remover o teste que aponta para a função legada.
- **Escopo — NÃO fazer:** não alterar as funções testadas; não tornar obrigatório um check novo sem a aprovação da PR.
- **Arquivos/objetos esperados:** `.github/workflows/ci.yml`; `supabase/tests/sql/` (testes novos)
- **Checklist de conclusão:**
  - [ ] PR aberta com a mudança — sem mergear
  - [ ] Aprovação humana registrada na PR (quem/quando) antes do merge
  - [ ] O log do job de banco lista os arquivos pgTAP executados, incluindo os três novos
  - [ ] Quebrar de propósito uma das funções em branch de ensaio faz o job falhar (saída anexada)
  - [ ] CI da PR verde e PR mergeada na `main`
  - [ ] Primeiro run do workflow alterado na `main` verde (id do run registrado)
  - [ ] Inventário atualizado: BD-19 → testes no CI (E075); falta o versionamento por domínio (E076)
- **Evidência a anexar no fechamento:** link da PR, registro da aprovação e id do run verde na `main`.
- **Rollback:** reverter a PR do workflow.
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E076 — Funções de dinheiro versionadas por domínio em `db/functions/`

- **Rastreio:** BD-19 (auditoria 14/12)
- **Onda / ordem:** Onda 5 · depois de E075 · paralelizável com E074, E077, E078
- **Objetivo de negócio:** quem mantém o sistema encontra a versão atual de cada função de dinheiro num lugar só.
- **Tipo:** documentação · **Risco:** R0 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** `db/functions/` tem o README e três pastas (observability, retention, webhooks) para as funções de `public` em produção.
- **Escopo — fazer:**
  1. Exportar de produção (`pg_get_functiondef`) as funções de conciliação, acordos, recorrência e baixa de título para pastas por domínio, no padrão do README.
- **Escopo — NÃO fazer:** não alterar função; não incluir função fora desses quatro domínios.
- **Arquivos/objetos esperados:** `db/functions/` (pastas novas por domínio); `db/functions/README.md`
- **Checklist de conclusão:**
  - [ ] `ls db/functions` lista os domínios novos
  - [ ] Para cada arquivo exportado, o md5 do conteúdo é o da função em produção (script e saída anexados)
  - [ ] CI da PR verde e PR mergeada na `main`
  - [ ] Inventário atualizado: BD-19 → resolvido (E076)
- **Evidência a anexar no fechamento:** link da PR e saídas do checklist.
- **Rollback:** reverter a PR.
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E077 — Ambiente de staging: segredos, migração de ensaio e verificação pós-deploy

- **Rastreio:** BD-20 (auditoria 14/12)
- **Onda / ordem:** Onda 5 · sem dependência de etapa anterior · paralelizável com E075, E076, E078
- **Objetivo de negócio:** mudança de banco e de função passa por um ensaio antes de chegar à produção.
- **Tipo:** segredo/configuração · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim (registrada antes de aplicar/mergear)
- **Decisão pendente:** D26 (Ambiente de ensaio (staging) antes de produção) — etapa bloqueada até a resposta
- **Contexto mínimo (da auditoria):** Não existe nenhum secret `STAGING_*`; `staging-migrate.yml:40-44` depende de `STAGING_DB_URL`, `STAGING_PROJECT_REF` e `STAGING_ANON_KEY` (último run em 2026-10-29). Os scripts 01 a 04 de `scripts/healthcheck/` existem.
- **Escopo — fazer:**
  1. O dono cria o projeto de staging e cadastra os três secrets.
  2. Rodar o `staging-migrate.yml` e os scripts 01 a 04 de `scripts/healthcheck/` contra o staging.
- **Escopo — NÃO fazer:** não copiar dado de produção para o staging; não registrar valor de segredo.
- **Arquivos/objetos esperados:** secrets `STAGING_DB_URL`, `STAGING_PROJECT_REF`, `STAGING_ANON_KEY` (só nomes); `.github/workflows/staging-migrate.yml` (execução); `scripts/healthcheck/`
- **Checklist de conclusão:**
  - [ ] Aprovação humana registrada (quem/quando) antes de alterar a configuração
  - [ ] Estado anterior registrado (só nomes e estados, nunca valor de segredo)
  - [ ] Os três nomes de secret presentes
  - [ ] Run verde do `staging-migrate.yml` (id registrado)
  - [ ] Scripts 01 a 04 de `scripts/healthcheck/` verdes contra o staging (saída anexada)
  - [ ] Inventário atualizado: BD-20 → resolvido (E077)
- **Evidência a anexar no fechamento:** registro da aprovação, estado antes e depois (sem valor de segredo) e a prova do comportamento.
- **Rollback:** voltar a configuração ao estado anterior registrado.
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E078 — Teste de restauração do backup, com o tempo medido

- **Rastreio:** BD-09 (auditoria 14/12)
- **Onda / ordem:** Onda 5 · depois de E002 · paralelizável com E076, E077, E079
- **Objetivo de negócio:** passa a existir prova de que o financeiro pode ser recuperado depois de uma perda de dados, e em quanto tempo.
- **Tipo:** segredo/configuração · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim (registrada antes de aplicar/mergear)
- **Decisão pendente:** D27 (Teste de restauração do backup) — etapa bloqueada até a resposta
- **Contexto mínimo (da auditoria):** `docs/SECURITY.md:29` registra PITR habilitado (verificado em 13/12); as linhas 49-50 seguem com "Restore testado: NÃO" e "Procedimento de restore documentado: NÃO".
- **Escopo — fazer:**
  1. Restaurar o backup mais recente em um projeto temporário e medir o tempo.
  2. Comparar a contagem de linhas de cinco tabelas centrais com a produção no instante do backup.
  3. Registrar a retenção e o estado do PITR no painel e remover o projeto temporário.
- **Escopo — NÃO fazer:** não restaurar por cima da produção; não manter o projeto temporário depois do teste.
- **Arquivos/objetos esperados:** projeto Supabase temporário; `docs/SECURITY.md` (atualizado na E197)
- **Checklist de conclusão:**
  - [ ] Aprovação humana registrada (quem/quando) antes de alterar a configuração
  - [ ] Estado anterior registrado (só nomes e estados, nunca valor de segredo)
  - [ ] Tempo de restauração registrado
  - [ ] Contagens das cinco tabelas no projeto restaurado iguais às do instante do backup (consultas anexadas)
  - [ ] Projeto temporário removido (confirmação registrada)
  - [ ] Inventário atualizado: BD-09 → restauração testada (E078); o procedimento escrito segue em E197
- **Evidência a anexar no fechamento:** registro da aprovação, estado antes e depois (sem valor de segredo) e a prova do comportamento.
- **Rollback:** voltar a configuração ao estado anterior registrado.
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E079 — Gates de integridade do banco no CI — lote 1

- **Rastreio:** CI-04 (auditoria 14/12)
- **Onda / ordem:** Onda 5 · depois de E075 · paralelizável com E077, E078, E081
- **Objetivo de negócio:** uma regressão em estrutura, permissões, rotinas ou views passa a bloquear o merge.
- **Tipo:** CI/workflow · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim (registrada antes de aplicar/mergear)
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** O `ci.yml` roda 02, 07, 14, 16, 17 (dois) e 18 de `scripts/integrity/`. Ficam fora: 01_schema, 03_grants, 04_endpoints, 05_crons, 06_secdef, 08_rpc_tenant_scope, 09_views, 10_tenant_indexes, 11_pii_mask, 12, 13 e 15_views_pii_rpcs (reconferido em 25/12). As PRs #728, #731, #746 e #748 fecharam sem merge.
- **Escopo — fazer:**
  1. Ligar no `ci.yml`: 01_schema, 03_grants, 04_endpoints, 05_crons, 06_secdef e 09_views.
  2. Gate que reprovar na `main` atual entra com baseline explícito (o que já falha hoje não pode aumentar), e a falha é anotada em "Achados fora de escopo".
- **Escopo — NÃO fazer:** não corrigir o que os gates acusarem; não alterar os scripts além do necessário para rodar no CI.
- **Arquivos/objetos esperados:** `.github/workflows/ci.yml`; `scripts/integrity/` (01, 03, 04, 05, 06, 09)
- **Checklist de conclusão:**
  - [ ] PR aberta com a mudança — sem mergear
  - [ ] Aprovação humana registrada na PR (quem/quando) antes do merge
  - [ ] O log do `ci.yml` na `main` mostra os seis scripts executados
  - [ ] Baselines commitados para os que reprovam hoje, com a contagem
  - [ ] CI da PR verde e PR mergeada na `main`
  - [ ] Primeiro run do workflow alterado na `main` verde (id do run registrado)
  - [ ] Inventário atualizado: CI-04 → lote 1 no CI (E079); falta o lote 2 (E080)
- **Evidência a anexar no fechamento:** link da PR, registro da aprovação e id do run verde na `main`.
- **Rollback:** reverter a PR do workflow.
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E080 — Gates de integridade do banco no CI — lote 2

- **Rastreio:** CI-04 (auditoria 14/12)
- **Onda / ordem:** Onda 5 · depois de E079 · paralelizável com E077, E078, E081
- **Objetivo de negócio:** uma regressão de isolamento entre empresas ou de dado pessoal passa a bloquear o merge.
- **Tipo:** CI/workflow · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim (registrada antes de aplicar/mergear)
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** Continuação da E079: restam 08_rpc_tenant_scope, 10_tenant_indexes, 11_pii_mask, 12, 13 e 15_views_pii_rpcs.
- **Escopo — fazer:**
  1. Ligar no `ci.yml` os seis scripts restantes, com a mesma regra de baseline da E079.
- **Escopo — NÃO fazer:** não corrigir o que os gates acusarem.
- **Arquivos/objetos esperados:** `.github/workflows/ci.yml`; `scripts/integrity/` (08, 10, 11, 12, 13, 15)
- **Checklist de conclusão:**
  - [ ] PR aberta com a mudança — sem mergear
  - [ ] Aprovação humana registrada na PR (quem/quando) antes do merge
  - [ ] O log do `ci.yml` na `main` mostra os doze scripts de `scripts/integrity/` que estavam fora
  - [ ] `ls scripts/integrity` comparado com os scripts citados no `ci.yml` → nenhum fora (saída anexada)
  - [ ] CI da PR verde e PR mergeada na `main`
  - [ ] Primeiro run do workflow alterado na `main` verde (id do run registrado)
  - [ ] Inventário atualizado: CI-04 → resolvido (E080)
- **Evidência a anexar no fechamento:** link da PR, registro da aprovação e id do run verde na `main`.
- **Rollback:** reverter a PR do workflow.
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E081 — E2E de contas a pagar e de relatórios sem asserção condicional nem pulo por falta de credencial

- **Rastreio:** CI-07 (auditoria 14/12)
- **Onda / ordem:** Onda 5 · sem dependência de etapa anterior · paralelizável com E079, E080, E083
- **Objetivo de negócio:** um teste que passa significa que a tela funciona, e não que o elemento não apareceu.
- **Tipo:** teste automatizado · **Risco:** R1 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** Há 12 `if (await ...isVisible())` em `e2e/contas-pagar.e2e.ts` e 12 em `e2e/relatorios.e2e.ts`; `e2e/dashboard.e2e.ts:18,65` pula por falta de credencial (reconferido em 25/12).
- **Escopo — fazer:**
  1. Trocar cada asserção condicional por asserção direta, com os dados de teste que a tela precisa.
  2. Retirar os pulos por credencial do dashboard, usando o mesmo modo offline dos E2E financeiros.
- **Escopo — NÃO fazer:** não promover specs ao gate aqui (E082); não alterar telas.
- **Arquivos/objetos esperados:** `e2e/contas-pagar.e2e.ts`; `e2e/relatorios.e2e.ts`; `e2e/dashboard.e2e.ts`
- **Checklist de conclusão:**
  - [ ] `git grep -c "if (await" e2e/contas-pagar.e2e.ts e2e/relatorios.e2e.ts` → 0 nos dois
  - [ ] `git grep -n "test.skip" e2e/dashboard.e2e.ts` → 0
  - [ ] As três specs passam localmente (`bun run test:e2e`, saída anexada)
  - [ ] CI da PR verde e PR mergeada na `main`
  - [ ] Inventário atualizado: CI-07 → specs endurecidas (E081); falta promovê-las ao gate (E082)
- **Evidência a anexar no fechamento:** link da PR e log do CI com o teste novo rodando.
- **Rollback:** reverter a PR.
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E082 — Specs E2E em quarentena voltam ao gate de PR

- **Rastreio:** CI-07 (auditoria 14/12)
- **Onda / ordem:** Onda 5 · depois de E080–E081 · paralelizável com E083, E084, E085
- **Objetivo de negócio:** um erro em contas a pagar, conciliação ou SPED passa a barrar o merge.
- **Tipo:** CI/workflow · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim (registrada antes de aplicar/mergear)
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** `bun run scripts/ci/listar-specs-quarentena.ts` listava 21 specs em quarentena (contas-pagar, conciliacao, sped-wizard e relatorios entre elas). O job "E2E Quarantine" não roda em PR (`ci.yml:1037`) e tem `continue-on-error` (`:1064`); linhas reconferidas em 25/12.
- **Escopo — fazer:**
  1. Promover ao gate de PR as specs de contas a pagar, conciliação, SPED e relatórios.
  2. Para as demais em quarentena, registrar o motivo de cada uma na lista.
- **Escopo — NÃO fazer:** não remover o `continue-on-error` das que continuam em quarentena; não alterar os checks obrigatórios da branch.
- **Arquivos/objetos esperados:** `.github/workflows/ci.yml`; `scripts/ci/listar-specs-quarentena.ts`
- **Checklist de conclusão:**
  - [ ] PR aberta com a mudança — sem mergear
  - [ ] Aprovação humana registrada na PR (quem/quando) antes do merge
  - [ ] `bun run scripts/ci/listar-specs-quarentena.ts` não lista mais as quatro specs
  - [ ] PR de ensaio roda as quatro dentro de um gate E2E obrigatório (id do run)
  - [ ] CI da PR verde e PR mergeada na `main`
  - [ ] Primeiro run do workflow alterado na `main` verde (id do run registrado)
  - [ ] Inventário atualizado: CI-07 → resolvido (E082)
- **Evidência a anexar no fechamento:** link da PR, registro da aprovação e id do run verde na `main`.
- **Rollback:** reverter a PR do workflow.
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E083 — Validação das funções usa zod por `npm:`, não por CDN

- **Rastreio:** CI-09, INT-10 (auditoria 14/12)
- **Onda / ordem:** Onda 5 · sem dependência de etapa anterior · paralelizável com E081, E082, E085
- **Objetivo de negócio:** se o CDN cair o deploy das funções não quebra, e o servidor valida com a mesma biblioteca do front.
- **Tipo:** edge-function · **Risco:** R2 · **Esforço:** M · **Aprovação humana:** só no deploy da função (`Production-Ops`)
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** Em 25/12, 45 arquivos de `supabase/functions` importam `deno.land/x/zod`; `_shared/zod.ts:14,21` reexporta a v3.22.4 do CDN; `n8n-callback/index.ts:13` importa direto (INT-10). A regra do `AGENTS.md` pede `npm:`/`jsr:`. O front usa zod v4.
- **Escopo — fazer:**
  1. `_shared/zod.ts` passa a importar por `npm:` — a troca da v3 para a versão do front é mudança de versão maior: avisar na PR e rodar toda a suíte Deno.
  2. Os 45 arquivos passam a importar de `_shared/zod.ts`.
- **Escopo — NÃO fazer:** não alterar esquemas de validação além do exigido pela troca de versão; não tocar nos outros imports por CDN (E084).
- **Arquivos/objetos esperados:** `supabase/functions/_shared/zod.ts`; os 45 arquivos listados por `git grep -l "deno.land/x/zod" supabase/functions`
- **Checklist de conclusão:**
  - [ ] `git grep -l "deno.land/x/zod" supabase/functions` → vazio
  - [ ] Suíte Deno (`deno-tests.yml`) verde na PR
  - [ ] CI da PR verde (checks obrigatórios da `main`)
  - [ ] PR mergeada na `main` (squash)
  - [ ] Função implantada pelo `functions-deploy.yml` com aprovação em `Production-Ops` (id do run registrado)
  - [ ] Em produção: três funções com validação respondem 400 a um corpo inválido de teste, depois de publicadas (respostas anexadas)
  - [ ] Inventário atualizado: INT-10 → import corrigido (E083); faltam o modo antigo (E122) e a documentação (E195)
  - [ ] Inventário atualizado: CI-09 → zod corrigido (E083); faltam os demais imports e a trava (E084)
- **Evidência a anexar no fechamento:** link da PR, id do run do `functions-deploy.yml`, saídas do checklist e a resposta real da função em produção.
- **Rollback:** reverter a PR e reimplantar a versão anterior da função pelo `functions-deploy.yml`.
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E084 — Demais imports por CDN trocados e trava que impede CDN novo

- **Rastreio:** CI-09 (auditoria 14/12)
- **Onda / ordem:** Onda 5 · depois de E083 · paralelizável com E082, E085, E086
- **Objetivo de negócio:** nenhuma função depende mais de um CDN externo, e a regra não volta a ser quebrada.
- **Tipo:** edge-function · **Risco:** R2 · **Esforço:** M · **Aprovação humana:** só no deploy da função (`Production-Ops`)
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** Em 25/12, 68 arquivos de `supabase/functions` fora de testes importam de `https://deno.land`; a E083 trata os que importam o zod. Nenhum gate barra isso.
- **Escopo — fazer:**
  1. Trocar os imports restantes de `deno.land` por `jsr:` ou `npm:`.
  2. Acrescentar um teste em `src/lib/__tests__/` que falha se algum arquivo de `supabase/functions` (fora de testes) importar de `https://deno.land`.
- **Escopo — NÃO fazer:** não mudar versão maior de biblioteca sem avisar na PR; não alterar lógica das funções.
- **Arquivos/objetos esperados:** arquivos listados por `git grep -l "https://deno.land" supabase/functions`; `src/lib/__tests__/` (teste-trava novo)
- **Checklist de conclusão:**
  - [ ] `git grep -l "https://deno.land" supabase/functions | grep -v -E "test|__tests__"` → vazio
  - [ ] Teste-trava presente e verde; falha quando um import de CDN é reintroduzido (saída anexada)
  - [ ] CI da PR verde (checks obrigatórios da `main`)
  - [ ] PR mergeada na `main` (squash)
  - [ ] Função implantada pelo `functions-deploy.yml` com aprovação em `Production-Ops` (id do run registrado)
  - [ ] Em produção: as funções alteradas publicadas respondem ao teste de fumaça sem 5xx (lista e status anexados)
  - [ ] Inventário atualizado: CI-09 → resolvido (E084)
- **Evidência a anexar no fechamento:** link da PR, id do run do `functions-deploy.yml`, saídas do checklist e a resposta real da função em produção.
- **Rollback:** reverter a PR e reimplantar a versão anterior da função pelo `functions-deploy.yml`.
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E085 — E2E roda contra o build de produção e a cobertura mede todo o código

- **Rastreio:** CI-11 (auditoria 14/12)
- **Onda / ordem:** Onda 5 · depois de E081 · paralelizável com E083, E084, E086
- **Objetivo de negócio:** os testes exercitam o que vai ao ar, não o servidor de desenvolvimento.
- **Tipo:** teste automatizado · **Risco:** R1 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** `playwright.config.ts:143`, `playwright.critical.config.ts:48` e `playwright.financeiro.config.ts:117` sobem `npm run dev`; o bloco `coverage` de `vitest.config.ts:50-80` só tem `exclude`. O `lint:strict` já roda no CI (`--max-warnings 512`).
- **Escopo — fazer:**
  1. As três configurações do Playwright passam a subir o build (`build` + `preview`).
  2. `vitest.config.ts` ganha `coverage.include` cobrindo `src/`.
- **Escopo — NÃO fazer:** não mexer no limite do lint; não alterar workflows.
- **Arquivos/objetos esperados:** `playwright.config.ts`; `playwright.critical.config.ts`; `playwright.financeiro.config.ts`; `vitest.config.ts`
- **Checklist de conclusão:**
  - [ ] `git grep -n "npm run dev" playwright.config.ts playwright.critical.config.ts playwright.financeiro.config.ts` → 0
  - [ ] `git grep -n "include" vitest.config.ts` mostra `coverage.include`
  - [ ] Gates E2E da PR verdes contra o build (id do run)
  - [ ] CI da PR verde e PR mergeada na `main`
  - [ ] Inventário atualizado: CI-11 → resolvido (E085)
- **Evidência a anexar no fechamento:** link da PR e log do CI com o teste novo rodando.
- **Rollback:** reverter a PR.
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E086 — Matriz de contratos das funções vira gate: a cobertura não pode cair

- **Rastreio:** CI-12 (auditoria 14/12)
- **Onda / ordem:** Onda 5 · depois de E082 · paralelizável com E084, E085, E088
- **Objetivo de negócio:** a proporção de funções com teste de contrato para de piorar sem ninguém ver.
- **Tipo:** CI/workflow · **Risco:** R3 · **Esforço:** P · **Aprovação humana:** sim (registrada antes de aplicar/mergear)
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** `docs/contract-conformance-summary.md:6` registra 123 funções, 62 com teste local e 3 com cobertura de JSON malformado. O gerador `scripts/ci/gerar-matriz-conformidade-contratos.mjs` não é chamado por nenhum workflow.
- **Escopo — fazer:**
  1. Rodar o gerador no `ci.yml` e falhar quando o número de funções com teste cair abaixo do baseline commitado.
- **Escopo — NÃO fazer:** não exigir 100% de cobertura; não alterar funções.
- **Arquivos/objetos esperados:** `.github/workflows/ci.yml`; `scripts/ci/gerar-matriz-conformidade-contratos.mjs`; `docs/contract-conformance-summary.md`
- **Checklist de conclusão:**
  - [ ] PR aberta com a mudança — sem mergear
  - [ ] Aprovação humana registrada na PR (quem/quando) antes do merge
  - [ ] O log do `ci.yml` mostra o gerador rodando e a contagem
  - [ ] PR de ensaio que remove um teste de contrato reprova (id do run)
  - [ ] CI da PR verde e PR mergeada na `main`
  - [ ] Primeiro run do workflow alterado na `main` verde (id do run registrado)
  - [ ] Inventário atualizado: CI-12 → gate ligado (E086); faltam os testes dos proxies (E087)
- **Evidência a anexar no fechamento:** link da PR, registro da aprovação e id do run verde na `main`.
- **Rollback:** reverter a PR do workflow.
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E087 — Testes de contrato HTTP para os proxies de integração que ainda não têm

- **Rastreio:** CI-12 (auditoria 14/12)
- **Onda / ordem:** Onda 5 · depois de E086 · paralelizável com E085, E088, E089
- **Objetivo de negócio:** as funções que trocam dados com parceiros passam a ter prova automática do contrato.
- **Tipo:** teste automatizado · **Risco:** R1 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** Metade das 123 funções não tem teste de contrato; só 3 cobrem JSON malformado. `bling-proxy` já tem teste.
- **Escopo — fazer:**
  1. Pela matriz gerada na E086, listar as funções de integração financeira sem teste.
  2. Escrever teste de contrato (corpo válido, corpo malformado, sem autorização) para até 8 delas nesta etapa; as demais ficam listadas.
- **Escopo — NÃO fazer:** não chamar parceiro real nos testes; não alterar as funções.
- **Arquivos/objetos esperados:** testes novos ao lado das funções em `supabase/functions/<função>/`; `docs/contract-conformance-summary.md`
- **Checklist de conclusão:**
  - [ ] Matriz regenerada: funções com teste ≥ 62 + as cobertas nesta etapa
  - [ ] Cada função coberta tem caso de JSON malformado
  - [ ] CI da PR verde e PR mergeada na `main`
  - [ ] Inventário atualizado: CI-12 → resolvido (E087)
- **Evidência a anexar no fechamento:** link da PR e log do CI com o teste novo rodando.
- **Rollback:** reverter a PR.
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E088 — Checagem de tipos Deno cobre as funções financeiras e de integração

- **Rastreio:** CI-13 (auditoria 14/12)
- **Onda / ordem:** Onda 5 · depois de E084 · paralelizável com E085, E086, E087
- **Objetivo de negócio:** função de cobrança, banco ou nota fiscal com erro de tipo não chega à produção.
- **Tipo:** CI/workflow · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim (registrada antes de aplicar/mergear)
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** `scripts/ci/deno-check-functions.sh` só checa `_shared` e uma allowlist de 17 `index.ts` (`:37-53`); cerca de 106 das 123 funções ficam sem checagem de tipos.
- **Escopo — fazer:**
  1. Incluir na checagem as funções de cobrança, Asaas, Bling, conciliação e NF-e, corrigindo os erros de tipo que aparecerem.
  2. Registrar na PR a lista das que entraram.
- **Escopo — NÃO fazer:** não mudar comportamento ao corrigir tipos; não tocar no `--no-lock` aqui (E089).
- **Arquivos/objetos esperados:** `scripts/ci/deno-check-functions.sh`; funções incluídas na allowlist
- **Checklist de conclusão:**
  - [ ] PR aberta com a mudança — sem mergear
  - [ ] Aprovação humana registrada na PR (quem/quando) antes do merge
  - [ ] O log do job de checagem lista as funções novas checadas
  - [ ] Job de tipos verde na PR e na `main`
  - [ ] CI da PR verde e PR mergeada na `main`
  - [ ] Primeiro run do workflow alterado na `main` verde (id do run registrado)
  - [ ] Inventário atualizado: CI-13 → lote 1 checado (E088); falta o restante (E089)
- **Evidência a anexar no fechamento:** link da PR, registro da aprovação e id do run verde na `main`.
- **Rollback:** reverter a PR do workflow.
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E089 — Checagem de tipos Deno cobre todas as funções, com lockfile e regras de lint religadas

- **Rastreio:** CI-13 (auditoria 14/12)
- **Onda / ordem:** Onda 5 · depois de E088 · paralelizável com E086, E087, E091
- **Objetivo de negócio:** todas as funções passam por checagem de tipos e de lint antes de ir ao ar.
- **Tipo:** CI/workflow · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim (registrada antes de aplicar/mergear)
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** Continuação da E088. O script usa `--no-lock` (`:71`) e o lint Deno exclui 5 regras (`deno-tests.yml:56`).
- **Escopo — fazer:**
  1. Estender a checagem a todas as pastas de `supabase/functions/`.
  2. Commitar o `deno.lock` e retirar o `--no-lock`.
  3. Religar as 5 regras de lint excluídas, corrigindo o que acusarem.
- **Escopo — NÃO fazer:** não mudar comportamento ao corrigir tipos ou lint.
- **Arquivos/objetos esperados:** `scripts/ci/deno-check-functions.sh`; `.github/workflows/deno-tests.yml`; `deno.lock`
- **Checklist de conclusão:**
  - [ ] PR aberta com a mudança — sem mergear
  - [ ] Aprovação humana registrada na PR (quem/quando) antes do merge
  - [ ] Número de funções checadas no log = `ls supabase/functions | grep -v "^_" | wc -l`
  - [ ] `git grep -n -- "--no-lock" scripts/ci/deno-check-functions.sh` → 0
  - [ ] `deno-tests.yml` sem exclusão de regra de lint
  - [ ] CI da PR verde e PR mergeada na `main`
  - [ ] Primeiro run do workflow alterado na `main` verde (id do run registrado)
  - [ ] Inventário atualizado: CI-13 → resolvido (E089)
- **Evidência a anexar no fechamento:** link da PR, registro da aprovação e id do run verde na `main`.
- **Rollback:** reverter a PR do workflow.
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E090 — Check de integração deixa de chamar a produção

- **Rastreio:** CI-14 (auditoria 14/12)
- **Onda / ordem:** Onda 5 · depois de E077, E089 · paralelizável com E087, E091, E092
- **Objetivo de negócio:** uma PR não fica refém da estabilidade da produção, e o teste para de mexer no ambiente real.
- **Tipo:** CI/workflow · **Risco:** R3 · **Esforço:** P · **Aprovação humana:** sim (registrada antes de aplicar/mergear)
- **Decisão pendente:** D26 (Ambiente de ensaio (staging) antes de produção) — etapa bloqueada até a resposta
- **Contexto mínimo (da auditoria):** O job "Integration tests (edge functions live)" (`deno-tests.yml:130-181`) roda em PR e chama `sso-test-login/index.test.ts` contra a URL de produção; é check obrigatório.
- **Escopo — fazer:**
  1. Apontar o job para o staging criado na E077.
- **Escopo — NÃO fazer:** não retirar o check da lista de obrigatórios; não desligar o teste.
- **Arquivos/objetos esperados:** `.github/workflows/deno-tests.yml`
- **Checklist de conclusão:**
  - [ ] PR aberta com a mudança — sem mergear
  - [ ] Aprovação humana registrada na PR (quem/quando) antes do merge
  - [ ] O job usa os secrets de staging (nomes no workflow) e não o de produção
  - [ ] Run verde na PR e na `main` (ids registrados)
  - [ ] CI da PR verde e PR mergeada na `main`
  - [ ] Primeiro run do workflow alterado na `main` verde (id do run registrado)
  - [ ] Inventário atualizado: CI-14 → resolvido (E090)
- **Evidência a anexar no fechamento:** link da PR, registro da aprovação e id do run verde na `main`.
- **Rollback:** reverter a PR do workflow.
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E091 — E2E de cobrança e da reforma tributária percorrem o fluxo de ponta a ponta

- **Rastreio:** CI-15 (auditoria 14/12)
- **Onda / ordem:** Onda 5 · depois de E085 · paralelizável com E089, E090, E092
- **Objetivo de negócio:** a cobrança e o fluxo fiscal da reforma ganham prova automática de que funcionam.
- **Tipo:** teste automatizado · **Risco:** R1 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** `e2e/regua-cobranca.e2e.ts` (28 linhas) só abre `/cobrancas` e confere o título; `e2e/rt-ponta-a-ponta.e2e.ts:23-53` navega e confere títulos (reconferido em 25/12: 28 e 57 linhas).
- **Escopo — fazer:**
  1. Régua: criar etapa, simular o disparo e ver o registro no log.
  2. Reforma: calcular uma operação, apurar o mês e ver o crédito.
  3. Usar o modo offline dos E2E financeiros.
- **Escopo — NÃO fazer:** não depender de produção nem de parceiro real; não alterar telas.
- **Arquivos/objetos esperados:** `e2e/regua-cobranca.e2e.ts`; `e2e/rt-ponta-a-ponta.e2e.ts`
- **Checklist de conclusão:**
  - [ ] As duas specs têm asserção sobre o resultado do fluxo (não só sobre títulos) e passam (`bun run test:e2e`, saída anexada)
  - [ ] CI da PR verde e PR mergeada na `main`
  - [ ] Inventário atualizado: CI-15 → resolvido (E091)
- **Evidência a anexar no fechamento:** link da PR e log do CI com o teste novo rodando.
- **Rollback:** reverter a PR.
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E092 — Endereço do Supabase vem de um único helper

- **Rastreio:** INT-09 (auditoria 14/12)
- **Onda / ordem:** Onda 5 · sem dependência de etapa anterior · paralelizável com E090, E091, E093
- **Objetivo de negócio:** trocar o endereço do projeto não quebra quatro telas em silêncio.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** Quatro arquivos montam `https://${projectId}.supabase.co` à mão: `useEmpresasConfig.ts:74`, `externalData.ts:42`, `useExpertContext.ts:93` e `useGerarEvidenciasStream.ts:40` (reconferido em 25/12).
- **Escopo — fazer:**
  1. Criar o helper em `src/config/env.ts` e usá-lo nos quatro pontos.
  2. Teste do helper com URL fora do padrão `<ref>.supabase.co`.
- **Escopo — NÃO fazer:** não alterar as chamadas além da origem da URL.
- **Arquivos/objetos esperados:** `src/config/env.ts`; `src/hooks/financial/useEmpresasConfig.ts`; `src/hooks/financial/externalData.ts`; `src/hooks/useExpertContext.ts`; `src/hooks/useGerarEvidenciasStream.ts`
- **Checklist de conclusão:**
  - [ ] `git grep -n "supabase.co" src/hooks` → nenhuma montagem à mão
  - [ ] Teste do helper passa
  - [ ] CI da PR verde (checks obrigatórios da `main`)
  - [ ] PR mergeada na `main` (squash)
  - [ ] Deploy de produção na Vercel confirmado (id do deploy registrado)
  - [ ] Em produção: as quatro telas que usam esses hooks abrem sem erro de rede (capturas de tela)
  - [ ] Inventário atualizado: INT-09 → resolvido (E092)
- **Evidência a anexar no fechamento:** link da PR, id do deploy da Vercel, saídas do checklist e a prova em produção.
- **Rollback:** reverter a PR (a Vercel publica a reversão).
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E093 — Proteção da `main` ajustada conforme a decisão do dono

- **Rastreio:** GOV-05 (auditoria 14/12)
- **Onda / ordem:** Onda 5 · sem dependência de etapa anterior · paralelizável com E090, E091, E092
- **Objetivo de negócio:** os merges ganham uma segunda camada de proteção, sem travar a rotina dos agentes.
- **Tipo:** segredo/configuração · **Risco:** R3 · **Esforço:** P · **Aprovação humana:** sim (registrada antes de aplicar/mergear)
- **Decisão pendente:** D30 (Proteção da branch principal) — etapa bloqueada até a resposta
- **Contexto mínimo (da auditoria):** A `main` exige 12 checks (strict), `enforce_admins` e conversa resolvida; não exige revisão nem histórico linear, não há ruleset e merge commit e rebase são permitidos.
- **Escopo — fazer:**
  1. Opção A da D30: ligar histórico linear e permitir só squash.
- **Escopo — NÃO fazer:** não exigir revisão humana sem a D30 dizer; não alterar a lista de checks obrigatórios.
- **Arquivos/objetos esperados:** proteção da branch `main` e configurações de merge do repositório
- **Checklist de conclusão:**
  - [ ] Aprovação humana registrada (quem/quando) antes de alterar a configuração
  - [ ] Estado anterior registrado (só nomes e estados, nunca valor de segredo)
  - [ ] `github_get_branch_protection(main)` → `required_linear_history = true`
  - [ ] `github_get_repo` → `allow_merge_commit = false` e `allow_rebase_merge = false`
  - [ ] Uma PR de ensaio continua mergeável por squash com CI verde
  - [ ] Inventário atualizado: GOV-05 → resolvido (E093)
- **Evidência a anexar no fechamento:** registro da aprovação, estado antes e depois (sem valor de segredo) e a prova do comportamento.
- **Rollback:** voltar a configuração ao estado anterior registrado.
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E094 — Verificação da Onda 5 em produção

- **Rastreio:** IDs verificados na onda: BD-05, BD-06, BD-12, BD-15, BD-16, BD-13, BD-14, BD-19, BD-20, BD-09, CI-04, CI-07, CI-09, INT-10, CI-11, CI-12, CI-13, CI-14, CI-15, INT-09, GOV-05 (auditoria 14/12)
- **Onda / ordem:** Onda 5 · depois de E066–E093 · sequencial
- **Objetivo de negócio:** confirmar que o repositório descreve a produção e que os gates novos estão ativos antes de liberar a onda seguinte.
- **Tipo:** verificação (somente leitura) · **Risco:** R0 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** Fecha a Onda 5 (E066–E093).
- **Escopo — fazer:**
  1. Refazer a comparação da E066 e a medição da E005.
  2. Conferir na `main` que cada gate novo rodou no último merge.
  3. Registrar o resultado, etapa a etapa, e o motivo de cada bloqueada (D26, D27, D28, D30).
- **Escopo — NÃO fazer:** não corrigir nada aqui: falha reabre a etapa de origem.
- **Arquivos/objetos esperados:** `docs/plano-execucao-2026-12-25/plano_200_etapas.csv`
- **Checklist de conclusão:**
  - [ ] Comparação da E066 refeita e anexada (0 divergência, ou cada divergência com etapa bloqueada)
  - [ ] Último run do `ci.yml` na `main` mostra os gates de integridade, o pgTAP e a matriz de contratos executados
  - [ ] Toda etapa E066–E093 está `✅ concluída` ou `⛔ bloqueada — motivo` no CSV
  - [ ] Resultado registrado nesta etapa + decisão de fluxo (seguir para a etapa indicada ou fechar o item)
  - [ ] Inventário atualizado: situação de cada ID da onda conferida na matriz
- **Evidência a anexar no fechamento:** saídas do checklist e a decisão de fluxo.
- **Rollback:** não se aplica (somente leitura).
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

---

## Onda 6 — Cada empresa só vê e altera o que é dela, e o acesso de produção fica protegido (E095–E125)

### E095 — Workflows passam a ler os segredos de produção só do environment protegido

- **Rastreio:** SEG-01 (auditoria 14/12)
- **Onda / ordem:** Onda 6 · sem dependência de etapa anterior · paralelizável com E097, E098, E099
- **Objetivo de negócio:** só os jobs autorizados alcançam os acessos de produção.
- **Tipo:** CI/workflow · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim (registrada antes de aplicar/mergear)
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** Item SEG-01. O detalhe da falha não é repetido aqui porque o repositório é público: abrir o item em `docs/auditoria/orfaos-e-pendencias-2026-12-14/itens-213.csv`. A auditoria registra que parte dos workflows já declara `environment` (`ci.yml:154`, `schema-drift.yml:181`).
- **Escopo — fazer:**
  1. Listar todo job que referencia um dos quatro secrets do item.
  2. Garantir que cada um declara o environment correto (`Production` ou `Production-Ops`).
- **Escopo — NÃO fazer:** não apagar secret aqui (E096); não alterar o valor de nenhum segredo.
- **Arquivos/objetos esperados:** `.github/workflows/` (jobs que usam os quatro secrets do item)
- **Checklist de conclusão:**
  - [ ] PR aberta com a mudança — sem mergear
  - [ ] Aprovação humana registrada na PR (quem/quando) antes do merge
  - [ ] Script anexado mostra: todo job que cita um dos quatro nomes declara `environment`
  - [ ] Um run verde de cada workflow alterado (ids registrados)
  - [ ] CI da PR verde e PR mergeada na `main`
  - [ ] Primeiro run do workflow alterado na `main` verde (id do run registrado)
  - [ ] Inventário atualizado: SEG-01 → workflows prontos (E095); falta apagar as cópias (E096)
- **Evidência a anexar no fechamento:** link da PR, registro da aprovação e id do run verde na `main`.
- **Rollback:** reverter a PR do workflow.
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E096 — Apagar as cópias de repositório dos segredos de produção e proteger o environment

- **Rastreio:** SEG-01 (auditoria 14/12)
- **Onda / ordem:** Onda 6 · depois de E095 · paralelizável com E097, E098, E099
- **Objetivo de negócio:** o acesso mestre ao banco de produção deixa de estar ao alcance de qualquer workflow.
- **Tipo:** segredo/configuração · **Risco:** R3 · **Esforço:** P · **Aprovação humana:** sim (registrada antes de aplicar/mergear)
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** Item SEG-01. O detalhe da falha não é repetido aqui porque o repositório é público: abrir o item em `docs/auditoria/orfaos-e-pendencias-2026-12-14/itens-213.csv`.
- **Escopo — fazer:**
  1. O dono apaga as cópias em nível de repositório dos quatro secrets do item.
  2. O dono põe regra de proteção no environment `Production` (revisor ou restrição de branch).
- **Escopo — NÃO fazer:** não apagar as cópias do environment; não registrar valores.
- **Arquivos/objetos esperados:** secrets de repositório (só nomes); environment `Production`
- **Checklist de conclusão:**
  - [ ] Aprovação humana registrada (quem/quando) antes de alterar a configuração
  - [ ] Estado anterior registrado (só nomes e estados, nunca valor de segredo)
  - [ ] A lista de secrets de repositório não contém mais os quatro nomes
  - [ ] O environment `Production` tem regra de proteção (estado registrado)
  - [ ] Um run de cada workflow da E095 verde depois da mudança (ids registrados)
  - [ ] Inventário atualizado: SEG-01 → resolvido (E096)
- **Evidência a anexar no fechamento:** registro da aprovação, estado antes e depois (sem valor de segredo) e a prova do comportamento.
- **Rollback:** recadastrar os secrets em nível de repositório (pelo dono) se algum workflow parar.
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E097 — Verificações extras de segredo ligadas e visibilidade do repositório conforme a decisão

- **Rastreio:** SEG-03 (auditoria 14/12)
- **Onda / ordem:** Onda 6 · sem dependência de etapa anterior · paralelizável com E095, E096, E099
- **Objetivo de negócio:** segredo novo commitado por engano passa a ser detectado e validado.
- **Tipo:** segredo/configuração · **Risco:** R3 · **Esforço:** P · **Aprovação humana:** sim (registrada antes de aplicar/mergear)
- **Decisão pendente:** D21 (Repositório público com credenciais no histórico) — etapa bloqueada até a resposta
- **Contexto mínimo (da auditoria):** Item SEG-03. O detalhe da falha não é repetido aqui porque o repositório é público: abrir o item em `docs/auditoria/orfaos-e-pendencias-2026-12-14/itens-213.csv`. O repositório é público.
- **Escopo — fazer:**
  1. Ligar os padrões não-provedor e a checagem de validade do secret scanning.
  2. Aplicar a visibilidade decidida em D21.
- **Escopo — NÃO fazer:** não reescrever o histórico do git; não tornar privado sem a D21.
- **Arquivos/objetos esperados:** configurações de segurança do repositório
- **Checklist de conclusão:**
  - [ ] Aprovação humana registrada (quem/quando) antes de alterar a configuração
  - [ ] Estado anterior registrado (só nomes e estados, nunca valor de segredo)
  - [ ] `github_get_repo` → `secret_scanning_non_provider_patterns` e `secret_scanning_validity_checks` = enabled
  - [ ] Visibilidade do repositório = a decidida em D21
  - [ ] Inventário atualizado: SEG-03 → verificações ligadas (E097); falta o registro da troca das credenciais (E098)
- **Evidência a anexar no fechamento:** registro da aprovação, estado antes e depois (sem valor de segredo) e a prova do comportamento.
- **Rollback:** voltar a configuração ao estado anterior registrado.
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E098 — Troca das credenciais do histórico registrada, uma a uma

- **Rastreio:** SEG-03 (auditoria 14/12)
- **Onda / ordem:** Onda 6 · depois de E097 · paralelizável com E096, E099, E100
- **Objetivo de negócio:** nenhuma credencial que já esteve exposta continua valendo.
- **Tipo:** segredo/configuração · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim (registrada antes de aplicar/mergear)
- **Decisão pendente:** D21 (Repositório público com credenciais no histórico) — etapa bloqueada até a resposta
- **Contexto mínimo (da auditoria):** Item SEG-03. O detalhe da falha não é repetido aqui porque o repositório é público: abrir o item em `docs/auditoria/orfaos-e-pendencias-2026-12-14/itens-213.csv`. `.gitleaks-baseline.json` tem 23 entradas e não há registro verificável da troca.
- **Escopo — fazer:**
  1. Para cada entrada do baseline, o dono troca a credencial no sistema de origem.
  2. O agente registra por entrada: sistema e data da troca — nunca o valor.
- **Escopo — NÃO fazer:** não testar credencial antiga contra sistema de terceiros; não registrar valor, nem parcial.
- **Arquivos/objetos esperados:** `.gitleaks-baseline.json` (leitura); `docs/SECURITY.md` (registro da troca)
- **Checklist de conclusão:**
  - [ ] Aprovação humana registrada (quem/quando) antes de alterar a configuração
  - [ ] Estado anterior registrado (só nomes e estados, nunca valor de segredo)
  - [ ] Tabela das 23 entradas com sistema e data de troca, sem nenhum valor
  - [ ] Nenhuma entrada marcada como "ainda ativa"
  - [ ] Inventário atualizado: SEG-03 → resolvido (E098)
- **Evidência a anexar no fechamento:** registro da aprovação, estado antes e depois (sem valor de segredo) e a prova do comportamento.
- **Rollback:** voltar a configuração ao estado anterior registrado.
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E099 — Revogar a execução anônima das funções que não são de pré-login

- **Rastreio:** SEG-05 (auditoria 14/12)
- **Onda / ordem:** Onda 6 · depois de E005 · paralelizável com E096, E097, E098
- **Objetivo de negócio:** quem não está logado só alcança o que o login precisa.
- **Tipo:** banco-DDL · **Risco:** R3 · **Esforço:** P · **Aprovação humana:** sim (registrada antes de aplicar/mergear)
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** Item SEG-05. O detalhe da falha não é repetido aqui porque o repositório é público: abrir o item em `docs/auditoria/orfaos-e-pendencias-2026-12-14/itens-213.csv`. Depois da auditoria, a migration `20261224002000` (no ledger em 25/12) fechou parte. A lista atual sai da consulta do checklist.
- **Escopo — fazer:**
  1. Listar as funções `SECURITY DEFINER` de `public` executáveis por `anon`.
  2. Manter só as de pré-login, cada uma com justificativa na PR; `REVOKE` nas demais.
- **Escopo — NÃO fazer:** não revogar função que o fluxo de login usa; não alterar corpo de função.
- **Arquivos/objetos esperados:** `supabase/migrations/<novo>_revoke_anon_secdef.sql`
- **Checklist de conclusão:**
  - [ ] 🔄 Revalidado antes de começar: a #1328 fechou parte do item depois da auditoria — refazer a consulta antes de escrever a migration
  - [ ] PR aberta com a migration (timestamp maior que o último da `main`) e o SQL de rollback no corpo — sem mergear
  - [ ] Estado anterior registrado na PR (consultas de antes; backup do dado afetado, se houver)
  - [ ] Aprovação humana registrada na PR (quem/quando) antes de aplicar
  - [ ] `SELECT count(*) FROM pg_proc p WHERE p.pronamespace = 'public'::regnamespace AND p.prosecdef AND has_function_privilege('anon', p.oid, 'EXECUTE')` = número de funções de pré-login justificadas na PR
  - [ ] Gate E2E crítico (login) verde depois de aplicar
  - [ ] Migration aplicada em produção e versão presente no ledger (`supabase_migrations.schema_migrations`)
  - [ ] CI da PR verde e PR mergeada na `main`
  - [ ] Inventário atualizado: SEG-05 → resolvido (E099)
- **Evidência a anexar no fechamento:** link da PR, registro da aprovação, consultas de antes e depois e a versão no ledger.
- **Rollback:** executar o SQL de rollback da PR (com a mesma aprovação) e reverter a PR.
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E100 — Funções novas deixam de nascer liberadas a todo usuário logado, e os ajustes manuais entram no repositório

- **Rastreio:** SEG-06 (auditoria 14/12)
- **Onda / ordem:** Onda 6 · depois de E099 · paralelizável com E097, E098, E102
- **Objetivo de negócio:** uma função nova não fica aberta por esquecimento.
- **Tipo:** banco-DDL · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim (registrada antes de aplicar/mergear)
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** Item SEG-06. O detalhe da falha não é repetido aqui porque o repositório é público: abrir o item em `docs/auditoria/orfaos-e-pendencias-2026-12-14/itens-213.csv`.
- **Escopo — fazer:**
  1. Migration com privilégios padrão: função nova em `public` não recebe `EXECUTE` automático.
  2. Migration que versiona os `REVOKE` aplicados à mão em produção (a produção é a referência).
- **Escopo — NÃO fazer:** não revogar acesso que uma tela usa sem conferir o chamador; não alterar corpo de função.
- **Arquivos/objetos esperados:** `supabase/migrations/<novo>_default_privileges_funcoes.sql`
- **Checklist de conclusão:**
  - [ ] PR aberta com a migration (timestamp maior que o último da `main`) e o SQL de rollback no corpo — sem mergear
  - [ ] Estado anterior registrado na PR (consultas de antes; backup do dado afetado, se houver)
  - [ ] Aprovação humana registrada na PR (quem/quando) antes de aplicar
  - [ ] Função criada em transação de teste (revertida) não fica executável por `authenticated` (saída anexada)
  - [ ] No banco recriado pelo repositório, `has_function_privilege` das RPCs críticas é igual ao de produção (comparação anexada)
  - [ ] Migration aplicada em produção e versão presente no ledger (`supabase_migrations.schema_migrations`)
  - [ ] CI da PR verde e PR mergeada na `main`
  - [ ] Inventário atualizado: SEG-06 → privilégios padrão (E100); falta a revisão das liberadas (E101)
- **Evidência a anexar no fechamento:** link da PR, registro da aprovação, consultas de antes e depois e a versão no ledger.
- **Rollback:** executar o SQL de rollback da PR (com a mesma aprovação) e reverter a PR.
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E101 — Guarda na função de registro de auditoria e revisão das funções liberadas a qualquer logado

- **Rastreio:** SEG-06 (auditoria 14/12)
- **Onda / ordem:** Onda 6 · depois de E100 · paralelizável com E098, E102, E103
- **Objetivo de negócio:** o registro de auditoria deixa de aceitar entrada forjada e cada função liberada tem motivo.
- **Tipo:** banco-DDL · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim (registrada antes de aplicar/mergear)
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** Item SEG-06, incluindo a nota do segundo agente sobre a função de registro de auditoria. O detalhe da falha não é repetido aqui porque o repositório é público: abrir o item em `docs/auditoria/orfaos-e-pendencias-2026-12-14/itens-213.csv`.
- **Escopo — fazer:**
  1. Listar as funções `SECURITY DEFINER` executáveis por `authenticated` e montar a tabela função × guarda existente × decisão.
  2. Acrescentar guarda de origem à função de registro de auditoria.
  3. `REVOKE` ou guarda para cada função sem guarda de papel ou de empresa.
- **Escopo — NÃO fazer:** não alterar regra de negócio das funções; não revogar sem conferir os chamadores no front e nas edges.
- **Arquivos/objetos esperados:** `supabase/migrations/<novo>_secdef_guardas.sql`; `supabase/tests/sql/` (teste novo)
- **Checklist de conclusão:**
  - [ ] PR aberta com a migration (timestamp maior que o último da `main`) e o SQL de rollback no corpo — sem mergear
  - [ ] Estado anterior registrado na PR (consultas de antes; backup do dado afetado, se houver)
  - [ ] Aprovação humana registrada na PR (quem/quando) antes de aplicar
  - [ ] A tabela anexada cobre 100% da lista da consulta
  - [ ] Teste pgTAP novo: usuário comum não consegue gravar entrada arbitrária de auditoria
  - [ ] Migration aplicada em produção e versão presente no ledger (`supabase_migrations.schema_migrations`)
  - [ ] CI da PR verde e PR mergeada na `main`
  - [ ] Inventário atualizado: SEG-06 → resolvido (E101)
- **Evidência a anexar no fechamento:** link da PR, registro da aprovação, consultas de antes e depois e a versão no ledger.
- **Rollback:** executar o SQL de rollback da PR (com a mesma aprovação) e reverter a PR.
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E102 — ADR-003 com a decisão do dono registrada

- **Rastreio:** SEG-09 (auditoria 14/12)
- **Onda / ordem:** Onda 6 · sem dependência de etapa anterior · paralelizável com E099, E100, E101
- **Objetivo de negócio:** fica escrito se os papéis valem por empresa ou para o grupo todo.
- **Tipo:** documentação · **Risco:** R0 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** D17 (Papéis por empresa (ADR-003): admin e financeiro valem para todas as empresas ou só para a sua) — etapa bloqueada até a resposta
- **Contexto mínimo (da auditoria):** `docs/ADR-003-PAPEIS-POR-EMPRESA.md:3` diz "Status: proposto (aguarda decisão do responsável pelo produto)".
- **Escopo — fazer:**
  1. Atualizar o status do ADR com a resposta de D17 e a data.
- **Escopo — NÃO fazer:** não alterar código nesta etapa.
- **Arquivos/objetos esperados:** `docs/ADR-003-PAPEIS-POR-EMPRESA.md`
- **Checklist de conclusão:**
  - [ ] `grep -n "Status:" docs/ADR-003-PAPEIS-POR-EMPRESA.md` → aceito ou recusado, com data
  - [ ] CI da PR verde e PR mergeada na `main`
  - [ ] Inventário atualizado: SEG-09 → decisão registrada (E102); se recusado, SEG-09 fecha aqui e E103–E104 são descartadas
- **Evidência a anexar no fechamento:** link da PR e saídas do checklist.
- **Rollback:** reverter a PR.
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E103 — Funções fiscais respeitam o papel por empresa

- **Rastreio:** SEG-09 (auditoria 14/12)
- **Onda / ordem:** Onda 6 · depois de E102 · paralelizável com E100, E101, E105
- **Objetivo de negócio:** quem é admin de uma empresa deixa de ler DRE e dados tributários das outras.
- **Tipo:** edge-function · **Risco:** R2 · **Esforço:** M · **Aprovação humana:** só no deploy da função (`Production-Ops`)
- **Decisão pendente:** D17 (Papéis por empresa (ADR-003): admin e financeiro valem para todas as empresas ou só para a sua) — etapa bloqueada até a resposta
- **Contexto mínimo (da auditoria):** Item SEG-09: a auditoria lista seis edges fiscais e o replay de webhook. O detalhe da falha não é repetido aqui porque o repositório é público: abrir o item em `docs/auditoria/orfaos-e-pendencias-2026-12-14/itens-213.csv`.
- **Escopo — fazer:**
  1. Nas funções listadas no item, trocar a exceção global de admin pela checagem de vínculo com a empresa.
  2. Teste por função: admin de outra empresa recebe 403.
- **Escopo — NÃO fazer:** não alterar o cálculo das funções; não mexer em policies aqui (E104).
- **Arquivos/objetos esperados:** as funções listadas no item SEG-09 em `supabase/functions/`
- **Checklist de conclusão:**
  - [ ] Teste novo por função passa (403 para outra empresa)
  - [ ] CI da PR verde (checks obrigatórios da `main`)
  - [ ] PR mergeada na `main` (squash)
  - [ ] Função implantada pelo `functions-deploy.yml` com aprovação em `Production-Ops` (id do run registrado)
  - [ ] Em produção: chamada de um admin sem vínculo com a empresa pedida devolve 403 (resposta anexada; usar conta de teste)
- **Evidência a anexar no fechamento:** link da PR, id do run do `functions-deploy.yml`, saídas do checklist e a resposta real da função em produção.
- **Rollback:** reverter a PR e reimplantar a versão anterior da função pelo `functions-deploy.yml`.
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E104 — Papéis por empresa no banco

- **Rastreio:** SEG-09 (auditoria 14/12)
- **Onda / ordem:** Onda 6 · depois de E101, E103 · paralelizável com E105, E106, E107
- **Objetivo de negócio:** o banco passa a aplicar o papel de cada pessoa só na empresa a que ela pertence.
- **Tipo:** banco-DDL · **Risco:** R3 · **Esforço:** G · **Aprovação humana:** sim (registrada antes de aplicar/mergear)
- **Decisão pendente:** D17 (Papéis por empresa (ADR-003): admin e financeiro valem para todas as empresas ou só para a sua) — etapa bloqueada até a resposta
- **Contexto mínimo (da auditoria):** Item SEG-09 e ADR-003. O detalhe da falha não é repetido aqui porque o repositório é público: abrir o item em `docs/auditoria/orfaos-e-pendencias-2026-12-14/itens-213.csv`.
- **Escopo — fazer:**
  1. Implementar no banco o que o ADR-003 aceito descreve (papel resolvido por empresa).
  2. Ampliar o pgTAP de isolamento para o caso admin de outra empresa.
- **Escopo — NÃO fazer:** não alterar papéis de usuários reais; não mexer em tabelas fora do escopo do ADR.
- **Arquivos/objetos esperados:** `supabase/migrations/<novo>_papeis_por_empresa.sql`; `supabase/tests/sql/` (isolamento ampliado)
- **Checklist de conclusão:**
  - [ ] PR aberta com a migration (timestamp maior que o último da `main`) e o SQL de rollback no corpo — sem mergear
  - [ ] Estado anterior registrado na PR (consultas de antes; backup do dado afetado, se houver)
  - [ ] Aprovação humana registrada na PR (quem/quando) antes de aplicar
  - [ ] pgTAP de isolamento ampliado verde
  - [ ] `scripts/integrity/16_isolamento_empresa.sql` verde depois de aplicar
  - [ ] Os usuários reais continuam acessando a própria empresa (consulta de vínculos antes e depois anexada)
  - [ ] Migration aplicada em produção e versão presente no ledger (`supabase_migrations.schema_migrations`)
  - [ ] CI da PR verde e PR mergeada na `main`
  - [ ] Inventário atualizado: SEG-09 → resolvido (E104)
- **Evidência a anexar no fechamento:** link da PR, registro da aprovação, consultas de antes e depois e a versão no ledger.
- **Rollback:** executar o SQL de rollback da PR (com a mesma aprovação) e reverter a PR.
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E105 — Papel de contador só lê

- **Rastreio:** SEG-12 (auditoria 14/12)
- **Onda / ordem:** Onda 6 · sem dependência de etapa anterior · paralelizável com E103, E104, E106
- **Objetivo de negócio:** o contador convidado não vê botões de alterar ou aprovar.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** `src/hooks/AuthProvider.tsx:32` e `src/hooks/useUserEmpresas.ts:48` mapeiam `contador` para as permissões de `financeiro`; `docs/MATRIZ_PAPEIS.md:15` define o contador como somente leitura. O banco já recusa a gravação; o risco é de interface.
- **Escopo — fazer:**
  1. Mapear `contador` para permissões de leitura nos dois arquivos.
  2. Teste: usuário contador não vê ações de escrita nem de aprovação.
- **Escopo — NÃO fazer:** não alterar o acesso por token do contador externo; não mexer em policies.
- **Arquivos/objetos esperados:** `src/hooks/AuthProvider.tsx`; `src/hooks/useUserEmpresas.ts`
- **Checklist de conclusão:**
  - [ ] `git grep -n "contador: 'financeiro'" src` → 0
  - [ ] Teste novo passa
  - [ ] CI da PR verde (checks obrigatórios da `main`)
  - [ ] PR mergeada na `main` (squash)
  - [ ] Deploy de produção na Vercel confirmado (id do deploy registrado)
  - [ ] Em produção: deploy pronto e o gate E2E crítico verde (não há usuário com papel contador hoje para conferir na tela)
  - [ ] Inventário atualizado: SEG-12 → resolvido (E105)
- **Evidência a anexar no fechamento:** link da PR, id do deploy da Vercel, saídas do checklist e a prova em produção.
- **Rollback:** reverter a PR (a Vercel publica a reversão).
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E106 — Testes negativos das funções públicas — webhooks e integrações

- **Rastreio:** SEG-13 (auditoria 14/12)
- **Onda / ordem:** Onda 6 · sem dependência de etapa anterior · paralelizável com E103, E104, E105
- **Objetivo de negócio:** toda função pública tem prova de que recusa quem não deveria entrar.
- **Tipo:** teste automatizado · **Risco:** R1 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** Item SEG-13: `supabase/config.toml` tem 68 linhas `verify_jwt = false`, todas com justificativa (gate em `scripts/security/test-supabase-config.py`). Existe matriz negativa para 4 webhooks; falta a suíte por função.
- **Escopo — fazer:**
  1. Para cada função pública de webhook e de integração: teste sem credencial (401/403) e com credencial errada (403).
  2. Anexar a tabela função × teste.
- **Escopo — NÃO fazer:** não alterar as funções; não chamar parceiro real.
- **Arquivos/objetos esperados:** testes novos ao lado das funções em `supabase/functions/<função>/`
- **Checklist de conclusão:**
  - [ ] Tabela função × teste anexada para o lote
  - [ ] Suíte Deno verde com os testes novos
  - [ ] CI da PR verde e PR mergeada na `main`
  - [ ] Inventário atualizado: SEG-13 → lote 1 coberto (E106); falta o lote 2 e a trava (E107)
- **Evidência a anexar no fechamento:** link da PR e log do CI com o teste novo rodando.
- **Rollback:** reverter a PR.
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E107 — Testes negativos das demais funções públicas e trava para função nova

- **Rastreio:** SEG-13 (auditoria 14/12)
- **Onda / ordem:** Onda 6 · depois de E106 · paralelizável com E104, E105, E109
- **Objetivo de negócio:** uma função pública nova não entra sem teste de recusa.
- **Tipo:** teste automatizado · **Risco:** R1 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** Continuação da E106. O gate estático fica em `src/lib/__tests__/edge-functions.security.test.ts`.
- **Escopo — fazer:**
  1. Cobrir as funções públicas restantes com o mesmo par de testes.
  2. Estender o gate: função com `verify_jwt = false` sem teste negativo reprova.
- **Escopo — NÃO fazer:** não alterar as funções.
- **Arquivos/objetos esperados:** testes novos em `supabase/functions/<função>/`; `src/lib/__tests__/edge-functions.security.test.ts`
- **Checklist de conclusão:**
  - [ ] Script anexado: 100% das linhas `verify_jwt = false` têm teste negativo
  - [ ] Gate estendido verde; reprova em PR de ensaio que adiciona função pública sem teste (id do run)
  - [ ] CI da PR verde e PR mergeada na `main`
  - [ ] Inventário atualizado: SEG-13 → resolvido (E107)
- **Evidência a anexar no fechamento:** link da PR e log do CI com o teste novo rodando.
- **Rollback:** reverter a PR.
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E108 — Lista de exceções e trava de filtro por empresa para funções que usam a chave de serviço

- **Rastreio:** SEG-14 (auditoria 14/12)
- **Onda / ordem:** Onda 6 · depois de E107 · paralelizável com E105, E109, E110
- **Objetivo de negócio:** um erro de filtro numa função que ignora o isolamento do banco passa a ser pego no CI.
- **Tipo:** teste automatizado · **Risco:** R1 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** Item SEG-14: em 25/12, 95 funções citam `SUPABASE_SERVICE_ROLE_KEY`. O gate `src/lib/__tests__/edge-functions.security.test.ts:5-16,163-230` exige prova de origem e mantém `FUNCOES_PRIVILEGIADAS_AUDITADAS`, mas não confere filtro por empresa. Não há documento de auditoria de isolamento dessas funções.
- **Escopo — fazer:**
  1. Estender o gate: função com chave de serviço ou filtra por empresa (padrão detectável) ou consta numa lista de exceções com motivo.
  2. As que hoje não filtram entram num baseline que não pode crescer.
  3. Registrar a auditoria em `docs/`.
- **Escopo — NÃO fazer:** não corrigir as funções do baseline aqui (anotar em "Achados fora de escopo"); não remover a chave de serviço.
- **Arquivos/objetos esperados:** `src/lib/__tests__/edge-functions.security.test.ts`; `docs/` (auditoria de isolamento das funções com chave de serviço)
- **Checklist de conclusão:**
  - [ ] Gate estendido verde, com lista de exceções e baseline commitados
  - [ ] PR de ensaio com função nova sem filtro e fora da lista reprova (id do run)
  - [ ] CI da PR verde e PR mergeada na `main`
  - [ ] Inventário atualizado: SEG-14 → resolvido (E108)
- **Evidência a anexar no fechamento:** link da PR e log do CI com o teste novo rodando.
- **Rollback:** reverter a PR.
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E109 — Conta de teste automatizado deixa de ler a empresa real

- **Rastreio:** SEG-21 (auditoria 14/12)
- **Onda / ordem:** Onda 6 · sem dependência de etapa anterior · paralelizável com E107, E108, E110
- **Objetivo de negócio:** nenhuma conta de teste com login ativo enxerga dado financeiro real.
- **Tipo:** segredo/configuração · **Risco:** R3 · **Esforço:** P · **Aprovação humana:** sim (registrada antes de aplicar/mergear)
- **Decisão pendente:** D20 (Conta de teste automatizado em produção) — etapa bloqueada até a resposta
- **Contexto mínimo (da auditoria):** Item SEG-21. O detalhe da falha não é repetido aqui porque o repositório é público: abrir o item em `docs/auditoria/orfaos-e-pendencias-2026-12-14/itens-213.csv`.
- **Escopo — fazer:**
  1. Opção A da D20: criar a empresa fictícia e mover o vínculo da conta de teste para ela.
  2. Ajustar o que os testes esperam, se rodarem contra produção.
- **Escopo — NÃO fazer:** não apagar usuário sem a D20 dizer; não alterar vínculo de usuário real.
- **Arquivos/objetos esperados:** vínculo de empresa da conta de teste (tabela `user_empresas`); secrets de E2E (só nomes)
- **Checklist de conclusão:**
  - [ ] Aprovação humana registrada (quem/quando) antes de alterar a configuração
  - [ ] Estado anterior registrado (só nomes e estados, nunca valor de segredo)
  - [ ] Consulta anexada: a conta de teste não tem vínculo ativo com empresa real
  - [ ] Gates E2E que usam a conta continuam verdes
  - [ ] Inventário atualizado: SEG-21 → resolvido (E109)
- **Evidência a anexar no fechamento:** registro da aprovação, estado antes e depois (sem valor de segredo) e a prova do comportamento.
- **Rollback:** restaurar o vínculo anterior registrado.
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E110 — Teste automatizado de recusa entre empresas no proxy do Asaas

- **Rastreio:** SEG-23 (auditoria 14/12)
- **Onda / ordem:** Onda 6 · sem dependência de etapa anterior · paralelizável com E108, E109, E112
- **Objetivo de negócio:** se alguém remover a guarda de empresa das cobranças, o CI acusa.
- **Tipo:** teste automatizado · **Risco:** R1 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** Item SEG-23. A #1358 (24/12) já provou o caso para `sefaz-manifestar`. Falta o do `asaas-proxy`: `index.test.ts:175-176` só simula a própria empresa.
- **Escopo — fazer:**
  1. Teste: usuário da empresa A pedindo recurso da empresa B recebe 403.
- **Escopo — NÃO fazer:** não alterar o proxy.
- **Arquivos/objetos esperados:** `supabase/functions/asaas-proxy/index.test.ts`
- **Checklist de conclusão:**
  - [ ] 🔄 Revalidado antes de começar: a #1358 cobriu metade do item depois da auditoria — fazer só o `asaas-proxy`
  - [ ] Teste novo passa
  - [ ] Com a guarda removida em branch de ensaio o teste falha (saída anexada)
  - [ ] CI da PR verde e PR mergeada na `main`
  - [ ] Inventário atualizado: SEG-23 → resolvido (E110)
- **Evidência a anexar no fechamento:** link da PR e log do CI com o teste novo rodando.
- **Rollback:** reverter a PR.
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E111 — Consulta de saldo do Asaas conforme a decisão de conta única ou por empresa

- **Rastreio:** SEG-24 (auditoria 14/12)
- **Onda / ordem:** Onda 6 · depois de E043 · paralelizável com E109, E112, E113
- **Objetivo de negócio:** o saldo da conta de cobrança só aparece para quem a decisão do dono disser.
- **Tipo:** edge-function · **Risco:** R2 · **Esforço:** P · **Aprovação humana:** só no deploy da função (`Production-Ops`)
- **Decisão pendente:** D18 (Asaas: uma conta para o grupo ou uma por empresa) — etapa bloqueada até a resposta
- **Contexto mínimo (da auditoria):** Item SEG-24: a policy de `asaas_config` foi resolvida (#843). O que resta do item é a ação de saldo (`asaas-proxy/index.ts:153-154`). Hoje há uma empresa só. O detalhe da falha não é repetido aqui porque o repositório é público: abrir o item em `docs/auditoria/orfaos-e-pendencias-2026-12-14/itens-213.csv`.
- **Escopo — fazer:**
  1. Opção A da D18 (conta única): registrar a decisão na documentação do proxy e restringir a ação ao papel definido.
  2. Opção B: vincular a consulta à empresa do usuário.
  3. Teste da ação conforme a opção.
- **Escopo — NÃO fazer:** não alterar as outras ações do proxy.
- **Arquivos/objetos esperados:** `supabase/functions/asaas-proxy/index.ts`; `supabase/functions/asaas-proxy/index.test.ts`
- **Checklist de conclusão:**
  - [ ] Teste novo passa conforme a opção de D18
  - [ ] A decisão está escrita no cabeçalho da ação ou em `docs/`
  - [ ] CI da PR verde (checks obrigatórios da `main`)
  - [ ] PR mergeada na `main` (squash)
  - [ ] Função implantada pelo `functions-deploy.yml` com aprovação em `Production-Ops` (id do run registrado)
  - [ ] Em produção: chamada de saldo por usuário fora da regra decidida devolve 403 (resposta anexada; usar conta de teste)
  - [ ] Inventário atualizado: SEG-24 → resolvido (E111)
- **Evidência a anexar no fechamento:** link da PR, id do run do `functions-deploy.yml`, saídas do checklist e a resposta real da função em produção.
- **Rollback:** reverter a PR e reimplantar a versão anterior da função pelo `functions-deploy.yml`.
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E112 — Login com Google pelo provedor nativo do Supabase

- **Rastreio:** SEG-27 (auditoria 14/12)
- **Onda / ordem:** Onda 6 · sem dependência de etapa anterior · paralelizável com E110, E111, E113
- **Objetivo de negócio:** o login com Google deixa de depender de um serviço de terceiro que pode ser desligado.
- **Tipo:** código-front · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim (registrada antes de aplicar/mergear)
- **Decisão pendente:** D22 (Login com Google) — etapa bloqueada até a resposta
- **Contexto mínimo (da auditoria):** `src/components/auth/LoginForm.tsx:9,61` chama o broker da Lovable para o Google; `package.json` traz `@lovable.dev/cloud-auth-js`; existe `src/integrations/lovable/index.ts`. Ninguém entra por Google hoje.
- **Escopo — fazer:**
  1. O dono cria as credenciais no Google Cloud e liga o provedor Google no painel Auth do Supabase.
  2. `LoginForm.tsx` passa a usar o OAuth nativo do Supabase.
  3. Remover o pacote e a pasta de integração da Lovable se nada mais os usar.
- **Escopo — NÃO fazer:** não registrar client secret em arquivo; não remover outros usos da integração Lovable sem conferir.
- **Arquivos/objetos esperados:** `src/components/auth/LoginForm.tsx`; `src/integrations/lovable/index.ts`; `package.json`; provedor Google no painel Auth do Supabase
- **Checklist de conclusão:**
  - [ ] PR aberta — sem mergear
  - [ ] Aprovação humana registrada na PR (quem/quando) antes do merge
  - [ ] `git grep -n "lovable.auth" src` → 0
  - [ ] Teste do botão de login com Google chama o cliente do Supabase
  - [ ] CI da PR verde (checks obrigatórios da `main`)
  - [ ] PR mergeada na `main` (squash)
  - [ ] Deploy de produção na Vercel confirmado (id do deploy registrado)
  - [ ] Em produção: uma conta de teste entra pelo botão do Google (captura de tela)
  - [ ] Inventário atualizado: SEG-27 → resolvido (E112)
- **Evidência a anexar no fechamento:** link da PR, id do deploy da Vercel, saídas do checklist e a prova em produção.
- **Rollback:** reverter a PR (a Vercel publica a reversão).
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E113 — Política de segurança de conteúdo sem `unsafe-inline`, com origens restritas e relatório de violações

- **Rastreio:** SEG-32 (auditoria 14/12)
- **Onda / ordem:** Onda 6 · sem dependência de etapa anterior · paralelizável com E111, E112, E114
- **Objetivo de negócio:** o navegador passa a barrar script injetado e a registrar as tentativas.
- **Tipo:** código-front · **Risco:** R2 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** Item SEG-32. A #1225 tirou o `unsafe-eval`. Em 25/12 restam no `vercel.json`: `unsafe-inline`, `img-src` amplo, hosts da Lovable e do Bitrix24 e nenhuma diretiva de relatório.
- **Escopo — fazer:**
  1. Retirar `unsafe-inline` de `script-src`, restringir `img-src` e remover os hosts que não são mais usados.
  2. Acrescentar diretiva de relatório de violações.
  3. Rodar os gates E2E contra o build.
- **Escopo — NÃO fazer:** não afrouxar outra diretiva; não remover host ainda em uso (conferir com `git grep`).
- **Arquivos/objetos esperados:** `vercel.json`
- **Checklist de conclusão:**
  - [ ] 🔄 Revalidado antes de começar: a #1225 mudou o arquivo depois da auditoria — partir da política atual
  - [ ] `git grep -n "unsafe-inline" vercel.json` → não aparece em `script-src`
  - [ ] Gates E2E verdes na PR
  - [ ] CI da PR verde (checks obrigatórios da `main`)
  - [ ] PR mergeada na `main` (squash)
  - [ ] Deploy de produção na Vercel confirmado (id do deploy registrado)
  - [ ] Em produção: `curl -sI` da página inicial mostra a política nova, com a diretiva de relatório (cabeçalho anexado)
  - [ ] Inventário atualizado: SEG-32 → resolvido (E113)
- **Evidência a anexar no fechamento:** link da PR, id do deploy da Vercel, saídas do checklist e a prova em produção.
- **Rollback:** reverter a PR (a Vercel publica a reversão).
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E114 — Bloqueio de tentativas de login feito no servidor

- **Rastreio:** SEG-33 (auditoria 14/12)
- **Onda / ordem:** Onda 6 · depois de E101 · paralelizável com E112, E113, E115
- **Objetivo de negócio:** quem tenta adivinhar senha é barrado mesmo sem passar pela tela.
- **Tipo:** segredo/configuração · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim (registrada antes de aplicar/mergear)
- **Decisão pendente:** D23 (Proteções de login no painel do Supabase: bloqueio de tentativas no servidor e senha vazada) — etapa bloqueada até a resposta
- **Contexto mínimo (da auditoria):** Item SEG-33. O detalhe da falha não é repetido aqui porque o repositório é público: abrir o item em `docs/auditoria/orfaos-e-pendencias-2026-12-14/itens-213.csv`. Ponto de partida no código: `src/pages/Auth.hooks.ts:211-214`; não há Auth Hook configurado em `config.toml`.
- **Escopo — fazer:**
  1. Migration com a função do hook de verificação de senha, reaproveitando a regra de bloqueio existente.
  2. O dono liga o hook no painel Auth do Supabase.
- **Escopo — NÃO fazer:** não mudar a regra de bloqueio (número de tentativas, tempo); não bloquear conta real no teste.
- **Arquivos/objetos esperados:** `supabase/migrations/<novo>_auth_hook_tentativas.sql`; Auth Hooks no painel do Supabase; `supabase/config.toml`
- **Checklist de conclusão:**
  - [ ] Aprovação humana registrada (quem/quando) antes de alterar a configuração
  - [ ] Estado anterior registrado (só nomes e estados, nunca valor de segredo)
  - [ ] Tentativas erradas pela API, direto, com conta de teste → bloqueio devolvido pelo servidor (respostas anexadas)
  - [ ] Login correto de conta não bloqueada continua funcionando (gate E2E crítico verde)
  - [ ] Inventário atualizado: SEG-33 → resolvido (E114)
- **Evidência a anexar no fechamento:** registro da aprovação, estado antes e depois (sem valor de segredo) e a prova do comportamento.
- **Rollback:** desligar o hook no painel e reverter a migration com a mesma aprovação.
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E115 — Segundo fator obrigatório para admin e aprovador (chave de configuração)

- **Rastreio:** SEG-34 (auditoria 14/12)
- **Onda / ordem:** Onda 6 · sem dependência de etapa anterior · paralelizável com E113, E114, E117
- **Objetivo de negócio:** com a senha roubada, ninguém age como admin sem o segundo fator.
- **Tipo:** segredo/configuração · **Risco:** R3 · **Esforço:** P · **Aprovação humana:** sim (registrada antes de aplicar/mergear)
- **Decisão pendente:** D19 (Segundo fator (MFA) obrigatório para admin e aprovador) — etapa bloqueada até a resposta
- **Contexto mínimo (da auditoria):** Item SEG-34. O detalhe da falha não é repetido aqui porque o repositório é público: abrir o item em `docs/auditoria/orfaos-e-pendencias-2026-12-14/itens-213.csv`. A chave `MFA_ADMIN_ENFORCED` é lida em `supabase/functions/_shared/auth-guard.ts:158-165`.
- **Escopo — fazer:**
  1. Conferir que todo admin e aprovador já tem segundo fator cadastrado; avisar quem não tem.
  2. O dono liga `MFA_ADMIN_ENFORCED`.
- **Escopo — NÃO fazer:** não ligar antes de todos os admins terem o fator (trancaria o acesso); não alterar o código.
- **Arquivos/objetos esperados:** secret `MFA_ADMIN_ENFORCED` (só o nome); fatores MFA dos usuários admin (leitura)
- **Checklist de conclusão:**
  - [ ] Aprovação humana registrada (quem/quando) antes de alterar a configuração
  - [ ] Estado anterior registrado (só nomes e estados, nunca valor de segredo)
  - [ ] Consulta anexada: todo admin/aprovador tem fator verificado
  - [ ] Em produção: chamada de admin sem segundo fator a uma função protegida devolve 403 (resposta anexada; conta de teste)
  - [ ] Inventário atualizado: SEG-34 → exigência ligada nas funções (E115); falta o banco (E116)
- **Evidência a anexar no fechamento:** registro da aprovação, estado antes e depois (sem valor de segredo) e a prova do comportamento.
- **Rollback:** voltar a configuração ao estado anterior registrado.
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E116 — Operações sensíveis exigem segundo fator também no banco

- **Rastreio:** SEG-34 (auditoria 14/12)
- **Onda / ordem:** Onda 6 · depois de E101, E115 · paralelizável com E114, E117, E118
- **Objetivo de negócio:** aprovar pagamento exige o segundo fator mesmo por fora da tela.
- **Tipo:** banco-DDL · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim (registrada antes de aplicar/mergear)
- **Decisão pendente:** D19 (Segundo fator (MFA) obrigatório para admin e aprovador) — etapa bloqueada até a resposta
- **Contexto mínimo (da auditoria):** Item SEG-34. O detalhe da falha não é repetido aqui porque o repositório é público: abrir o item em `docs/auditoria/orfaos-e-pendencias-2026-12-14/itens-213.csv`. Ponto de partida no front: `ProtectedRoute.tsx:37,61-71`.
- **Escopo — fazer:**
  1. Policies restritivas exigindo segundo fator nas operações sensíveis listadas no item (aprovação de pagamento e equivalentes).
  2. pgTAP: sessão sem segundo fator não aprova.
- **Escopo — NÃO fazer:** não aplicar antes da E115; não exigir segundo fator para leitura comum.
- **Arquivos/objetos esperados:** `supabase/migrations/<novo>_policies_aal2.sql`; `supabase/tests/sql/` (teste novo)
- **Checklist de conclusão:**
  - [ ] PR aberta com a migration (timestamp maior que o último da `main`) e o SQL de rollback no corpo — sem mergear
  - [ ] Estado anterior registrado na PR (consultas de antes; backup do dado afetado, se houver)
  - [ ] Aprovação humana registrada na PR (quem/quando) antes de aplicar
  - [ ] `SELECT count(*) FROM pg_policies WHERE qual ILIKE '%aal2%' OR with_check ILIKE '%aal2%'` = número de policies da PR
  - [ ] pgTAP novo verde
  - [ ] Migration aplicada em produção e versão presente no ledger (`supabase_migrations.schema_migrations`)
  - [ ] CI da PR verde e PR mergeada na `main`
  - [ ] Inventário atualizado: SEG-34 → resolvido (E116)
- **Evidência a anexar no fechamento:** link da PR, registro da aprovação, consultas de antes e depois e a versão no ledger.
- **Rollback:** executar o SQL de rollback da PR (com a mesma aprovação) e reverter a PR.
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E117 — Proteção contra senha vazada: conferir e ligar

- **Rastreio:** SEG-35 (auditoria 14/12)
- **Onda / ordem:** Onda 6 · depois de E002 · paralelizável com E115, E116, E118
- **Objetivo de negócio:** ninguém entra com uma senha que já vazou na internet.
- **Tipo:** segredo/configuração · **Risco:** R3 · **Esforço:** P · **Aprovação humana:** sim (registrada antes de aplicar/mergear)
- **Decisão pendente:** D23 (Proteções de login no painel do Supabase: bloqueio de tentativas no servidor e senha vazada) — etapa bloqueada até a resposta
- **Contexto mínimo (da auditoria):** Item SEG-35: a parte de policies foi resolvida; a proteção contra senha vazada fica no painel Auth e não pôde ser conferida (sem acesso aos advisors).
- **Escopo — fazer:**
  1. Conferir o estado da opção (painel ou advisors, conforme o acesso da E002).
  2. Se desligada, o dono liga.
- **Escopo — NÃO fazer:** não alterar outras opções de Auth.
- **Arquivos/objetos esperados:** opção "Leaked password protection" no painel Auth do Supabase; advisors do projeto (leitura)
- **Checklist de conclusão:**
  - [ ] Aprovação humana registrada (quem/quando) antes de alterar a configuração
  - [ ] Estado anterior registrado (só nomes e estados, nunca valor de segredo)
  - [ ] Estado da opção registrado antes e depois (captura do dono ou saída dos advisors)
  - [ ] Advisors sem pendência de Auth sobre senha vazada
  - [ ] Inventário atualizado: SEG-35 → resolvido (E117)
- **Evidência a anexar no fechamento:** registro da aprovação, estado antes e depois (sem valor de segredo) e a prova do comportamento.
- **Rollback:** voltar a configuração ao estado anterior registrado.
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E118 — Levantar as funções que dependem de ignorar o isolamento antes de forçá-lo

- **Rastreio:** SEG-36 (auditoria 14/12)
- **Onda / ordem:** Onda 6 · depois de E101 · paralelizável com E115, E116, E117
- **Objetivo de negócio:** saber o que quebraria antes de forçar o isolamento em todas as tabelas.
- **Tipo:** verificação (somente leitura) · **Risco:** R0 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** Item SEG-36. O detalhe da falha não é repetido aqui porque o repositório é público: abrir o item em `docs/auditoria/orfaos-e-pendencias-2026-12-14/itens-213.csv`. Forçar o isolamento nas tabelas que ainda não o têm pode quebrar funções que rodam como dono da tabela.
- **Escopo — fazer:**
  1. Contar as tabelas de `public` com e sem isolamento forçado.
  2. Listar, por tabela sem isolamento forçado, as funções `SECURITY DEFINER` que a leem ou gravam e os crons que as chamam.
  3. Separar as tabelas em dois lotes: financeiras e demais; marcar as que precisam de policy para o papel de serviço.
- **Escopo — NÃO fazer:** não alterar nada em produção.
- **Arquivos/objetos esperados:** catálogo do banco de produção (leitura); `docs/plano-execucao-2026-12-25/evidencias/force-rls-dependencias.md` (novo)
- **Checklist de conclusão:**
  - [ ] Tabela tabela × funções × crons anexada
  - [ ] Lotes definidos e riscos por tabela registrados
  - [ ] Fluxo: seguir para E119
  - [ ] Resultado registrado nesta etapa + decisão de fluxo (seguir para a etapa indicada ou fechar o item)
  - [ ] Inventário atualizado: SEG-36 → levantamento feito (E118); fecha em E120
- **Evidência a anexar no fechamento:** saídas do checklist e a decisão de fluxo.
- **Rollback:** não se aplica (somente leitura).
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E119 — Isolamento forçado nas tabelas financeiras

- **Rastreio:** SEG-36 (auditoria 14/12)
- **Onda / ordem:** Onda 6 · depois de E118 · paralelizável com E117, E121, E122
- **Objetivo de negócio:** nem as funções que rodam como dono enxergam dado financeiro de outra empresa.
- **Tipo:** banco-DDL · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim (registrada antes de aplicar/mergear)
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** Item SEG-36. A E118 entrega o lote financeiro e as policies que precisam existir antes.
- **Escopo — fazer:**
  1. Criar as policies que o levantamento apontou como necessárias.
  2. `ALTER TABLE ... FORCE ROW LEVEL SECURITY` nas tabelas do lote financeiro.
  3. Acompanhar por 24 h os crons e as funções que tocam o lote.
- **Escopo — NÃO fazer:** não forçar tabela fora do lote; não aplicar em horário de fechamento financeiro.
- **Arquivos/objetos esperados:** `supabase/migrations/<novo>_force_rls_financeiro.sql`
- **Checklist de conclusão:**
  - [ ] PR aberta com a migration (timestamp maior que o último da `main`) e o SQL de rollback no corpo — sem mergear
  - [ ] Estado anterior registrado na PR (consultas de antes; backup do dado afetado, se houver)
  - [ ] Aprovação humana registrada na PR (quem/quando) antes de aplicar
  - [ ] `SELECT count(*) FROM pg_class c WHERE c.relnamespace = 'public'::regnamespace AND c.relkind = 'r' AND c.relforcerowsecurity` = contagem da E118 + tabelas do lote
  - [ ] Gate E2E financeiro verde depois de aplicar
  - [ ] Crons que tocam o lote com sucesso nas 24 h seguintes (`cron.job_run_details`)
  - [ ] Migration aplicada em produção e versão presente no ledger (`supabase_migrations.schema_migrations`)
  - [ ] CI da PR verde e PR mergeada na `main`
- **Evidência a anexar no fechamento:** link da PR, registro da aprovação, consultas de antes e depois e a versão no ledger.
- **Rollback:** `ALTER TABLE ... NO FORCE ROW LEVEL SECURITY` nas tabelas do lote, com a mesma aprovação.
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E120 — Isolamento forçado nas demais tabelas

- **Rastreio:** SEG-36 (auditoria 14/12)
- **Onda / ordem:** Onda 6 · depois de E119 · paralelizável com E117, E121, E122
- **Objetivo de negócio:** o isolamento entre empresas vale para todas as tabelas, sem exceção escondida.
- **Tipo:** banco-DDL · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim (registrada antes de aplicar/mergear)
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** Item SEG-36. Continuação da E119 para o segundo lote da E118.
- **Escopo — fazer:**
  1. Repetir o procedimento da E119 para as demais tabelas.
  2. Tabela que não puder ser forçada fica como exceção justificada na PR.
- **Escopo — NÃO fazer:** não forçar tabela marcada como exceção sem resolver a dependência.
- **Arquivos/objetos esperados:** `supabase/migrations/<novo>_force_rls_demais.sql`
- **Checklist de conclusão:**
  - [ ] PR aberta com a migration (timestamp maior que o último da `main`) e o SQL de rollback no corpo — sem mergear
  - [ ] Estado anterior registrado na PR (consultas de antes; backup do dado afetado, se houver)
  - [ ] Aprovação humana registrada na PR (quem/quando) antes de aplicar
  - [ ] Tabelas de `public` sem isolamento forçado = lista de exceções justificadas na PR (consulta anexada)
  - [ ] Crons e gates E2E verdes nas 24 h seguintes
  - [ ] Migration aplicada em produção e versão presente no ledger (`supabase_migrations.schema_migrations`)
  - [ ] CI da PR verde e PR mergeada na `main`
  - [ ] Inventário atualizado: SEG-36 → resolvido (E120)
- **Evidência a anexar no fechamento:** link da PR, registro da aprovação, consultas de antes e depois e a versão no ledger.
- **Rollback:** `ALTER TABLE ... NO FORCE ROW LEVEL SECURITY` nas tabelas do lote, com a mesma aprovação.
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E121 — Reenvio de webhook passa a assinar com data e número único

- **Rastreio:** INT-05 (auditoria 14/12)
- **Onda / ordem:** Onda 6 · sem dependência de etapa anterior · paralelizável com E119, E120, E123
- **Objetivo de negócio:** o reenvio de avisos continua funcionando quando o modo antigo for desligado.
- **Tipo:** edge-function · **Risco:** R2 · **Esforço:** P · **Aprovação humana:** só no deploy da função (`Production-Ops`)
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** Item INT-05: `_shared/webhook-auth.ts` já tem o formato novo; `webhook-retry-worker/index.ts:81-88` ainda reenvia no formato antigo. Desligar o modo antigo sem ajustar o worker quebraria o reenvio.
- **Escopo — fazer:**
  1. O worker passa a assinar no formato novo.
  2. Teste: o reenvio é aceito por `authenticateWebhook` com o modo antigo desligado.
- **Escopo — NÃO fazer:** não desligar o modo antigo aqui (E122).
- **Arquivos/objetos esperados:** `supabase/functions/webhook-retry-worker/index.ts`
- **Checklist de conclusão:**
  - [ ] Teste novo passa (reenvio aceito com o modo antigo desligado)
  - [ ] CI da PR verde (checks obrigatórios da `main`)
  - [ ] PR mergeada na `main` (squash)
  - [ ] Função implantada pelo `functions-deploy.yml` com aprovação em `Production-Ops` (id do run registrado)
  - [ ] Em produção: um reenvio de teste é aceito pela função de destino (log anexado)
  - [ ] Inventário atualizado: INT-05 → worker pronto (E121); falta desligar o modo antigo (E122)
- **Evidência a anexar no fechamento:** link da PR, id do run do `functions-deploy.yml`, saídas do checklist e a resposta real da função em produção.
- **Rollback:** reverter a PR e reimplantar a versão anterior da função pelo `functions-deploy.yml`.
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E122 — Desligar os modos antigos de autenticação dos webhooks

- **Rastreio:** INT-05, INT-10 (auditoria 14/12)
- **Onda / ordem:** Onda 6 · depois de E083, E121 · paralelizável com E120, E123, E124
- **Objetivo de negócio:** um aviso interceptado não pode mais ser reenviado e aceito.
- **Tipo:** segredo/configuração · **Risco:** R3 · **Esforço:** P · **Aprovação humana:** sim (registrada antes de aplicar/mergear)
- **Decisão pendente:** D24 (Desligar os modos antigos de autenticação dos webhooks) — etapa bloqueada até a resposta
- **Contexto mínimo (da auditoria):** Itens INT-05 e INT-10: os dois modos antigos ficam ligados por padrão e são desligados por secret (`WEBHOOK_AUTH_LEGADO` e `N8N_CALLBACK_SEGREDO_ESTATICO`).
- **Escopo — fazer:**
  1. Confirmar com o dono que Bling, WhatsApp e N8N já enviam no formato novo.
  2. O dono define os dois secrets como desligado.
  3. Acompanhar os logs por 24 h.
- **Escopo — NÃO fazer:** não desligar antes da E121; não registrar valor de segredo.
- **Arquivos/objetos esperados:** secrets `WEBHOOK_AUTH_LEGADO` e `N8N_CALLBACK_SEGREDO_ESTATICO` (só nomes)
- **Checklist de conclusão:**
  - [ ] Aprovação humana registrada (quem/quando) antes de alterar a configuração
  - [ ] Estado anterior registrado (só nomes e estados, nunca valor de segredo)
  - [ ] Chamada de teste no formato antigo → 401; no formato novo → 2xx (respostas anexadas)
  - [ ] Nenhum erro de autenticação de Bling, WhatsApp ou N8N nos logs das 24 h seguintes
  - [ ] Inventário atualizado: INT-05 → resolvido (E122)
  - [ ] Inventário atualizado: INT-10 → modo antigo desligado (E122); falta a documentação (E195)
- **Evidência a anexar no fechamento:** registro da aprovação, estado antes e depois (sem valor de segredo) e a prova do comportamento.
- **Rollback:** o dono volta os dois secrets ao estado anterior.
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E123 — Webhook do Asaas usa a autenticação unificada

- **Rastreio:** INT-07 (auditoria 14/12)
- **Onda / ordem:** Onda 6 · depois de E043 · paralelizável com E121, E122, E124
- **Objetivo de negócio:** a origem dos avisos de pagamento é conferida do mesmo jeito que a dos outros parceiros.
- **Tipo:** edge-function · **Risco:** R2 · **Esforço:** P · **Aprovação humana:** só no deploy da função (`Production-Ops`)
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** Item INT-07: `asaas-webhook/index.ts` faz checagem própria do token (em 25/12, por volta de `:102-110`); Bling e WhatsApp usam `authenticateWebhook`.
- **Escopo — fazer:**
  1. `asaas-webhook` passa a usar `authenticateWebhook`.
  2. Teste: token inválido → 401; válido → segue.
- **Escopo — NÃO fazer:** não alterar o tratamento dos eventos (E043); não mudar o nome do secret.
- **Arquivos/objetos esperados:** `supabase/functions/asaas-webhook/index.ts`
- **Checklist de conclusão:**
  - [ ] `git grep -n "authenticateWebhook" supabase/functions/asaas-webhook/index.ts` ≥ 1
  - [ ] Teste novo passa
  - [ ] CI da PR verde (checks obrigatórios da `main`)
  - [ ] PR mergeada na `main` (squash)
  - [ ] Função implantada pelo `functions-deploy.yml` com aprovação em `Production-Ops` (id do run registrado)
  - [ ] Em produção: chamada sem token ao webhook devolve 401 (resposta anexada)
  - [ ] Inventário atualizado: INT-07 → resolvido (E123)
- **Evidência a anexar no fechamento:** link da PR, id do run do `functions-deploy.yml`, saídas do checklist e a resposta real da função em produção.
- **Rollback:** reverter a PR e reimplantar a versão anterior da função pelo `functions-deploy.yml`.
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E124 — Teto mensal de gasto com IA

- **Rastreio:** IA-02 (auditoria 14/12)
- **Onda / ordem:** Onda 6 · depois de E039 · paralelizável com E121, E122, E123
- **Objetivo de negócio:** o custo de IA não passa do valor que o dono definiu.
- **Tipo:** edge-function · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim (registrada antes de aplicar/mergear)
- **Decisão pendente:** D25 (Teto mensal de gasto com IA (é a D11 da matriz antiga)) — etapa bloqueada até a resposta
- **Contexto mínimo (da auditoria):** IA-02: o limite por requisição foi resolvido (#1015, `checkRateLimit` em 16 das 17 funções). Falta o teto global de custo; a decisão está aberta (D11 da matriz antiga, aqui D25).
- **Escopo — fazer:**
  1. Registrar o consumo mensal por chamada de IA — ⚠️ se precisar de tabela nova, a migration entra nesta PR, com aprovação.
  2. Ao chegar a 80% do teto, avisar; a 100%, aplicar a regra escolhida em D25.
  3. Teste: acima do teto a função responde com a recusa prevista.
- **Escopo — NÃO fazer:** não mudar o limite por requisição; não trocar de provedor.
- **Arquivos/objetos esperados:** `supabase/functions/_shared/` (controle de teto); `supabase/migrations/<novo>_ia_consumo_mensal.sql` ⚠️ se necessário
- **Checklist de conclusão:**
  - [ ] PR aberta — sem mergear
  - [ ] Aprovação humana registrada na PR (quem/quando) antes do merge
  - [ ] Teste novo passa (aviso a 80%, regra de D25 a 100%)
  - [ ] O valor do teto vem de configuração, não de constante no código
  - [ ] CI da PR verde (checks obrigatórios da `main`)
  - [ ] PR mergeada na `main` (squash)
  - [ ] Função implantada pelo `functions-deploy.yml` com aprovação em `Production-Ops` (id do run registrado)
  - [ ] Em produção: uma chamada de IA de teste incrementa o consumo do mês (consulta antes e depois anexada)
  - [ ] Inventário atualizado: IA-02 → resolvido (E124)
- **Evidência a anexar no fechamento:** link da PR, id do run do `functions-deploy.yml`, saídas do checklist e a resposta real da função em produção.
- **Rollback:** reverter a PR e reimplantar a versão anterior da função pelo `functions-deploy.yml`.
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E125 — Verificação da Onda 6 em produção

- **Rastreio:** IDs verificados na onda: SEG-01, SEG-03, SEG-05, SEG-06, SEG-09, SEG-12, SEG-13, SEG-14, SEG-21, SEG-23, SEG-24, SEG-27, SEG-32, SEG-33, SEG-34, SEG-35, SEG-36, INT-05, INT-10, INT-07, IA-02 (auditoria 14/12)
- **Onda / ordem:** Onda 6 · depois de E095–E124 · sequencial
- **Objetivo de negócio:** confirmar que o isolamento e as proteções de acesso estão valendo antes de liberar a onda seguinte.
- **Tipo:** verificação (somente leitura) · **Risco:** R0 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** Fecha a Onda 6 (E095–E124).
- **Escopo — fazer:**
  1. Repetir em produção o item de comportamento do checklist de cada etapa concluída da onda.
  2. Rodar na `main` os gates de isolamento (`scripts/integrity/16_isolamento_empresa.sql`, pgTAP de isolamento) e os gates de segurança das funções.
  3. Registrar o resultado, etapa a etapa, e o motivo de cada bloqueada (D17 a D25).
- **Escopo — NÃO fazer:** não corrigir nada aqui; não publicar detalhe de falha de segurança no registro.
- **Arquivos/objetos esperados:** `docs/plano-execucao-2026-12-25/plano_200_etapas.csv`
- **Checklist de conclusão:**
  - [ ] Gates de isolamento e de segurança das funções verdes no último merge da `main` (ids registrados)
  - [ ] Crons das últimas 24 h sem falha nova depois do isolamento forçado (`cron.job_run_details`)
  - [ ] Toda etapa E095–E124 está `✅ concluída` ou `⛔ bloqueada — motivo` no CSV
  - [ ] Resultado registrado nesta etapa + decisão de fluxo (seguir para a etapa indicada ou fechar o item)
  - [ ] Inventário atualizado: situação de cada ID da onda conferida na matriz
- **Evidência a anexar no fechamento:** saídas do checklist e a decisão de fluxo.
- **Rollback:** não se aplica (somente leitura).
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

---

## Onda 7 — Títulos, caixa, cobrança e contabilidade fecham sem duplicar, sem sumir e com rastro (E126–E160)

### E126 — Relatório de prazo de recebimento usa o vocabulário atual de status

- **Rastreio:** CP-02 (auditoria 14/12)
- **Onda / ordem:** Onda 7 · depois de E005 · paralelizável com E127, E128, E129
- **Objetivo de negócio:** o aging para de contar títulos pagos e cancelados como em aberto.
- **Tipo:** banco-DDL · **Risco:** R3 · **Esforço:** P · **Aprovação humana:** sim (registrada antes de aplicar/mergear)
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** Em produção `vw_dso_aging` ainda filtra `WHERE cr.status <> 'recebido'` (reconferido em 25/12). Como 'recebido' não existe mais no `CHECK` de `contas_receber` (pendente, pago, vencido, cancelado, parcial, em_acordo), a view inclui pagos e cancelados. Ela está exposta pela API; o hook `useDSOAging` (`useViews.ts:73-78`) não tem tela.
- **Escopo — fazer:**
  1. Migration que recria a view (com `security_invoker = true`) filtrando pelos status em aberto do vocabulário atual.
- **Escopo — NÃO fazer:** não alterar o `CHECK` nem os gatilhos; não criar tela para o hook.
- **Arquivos/objetos esperados:** `supabase/migrations/<novo>_vw_dso_aging_status.sql`; view `public.vw_dso_aging`
- **Checklist de conclusão:**
  - [ ] PR aberta com a migration (timestamp maior que o último da `main`) e o SQL de rollback no corpo — sem mergear
  - [ ] Estado anterior registrado na PR (consultas de antes; backup do dado afetado, se houver)
  - [ ] Aprovação humana registrada na PR (quem/quando) antes de aplicar
  - [ ] `SELECT pg_get_viewdef('public.vw_dso_aging'::regclass)` não contém 'recebido'
  - [ ] Consulta comparativa anexada: nenhum título `pago` ou `cancelado` aparece na view
  - [ ] Migration aplicada em produção e versão presente no ledger (`supabase_migrations.schema_migrations`)
  - [ ] CI da PR verde e PR mergeada na `main`
  - [ ] Inventário atualizado: CP-02 → view corrigida (E126); falta o resíduo do front (E127)
- **Evidência a anexar no fechamento:** link da PR, registro da aprovação, consultas de antes e depois e a versão no ledger.
- **Rollback:** executar o SQL de rollback da PR (com a mesma aprovação) e reverter a PR.
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E127 — Front deixa de testar status de título que não existem mais

- **Rastreio:** CP-02 (auditoria 14/12)
- **Onda / ordem:** Onda 7 · sem dependência de etapa anterior · paralelizável com E126, E128, E129
- **Objetivo de negócio:** telas e relatórios leem um vocabulário só de status.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** O vocabulário único está em `src/lib/financeiro/status-titulo.ts`, mas o front ainda testa 'recebido' e 'atrasado' em `useContasReceberLogic.calculos.ts:30-108`, `BaixaAutomaticaDialog.tsx:162,374` e `VincularManualmenteDialog.tsx:82` (41 linhas com 'recebido' em `src` em 25/12, 10 delas nesses três arquivos). A auditoria classifica como resíduo inofensivo.
- **Escopo — fazer:**
  1. Trocar os testes de 'recebido'/'atrasado' pelos valores de `status-titulo.ts` nos três arquivos.
  2. Listar na PR as ocorrências que são só rótulo de tela e ficam.
- **Escopo — NÃO fazer:** não mexer no gatilho do banco, que ainda lista os dois valores; não alterar regra de cálculo.
- **Arquivos/objetos esperados:** `src/hooks/useContasReceberLogic.calculos.ts`; `src/components/contas-receber/BaixaAutomaticaDialog.tsx`; `src/components/contas-receber/VincularManualmenteDialog.tsx`
- **Checklist de conclusão:**
  - [ ] `git grep -n -E "'recebido'|'atrasado'" -- <os três arquivos>` → 0, salvo rótulos listados na PR
  - [ ] `bun run test:run` verde
  - [ ] CI da PR verde (checks obrigatórios da `main`)
  - [ ] PR mergeada na `main` (squash)
  - [ ] Deploy de produção na Vercel confirmado (id do deploy registrado)
  - [ ] Em produção: os totais de contas a receber da tela não mudam em relação a antes do deploy para o mesmo filtro (valores anexados)
  - [ ] Inventário atualizado: CP-02 → resolvido (E127)
- **Evidência a anexar no fechamento:** link da PR, id do deploy da Vercel, saídas do checklist e a prova em produção.
- **Rollback:** reverter a PR (a Vercel publica a reversão).
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E128 — Acordo de parcelamento dá baixa pela rotina única, não por gravação direta

- **Rastreio:** CP-03 (auditoria 14/12)
- **Onda / ordem:** Onda 7 · depois de E043 · paralelizável com E126, E127, E130
- **Objetivo de negócio:** o valor recebido de um título vem só do que entrou no caixa.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** CP-03: as telas principais usam as RPCs de baixa, mas restam escritores diretos. Um deles: `useAcordosParcelamento.ts` grava `contas_receber` com status 'pago' e `valor_recebido` direto do navegador (`:326-333` na auditoria; em 25/12 há gravação de status 'pago' em `:153` — ⚠️ confirmar a linha).
- **Escopo — fazer:**
  1. Trocar a gravação direta pela RPC `registrar_recebimento_titulo`.
  2. Teste: quitar acordo gera movimentação e não grava `valor_recebido` direto.
- **Escopo — NÃO fazer:** não alterar a regra do acordo (parcelas, juros).
- **Arquivos/objetos esperados:** `src/hooks/useAcordosParcelamento.ts`
- **Checklist de conclusão:**
  - [ ] `git grep -n "valor_recebido" src/hooks/useAcordosParcelamento.ts` → nenhuma gravação direta
  - [ ] Teste novo passa
  - [ ] CI da PR verde (checks obrigatórios da `main`)
  - [ ] PR mergeada na `main` (squash)
  - [ ] Deploy de produção na Vercel confirmado (id do deploy registrado)
  - [ ] Em produção: quitar uma parcela de acordo de teste gera uma movimentação de caixa (`SELECT` anexado) — ⚠️ usar dado de teste aprovado ou o staging
  - [ ] Inventário atualizado: CP-03 → escritor dos acordos eliminado (E128); falta a conciliação (E129)
- **Evidência a anexar no fechamento:** link da PR, id do deploy da Vercel, saídas do checklist e a prova em produção.
- **Rollback:** reverter a PR (a Vercel publica a reversão).
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E129 — Aceitar sugestão de conciliação dá baixa pela rotina única e respeita o status do título

- **Rastreio:** CP-03, CP-04 (auditoria 14/12)
- **Onda / ordem:** Onda 7 · depois de E053, E128 · paralelizável com E127, E130, E131
- **Objetivo de negócio:** um título cancelado não vira pago pela tela de conciliação.
- **Tipo:** edge-function · **Risco:** R2 · **Esforço:** M · **Aprovação humana:** só no deploy da função (`Production-Ops`)
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** `asaas-proxy/index.ts:1481-1484` (ação `aceitar_sugestao_conciliacao`, disparada por `useAsaas.ts:335`) faz `UPDATE` para 'pago' com a chave de serviço, sem `valor_recebido` e sem filtrar o status atual. CP-04: o gatilho de transição ignora chamadas sem usuário, então esse caminho passa por cima da máquina de estados.
- **Escopo — fazer:**
  1. A ação passa a chamar `registrar_recebimento_titulo` com o valor da transação.
  2. Recusar título cancelado ou já pago.
  3. Testes: cancelado → erro; aceito → movimentação com o valor da transação.
- **Escopo — NÃO fazer:** não alterar o gatilho de transição; não mexer nas outras ações do proxy.
- **Arquivos/objetos esperados:** `supabase/functions/asaas-proxy/index.ts`
- **Checklist de conclusão:**
  - [ ] Testes novos passam (cancelado recusado; valor gravado pela RPC)
  - [ ] `git grep -n "status: 'pago'" supabase/functions/asaas-proxy/index.ts` → nenhuma gravação direta em `contas_receber`
  - [ ] CI da PR verde (checks obrigatórios da `main`)
  - [ ] PR mergeada na `main` (squash)
  - [ ] Função implantada pelo `functions-deploy.yml` com aprovação em `Production-Ops` (id do run registrado)
  - [ ] Em produção: aceitar uma sugestão de teste grava a movimentação e o título fica `pago` com valor (`SELECT` anexado) — ⚠️ depende de credencial Asaas (D01) ou do staging
  - [ ] Inventário atualizado: CP-03 → resolvido (E129)
  - [ ] Inventário atualizado: CP-04 → resolvido (E129)
- **Evidência a anexar no fechamento:** link da PR, id do run do `functions-deploy.yml`, saídas do checklist e a resposta real da função em produção.
- **Rollback:** reverter a PR e reimplantar a versão anterior da função pelo `functions-deploy.yml`.
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E130 — Banco recusa a exclusão física de títulos e guarda o motivo do cancelamento

- **Rastreio:** CP-05 (auditoria 14/12)
- **Onda / ordem:** Onda 7 · depois de E126 · paralelizável com E127, E128, E129
- **Objetivo de negócio:** um título não pode ser apagado por fora da tela, e todo cancelamento tem motivo.
- **Tipo:** banco-DDL · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim (registrada antes de aplicar/mergear)
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** O front já usa exclusão lógica (`useContasPagar.ts:270`, `useContasReceberLogic.ts:194`), mas o banco ainda aceita `DELETE`: `authenticated` tem o privilégio e as policies `*_tenant_rw` são `ALL`. Não existe `motivo_cancelamento` em `contas_pagar` nem em `contas_receber`.
- **Escopo — fazer:**
  1. Migration que retira o `DELETE` de `authenticated` nas duas tabelas e separa a policy de escrita para não cobrir `DELETE`.
  2. Coluna `motivo_cancelamento` nas duas tabelas.
  3. Conferir antes as rotinas que apagam título (limpezas, testes) — ⚠️ listar na PR.
- **Escopo — NÃO fazer:** não apagar nem alterar título existente; não tornar o motivo obrigatório para os já cancelados.
- **Arquivos/objetos esperados:** `supabase/migrations/<novo>_titulos_sem_delete_motivo.sql`; tabelas `contas_pagar` e `contas_receber`; `src/integrations/supabase/types.ts`
- **Checklist de conclusão:**
  - [ ] PR aberta com a migration (timestamp maior que o último da `main`) e o SQL de rollback no corpo — sem mergear
  - [ ] Estado anterior registrado na PR (consultas de antes; backup do dado afetado, se houver)
  - [ ] Aprovação humana registrada na PR (quem/quando) antes de aplicar
  - [ ] `SELECT has_table_privilege('authenticated', 'public.contas_pagar', 'DELETE'), has_table_privilege('authenticated', 'public.contas_receber', 'DELETE')` → false, false
  - [ ] `SELECT count(*) FROM information_schema.columns WHERE column_name = 'motivo_cancelamento' AND table_name IN ('contas_pagar','contas_receber')` → 2
  - [ ] Migration aplicada em produção e versão presente no ledger (`supabase_migrations.schema_migrations`)
  - [ ] CI da PR verde e PR mergeada na `main`
  - [ ] Inventário atualizado: CP-05 → banco protegido (E130); falta a tela exigir o motivo (E131)
- **Evidência a anexar no fechamento:** link da PR, registro da aprovação, consultas de antes e depois e a versão no ledger.
- **Rollback:** executar o SQL de rollback da PR (com a mesma aprovação) e reverter a PR.
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E131 — Cancelar título exige motivo, na tela individual e em massa

- **Rastreio:** CP-05 (auditoria 14/12)
- **Onda / ordem:** Onda 7 · depois de E130 · paralelizável com E128, E129, E132
- **Objetivo de negócio:** todo cancelamento fica com o porquê registrado.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** O cancelamento em massa (`useContasReceberLogic.ts:400`) e o individual só gravam `status = 'cancelado'`. A coluna vem da E130.
- **Escopo — fazer:**
  1. Pedir o motivo nos diálogos de cancelamento (individual e em massa, pagar e receber) e gravá-lo.
  2. Teste: cancelar sem motivo não grava.
- **Escopo — NÃO fazer:** não mudar a regra de quem pode cancelar.
- **Arquivos/objetos esperados:** `src/hooks/useContasReceberLogic.ts`; `src/hooks/useContasPagarLogic.ts`; diálogos de cancelamento ⚠️ confirmar caminhos
- **Checklist de conclusão:**
  - [ ] Teste novo passa (sem motivo não cancela)
  - [ ] CI da PR verde (checks obrigatórios da `main`)
  - [ ] PR mergeada na `main` (squash)
  - [ ] Deploy de produção na Vercel confirmado (id do deploy registrado)
  - [ ] Em produção: cancelar um título de teste grava o motivo (`SELECT motivo_cancelamento` anexado)
  - [ ] Inventário atualizado: CP-05 → resolvido (E131)
- **Evidência a anexar no fechamento:** link da PR, id do deploy da Vercel, saídas do checklist e a prova em produção.
- **Rollback:** reverter a PR (a Vercel publica a reversão).
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E132 — Rotina de estorno de baixa manual

- **Rastreio:** CP-06 (auditoria 14/12)
- **Onda / ordem:** Onda 7 · depois de E130 · paralelizável com E128, E129, E131
- **Objetivo de negócio:** um pagamento ou recebimento lançado por engano pode ser desfeito de forma controlada.
- **Tipo:** banco-DDL · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim (registrada antes de aplicar/mergear)
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** Não há estorno de baixa manual. Existe só a reversão de baixa vinda da conciliação (`desfazer_conciliacao_manual`, que marca a movimentação e reabre o título).
- **Escopo — fazer:**
  1. RPC de estorno para pagar e receber: marca a movimentação como estornada (não apaga), devolve o título ao estado anterior, exige motivo, usa o lock otimista das baixas e respeita `empresa_acessivel`.
  2. Só admin e financeiro executam.
  3. pgTAP: baixa → estorno → título volta; segunda chamada → erro; outra empresa → recusado.
- **Escopo — NÃO fazer:** não apagar movimentação; não implementar nota de crédito (E134).
- **Arquivos/objetos esperados:** `supabase/migrations/<novo>_estornar_baixa_titulo.sql`; `supabase/tests/sql/` (teste novo); `src/integrations/supabase/types.ts`
- **Checklist de conclusão:**
  - [ ] PR aberta com a migration (timestamp maior que o último da `main`) e o SQL de rollback no corpo — sem mergear
  - [ ] Estado anterior registrado na PR (consultas de antes; backup do dado afetado, se houver)
  - [ ] Aprovação humana registrada na PR (quem/quando) antes de aplicar
  - [ ] pgTAP novo verde (estorno, repetição, outra empresa)
  - [ ] `SELECT count(*) FROM pg_proc WHERE proname LIKE 'estornar_%titulo%'` ≥ 1 — ⚠️ nome final conforme a PR
  - [ ] Migration aplicada em produção e versão presente no ledger (`supabase_migrations.schema_migrations`)
  - [ ] CI da PR verde e PR mergeada na `main`
  - [ ] Inventário atualizado: CP-06 → rotina de estorno (E132); faltam as telas (E133) e a nota de crédito (E134)
- **Evidência a anexar no fechamento:** link da PR, registro da aprovação, consultas de antes e depois e a versão no ledger.
- **Rollback:** executar o SQL de rollback da PR (com a mesma aprovação) e reverter a PR.
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E133 — Estorno disponível nas telas de contas a pagar e a receber

- **Rastreio:** CP-06 (auditoria 14/12)
- **Onda / ordem:** Onda 7 · depois de E131–E132 · paralelizável com E129, E135, E136
- **Objetivo de negócio:** o financeiro desfaz uma baixa errada sem pedir a um desenvolvedor.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** A rotina vem da E132. Hoje só a tela de conciliação tem "desfazer".
- **Escopo — fazer:**
  1. Ação "estornar baixa" no detalhe do título (pagar e receber), com motivo obrigatório e confirmação.
  2. Teste: a ação chama a RPC com o motivo e a versão do título.
- **Escopo — NÃO fazer:** não permitir estorno em massa; não esconder o histórico da baixa estornada.
- **Arquivos/objetos esperados:** telas de detalhe de contas a pagar e a receber ⚠️ confirmar caminhos; `src/hooks/useContasPagarLogic.ts`; `src/hooks/useContasReceberLogic.ts`
- **Checklist de conclusão:**
  - [ ] Teste novo passa
  - [ ] CI da PR verde (checks obrigatórios da `main`)
  - [ ] PR mergeada na `main` (squash)
  - [ ] Deploy de produção na Vercel confirmado (id do deploy registrado)
  - [ ] Em produção: baixar e estornar um título de teste devolve o título ao estado anterior e deixa a movimentação marcada (`SELECT` anexado)
  - [ ] Inventário atualizado: CP-06 → estorno nas telas (E133); falta a decisão da nota de crédito (E134)
- **Evidência a anexar no fechamento:** link da PR, id do deploy da Vercel, saídas do checklist e a prova em produção.
- **Rollback:** reverter a PR (a Vercel publica a reversão).
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E134 — Nota de crédito: registrar a decisão e, se aprovada, obter a especificação

- **Rastreio:** CP-06 (auditoria 14/12)
- **Onda / ordem:** Onda 7 · depois de E133 · paralelizável com E135, E136, E137
- **Objetivo de negócio:** fica definido se a empresa precisa de nota de crédito no sistema e com qual regra.
- **Tipo:** verificação (somente leitura) · **Risco:** R0 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** D16 (Nota de crédito) — etapa bloqueada até a resposta
- **Contexto mínimo (da auditoria):** CP-06 cita "nem nota de crédito", mas a auditoria não descreve a regra (quando gera, de qual título abate, efeito fiscal). Sem especificação o item não pode ser deduzido.
- **Escopo — fazer:**
  1. Registrar a resposta de D16.
  2. Se (B): anexar a especificação dada pelo dono e registrar o item novo na seção 9 do plano.
- **Escopo — NÃO fazer:** não implementar nota de crédito nesta etapa.
- **Arquivos/objetos esperados:** `docs/plano-execucao-2026-12-25/PLANO_200_ETAPAS.md` (seção 9, se houver item novo)
- **Checklist de conclusão:**
  - [ ] Resposta de D16 registrada
  - [ ] Fluxo: (A) → CP-06 fecha com o estorno; (B) → especificação anexada e item novo registrado
  - [ ] Resultado registrado nesta etapa + decisão de fluxo (seguir para a etapa indicada ou fechar o item)
  - [ ] Inventário atualizado: CP-06 → resolvido (E134)
- **Evidência a anexar no fechamento:** saídas do checklist e a decisão de fluxo.
- **Rollback:** não se aplica (somente leitura).
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E135 — Tentativa de duplicidade em contas a pagar fica registrada e a mensagem sai certa

- **Rastreio:** CP-08 (auditoria 14/12)
- **Onda / ordem:** Onda 7 · depois de E132 · paralelizável com E133, E134, E137
- **Objetivo de negócio:** quando o sistema barra uma conta repetida, o usuário entende o motivo e a tentativa fica no histórico.
- **Tipo:** banco-DDL · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim (registrada antes de aplicar/mergear)
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** O bloqueio existe (`idempotency_key`, três índices únicos e gatilhos). Mas `registrar_bloqueio_duplicidade_pagar` chama a versão remota por dblink, que falha quando `supabase.dblink_port` é nulo — é o caso em produção (reconferido em 25/12). O usuário recebe "auditoria de duplicidade desligada" e nada é gravado; `bloqueios_duplicidade` tem 6 linhas, todas de carga de julho.
- **Escopo — fazer:**
  1. Fazer o registro funcionar: configurar os parâmetros do dblink (infra, com aprovação) ou trocar o registro por um caminho sem dblink — escolher na PR e justificar.
  2. Garantir que a mensagem ao usuário é a de duplicata.
- **Escopo — NÃO fazer:** não afrouxar os índices únicos nem os gatilhos de bloqueio.
- **Arquivos/objetos esperados:** `supabase/migrations/<novo>_registro_bloqueio_duplicidade.sql`; funções `registrar_bloqueio_duplicidade_pagar` e `registrar_bloqueio_duplicidade_pagar_remoto`; tabela `bloqueios_duplicidade`
- **Checklist de conclusão:**
  - [ ] PR aberta com a migration (timestamp maior que o último da `main`) e o SQL de rollback no corpo — sem mergear
  - [ ] Estado anterior registrado na PR (consultas de antes; backup do dado afetado, se houver)
  - [ ] Aprovação humana registrada na PR (quem/quando) antes de aplicar
  - [ ] Tentativa duplicada de teste devolve a mensagem de duplicata, não "auditoria desligada" (resposta anexada) — ⚠️ no staging ou com dado de teste aprovado
  - [ ] `SELECT count(*) FROM bloqueios_duplicidade` aumenta em 1 depois da tentativa
  - [ ] Migration aplicada em produção e versão presente no ledger (`supabase_migrations.schema_migrations`)
  - [ ] CI da PR verde e PR mergeada na `main`
  - [ ] Inventário atualizado: CP-08 → resolvido (E135)
- **Evidência a anexar no fechamento:** link da PR, registro da aprovação, consultas de antes e depois e a versão no ledger.
- **Rollback:** executar o SQL de rollback da PR (com a mesma aprovação) e reverter a PR.
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E136 — Pagamento exige segunda pessoa conforme a decisão do dono

- **Rastreio:** CP-09 (auditoria 14/12)
- **Onda / ordem:** Onda 7 · depois de E135 · paralelizável com E133, E134, E137
- **Objetivo de negócio:** quem lança uma conta não a paga sozinho nos casos que o dono definir.
- **Tipo:** banco-DDL · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim (registrada antes de aplicar/mergear)
- **Decisão pendente:** D15 (Quem lança pode pagar? (segregação de funções abaixo da alçada e sem fornecedor)) — etapa bloqueada até a resposta
- **Contexto mínimo (da auditoria):** O gatilho `private.contas_pagar_alcada_aprovacao` barra pagamento a fornecedor acima da alçada sem aprovação. Abaixo da alçada e sem `fornecedor_id`, quem lança pode pagar: `registrar_pagamento_titulo` não compara quem criou com quem paga.
- **Escopo — fazer:**
  1. Opção A da D15: exigir que o pagador seja diferente de quem lançou nos títulos sem fornecedor.
  2. pgTAP: mesmo usuário lança e paga título sem fornecedor → recusado; usuário diferente → aceito.
- **Escopo — NÃO fazer:** não mudar a alçada nem o quórum de aprovação existentes.
- **Arquivos/objetos esperados:** `supabase/migrations/<novo>_sod_pagamento.sql`; função `registrar_pagamento_titulo`; `supabase/tests/sql/` (teste novo)
- **Checklist de conclusão:**
  - [ ] PR aberta com a migration (timestamp maior que o último da `main`) e o SQL de rollback no corpo — sem mergear
  - [ ] Estado anterior registrado na PR (consultas de antes; backup do dado afetado, se houver)
  - [ ] Aprovação humana registrada na PR (quem/quando) antes de aplicar
  - [ ] pgTAP novo verde
  - [ ] Gate E2E financeiro verde depois de aplicar
  - [ ] Migration aplicada em produção e versão presente no ledger (`supabase_migrations.schema_migrations`)
  - [ ] CI da PR verde e PR mergeada na `main`
  - [ ] Inventário atualizado: CP-09 → resolvido (E136)
- **Evidência a anexar no fechamento:** link da PR, registro da aprovação, consultas de antes e depois e a versão no ledger.
- **Rollback:** executar o SQL de rollback da PR (com a mesma aprovação) e reverter a PR.
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E137 — Indicadores de contas a pagar e a receber vêm dos totais do banco

- **Rastreio:** CP-11 (auditoria 14/12)
- **Onda / ordem:** Onda 7 · depois de E131 · paralelizável com E135, E136, E138
- **Objetivo de negócio:** os totais das telas continuam certos e rápidos quando o volume de títulos crescer.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** As RPCs de totais existem (`useTotaisFinanceiros.ts:45,64`), mas as telas calculam os indicadores no navegador sobre a lista inteira: `useContasPagarLogic.ts:202` e `useContasReceberLogic.ts:284` (reconferido em 25/12).
- **Escopo — fazer:**
  1. Os indicadores das duas telas passam a usar as RPCs de totais com os mesmos filtros da lista.
  2. A lista deixa de baixar todas as páginas só para somar.
  3. Teste: indicador vem da RPC.
- **Escopo — NÃO fazer:** não alterar as RPCs; não mudar a paginação visível da lista.
- **Arquivos/objetos esperados:** `src/hooks/useContasPagarLogic.ts`; `src/hooks/useContasReceberLogic.ts`; `src/hooks/financial/useContasPagar.ts`; `src/hooks/financial/useTotaisFinanceiros.ts`
- **Checklist de conclusão:**
  - [ ] Teste novo passa (indicadores pela RPC)
  - [ ] `git grep -n -E "calcularKpisContas(Pagar|Receber)\(all" src/hooks` → 0
  - [ ] CI da PR verde (checks obrigatórios da `main`)
  - [ ] PR mergeada na `main` (squash)
  - [ ] Deploy de produção na Vercel confirmado (id do deploy registrado)
  - [ ] Em produção: os totais das duas telas são iguais ao retorno das RPCs para o mesmo filtro (valores anexados)
  - [ ] Inventário atualizado: CP-11 → resolvido (E137)
- **Evidência a anexar no fechamento:** link da PR, id do deploy da Vercel, saídas do checklist e a prova em produção.
- **Rollback:** reverter a PR (a Vercel publica a reversão).
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E138 — Tabela de indexadores oficiais do Banco Central

- **Rastreio:** CP-15 (auditoria 14/12)
- **Onda / ordem:** Onda 7 · depois de E135 · paralelizável com E133, E134, E137
- **Objetivo de negócio:** o sistema passa a ter onde guardar SELIC, IPCA e PTAX oficiais.
- **Tipo:** banco-DDL · **Risco:** R3 · **Esforço:** P · **Aprovação humana:** sim (registrada antes de aplicar/mergear)
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** Não há nenhum código de indexadores do Banco Central (`grep` = 0). A SELIC da DARF vem de um valor padrão fixo (`darf/vencimento.ts:74,100`, `consolidar.ts:52`).
- **Escopo — fazer:**
  1. Tabela de indexadores (série, data, valor) com chave única por série e data, leitura para usuário logado e escrita só pelo serviço.
- **Escopo — NÃO fazer:** não carregar dado nesta etapa; não alterar o cálculo da DARF.
- **Arquivos/objetos esperados:** `supabase/migrations/<novo>_indexadores_bcb.sql`; `src/integrations/supabase/types.ts`
- **Checklist de conclusão:**
  - [ ] PR aberta com a migration (timestamp maior que o último da `main`) e o SQL de rollback no corpo — sem mergear
  - [ ] Estado anterior registrado na PR (consultas de antes; backup do dado afetado, se houver)
  - [ ] Aprovação humana registrada na PR (quem/quando) antes de aplicar
  - [ ] A tabela existe com RLS ligado e chave única (série, data) — consultas de catálogo anexadas
  - [ ] `scripts/integrity/02_rls.sql` verde depois de aplicar
  - [ ] Migration aplicada em produção e versão presente no ledger (`supabase_migrations.schema_migrations`)
  - [ ] CI da PR verde e PR mergeada na `main`
  - [ ] Inventário atualizado: CP-15 → tabela criada (E138); faltam a sincronização (E139) e o uso (E140)
- **Evidência a anexar no fechamento:** link da PR, registro da aprovação, consultas de antes e depois e a versão no ledger.
- **Rollback:** executar o SQL de rollback da PR (com a mesma aprovação) e reverter a PR.
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E139 — Sincronização diária de SELIC, IPCA e PTAX com o Banco Central

- **Rastreio:** CP-15 (auditoria 14/12)
- **Onda / ordem:** Onda 7 · depois de E034, E138 · paralelizável com E136, E137, E141
- **Objetivo de negócio:** os indexadores oficiais chegam todo dia, sem ninguém digitar.
- **Tipo:** edge-function · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim (registrada antes de aplicar/mergear)
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** Depende da tabela da E138. O Banco Central publica as séries por API pública.
- **Escopo — fazer:**
  1. Função nova que consulta as séries e grava na tabela — ⚠️ confirmar na execução os códigos das séries.
  2. Registrar a função em `supabase/config.toml` e na lista do `functions-deploy.yml`.
  3. Migration com o agendamento diário (com aprovação).
  4. Teste da função com resposta simulada do Banco Central.
- **Escopo — NÃO fazer:** não usar fonte que não seja a oficial; não gravar valor estimado.
- **Arquivos/objetos esperados:** `supabase/functions/bcb-indexadores/` (nova); `supabase/config.toml`; `.github/workflows/functions-deploy.yml`; `supabase/migrations/<novo>_cron_bcb_indexadores.sql`
- **Checklist de conclusão:**
  - [ ] PR aberta — sem mergear
  - [ ] Aprovação humana registrada na PR (quem/quando) antes do merge
  - [ ] Teste da função passa
  - [ ] `SELECT serie, max(data) FROM <tabela de indexadores> GROUP BY 1` → três séries com data recente
  - [ ] Job diário com `status = 'succeeded'` em `cron.job_run_details`
  - [ ] CI da PR verde (checks obrigatórios da `main`)
  - [ ] PR mergeada na `main` (squash)
  - [ ] Função implantada pelo `functions-deploy.yml` com aprovação em `Production-Ops` (id do run registrado)
  - [ ] Em produção: a função publicada devolve 2xx na execução agendada (log anexado)
  - [ ] Inventário atualizado: CP-15 → sincronização no ar (E139); falta o uso nos cálculos (E140)
- **Evidência a anexar no fechamento:** link da PR, id do run do `functions-deploy.yml`, saídas do checklist e a resposta real da função em produção.
- **Rollback:** reverter a PR e reimplantar a versão anterior da função pelo `functions-deploy.yml`.
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E140 — Juros de atraso e DARF usam a SELIC oficial

- **Rastreio:** CP-15 (auditoria 14/12)
- **Onda / ordem:** Onda 7 · depois de E139 · paralelizável com E137, E141, E142
- **Objetivo de negócio:** juros e atualização de guias saem com a taxa oficial do período.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** `src/lib/tributario/darf/vencimento.ts:74,100` e `consolidar.ts:52` usam `SELIC_PADRAO_MENSAL`.
- **Escopo — fazer:**
  1. Ler a SELIC da tabela de indexadores; o valor padrão fica só como reserva, com aviso visível.
  2. Teste: com série carregada usa a oficial; sem série mostra o aviso.
- **Escopo — NÃO fazer:** não alterar a fórmula de juros nem de multa.
- **Arquivos/objetos esperados:** `src/lib/tributario/darf/vencimento.ts`; `src/lib/tributario/darf/consolidar.ts`
- **Checklist de conclusão:**
  - [ ] Teste novo passa (oficial quando existe; aviso quando falta)
  - [ ] CI da PR verde (checks obrigatórios da `main`)
  - [ ] PR mergeada na `main` (squash)
  - [ ] Deploy de produção na Vercel confirmado (id do deploy registrado)
  - [ ] Em produção: a tela de DARF mostra, para um vencimento passado, juros calculados com a SELIC que está na tabela (`SELECT` e captura de tela)
  - [ ] Inventário atualizado: CP-15 → resolvido (E140)
- **Evidência a anexar no fechamento:** link da PR, id do deploy da Vercel, saídas do checklist e a prova em produção.
- **Rollback:** reverter a PR (a Vercel publica a reversão).
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E141 — Trava de período contábil fechado no banco

- **Rastreio:** CT-01 (auditoria 14/12)
- **Onda / ordem:** Onda 7 · depois de E138 · paralelizável com E137, E139, E140
- **Objetivo de negócio:** lançamentos de meses já entregues ao contador não podem mais ser alterados.
- **Tipo:** banco-DDL · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim (registrada antes de aplicar/mergear)
- **Decisão pendente:** D14 (Fechamento contábil: quando um mês fecha e quem pode reabrir) — etapa bloqueada até a resposta
- **Contexto mínimo (da auditoria):** Não existe trava de período (`grep` de período fechado = 0); a única tabela parecida é `fechamentos_tributarios`, que é fiscal. Os gatilhos de `lancamentos_contabeis` são só de auditoria, inserção, alteração e marca de estorno.
- **Escopo — fazer:**
  1. Tabela de períodos contábeis por empresa e competência.
  2. Gatilho que recusa inserir, alterar ou apagar lançamento de período fechado.
  3. RPCs de fechar e de reabrir, com o papel e a exigência de motivo definidos em D14.
  4. pgTAP: período fechado recusa alteração; reaberto aceita.
- **Escopo — NÃO fazer:** não fechar nenhum período real nesta etapa; não alterar lançamentos existentes.
- **Arquivos/objetos esperados:** `supabase/migrations/<novo>_periodos_contabeis.sql`; `supabase/tests/sql/` (teste novo); `src/integrations/supabase/types.ts`
- **Checklist de conclusão:**
  - [ ] PR aberta com a migration (timestamp maior que o último da `main`) e o SQL de rollback no corpo — sem mergear
  - [ ] Estado anterior registrado na PR (consultas de antes; backup do dado afetado, se houver)
  - [ ] Aprovação humana registrada na PR (quem/quando) antes de aplicar
  - [ ] pgTAP novo verde
  - [ ] `SELECT count(*) FROM pg_trigger WHERE tgrelid = 'public.lancamentos_contabeis'::regclass AND NOT tgisinternal` aumenta em 1
  - [ ] Migration aplicada em produção e versão presente no ledger (`supabase_migrations.schema_migrations`)
  - [ ] CI da PR verde e PR mergeada na `main`
  - [ ] Inventário atualizado: CT-01 → trava no banco (E141); falta a tela (E142)
- **Evidência a anexar no fechamento:** link da PR, registro da aprovação, consultas de antes e depois e a versão no ledger.
- **Rollback:** executar o SQL de rollback da PR (com a mesma aprovação) e reverter a PR.
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E142 — Tela para fechar e reabrir o período contábil

- **Rastreio:** CT-01 (auditoria 14/12)
- **Onda / ordem:** Onda 7 · depois de E141 · paralelizável com E140, E143, E144
- **Objetivo de negócio:** o financeiro fecha o mês com um clique e a reabertura fica registrada.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** D14 (Fechamento contábil: quando um mês fecha e quem pode reabrir) — etapa bloqueada até a resposta
- **Contexto mínimo (da auditoria):** As RPCs vêm da E141.
- **Escopo — fazer:**
  1. Ação de fechar e de reabrir período na área contábil, com motivo na reabertura.
  2. As telas de lançamento mostram o aviso de período fechado em vez do erro cru.
  3. Teste das duas ações.
- **Escopo — NÃO fazer:** não permitir reabertura por papel diferente do decidido em D14.
- **Arquivos/objetos esperados:** telas da área contábil em `src/components/contabilidade/` ⚠️ confirmar caminhos; `src/routes/contabilRoutes.tsx`
- **Checklist de conclusão:**
  - [ ] Testes novos passam
  - [ ] CI da PR verde (checks obrigatórios da `main`)
  - [ ] PR mergeada na `main` (squash)
  - [ ] Deploy de produção na Vercel confirmado (id do deploy registrado)
  - [ ] Em produção: fechar um mês de teste impede editar um lançamento dele, e reabrir libera (capturas de tela + `SELECT` do período)
  - [ ] Inventário atualizado: CT-01 → resolvido (E142)
- **Evidência a anexar no fechamento:** link da PR, id do deploy da Vercel, saídas do checklist e a prova em produção.
- **Rollback:** reverter a PR (a Vercel publica a reversão).
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E143 — Lançamento contábil automático único por origem

- **Rastreio:** CT-02 (auditoria 14/12)
- **Onda / ordem:** Onda 7 · depois de E138 · paralelizável com E140, E142, E146
- **Objetivo de negócio:** uma reexecução simultânea não duplica lançamento nem infla o resultado.
- **Tipo:** banco-DDL · **Risco:** R3 · **Esforço:** P · **Aprovação humana:** sim (registrada antes de aplicar/mergear)
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** Em produção `lancamentos_contabeis` só tem a chave primária como índice único (reconferido em 25/12). A idempotência depende de `uq_eventos_contab_sucesso` na tabela de log; a função confere antes e grava depois (`contabilizar-evento/index.ts:88-94`, `:169-180`).
- **Escopo — fazer:**
  1. Conferir e registrar duplicatas existentes por origem.
  2. Índice único parcial por origem e identificador da origem.
  3. ⚠️ Confirmar na execução que a função trata a violação de unicidade como "já contabilizado".
- **Escopo — NÃO fazer:** não apagar lançamento duplicado sem aprovação específica; não alterar a função aqui.
- **Arquivos/objetos esperados:** `supabase/migrations/<novo>_lancamentos_unico_por_origem.sql`; tabela `lancamentos_contabeis`
- **Checklist de conclusão:**
  - [ ] PR aberta com a migration (timestamp maior que o último da `main`) e o SQL de rollback no corpo — sem mergear
  - [ ] Estado anterior registrado na PR (consultas de antes; backup do dado afetado, se houver)
  - [ ] Aprovação humana registrada na PR (quem/quando) antes de aplicar
  - [ ] `SELECT count(*) FROM (SELECT 1 FROM lancamentos_contabeis WHERE origem_id IS NOT NULL GROUP BY origem, origem_id HAVING count(*) > 1) d` → 0
  - [ ] `SELECT count(*) FROM pg_indexes WHERE tablename = 'lancamentos_contabeis' AND indexdef ILIKE '%UNIQUE%'` ≥ 2
  - [ ] Migration aplicada em produção e versão presente no ledger (`supabase_migrations.schema_migrations`)
  - [ ] CI da PR verde e PR mergeada na `main`
  - [ ] Inventário atualizado: CT-02 → resolvido (E143)
- **Evidência a anexar no fechamento:** link da PR, registro da aprovação, consultas de antes e depois e a versão no ledger.
- **Rollback:** executar o SQL de rollback da PR (com a mesma aprovação) e reverter a PR.
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E144 — Chave única de extrato por empresa e conta bancária

- **Rastreio:** CX-09 (auditoria 14/12)
- **Onda / ordem:** Onda 7 · depois de E143 · paralelizável com E140, E142, E146
- **Objetivo de negócio:** reimportar um extrato não falha o lote inteiro nem duplica lançamentos bancários.
- **Tipo:** banco-DDL · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim (registrada antes de aplicar/mergear)
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** `extrato_bancario` tem `UNIQUE(hash_transacao)` global, com o hash montado no navegador (`useConciliacao.ts:218`: conta, data, valor e 30 letras da descrição), sem o identificador do banco (FITID). `transacoes_bancarias` só tem a chave primária, e `BaixaAutomaticaDialog.tsx:426` insere direto nela.
- **Escopo — fazer:**
  1. Coluna de identificador externo e chave única por conta em `extrato_bancario` e em `transacoes_bancarias`.
  2. Tratar antes as duplicatas existentes, com backup na PR.
- **Escopo — NÃO fazer:** não apagar transação conciliada; não mudar o formato dos arquivos aceitos.
- **Arquivos/objetos esperados:** `supabase/migrations/<novo>_extrato_chave_unica.sql`; tabelas `extrato_bancario` e `transacoes_bancarias`; `src/integrations/supabase/types.ts`
- **Checklist de conclusão:**
  - [ ] PR aberta com a migration (timestamp maior que o último da `main`) e o SQL de rollback no corpo — sem mergear
  - [ ] Estado anterior registrado na PR (consultas de antes; backup do dado afetado, se houver)
  - [ ] Aprovação humana registrada na PR (quem/quando) antes de aplicar
  - [ ] Consulta de catálogo anexada: as duas tabelas têm chave única que inclui a conta
  - [ ] `SELECT count(*)` das duas tabelas igual antes e depois, salvo as duplicatas tratadas e listadas na PR
  - [ ] Migration aplicada em produção e versão presente no ledger (`supabase_migrations.schema_migrations`)
  - [ ] CI da PR verde e PR mergeada na `main`
  - [ ] Inventário atualizado: CX-09 → chave no banco (E144); falta a importação (E145)
- **Evidência a anexar no fechamento:** link da PR, registro da aprovação, consultas de antes e depois e a versão no ledger.
- **Rollback:** executar o SQL de rollback da PR (com a mesma aprovação) e reverter a PR.
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E145 — Importação de extrato idempotente

- **Rastreio:** CX-09 (auditoria 14/12)
- **Onda / ordem:** Onda 7 · depois de E144 · paralelizável com E142, E146, E147
- **Objetivo de negócio:** importar o mesmo arquivo duas vezes não cria nada novo e não dá erro.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** `useConciliacao.ts:237` e `src/lib/conciliacao/importar-extrato-banco.ts:45` fazem `insert` simples; numa importação repetida ou concorrente o lote inteiro falha.
- **Escopo — fazer:**
  1. Usar o identificador do banco (FITID) quando o arquivo trouxer e gravar com `upsert` na chave da E144.
  2. A baixa automática deixa de inserir duplicata em `transacoes_bancarias`.
  3. Teste: importar o mesmo arquivo duas vezes → segunda vez, zero linhas novas.
- **Escopo — NÃO fazer:** não alterar o pareamento da conciliação.
- **Arquivos/objetos esperados:** `src/hooks/useConciliacao.ts`; `src/lib/conciliacao/importar-extrato-banco.ts`; `src/components/contas-receber/BaixaAutomaticaDialog.tsx`
- **Checklist de conclusão:**
  - [ ] Teste novo passa (reimportação sem linhas novas e sem erro)
  - [ ] CI da PR verde (checks obrigatórios da `main`)
  - [ ] PR mergeada na `main` (squash)
  - [ ] Deploy de produção na Vercel confirmado (id do deploy registrado)
  - [ ] Em produção: reimportar um extrato de teste mantém `SELECT count(*) FROM extrato_bancario` igual (contagens anexadas)
  - [ ] Inventário atualizado: CX-09 → resolvido (E145)
- **Evidência a anexar no fechamento:** link da PR, id do deploy da Vercel, saídas do checklist e a prova em produção.
- **Rollback:** reverter a PR (a Vercel publica a reversão).
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E146 — Conciliação sem o corte silencioso de 500 transações

- **Rastreio:** CX-10 (auditoria 14/12)
- **Onda / ordem:** Onda 7 · sem dependência de etapa anterior · paralelizável com E144, E145, E147
- **Objetivo de negócio:** uma conta movimentada não fica com a conciliação incompleta sem aviso.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** `src/lib/conciliacao-page-helpers.ts:132-137` mantém `.limit(500)`, sem filtro de período nem paginação; `ConciliacaoPendentesConteudo.tsx:63` só virtualiza até 500 e não avisa (reconferido em 25/12).
- **Escopo — fazer:**
  1. Paginar a busca (ou filtrar por período) e avisar quando houver mais itens.
  2. Teste com mais de 500 transações simuladas.
- **Escopo — NÃO fazer:** não mudar a regra de pareamento.
- **Arquivos/objetos esperados:** `src/lib/conciliacao-page-helpers.ts`; `src/pages/ConciliacaoPendentesConteudo.tsx`
- **Checklist de conclusão:**
  - [ ] `git grep -n "limit(500)" src/lib/conciliacao-page-helpers.ts` → 0
  - [ ] Teste novo passa (mais de 500 itens alcançáveis)
  - [ ] CI da PR verde (checks obrigatórios da `main`)
  - [ ] PR mergeada na `main` (squash)
  - [ ] Deploy de produção na Vercel confirmado (id do deploy registrado)
  - [ ] Em produção: a tela de pendentes mostra o total real de transações da conta de teste (captura de tela + `SELECT count(*)`)
  - [ ] Inventário atualizado: CX-10 → resolvido (E146)
- **Evidência a anexar no fechamento:** link da PR, id do deploy da Vercel, saídas do checklist e a prova em produção.
- **Rollback:** reverter a PR (a Vercel publica a reversão).
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E147 — Numeração de boleto gerada no banco, única por empresa

- **Rastreio:** COB-11 (auditoria 14/12)
- **Onda / ordem:** Onda 7 · depois de E144 · paralelizável com E145, E146, E149
- **Objetivo de negócio:** duas emissões ao mesmo tempo não repetem número de boleto.
- **Tipo:** banco-DDL · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim (registrada antes de aplicar/mergear)
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** `useBoletos.helpers.ts:75-90` pega o último número de todas as empresas e soma 1 no navegador; `boletos` só tem a chave primária como índice único. Em produção há 6 boletos de julho com `numero` nulo e `nosso_numero` repetido (3 valores, 2 vezes cada; reconferido em 25/12).
- **Escopo — fazer:**
  1. Levar ao dono o destino dos 6 boletos repetidos (parecem carga de teste de julho) e aplicar com backup.
  2. Função de próximo número por empresa e chaves únicas por empresa para `numero` e `nosso_numero`.
- **Escopo — NÃO fazer:** não renumerar boleto já enviado a cliente; não apagar boleto sem aprovação específica.
- **Arquivos/objetos esperados:** `supabase/migrations/<novo>_boletos_numeracao.sql`; tabela `boletos`; `src/integrations/supabase/types.ts`
- **Checklist de conclusão:**
  - [ ] PR aberta com a migration (timestamp maior que o último da `main`) e o SQL de rollback no corpo — sem mergear
  - [ ] Estado anterior registrado na PR (consultas de antes; backup do dado afetado, se houver)
  - [ ] Aprovação humana registrada na PR (quem/quando) antes de aplicar
  - [ ] `SELECT count(*) FROM (SELECT 1 FROM boletos WHERE nosso_numero IS NOT NULL GROUP BY empresa_id, nosso_numero HAVING count(*) > 1) d` → 0
  - [ ] Consulta de catálogo anexada: chaves únicas por empresa criadas
  - [ ] Migration aplicada em produção e versão presente no ledger (`supabase_migrations.schema_migrations`)
  - [ ] CI da PR verde e PR mergeada na `main`
  - [ ] Inventário atualizado: COB-11 → numeração no banco (E147); falta a emissão usar (E148)
- **Evidência a anexar no fechamento:** link da PR, registro da aprovação, consultas de antes e depois e a versão no ledger.
- **Rollback:** executar o SQL de rollback da PR (com a mesma aprovação) e reverter a PR.
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E148 — Emissão de boleto usa a numeração do banco

- **Rastreio:** COB-11 (auditoria 14/12)
- **Onda / ordem:** Onda 7 · depois de E147 · paralelizável com E146, E149, E150
- **Objetivo de negócio:** o número do boleto deixa de ser calculado no navegador.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** `useBoletos.ts:105` usa o número calculado por `getNextBoletoNumber` (`useBoletos.helpers.ts:75-90`).
- **Escopo — fazer:**
  1. Trocar o cálculo local pela função do banco da E147 e remover `getNextBoletoNumber`.
  2. Teste: a emissão chama a função do banco.
- **Escopo — NÃO fazer:** não alterar o restante da emissão.
- **Arquivos/objetos esperados:** `src/hooks/useBoletos.ts`; `src/hooks/useBoletos.helpers.ts`
- **Checklist de conclusão:**
  - [ ] `git grep -n "getNextBoletoNumber" src` → 0
  - [ ] Teste novo passa
  - [ ] CI da PR verde (checks obrigatórios da `main`)
  - [ ] PR mergeada na `main` (squash)
  - [ ] Deploy de produção na Vercel confirmado (id do deploy registrado)
  - [ ] Em produção: dois boletos de teste emitidos em sequência têm números distintos e seguidos por empresa (`SELECT` anexado) — ⚠️ com dado de teste aprovado ou no staging
  - [ ] Inventário atualizado: COB-11 → resolvido (E148)
- **Evidência a anexar no fechamento:** link da PR, id do deploy da Vercel, saídas do checklist e a prova em produção.
- **Rollback:** reverter a PR (a Vercel publica a reversão).
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E149 — Envio de cobrança por WhatsApp pelo provedor escolhido

- **Rastreio:** COB-03 (auditoria 14/12)
- **Onda / ordem:** Onda 7 · depois de E038 · paralelizável com E147, E148, E151
- **Objetivo de negócio:** a mensagem de cobrança sai sozinha, sem alguém clicar em link.
- **Tipo:** edge-function · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim (registrada antes de aplicar/mergear)
- **Decisão pendente:** D08 (Cobrança por WhatsApp: quem envia a mensagem) — etapa bloqueada até a resposta
- **Contexto mínimo (da auditoria):** Não há provedor real: `whatsapp-ia-proativo/index.ts:499,679` monta link e `:696` grava status 'gerado'. Depois da auditoria os links passaram a apontar para o Zapp Web V2 (#1084, #1085). `WhatsAppConfigPanel.tsx` informa que o envio é só por link.
- **Escopo — fazer:**
  1. Adaptador de envio para o provedor decidido em D08, com os secrets cadastrados pelo dono.
  2. Teste do adaptador com resposta simulada do provedor.
- **Escopo — NÃO fazer:** não enviar mensagem a cliente real no teste; não contratar provedor sem a D08.
- **Arquivos/objetos esperados:** `supabase/functions/_shared/` (adaptador de envio); secrets do provedor (só nomes)
- **Checklist de conclusão:**
  - [ ] 🔄 Revalidado antes de começar: os links mudaram depois da auditoria (#1084, #1085) — partir do estado atual
  - [ ] PR aberta — sem mergear
  - [ ] Aprovação humana registrada na PR (quem/quando) antes do merge
  - [ ] Teste do adaptador passa
  - [ ] Nomes dos secrets do provedor presentes na listagem
  - [ ] CI da PR verde (checks obrigatórios da `main`)
  - [ ] PR mergeada na `main` (squash)
  - [ ] Função implantada pelo `functions-deploy.yml` com aprovação em `Production-Ops` (id do run registrado)
  - [ ] Em produção: uma mensagem de teste chega a um número do próprio dono (confirmação registrada, sem expor o número)
  - [ ] Inventário atualizado: COB-03 → envio disponível (E149); falta a régua usar (E150)
- **Evidência a anexar no fechamento:** link da PR, id do run do `functions-deploy.yml`, saídas do checklist e a resposta real da função em produção.
- **Rollback:** reverter a PR e reimplantar a versão anterior da função pelo `functions-deploy.yml`.
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E150 — Régua de cobrança envia pelo WhatsApp e registra o resultado

- **Rastreio:** COB-03 (auditoria 14/12)
- **Onda / ordem:** Onda 7 · depois de E149 · paralelizável com E148, E151, E152
- **Objetivo de negócio:** a régua deixa de parar em "apenas link gerado".
- **Tipo:** edge-function · **Risco:** R2 · **Esforço:** M · **Aprovação humana:** só no deploy da função (`Production-Ops`)
- **Decisão pendente:** D08 (Cobrança por WhatsApp: quem envia a mensagem) — etapa bloqueada até a resposta
- **Contexto mínimo (da auditoria):** `executar-regua-cobranca/index.ts:365` devolve o erro "apenas link gerado" para a etapa de WhatsApp. O adaptador vem da E149.
- **Escopo — fazer:**
  1. A etapa de WhatsApp da régua passa a chamar o adaptador e grava enviado ou erro em `execucoes_regua_cobranca`.
  2. `WhatsAppConfigPanel` passa a salvar a configuração do envio.
  3. Teste da etapa com envio simulado.
- **Escopo — NÃO fazer:** não alterar as outras etapas da régua; não reenviar cobrança já enviada.
- **Arquivos/objetos esperados:** `supabase/functions/executar-regua-cobranca/index.ts`; `src/components/integracoes/WhatsAppConfigPanel.tsx`
- **Checklist de conclusão:**
  - [ ] `git grep -n "apenas link gerado" supabase/functions/executar-regua-cobranca/index.ts` → 0
  - [ ] Teste novo passa
  - [ ] CI da PR verde (checks obrigatórios da `main`)
  - [ ] PR mergeada na `main` (squash)
  - [ ] Função implantada pelo `functions-deploy.yml` com aprovação em `Production-Ops` (id do run registrado)
  - [ ] Em produção: uma execução de teste da régua grava status de envio em `execucoes_regua_cobranca` (`SELECT` anexado)
  - [ ] Inventário atualizado: COB-03 → resolvido (E150)
- **Evidência a anexar no fechamento:** link da PR, id do run do `functions-deploy.yml`, saídas do checklist e a resposta real da função em produção.
- **Rollback:** reverter a PR e reimplantar a versão anterior da função pelo `functions-deploy.yml`.
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E151 — Canal SMS conforme a decisão: retirar da tela ou configurar o provedor

- **Rastreio:** COB-09 (auditoria 14/12)
- **Onda / ordem:** Onda 7 · sem dependência de etapa anterior · paralelizável com E149, E150, E152
- **Objetivo de negócio:** a tela para de oferecer um canal de cobrança que sempre falha.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** D09 (Cobrança por SMS) — etapa bloqueada até a resposta
- **Contexto mínimo (da auditoria):** `EnviarCobrancaDialog.tsx:61-62` oferece o canal SMS e `:123-146` chama a função `enviar-sms-cobranca`, que só envia com `SMS_PROVIDER` e as chaves do provedor; sem elas responde 503 (reconferido em 25/12). Nenhum SMS saiu até hoje.
- **Escopo — fazer:**
  1. Opção B da D09 (recomendada): retirar o canal SMS do diálogo.
  2. Opção A: o dono cadastra `SMS_PROVIDER` e as chaves, e um SMS de teste é enviado a um número dele (nesse caso a etapa vira R3 de configuração).
- **Escopo — NÃO fazer:** não apagar a função `enviar-sms-cobranca` aqui; não enviar SMS a cliente real.
- **Arquivos/objetos esperados:** `src/components/contas-receber/EnviarCobrancaDialog.tsx`
- **Checklist de conclusão:**
  - [ ] Opção B: `git grep -n -i "sms" src/components/contas-receber/EnviarCobrancaDialog.tsx` → 0; opção A: resposta 2xx da função em envio de teste
  - [ ] CI da PR verde (checks obrigatórios da `main`)
  - [ ] PR mergeada na `main` (squash)
  - [ ] Deploy de produção na Vercel confirmado (id do deploy registrado)
  - [ ] Em produção: o diálogo de cobrança reflete a decisão (captura de tela)
  - [ ] Inventário atualizado: COB-09 → resolvido (E151)
- **Evidência a anexar no fechamento:** link da PR, id do deploy da Vercel, saídas do checklist e a prova em produção.
- **Rollback:** reverter a PR (a Vercel publica a reversão).
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E152 — Banco Inter: estrutura de dados e credenciais

- **Rastreio:** COB-12 (auditoria 14/12)
- **Onda / ordem:** Onda 7 · depois de E147 · paralelizável com E149, E150, E151
- **Objetivo de negócio:** o sistema passa a ter onde guardar as cobranças emitidas pelo Inter.
- **Tipo:** banco-DDL · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim (registrada antes de aplicar/mergear)
- **Decisão pendente:** D10 (Boleto pelo Banco Inter) — etapa bloqueada até a resposta
- **Contexto mínimo (da auditoria):** Não existe nenhum código do Inter (`grep` = 0). `docs/agentes/banco-inter-api.md:138-147` lista os insumos que só o dono tem: conta PJ, aplicação com escopo de boleto, client_id, client_secret e certificado.
- **Escopo — fazer:**
  1. Tabela de cobranças do Inter com isolamento por empresa, seguindo o documento da API.
  2. O dono cadastra as credenciais e o certificado como secrets (sandbox primeiro).
- **Escopo — NÃO fazer:** não registrar credencial nem certificado em arquivo; não começar por produção.
- **Arquivos/objetos esperados:** `supabase/migrations/<novo>_inter_cobrancas.sql`; secrets do Inter (só nomes); `docs/agentes/banco-inter-api.md` (leitura)
- **Checklist de conclusão:**
  - [ ] PR aberta com a migration (timestamp maior que o último da `main`) e o SQL de rollback no corpo — sem mergear
  - [ ] Estado anterior registrado na PR (consultas de antes; backup do dado afetado, se houver)
  - [ ] Aprovação humana registrada na PR (quem/quando) antes de aplicar
  - [ ] Tabela criada com RLS e `empresa_id` (consultas de catálogo anexadas)
  - [ ] Nomes dos secrets do Inter presentes na listagem
  - [ ] Migration aplicada em produção e versão presente no ledger (`supabase_migrations.schema_migrations`)
  - [ ] CI da PR verde e PR mergeada na `main`
  - [ ] Inventário atualizado: COB-12 → base pronta (E152); faltam a emissão (E153) e a baixa (E154)
- **Evidência a anexar no fechamento:** link da PR, registro da aprovação, consultas de antes e depois e a versão no ledger.
- **Rollback:** executar o SQL de rollback da PR (com a mesma aprovação) e reverter a PR.
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E153 — Banco Inter: emissão de boleto

- **Rastreio:** COB-12 (auditoria 14/12)
- **Onda / ordem:** Onda 7 · depois de E152 · paralelizável com E150, E151, E155
- **Objetivo de negócio:** a empresa emite boleto pelo Inter de dentro do sistema.
- **Tipo:** edge-function · **Risco:** R3 · **Esforço:** G · **Aprovação humana:** sim (registrada antes de aplicar/mergear)
- **Decisão pendente:** D10 (Boleto pelo Banco Inter) — etapa bloqueada até a resposta
- **Contexto mínimo (da auditoria):** Depende da E152. A especificação é `docs/agentes/banco-inter-api.md`.
- **Escopo — fazer:**
  1. Função nova de cobrança do Inter (autenticação com certificado, emissão e consulta), registrada em `config.toml` e no `functions-deploy.yml`.
  2. Opção de emissor na tela de boletos.
  3. Teste de contrato com respostas simuladas do Inter.
- **Escopo — NÃO fazer:** não emitir boleto real antes do sandbox passar; não retirar o Asaas.
- **Arquivos/objetos esperados:** `supabase/functions/inter-cobranca/` (nova); `supabase/config.toml`; `.github/workflows/functions-deploy.yml`; tela de boletos em `src/pages/Boletos.tsx` ⚠️ confirmar
- **Checklist de conclusão:**
  - [ ] PR aberta — sem mergear
  - [ ] Aprovação humana registrada na PR (quem/quando) antes do merge
  - [ ] Teste de contrato passa
  - [ ] Boleto de teste emitido no sandbox do Inter (identificador registrado)
  - [ ] CI da PR verde (checks obrigatórios da `main`)
  - [ ] PR mergeada na `main` (squash)
  - [ ] Função implantada pelo `functions-deploy.yml` com aprovação em `Production-Ops` (id do run registrado)
  - [ ] Em produção: a função publicada emite um boleto de teste no sandbox e a linha aparece na tabela da E152 (`SELECT` anexado)
  - [ ] Inventário atualizado: COB-12 → emissão (E153); falta a baixa automática (E154)
- **Evidência a anexar no fechamento:** link da PR, id do run do `functions-deploy.yml`, saídas do checklist e a resposta real da função em produção.
- **Rollback:** reverter a PR e reimplantar a versão anterior da função pelo `functions-deploy.yml`.
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E154 — Banco Inter: baixa automática pelo aviso de pagamento

- **Rastreio:** COB-12 (auditoria 14/12)
- **Onda / ordem:** Onda 7 · depois de E129, E153 · paralelizável com E151, E155, E156
- **Objetivo de negócio:** boleto do Inter pago entra no caixa sozinho.
- **Tipo:** edge-function · **Risco:** R2 · **Esforço:** M · **Aprovação humana:** só no deploy da função (`Production-Ops`)
- **Decisão pendente:** D10 (Boleto pelo Banco Inter) — etapa bloqueada até a resposta
- **Contexto mínimo (da auditoria):** Depende da E153. A baixa segue o padrão já adotado para o Asaas na E043 (rotina única, idempotente).
- **Escopo — fazer:**
  1. Receber o aviso de pagamento do Inter com a autenticação unificada de webhook.
  2. Dar baixa por `registrar_recebimento_titulo`, com a referência do pagamento.
  3. Testes: aviso repetido não baixa duas vezes; título cancelado não vira pago.
- **Escopo — NÃO fazer:** não gravar direto em `contas_receber`.
- **Arquivos/objetos esperados:** `supabase/functions/inter-webhook/` (nova) ⚠️ ou rota na função da E153; `supabase/config.toml`
- **Checklist de conclusão:**
  - [ ] Testes novos passam (idempotência, cancelado)
  - [ ] CI da PR verde (checks obrigatórios da `main`)
  - [ ] PR mergeada na `main` (squash)
  - [ ] Função implantada pelo `functions-deploy.yml` com aprovação em `Production-Ops` (id do run registrado)
  - [ ] Em produção: um aviso de pagamento do sandbox gera uma movimentação e o título fica `pago` (`SELECT` anexado)
  - [ ] Inventário atualizado: COB-12 → resolvido (E154)
- **Evidência a anexar no fechamento:** link da PR, id do run do `functions-deploy.yml`, saídas do checklist e a resposta real da função em produção.
- **Rollback:** reverter a PR e reimplantar a versão anterior da função pelo `functions-deploy.yml`.
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E155 — Comparativo setorial com o regime e o CNAE da empresa preenchidos

- **Rastreio:** REL-03 (auditoria 14/12)
- **Onda / ordem:** Onda 7 · sem dependência de etapa anterior · paralelizável com E153, E154, E156
- **Objetivo de negócio:** o comparativo tributário mostra o dado do setor da empresa.
- **Tipo:** verificação (somente leitura) · **Risco:** R0 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** D31 (Regime tributário e CNAE principal da empresa no cadastro) — etapa bloqueada até a resposta
- **Contexto mínimo (da auditoria):** O código está certo (`comparar-benchmark-setorial/index.ts:186-224` consulta `benchmarks_setoriais`, 8 linhas). A única empresa em produção tem `regime_tributario` e `cnae_principal` nulos (reconferido em 25/12), então o card fica sem comparação.
- **Escopo — fazer:**
  1. Depois que o dono preencher os dois campos no cadastro (D31), conferir a empresa e o card.
- **Escopo — NÃO fazer:** não preencher o cadastro pelo dono; não alterar a função.
- **Arquivos/objetos esperados:** tabela `empresas` (leitura)
- **Checklist de conclusão:**
  - [ ] `SELECT count(*) FROM empresas WHERE regime_tributario IS NULL OR cnae_principal IS NULL` → 0
  - [ ] Em produção: o card de comparativo setorial mostra a faixa do setor (captura de tela)
  - [ ] Resultado registrado nesta etapa + decisão de fluxo (seguir para a etapa indicada ou fechar o item)
  - [ ] Inventário atualizado: REL-03 → resolvido (E155)
- **Evidência a anexar no fechamento:** saídas do checklist e a decisão de fluxo.
- **Rollback:** não se aplica (somente leitura).
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E156 — Evento do Bling atribuído à empresa certa

- **Rastreio:** INT-12 (auditoria 14/12)
- **Onda / ordem:** Onda 7 · sem dependência de etapa anterior · paralelizável com E154, E155, E157
- **Objetivo de negócio:** com mais de uma empresa no Bling, o evento de uma não cai na outra.
- **Tipo:** edge-function · **Risco:** R2 · **Esforço:** M · **Aprovação humana:** só no deploy da função (`Production-Ops`)
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** `bling-webhook/index.ts:295-297` tem só o comentário de que a sincronização multiempresa precisa de vínculo explícito. Hoje não há efeito prático: nenhuma empresa conectou o Bling (`bling_tokens` = 0).
- **Escopo — fazer:**
  1. Resolver a empresa pelo identificador da conta Bling presente no evento — ⚠️ confirmar o campo na execução.
  2. Evento sem empresa conhecida é recusado e registrado.
  3. Teste com duas empresas.
- **Escopo — NÃO fazer:** não processar evento sem empresa; não alterar a autenticação do webhook.
- **Arquivos/objetos esperados:** `supabase/functions/bling-webhook/index.ts`
- **Checklist de conclusão:**
  - [ ] Teste novo passa (duas empresas; conta desconhecida recusada)
  - [ ] CI da PR verde (checks obrigatórios da `main`)
  - [ ] PR mergeada na `main` (squash)
  - [ ] Função implantada pelo `functions-deploy.yml` com aprovação em `Production-Ops` (id do run registrado)
  - [ ] Em produção: um evento de teste com conta desconhecida devolve recusa e fica registrado (resposta anexada)
  - [ ] Inventário atualizado: INT-12 → resolvido (E156)
- **Evidência a anexar no fechamento:** link da PR, id do run do `functions-deploy.yml`, saídas do checklist e a resposta real da função em produção.
- **Rollback:** reverter a PR e reimplantar a versão anterior da função pelo `functions-deploy.yml`.
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E157 — Consulta de CNPJ com provedor reserva e chave para desligar

- **Rastreio:** INT-13 (auditoria 14/12)
- **Onda / ordem:** Onda 7 · depois de E031 · paralelizável com E155, E156, E158
- **Objetivo de negócio:** se o provedor de CNPJ cair, o cadastro por CNPJ continua.
- **Tipo:** edge-function · **Risco:** R2 · **Esforço:** M · **Aprovação humana:** só no deploy da função (`Production-Ops`)
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** A consulta depende de um único provedor (`grep` de provedores alternativos = 0); o plano está em `docs/receitafederal/PLANO_MELHORIAS_100_ETAPAS_CADASTRO_FISCAL.md`, sem execução. Depois da auditoria o cadastro passou a ler a situação só do cache (#1340).
- **Escopo — fazer:**
  1. Acionar um provedor reserva quando o principal falhar — ⚠️ usar o que o plano citado indicar.
  2. Gravar no cache de qual provedor veio o dado.
  3. Chave de configuração que desliga a consulta externa.
  4. Teste: principal falha → reserva responde; chave desligada → só cache.
- **Escopo — NÃO fazer:** não trocar o provedor principal; não gastar cota em teste.
- **Arquivos/objetos esperados:** `supabase/functions/cnpja-lookup/index.ts`; `supabase/functions/_shared/` (provedor reserva)
- **Checklist de conclusão:**
  - [ ] 🔄 Revalidado antes de começar: a #1340 e a PR #1356 mexem na mesma função — conferir o estado antes
  - [ ] Teste novo passa (reserva e chave de desligar)
  - [ ] CI da PR verde (checks obrigatórios da `main`)
  - [ ] PR mergeada na `main` (squash)
  - [ ] Função implantada pelo `functions-deploy.yml` com aprovação em `Production-Ops` (id do run registrado)
  - [ ] Em produção: com a chave de desligar ativa, a consulta devolve só o cache (resposta anexada)
  - [ ] Inventário atualizado: INT-13 → resolvido (E157)
- **Evidência a anexar no fechamento:** link da PR, id do run do `functions-deploy.yml`, saídas do checklist e a resposta real da função em produção.
- **Rollback:** reverter a PR e reimplantar a versão anterior da função pelo `functions-deploy.yml`.
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E158 — Estado de integração indisponível guardado no banco

- **Rastreio:** INT-14 (auditoria 14/12)
- **Onda / ordem:** Onda 7 · depois de E147 · paralelizável com E155, E156, E157
- **Objetivo de negócio:** quando um parceiro cai, o sistema sabe qual integração está fora e avisa direito.
- **Tipo:** banco-DDL · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim (registrada antes de aplicar/mergear)
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** `_shared/resilience.ts:66-85` tem o disjuntor só em memória, com 30 s fixos, usado em `asaas-proxy` e `bling-proxy`; não existe estado persistido nem resposta padronizada de integração indisponível.
- **Escopo — fazer:**
  1. Tabela de estado por integração (aberto/fechado, desde quando, último erro).
  2. O disjuntor passa a ler e gravar esse estado e a devolver resposta padronizada.
  3. Teste do disjuntor com o estado persistido.
- **Escopo — NÃO fazer:** não alterar o tempo de espera sem registrar; não mexer na lógica das chamadas.
- **Arquivos/objetos esperados:** `supabase/migrations/<novo>_estado_integracoes.sql`; `supabase/functions/_shared/resilience.ts`
- **Checklist de conclusão:**
  - [ ] PR aberta com a migration (timestamp maior que o último da `main`) e o SQL de rollback no corpo — sem mergear
  - [ ] Estado anterior registrado na PR (consultas de antes; backup do dado afetado, se houver)
  - [ ] Aprovação humana registrada na PR (quem/quando) antes de aplicar
  - [ ] Teste novo passa
  - [ ] Tabela criada com RLS (consultas de catálogo anexadas)
  - [ ] Funções que usam o disjuntor publicadas depois do merge (ids dos runs)
  - [ ] Migration aplicada em produção e versão presente no ledger (`supabase_migrations.schema_migrations`)
  - [ ] CI da PR verde e PR mergeada na `main`
  - [ ] Inventário atualizado: INT-14 → estado persistido (E158); falta o painel (E159)
- **Evidência a anexar no fechamento:** link da PR, registro da aprovação, consultas de antes e depois e a versão no ledger.
- **Rollback:** executar o SQL de rollback da PR (com a mesma aprovação) e reverter a PR.
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E159 — Painel de saúde das integrações

- **Rastreio:** INT-14 (auditoria 14/12)
- **Onda / ordem:** Onda 7 · depois de E158 · paralelizável com E155, E156, E157
- **Objetivo de negócio:** o usuário vê qual integração está fora em vez de um erro genérico.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** Depende da tabela da E158.
- **Escopo — fazer:**
  1. Painel que lista cada integração com o estado e desde quando.
  2. As telas que chamam os proxies mostram a mensagem de integração indisponível.
  3. Teste do painel.
- **Escopo — NÃO fazer:** não expor mensagem de erro interna do parceiro.
- **Arquivos/objetos esperados:** `src/components/integracoes/` (painel novo); `src/routes/adminRoutes.tsx` ⚠️ confirmar onde entra
- **Checklist de conclusão:**
  - [ ] Teste novo passa
  - [ ] CI da PR verde (checks obrigatórios da `main`)
  - [ ] PR mergeada na `main` (squash)
  - [ ] Deploy de produção na Vercel confirmado (id do deploy registrado)
  - [ ] Em produção: o painel mostra as integrações e o estado atual (captura de tela)
  - [ ] Inventário atualizado: INT-14 → resolvido (E159)
- **Evidência a anexar no fechamento:** link da PR, id do deploy da Vercel, saídas do checklist e a prova em produção.
- **Rollback:** reverter a PR (a Vercel publica a reversão).
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E160 — Verificação da Onda 7 em produção

- **Rastreio:** IDs verificados na onda: CP-02, CP-03, CP-04, CP-05, CP-06, CP-08, CP-09, CP-11, CP-15, CT-01, CT-02, CX-09, CX-10, COB-11, COB-03, COB-09, COB-12, REL-03, INT-12, INT-13, INT-14 (auditoria 14/12)
- **Onda / ordem:** Onda 7 · depois de E126–E159 · sequencial
- **Objetivo de negócio:** confirmar que títulos, caixa, cobrança e contabilidade se comportam como o plano descreve antes de liberar a onda seguinte.
- **Tipo:** verificação (somente leitura) · **Risco:** R0 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** Fecha a Onda 7 (E126–E159).
- **Escopo — fazer:**
  1. Repetir em produção o item de comportamento do checklist de cada etapa concluída da onda.
  2. Rodar um ciclo de teste: lançar, baixar, estornar e cancelar um título de teste, conferindo movimentação e motivo.
  3. Registrar o resultado, etapa a etapa, e o motivo de cada bloqueada (D08, D09, D10, D14, D15, D16, D31).
- **Escopo — NÃO fazer:** não corrigir nada aqui; não usar título de cliente real no ciclo de teste.
- **Arquivos/objetos esperados:** `docs/plano-execucao-2026-12-25/plano_200_etapas.csv`
- **Checklist de conclusão:**
  - [ ] Ciclo de teste registrado com os `SELECT` de cada passo
  - [ ] Gate E2E financeiro verde no último merge da `main`
  - [ ] Toda etapa E126–E159 está `✅ concluída` ou `⛔ bloqueada — motivo` no CSV
  - [ ] Resultado registrado nesta etapa + decisão de fluxo (seguir para a etapa indicada ou fechar o item)
  - [ ] Inventário atualizado: situação de cada ID da onda conferida na matriz
- **Evidência a anexar no fechamento:** saídas do checklist e a decisão de fluxo.
- **Rollback:** não se aplica (somente leitura).
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

---

## Onda 8 — Obrigações fiscais e NF-e: completar o que falta e executar o que depender das decisões do dono (E161–E181)

### E161 — SPED Contribuições: bloco de documentos fiscais de mercadorias (bloco C)

- **Rastreio:** FIS-14 (auditoria 14/12)
- **Onda / ordem:** Onda 8 · depois de E024 · paralelizável com E164, E165, E166
- **Objetivo de negócio:** o arquivo passa a trazer as notas de mercadorias que a Receita exige.
- **Tipo:** edge-function · **Risco:** R2 · **Esforço:** G · **Aprovação humana:** só no deploy da função (`Production-Ops`)
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** A função `exportar-sped-contribuicoes/layout.ts` gera só os blocos 0, M (M100/M200) e 9, sem A, C e F; a Receita rejeitaria o arquivo.
- **Escopo — fazer:**
  1. Gerar os registros do bloco C a partir das notas, seguindo o Guia Prático da EFD-Contribuições (citar a versão na PR).
  2. Atualizar a contagem do bloco 9.
  3. Teste com um conjunto de notas de exemplo e o arquivo esperado.
- **Escopo — NÃO fazer:** não alterar os blocos 0 e M; não mexer na tela.
- **Arquivos/objetos esperados:** `supabase/functions/exportar-sped-contribuicoes/layout.ts`
- **Checklist de conclusão:**
  - [ ] Teste novo passa: o arquivo de exemplo traz a abertura, os registros e o encerramento do bloco C
  - [ ] Os totais do bloco 9 batem com a contagem de linhas (teste)
  - [ ] CI da PR verde (checks obrigatórios da `main`)
  - [ ] PR mergeada na `main` (squash)
  - [ ] Função implantada pelo `functions-deploy.yml` com aprovação em `Production-Ops` (id do run registrado)
  - [ ] Em produção: a função publicada gera, para o mês de teste, arquivo com o bloco C (trecho anexado, sem dado de cliente)
  - [ ] Inventário atualizado: FIS-14 → bloco C (E161); faltam A e F (E162) e o gerador único (E163)
- **Evidência a anexar no fechamento:** link da PR, id do run do `functions-deploy.yml`, saídas do checklist e a resposta real da função em produção.
- **Rollback:** reverter a PR e reimplantar a versão anterior da função pelo `functions-deploy.yml`.
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E162 — SPED Contribuições: blocos de serviços e de demais documentos (A e F)

- **Rastreio:** FIS-14 (auditoria 14/12)
- **Onda / ordem:** Onda 8 · depois de E161 · paralelizável com E164, E165, E166
- **Objetivo de negócio:** o arquivo passa a cobrir serviços e as demais operações.
- **Tipo:** edge-function · **Risco:** R2 · **Esforço:** G · **Aprovação humana:** só no deploy da função (`Production-Ops`)
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** Continuação da E161 no mesmo arquivo.
- **Escopo — fazer:**
  1. Gerar os registros dos blocos A e F conforme o mesmo guia.
  2. Atualizar o bloco 9 e os testes.
- **Escopo — NÃO fazer:** não alterar os blocos já prontos.
- **Arquivos/objetos esperados:** `supabase/functions/exportar-sped-contribuicoes/layout.ts`
- **Checklist de conclusão:**
  - [ ] Teste novo passa: o arquivo de exemplo traz os blocos A e F completos
  - [ ] Os totais do bloco 9 batem (teste)
  - [ ] CI da PR verde (checks obrigatórios da `main`)
  - [ ] PR mergeada na `main` (squash)
  - [ ] Função implantada pelo `functions-deploy.yml` com aprovação em `Production-Ops` (id do run registrado)
  - [ ] Em produção: a função publicada gera arquivo com os blocos 0, A, C, F, M e 9 (lista de registros anexada)
  - [ ] Inventário atualizado: FIS-14 → blocos A e F (E162); falta o gerador único e a validação (E163)
- **Evidência a anexar no fechamento:** link da PR, id do run do `functions-deploy.yml`, saídas do checklist e a resposta real da função em produção.
- **Rollback:** reverter a PR e reimplantar a versão anterior da função pelo `functions-deploy.yml`.
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E163 — SPED Contribuições: um gerador só e validação de estrutura antes do download

- **Rastreio:** FIS-14 (auditoria 14/12)
- **Onda / ordem:** Onda 8 · depois de E008, E162 · paralelizável com E164, E165, E166
- **Objetivo de negócio:** a tela só diz "gerado" quando o arquivo é o completo e a estrutura confere.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** `src/lib/sped-generator/efd-contribuicoes.ts` gera só o esqueleto e recebe `_operacoes` e `_creditos` sem usar (`:21-22`): existem dois geradores, o do navegador e o da função.
- **Escopo — fazer:**
  1. A tela passa a usar só o arquivo da função; o gerador do navegador deixa de produzir arquivo paralelo.
  2. Validar a estrutura (blocos obrigatórios e contagem do bloco 9) antes de liberar o download.
  3. Voltar a mostrar sucesso só quando a validação passar (desfaz o aviso provisório da E008).
- **Escopo — NÃO fazer:** não transmitir nada; não mexer nos outros tipos de SPED.
- **Arquivos/objetos esperados:** `src/lib/sped-generator/efd-contribuicoes.ts`; `src/components/reforma-tributaria/ExportacaoSPED.tsx`
- **Checklist de conclusão:**
  - [ ] Teste novo passa: arquivo sem bloco obrigatório não libera o download
  - [ ] `git grep -n "_operacoes\|_creditos" src/lib/sped-generator/efd-contribuicoes.ts` → 0 parâmetros ignorados
  - [ ] CI da PR verde (checks obrigatórios da `main`)
  - [ ] PR mergeada na `main` (squash)
  - [ ] Deploy de produção na Vercel confirmado (id do deploy registrado)
  - [ ] Em produção: o arquivo do mês de teste passa na validação da tela; a validação no programa da Receita (PVA) é do contador — anexar o relatório dele ou marcar `não verificado — PVA`
  - [ ] Inventário atualizado: FIS-14 → resolvido (E163)
- **Evidência a anexar no fechamento:** link da PR, id do deploy da Vercel, saídas do checklist e a prova em produção.
- **Rollback:** reverter a PR (a Vercel publica a reversão).
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E164 — EFD-IBS/CBS: conferir se a Receita já publicou o leiaute

- **Rastreio:** FIS-20 (auditoria 14/12)
- **Onda / ordem:** Onda 8 · sem dependência de etapa anterior · paralelizável com E161, E162, E163
- **Objetivo de negócio:** saber se a obrigação nova da reforma já pode ser construída.
- **Tipo:** verificação (somente leitura) · **Risco:** R0 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** `ExportacaoSPED.tsx:41-42` informa "Leiaute não publicado pela RFB" e mantém a EFD-IBS/CBS como indisponível. Bloqueio externo.
- **Escopo — fazer:**
  1. Conferir a fonte oficial da Receita e registrar, com data, se o leiaute foi publicado.
  2. Se foi: registrar o item novo na seção 9 do plano (não construir aqui).
- **Escopo — NÃO fazer:** não construir gerador sem leiaute oficial.
- **Arquivos/objetos esperados:** `docs/plano-execucao-2026-12-25/PLANO_200_ETAPAS.md` (seção 9, se houver item novo)
- **Checklist de conclusão:**
  - [ ] Conferência registrada (fonte e data): publicado / não publicado
  - [ ] Fluxo: publicado → item novo registrado; não publicado → o cartão fica como está
  - [ ] Resultado registrado nesta etapa + decisão de fluxo (seguir para a etapa indicada ou fechar o item)
  - [ ] Inventário atualizado: FIS-20 → EFD-IBS/CBS conferida (E164); DCTF e PER/DCOMP seguem em E165
- **Evidência a anexar no fechamento:** saídas do checklist e a decisão de fluxo.
- **Rollback:** não se aplica (somente leitura).
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E165 — DCTF e PER/DCOMP: registrar a decisão e, se aprovado, obter a especificação

- **Rastreio:** FIS-20 (auditoria 14/12)
- **Onda / ordem:** Onda 8 · depois de E008, E164 · paralelizável com E162, E163, E167
- **Objetivo de negócio:** fica definido se essas obrigações entram no sistema ou continuam fora.
- **Tipo:** verificação (somente leitura) · **Risco:** R0 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** D06 (Obrigações acessórias pelo sistema: gerar DCTF e PER/DCOMP e transmitir a apuração) — etapa bloqueada até a resposta
- **Contexto mínimo (da auditoria):** `ExportacaoSPED.tsx:54,60` mantém DCTF e PER/DCOMP como indisponíveis; não há gerador (`src/lib/sped-generator/` só tem core, efd-contribuicoes, index e io). A auditoria não traz a especificação.
- **Escopo — fazer:**
  1. Registrar a resposta de D06.
  2. Se (B): anexar a especificação fiscal dada pelo dono/contador e registrar o item novo na seção 9.
- **Escopo — NÃO fazer:** não construir gerador nesta etapa.
- **Arquivos/objetos esperados:** `docs/plano-execucao-2026-12-25/PLANO_200_ETAPAS.md` (seção 9, se houver item novo)
- **Checklist de conclusão:**
  - [ ] Resposta de D06 registrada
  - [ ] Fluxo: (A) → FIS-20 fecha como "feito fora do sistema, por decisão"; (B) → especificação anexada e item novo registrado
  - [ ] Resultado registrado nesta etapa + decisão de fluxo (seguir para a etapa indicada ou fechar o item)
  - [ ] Inventário atualizado: FIS-20 → resolvido (E165)
- **Evidência a anexar no fechamento:** saídas do checklist e a decisão de fluxo.
- **Rollback:** não se aplica (somente leitura).
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E166 — Transmissão da apuração: registrar a decisão e, se aprovada, obter a especificação

- **Rastreio:** FIS-21 (auditoria 14/12)
- **Onda / ordem:** Onda 8 · depois de E007, E165 · paralelizável com E163, E167, E168
- **Objetivo de negócio:** fica definido se o sistema vai transmitir à Receita ou só preparar.
- **Tipo:** verificação (somente leitura) · **Risco:** R0 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** D06 (Obrigações acessórias pelo sistema: gerar DCTF e PER/DCOMP e transmitir a apuração) — etapa bloqueada até a resposta
- **Contexto mínimo (da auditoria):** A transmissão real exige integração com a Receita/eSocial e certificado digital (auditoria). O botão já fica desabilitado desde a E007.
- **Escopo — fazer:**
  1. Registrar a resposta de D06 para a transmissão.
  2. Se (B): anexar a especificação e registrar o item novo na seção 9.
- **Escopo — NÃO fazer:** não implementar transmissão nesta etapa.
- **Arquivos/objetos esperados:** `docs/plano-execucao-2026-12-25/PLANO_200_ETAPAS.md` (seção 9, se houver item novo)
- **Checklist de conclusão:**
  - [ ] Resposta de D06 registrada
  - [ ] Fluxo: (A) → FIS-21 fecha com o botão desabilitado; (B) → especificação anexada e item novo registrado
  - [ ] Resultado registrado nesta etapa + decisão de fluxo (seguir para a etapa indicada ou fechar o item)
  - [ ] Inventário atualizado: FIS-21 → resolvido (E166)
- **Evidência a anexar no fechamento:** saídas do checklist e a decisão de fluxo.
- **Rollback:** não se aplica (somente leitura).
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E167 — Monofasia e diferimento de IBS/CBS no motor

- **Rastreio:** FIS-27 (auditoria 14/12)
- **Onda / ordem:** Onda 8 · depois de E021–E022 · paralelizável com E165, E166, E169
- **Objetivo de negócio:** produtos monofásicos e operações diferidas deixam de ser calculados pela regra genérica.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** `git grep -i monofas` em `src/lib/reforma-tributaria` e `src/types/reforma-tributaria` não devolve nada; `src/lib/tributario/monofasico/index.ts` cobre só PIS/COFINS, e "diferimento" só aparece nos benefícios de ICMS.
- **Escopo — fazer:**
  1. Tratar no motor as operações monofásicas e diferidas, identificadas pelo cClassTrib do catálogo (citar os códigos na PR).
  2. Testes: um caso monofásico e um diferido.
- **Escopo — NÃO fazer:** não inventar código de classificação: só os que estão em `catalogo_cclasstrib`.
- **Arquivos/objetos esperados:** `src/lib/reforma-tributaria/calcular-tributos.ts`; `src/lib/reforma-tributaria/` (módulo novo de monofasia/diferimento)
- **Checklist de conclusão:**
  - [ ] Testes novos passam
  - [ ] A PR lista os códigos do catálogo usados, com o `SELECT` que os mostra
  - [ ] CI da PR verde (checks obrigatórios da `main`)
  - [ ] PR mergeada na `main` (squash)
  - [ ] Deploy de produção na Vercel confirmado (id do deploy registrado)
  - [ ] Em produção: a calculadora devolve, para um código monofásico do catálogo, o resultado do teste (captura de tela)
  - [ ] Inventário atualizado: FIS-27 → monofasia e diferimento (E167); faltam as compras governamentais (E168)
- **Evidência a anexar no fechamento:** link da PR, id do deploy da Vercel, saídas do checklist e a prova em produção.
- **Rollback:** reverter a PR (a Vercel publica a reversão).
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E168 — Compras governamentais no motor de IBS/CBS

- **Rastreio:** FIS-27 (auditoria 14/12)
- **Onda / ordem:** Onda 8 · depois de E167 · paralelizável com E165, E166, E169
- **Objetivo de negócio:** vendas ao governo saem com a regra própria.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** A auditoria registra que não há tratamento de compras governamentais no motor.
- **Escopo — fazer:**
  1. Tratar a venda a ente público conforme a regra indicada no catálogo — ⚠️ confirmar na execução os códigos e a fonte normativa, e citá-los na PR.
  2. Teste com um caso de venda ao governo.
- **Escopo — NÃO fazer:** não deduzir regra que o catálogo não traga: sem código, parar e registrar.
- **Arquivos/objetos esperados:** `src/lib/reforma-tributaria/calcular-tributos.ts`
- **Checklist de conclusão:**
  - [ ] Teste novo passa
  - [ ] A PR cita a fonte normativa e os códigos do catálogo
  - [ ] CI da PR verde (checks obrigatórios da `main`)
  - [ ] PR mergeada na `main` (squash)
  - [ ] Deploy de produção na Vercel confirmado (id do deploy registrado)
  - [ ] Em produção: a calculadora devolve, para o caso de venda ao governo, o resultado do teste (captura de tela)
  - [ ] Inventário atualizado: FIS-27 → resolvido (E168)
- **Evidência a anexar no fechamento:** link da PR, id do deploy da Vercel, saídas do checklist e a prova em produção.
- **Rollback:** reverter a PR (a Vercel publica a reversão).
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E169 — Regime de IBS/CBS do Simples no cadastro da empresa (coluna)

- **Rastreio:** FIS-28 (auditoria 14/12)
- **Onda / ordem:** Onda 8 · depois de E032 · paralelizável com E166, E167, E168
- **Objetivo de negócio:** o sistema passa a saber em qual regime de IBS/CBS a empresa do Simples está.
- **Tipo:** banco-DDL · **Risco:** R3 · **Esforço:** P · **Aprovação humana:** sim (registrada antes de aplicar/mergear)
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** `tpRegimeIBSCBS` só aparece em `docs/PLANO_RTC_RECEITAFEDERAL_100_ETAPAS.md:129`; não há coluna nem cálculo.
- **Escopo — fazer:**
  1. Coluna do regime de IBS/CBS na tabela `empresas`, com os valores do leiaute da nota (citar a nota técnica na PR).
- **Escopo — NÃO fazer:** não preencher o valor das empresas existentes (dado de negócio, do dono).
- **Arquivos/objetos esperados:** `supabase/migrations/<novo>_empresas_regime_ibscbs.sql`; tabela `empresas`; `src/integrations/supabase/types.ts`
- **Checklist de conclusão:**
  - [ ] PR aberta com a migration (timestamp maior que o último da `main`) e o SQL de rollback no corpo — sem mergear
  - [ ] Estado anterior registrado na PR (consultas de antes; backup do dado afetado, se houver)
  - [ ] Aprovação humana registrada na PR (quem/quando) antes de aplicar
  - [ ] `SELECT count(*) FROM information_schema.columns WHERE table_name = 'empresas' AND column_name = '<coluna do regime>'` → 1
  - [ ] A PR cita a nota técnica com os valores aceitos
  - [ ] Migration aplicada em produção e versão presente no ledger (`supabase_migrations.schema_migrations`)
  - [ ] CI da PR verde e PR mergeada na `main`
  - [ ] Inventário atualizado: FIS-28 → coluna criada (E169); faltam o cálculo (E170) e a tela (E171)
- **Evidência a anexar no fechamento:** link da PR, registro da aprovação, consultas de antes e depois e a versão no ledger.
- **Rollback:** executar o SQL de rollback da PR (com a mesma aprovação) e reverter a PR.
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E170 — Simples Nacional na reforma: alíquotas efetivas e regime no cálculo

- **Rastreio:** FIS-28 (auditoria 14/12)
- **Onda / ordem:** Onda 8 · depois de E168–E169 · paralelizável com E165, E166, E172
- **Objetivo de negócio:** empresa do Simples tem o IBS/CBS calculado pelo regime dela.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** As faixas da LC 123 existem (`src/lib/tributario/aliquotas-simples.ts`) e foram saneadas na E032; falta o regime de IBS/CBS do Simples no motor da reforma.
- **Escopo — fazer:**
  1. O motor passa a considerar o regime da E169 e a alíquota efetiva da faixa.
  2. Testes: empresa no Simples por dentro e por fora do regime regular.
- **Escopo — NÃO fazer:** não alterar as faixas nem as repartições.
- **Arquivos/objetos esperados:** `src/lib/reforma-tributaria/calcular-tributos.ts`; `src/lib/tributario/aliquotas-simples.ts`
- **Checklist de conclusão:**
  - [ ] Testes novos passam (dois regimes)
  - [ ] CI da PR verde (checks obrigatórios da `main`)
  - [ ] PR mergeada na `main` (squash)
  - [ ] Deploy de produção na Vercel confirmado (id do deploy registrado)
  - [ ] Em produção: a calculadora mostra resultados diferentes para os dois regimes do caso de teste (capturas de tela)
  - [ ] Inventário atualizado: FIS-28 → cálculo (E170); falta o cadastro e a pré-validação (E171)
- **Evidência a anexar no fechamento:** link da PR, id do deploy da Vercel, saídas do checklist e a prova em produção.
- **Rollback:** reverter a PR (a Vercel publica a reversão).
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E171 — Regime de IBS/CBS do Simples no formulário da empresa e na pré-validação da nota

- **Rastreio:** FIS-28 (auditoria 14/12)
- **Onda / ordem:** Onda 8 · depois de E029, E170 · paralelizável com E172, E173, E174
- **Objetivo de negócio:** o regime fica visível no cadastro e a nota é conferida com ele.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** Coluna da E169 e cálculo da E170.
- **Escopo — fazer:**
  1. Campo do regime no formulário de empresa.
  2. A pré-validação de IBS/CBS da nota passa a conferir o regime.
  3. Teste do formulário e da pré-validação.
- **Escopo — NÃO fazer:** não emitir nota (depende de D05).
- **Arquivos/objetos esperados:** `src/components/empresas/empresa-form-model.ts`; `src/lib/nfe/pre-validar-ibscbs.ts`
- **Checklist de conclusão:**
  - [ ] Testes novos passam
  - [ ] CI da PR verde (checks obrigatórios da `main`)
  - [ ] PR mergeada na `main` (squash)
  - [ ] Deploy de produção na Vercel confirmado (id do deploy registrado)
  - [ ] Em produção: o formulário de empresa mostra o campo do regime e a pré-validação acusa regime ausente (capturas de tela)
  - [ ] Inventário atualizado: FIS-28 → resolvido (E171)
- **Evidência a anexar no fechamento:** link da PR, id do deploy da Vercel, saídas do checklist e a prova em produção.
- **Rollback:** reverter a PR (a Vercel publica a reversão).
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E172 — Alertas tributários de crédito perdido, monofasia e Imposto Seletivo

- **Rastreio:** FIS-29 (auditoria 14/12)
- **Onda / ordem:** Onda 8 · depois de E162, E167 · paralelizável com E169, E170, E171
- **Objetivo de negócio:** crédito que vai se perder e risco de tributação nova passam a gerar aviso.
- **Tipo:** edge-function · **Risco:** R2 · **Esforço:** M · **Aprovação humana:** só no deploy da função (`Production-Ops`)
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** `gerar-alertas-tributarios/index.ts` gera sublimite do Simples, fator R baixo, vencimento de DARF, desvio de benchmark, IRPFM e nota sem IBS/CBS; não há alerta de crédito, monofasia nem Imposto Seletivo.
- **Escopo — fazer:**
  1. Acrescentar as três regras de alerta, cada uma com teste.
  2. A de monofasia usa a identificação da E167.
- **Escopo — NÃO fazer:** não alterar as regras existentes; não enviar alerta duplicado.
- **Arquivos/objetos esperados:** `supabase/functions/gerar-alertas-tributarios/index.ts`
- **Checklist de conclusão:**
  - [ ] Três testes novos passam (um por regra)
  - [ ] CI da PR verde (checks obrigatórios da `main`)
  - [ ] PR mergeada na `main` (squash)
  - [ ] Função implantada pelo `functions-deploy.yml` com aprovação em `Production-Ops` (id do run registrado)
  - [ ] Em produção: a execução seguinte da função grava alertas dos tipos novos quando a condição existe, ou zero quando não existe (`SELECT tipo, count(*)` anexado)
  - [ ] Inventário atualizado: FIS-29 → resolvido (E172)
- **Evidência a anexar no fechamento:** link da PR, id do run do `functions-deploy.yml`, saídas do checklist e a resposta real da função em produção.
- **Rollback:** reverter a PR e reimplantar a versão anterior da função pelo `functions-deploy.yml`.
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E173 — Um núcleo só do motor tributário para a tela e para o servidor

- **Rastreio:** FIS-32 (auditoria 14/12)
- **Onda / ordem:** Onda 8 · depois de E170, E172 · paralelizável com E171, E175, E176
- **Objetivo de negócio:** o imposto mostrado na tela não pode mais divergir do calculado no servidor.
- **Tipo:** edge-function · **Risco:** R2 · **Esforço:** G · **Aprovação humana:** só no deploy da função (`Production-Ops`)
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** A duplicação continua: `src/lib/tributario/motor/{base,lucro,simples}.ts` (827 linhas) e `supabase/functions/_shared/tributario-logic.ts` (960 linhas), mantidos iguais só por `paridade-motor-edge.test.ts` e `drift-guard-motor.test.ts`.
- **Escopo — fazer:**
  1. Extrair o núcleo para um módulo sem dependência de ambiente, usado pelos dois lados — definir e justificar o mecanismo na PR (import compartilhado ou cópia gerada por script e conferida no CI).
  2. A tela e a função passam a usar o núcleo; os testes de paridade continuam verdes.
- **Escopo — NÃO fazer:** não mudar nenhum resultado de cálculo (a PR é de estrutura); não remover o espelho aqui (E174).
- **Arquivos/objetos esperados:** `src/lib/tributario/motor/`; `supabase/functions/_shared/tributario-logic.ts`
- **Checklist de conclusão:**
  - [ ] Testes de paridade e de drift verdes
  - [ ] Suíte de cálculo existente verde sem alteração de valores esperados
  - [ ] CI da PR verde (checks obrigatórios da `main`)
  - [ ] PR mergeada na `main` (squash)
  - [ ] Função implantada pelo `functions-deploy.yml` com aprovação em `Production-Ops` (id do run registrado)
  - [ ] Em produção: o mesmo caso calculado na tela e na função devolve valores iguais (valores anexados)
  - [ ] Inventário atualizado: FIS-32 → núcleo único (E173); falta remover o espelho (E174)
- **Evidência a anexar no fechamento:** link da PR, id do run do `functions-deploy.yml`, saídas do checklist e a resposta real da função em produção.
- **Rollback:** reverter a PR e reimplantar a versão anterior da função pelo `functions-deploy.yml`.
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E174 — Remover o motor espelhado e os testes de paridade que perdem o sentido

- **Rastreio:** FIS-32 (auditoria 14/12)
- **Onda / ordem:** Onda 8 · depois de E173 · paralelizável com E171, E175, E176
- **Objetivo de negócio:** sobra um motor só para manter.
- **Tipo:** edge-function · **Risco:** R2 · **Esforço:** M · **Aprovação humana:** só no deploy da função (`Production-Ops`)
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** Depois da E173 o código espelhado vira peso morto.
- **Escopo — fazer:**
  1. Apagar o código duplicado que o núcleo substituiu.
  2. Trocar os testes de paridade por um teste que garante a origem única.
- **Escopo — NÃO fazer:** não apagar teste de cálculo; não mudar resultado.
- **Arquivos/objetos esperados:** `supabase/functions/_shared/tributario-logic.ts`; `src/lib/tributario/__tests__/paridade-motor-edge.test.ts`; `src/lib/tributario/__tests__/drift-guard-motor.test.ts`
- **Checklist de conclusão:**
  - [ ] `wc -l` dos dois arquivos de motor somados cai em relação à medição da auditoria (827 + 960)
  - [ ] Suíte de cálculo e suíte Deno verdes
  - [ ] CI da PR verde (checks obrigatórios da `main`)
  - [ ] PR mergeada na `main` (squash)
  - [ ] Função implantada pelo `functions-deploy.yml` com aprovação em `Production-Ops` (id do run registrado)
  - [ ] Em produção: as funções que usam o motor, publicadas, respondem ao teste de fumaça sem 5xx (status anexados)
  - [ ] Inventário atualizado: FIS-32 → resolvido (E174)
- **Evidência a anexar no fechamento:** link da PR, id do run do `functions-deploy.yml`, saídas do checklist e a resposta real da função em produção.
- **Rollback:** reverter a PR e reimplantar a versão anterior da função pelo `functions-deploy.yml`.
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E175 — Registro da decisão do emissor de NF-e (ADR)

- **Rastreio:** NF-02, NF-03 (auditoria 14/12)
- **Onda / ordem:** Onda 8 · depois de E006 · paralelizável com E172, E173, E174
- **Objetivo de negócio:** fica escrito por onde a empresa emite nota e por quê.
- **Tipo:** documentação · **Risco:** R0 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** D05 (Por onde a empresa vai emitir NF-e com IBS/CBS (o grupo é obrigatório desde 03/08/2026)) — etapa bloqueada até a resposta
- **Contexto mínimo (da auditoria):** `docs/adr/` só tem 0001, 0004 e 0005; não há ADR do emissor nem função de emissão. A decisão é a D05.
- **Escopo — fazer:**
  1. Escrever o ADR com a opção escolhida em D05, o custo e o que muda no sistema.
- **Escopo — NÃO fazer:** não escolher pelo dono; não alterar código.
- **Arquivos/objetos esperados:** `docs/adr/` (ADR novo)
- **Checklist de conclusão:**
  - [ ] `ls docs/adr` mostra o ADR novo com status aceito e data
  - [ ] CI da PR verde e PR mergeada na `main`
  - [ ] Inventário atualizado: NF-02 e NF-03 → decisão registrada (E175); seguem para E176–E178
- **Evidência a anexar no fechamento:** link da PR e saídas do checklist.
- **Rollback:** reverter a PR.
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E176 — Função de emissão de NF-e com o grupo IBS/CBS

- **Rastreio:** NF-03 (auditoria 14/12)
- **Onda / ordem:** Onda 8 · depois de E038, E050, E175 · paralelizável com E173, E174, E179
- **Objetivo de negócio:** a empresa passa a ter um caminho no sistema para emitir nota com o grupo que já é obrigatório.
- **Tipo:** edge-function · **Risco:** R3 · **Esforço:** G · **Aprovação humana:** sim (registrada antes de aplicar/mergear)
- **Decisão pendente:** D05 (Por onde a empresa vai emitir NF-e com IBS/CBS (o grupo é obrigatório desde 03/08/2026)) — etapa bloqueada até a resposta
- **Contexto mínimo (da auditoria):** Não há função de emissão. `criarNFe` existe em `src/hooks/useBlingNFe.ts:312` e `src/hooks/bling/useNFe.ts:25`, mas nada a chama, e o payload de criação não traz IBS/CBS.
- **Escopo — fazer:**
  1. Implementar a emissão pelo emissor do ADR, com o grupo IBS/CBS no payload.
  2. Registrar a função em `config.toml` e no `functions-deploy.yml`; secrets e certificado cadastrados pelo dono.
  3. Teste de contrato com resposta simulada do emissor, incluindo rejeição.
- **Escopo — NÃO fazer:** não emitir nota real fora de homologação; não usar o simulador como resposta.
- **Arquivos/objetos esperados:** `supabase/functions/` (função de emissão, nome conforme o ADR); `supabase/config.toml`; `.github/workflows/functions-deploy.yml`
- **Checklist de conclusão:**
  - [ ] PR aberta — sem mergear
  - [ ] Aprovação humana registrada na PR (quem/quando) antes do merge
  - [ ] Teste de contrato passa (autorização e rejeição)
  - [ ] Nota de teste autorizada em ambiente de homologação (protocolo registrado)
  - [ ] CI da PR verde (checks obrigatórios da `main`)
  - [ ] PR mergeada na `main` (squash)
  - [ ] Função implantada pelo `functions-deploy.yml` com aprovação em `Production-Ops` (id do run registrado)
  - [ ] Em produção: a função publicada autoriza uma nota em homologação com o grupo IBS/CBS (protocolo e XML sem dado de cliente anexados)
  - [ ] Inventário atualizado: NF-03 → resolvido (E176)
- **Evidência a anexar no fechamento:** link da PR, id do run do `functions-deploy.yml`, saídas do checklist e a resposta real da função em produção.
- **Rollback:** reverter a PR e reimplantar a versão anterior da função pelo `functions-deploy.yml`.
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E177 — Formulário de NF-e emite de verdade, com a pré-validação valendo

- **Rastreio:** NF-05, NF-06 (auditoria 14/12)
- **Onda / ordem:** Onda 8 · depois de E171, E176 · paralelizável com E174, E179, E180
- **Objetivo de negócio:** a validação de IBS/CBS, a totalização e o CFOP passam a proteger notas reais.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** D05 (Por onde a empresa vai emitir NF-e com IBS/CBS (o grupo é obrigatório desde 03/08/2026)) — etapa bloqueada até a resposta
- **Contexto mínimo (da auditoria):** `NovaNFeForm.tsx:247` roda a pré-validação e `:258` só mostra o aviso de emissão indisponível. `totalizarTributos` (`:23,205`) e `resolverNaturezaOperacaoVenda` (`:29,228`) já estão no formulário (#912, #913), mas só valem quando a emissão existir.
- **Escopo — fazer:**
  1. O envio do formulário chama a função da E176; pré-validação com erro bloqueia o envio.
  2. Mostrar o retorno real (autorizada, rejeitada com o motivo).
  3. Teste: pré-validação com erro não envia; sem erro envia.
- **Escopo — NÃO fazer:** não contornar rejeição; não gravar protocolo que não veio do emissor.
- **Arquivos/objetos esperados:** `src/components/nfe/NovaNFeForm.tsx`
- **Checklist de conclusão:**
  - [ ] `git grep -n "Emissão indisponível" src/components/nfe/NovaNFeForm.tsx` → 0
  - [ ] Testes novos passam
  - [ ] CI da PR verde (checks obrigatórios da `main`)
  - [ ] PR mergeada na `main` (squash)
  - [ ] Deploy de produção na Vercel confirmado (id do deploy registrado)
  - [ ] Em produção: emitir uma nota de teste em homologação pelo formulário mostra o protocolo real (captura de tela)
  - [ ] Inventário atualizado: NF-05 → resolvido (E177)
  - [ ] Inventário atualizado: NF-06 → resolvido (E177)
- **Evidência a anexar no fechamento:** link da PR, id do deploy da Vercel, saídas do checklist e a prova em produção.
- **Rollback:** reverter a PR (a Vercel publica a reversão).
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E178 — Cancelamento, inutilização e contingência reais, e fim do simulador da SEFAZ

- **Rastreio:** NF-02 (auditoria 14/12) · ORF-A01, ORF-A02 (órfãos 17/12)
- **Onda / ordem:** Onda 8 · depois de E177 · paralelizável com E174, E179, E180
- **Objetivo de negócio:** as telas de nota deixam de depender de respostas simuladas.
- **Tipo:** código-front · **Risco:** R2 · **Esforço:** G · **Aprovação humana:** não
- **Decisão pendente:** D05 (Por onde a empresa vai emitir NF-e com IBS/CBS (o grupo é obrigatório desde 03/08/2026)) — etapa bloqueada até a resposta
- **Contexto mínimo (da auditoria):** As telas `CancelamentoNFe`, `ContingenciaNFe` e `InutilizacaoNFe` existem e usam o simulador do navegador (`src/lib/sefaz-simulator/`). `useCancelamentoNFe.ts:37-39` devolve `sefaz_nao_integrada` e `SefazStatusPanel.tsx` só é usado em teste: são os dois órfãos bloqueados (ORF-A01, ORF-A02).
- **Escopo — fazer:**
  1. Ligar `useCancelamentoNFe` e `SefazStatusPanel` ao retorno real do emissor.
  2. Inutilização e contingência passam a usar o emissor.
  3. Remover `src/lib/sefaz-simulator/` e regenerar a lista do gate de órfãos.
  4. Se a D05 for "não emitir pelo Finance": remover as telas de emissão e os dois órfãos, em vez de ligar.
- **Escopo — NÃO fazer:** não exibir protocolo fabricado; não remover o simulador antes de as três telas usarem o emissor.
- **Arquivos/objetos esperados:** `src/hooks/useCancelamentoNFe.ts`; `src/components/nfe/SefazStatusPanel.tsx`; `src/components/nfe/CancelamentoNFe.tsx`; `src/lib/sefaz-simulator/`; `src/lib/arquitetura/orfaos-conhecidos.json`
- **Checklist de conclusão:**
  - [ ] `git grep -n "sefaz-simulator" src` → 0
  - [ ] `src/lib/arquitetura/orfaos-conhecidos.json` não lista `SefazStatusPanel.tsx` nem `useCancelamentoNFe.ts`
  - [ ] Testes das três telas passam com resposta simulada do emissor
  - [ ] CI da PR verde (checks obrigatórios da `main`)
  - [ ] PR mergeada na `main` (squash)
  - [ ] Deploy de produção na Vercel confirmado (id do deploy registrado)
  - [ ] Em produção: cancelar a nota de teste da E177 em homologação devolve o protocolo real (captura de tela)
  - [ ] Inventário atualizado: NF-02 → resolvido (E178)
  - [ ] Inventário atualizado: ORF-A01 → resolvido (E178)
  - [ ] Inventário atualizado: ORF-A02 → resolvido (E178)
- **Evidência a anexar no fechamento:** link da PR, id do deploy da Vercel, saídas do checklist e a prova em produção.
- **Rollback:** reverter a PR (a Vercel publica a reversão).
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E179 — Assinatura da manifestação do destinatário com canonicalização real

- **Rastreio:** NF-08 (auditoria 14/12)
- **Onda / ordem:** Onda 8 · sem dependência de etapa anterior · paralelizável com E177, E178, E180
- **Objetivo de negócio:** quando a manifestação for ligada, a SEFAZ aceita a assinatura.
- **Tipo:** edge-function · **Risco:** R2 · **Esforço:** M · **Aprovação humana:** só no deploy da função (`Production-Ops`)
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** `_shared/sefaz/manifestacao.ts:97-98` declara o C14N como "SEFAZ-compatível simplificado" e `:111-112` calcula o digest SHA-1 sobre a string crua (reconferido em 25/12). Não há como provar a rejeição sem certificado (`empresas_certificados` = 0).
- **Escopo — fazer:**
  1. Aplicar a canonicalização exigida pelo padrão de assinatura da NF-e antes do digest e da assinatura.
  2. Teste com um XML de referência já assinado: digest e assinatura conferem.
- **Escopo — NÃO fazer:** não trocar o algoritmo exigido pela SEFAZ por conta própria; não mexer na captação.
- **Arquivos/objetos esperados:** `supabase/functions/_shared/sefaz/manifestacao.ts`
- **Checklist de conclusão:**
  - [ ] `git grep -n "simplificado" supabase/functions/_shared/sefaz/manifestacao.ts` → 0
  - [ ] Teste com vetor de referência passa
  - [ ] CI da PR verde (checks obrigatórios da `main`)
  - [ ] PR mergeada na `main` (squash)
  - [ ] Função implantada pelo `functions-deploy.yml` com aprovação em `Production-Ops` (id do run registrado)
  - [ ] Em produção: uma manifestação de teste é aceita pela SEFAZ — só verificável com certificado (D04); sem ele marcar `não verificado — sem certificado`
  - [ ] Inventário atualizado: NF-08 → resolvido (E179)
- **Evidência a anexar no fechamento:** link da PR, id do run do `functions-deploy.yml`, saídas do checklist e a resposta real da função em produção.
- **Rollback:** reverter a PR e reimplantar a versão anterior da função pelo `functions-deploy.yml`.
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E180 — Open Finance: registrar a decisão e, se aprovada, obter a especificação do provedor

- **Rastreio:** CX-07 (auditoria 14/12)
- **Onda / ordem:** Onda 8 · depois de E006 · paralelizável com E177, E178, E179
- **Objetivo de negócio:** fica definido se o extrato automático entra no sistema.
- **Tipo:** verificação (somente leitura) · **Risco:** R0 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** D07 (Open Finance (extrato automático do banco)) — etapa bloqueada até a resposta
- **Contexto mínimo (da auditoria):** A função `open-finance` responde 503 por falta de provedor homologado; a documentação foi corrigida na E006.
- **Escopo — fazer:**
  1. Registrar a resposta de D07.
  2. Se (A): anexar o provedor contratado e a especificação e registrar o item novo na seção 9.
- **Escopo — NÃO fazer:** não integrar provedor nesta etapa.
- **Arquivos/objetos esperados:** `docs/plano-execucao-2026-12-25/PLANO_200_ETAPAS.md` (seção 9, se houver item novo)
- **Checklist de conclusão:**
  - [ ] Resposta de D07 registrada
  - [ ] Fluxo: (B) → CX-07 fecha como "não fazer agora, por decisão"; (A) → especificação anexada e item novo registrado
  - [ ] Resultado registrado nesta etapa + decisão de fluxo (seguir para a etapa indicada ou fechar o item)
  - [ ] Inventário atualizado: CX-07 → resolvido (E180)
- **Evidência a anexar no fechamento:** saídas do checklist e a decisão de fluxo.
- **Rollback:** não se aplica (somente leitura).
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E181 — Verificação da Onda 8 em produção

- **Rastreio:** IDs verificados na onda: FIS-14, FIS-20, FIS-21, FIS-27, FIS-28, FIS-29, FIS-32, NF-02, NF-03, NF-05, NF-06, NF-08, CX-07 (auditoria 14/12) · ORF-A01, ORF-A02 (órfãos 17/12)
- **Onda / ordem:** Onda 8 · depois de E161–E180 · sequencial
- **Objetivo de negócio:** confirmar o que foi entregue no fiscal e na NF-e e o que ficou parado por decisão.
- **Tipo:** verificação (somente leitura) · **Risco:** R0 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** Fecha a Onda 8 (E161–E180).
- **Escopo — fazer:**
  1. Repetir em produção o item de comportamento do checklist de cada etapa concluída da onda.
  2. Gerar o SPED Contribuições do mês de teste e conferir os blocos.
  3. Registrar o resultado, etapa a etapa, e o motivo de cada bloqueada (D05, D06, D07).
- **Escopo — NÃO fazer:** não corrigir nada aqui; não transmitir arquivo nem emitir nota fora de homologação.
- **Arquivos/objetos esperados:** `docs/plano-execucao-2026-12-25/plano_200_etapas.csv`
- **Checklist de conclusão:**
  - [ ] Arquivo SPED do mês de teste com os blocos 0, A, C, F, M e 9 (lista de registros anexada), ou etapas E161–E163 bloqueadas com motivo
  - [ ] Mesmo caso calculado na tela e na função com valores iguais
  - [ ] Toda etapa E161–E180 está `✅ concluída` ou `⛔ bloqueada — motivo` no CSV
  - [ ] Resultado registrado nesta etapa + decisão de fluxo (seguir para a etapa indicada ou fechar o item)
  - [ ] Inventário atualizado: situação de cada ID da onda conferida na matriz
- **Evidência a anexar no fechamento:** saídas do checklist e a decisão de fluxo.
- **Rollback:** não se aplica (somente leitura).
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

---

## Onda 9 — Limpar as sobras que só saem com aprovação: funções, chaves, colunas e tabelas sem uso (E182–E190)

### E182 — Remover as funções sem invocador que o dono mandou apagar

- **Rastreio:** OBS-11 (auditoria 14/12)
- **Onda / ordem:** Onda 9 · depois de E044 · paralelizável com E184, E185, E186
- **Objetivo de negócio:** saem de produção automações mantidas sem nunca rodar.
- **Tipo:** edge-function · **Risco:** R3 · **Esforço:** P · **Aprovação humana:** sim (registrada antes de aplicar/mergear)
- **Decisão pendente:** D03 (Quais rotinas automáticas devem rodar sozinhas e quais funções sem uso podem ser apagadas) — etapa bloqueada até a resposta
- **Contexto mínimo (da auditoria):** OBS-11: em 25/12 seguem sem invocador `relatorio-diario-anomalias`, `get-mapbox-token`, `executar-analise-preditiva` e `gerar-alertas-dispatcher`. As aprovadas em D03 foram agendadas na E044; aqui saem as recusadas.
- **Escopo — fazer:**
  1. Para cada função recusada em D03: remover a pasta, a entrada em `config.toml` e na lista do `functions-deploy.yml`, e despublicar.
  2. Conferir com `git grep` que nada a chama.
- **Escopo — NÃO fazer:** não remover função agendada na E044; não apagar tabela.
- **Arquivos/objetos esperados:** pastas das funções recusadas em `supabase/functions/`; `supabase/config.toml`; `.github/workflows/functions-deploy.yml`
- **Checklist de conclusão:**
  - [ ] PR aberta — sem mergear
  - [ ] Aprovação humana registrada na PR (quem/quando) antes do merge
  - [ ] `git grep -n "<nome da função>" src supabase` → 0 para cada removida
  - [ ] Em produção: as removidas não aparecem mais entre as implantadas (medição pelo método da E004)
  - [ ] CI da PR verde (checks obrigatórios da `main`)
  - [ ] PR mergeada na `main` (squash)
  - [ ] Função implantada pelo `functions-deploy.yml` com aprovação em `Production-Ops` (id do run registrado)
  - [ ] Inventário atualizado: OBS-11 → resolvido (E182)
- **Evidência a anexar no fechamento:** link da PR, id do run do `functions-deploy.yml`, saídas do checklist e a resposta real da função em produção.
- **Rollback:** restaurar a pasta a partir da PR revertida e republicar a função.
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E183 — Desativar a emissão de chaves de API que nenhum endpoint valida

- **Rastreio:** INT-17 (auditoria 14/12)
- **Onda / ordem:** Onda 9 · depois de E014 · paralelizável com E184, E185, E186
- **Objetivo de negócio:** o sistema para de emitir chaves que não servem para nada.
- **Tipo:** edge-function · **Risco:** R3 · **Esforço:** P · **Aprovação humana:** sim (registrada antes de aplicar/mergear)
- **Decisão pendente:** D11 (API pública para parceiros) — etapa bloqueada até a resposta
- **Contexto mínimo (da auditoria):** A função `api-keys-manage` gera chaves (`:129-140`), mas nenhum endpoint as valida; nenhuma chave foi emitida (auditoria). A tela de documentação saiu na E014.
- **Escopo — fazer:**
  1. Opção A da D11: remover a tela `/admin/api`, o item de menu e a função `api-keys-manage` (pasta, `config.toml`, lista de deploy) e despublicá-la.
  2. Conferir antes que a tabela de chaves continua com 0 linhas.
- **Escopo — NÃO fazer:** não apagar a tabela de chaves (seria outra aprovação); não criar API.
- **Arquivos/objetos esperados:** `supabase/functions/api-keys-manage/`; `supabase/config.toml`; `.github/workflows/functions-deploy.yml`; `src/routes/adminRoutes.tsx`
- **Checklist de conclusão:**
  - [ ] PR aberta — sem mergear
  - [ ] Aprovação humana registrada na PR (quem/quando) antes do merge
  - [ ] `git grep -n "api-keys-manage" src supabase` → 0
  - [ ] Em produção: `/admin/api` não existe mais e a função não aparece entre as implantadas
  - [ ] CI da PR verde (checks obrigatórios da `main`)
  - [ ] PR mergeada na `main` (squash)
  - [ ] Função implantada pelo `functions-deploy.yml` com aprovação em `Production-Ops` (id do run registrado)
  - [ ] Inventário atualizado: INT-17 → resolvido (E183)
- **Evidência a anexar no fechamento:** link da PR, id do run do `functions-deploy.yml`, saídas do checklist e a resposta real da função em produção.
- **Rollback:** restaurar a pasta e a rota a partir da PR revertida e republicar a função.
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E184 — Apagar do Vault os dois segredos de enfeite de Asaas e Bling

- **Rastreio:** INT-03 (auditoria 14/12)
- **Onda / ordem:** Onda 9 · depois de E038 · paralelizável com E182, E183, E185
- **Objetivo de negócio:** o cofre deixa de guardar valores falsos que confundem quem confere as integrações.
- **Tipo:** banco-dado · **Risco:** R3 · **Esforço:** P · **Aprovação humana:** sim (registrada antes de aplicar/mergear)
- **Decisão pendente:** D01 (Credenciais de produção que só você tem (Asaas, Bling, e-mail, consulta de CNPJ, IA, monitoramento, Vercel)) — etapa bloqueada até a resposta
- **Contexto mínimo (da auditoria):** INT-03: `integration_secret_asaas` e `integration_secret_bling` estão no Vault com valor de enfeite; nenhuma função do banco nem do código os cita (`pg_proc` = 0, `git grep` = 0). As credenciais reais ficam nos secrets das funções (E038).
- **Escopo — fazer:**
  1. Confirmar de novo que nada cita os dois nomes.
  2. Com aprovação, apagar as duas entradas do Vault.
- **Escopo — NÃO fazer:** não ler nem registrar o valor das entradas; não apagar outra entrada do Vault.
- **Arquivos/objetos esperados:** `vault.secrets` (as duas entradas); `supabase/migrations/<novo>_vault_remove_placeholders.sql`
- **Checklist de conclusão:**
  - [ ] PR aberta com a migration (timestamp maior que o último da `main`) e o SQL de rollback no corpo — sem mergear
  - [ ] Estado anterior registrado na PR (consultas de antes; backup do dado afetado, se houver)
  - [ ] Aprovação humana registrada na PR (quem/quando) antes de aplicar
  - [ ] `SELECT count(*) FROM vault.secrets WHERE name IN ('integration_secret_asaas', 'integration_secret_bling')` → 0
  - [ ] Teste de fumaça dos proxies de Asaas e Bling sem mudança de resposta em relação à E038
  - [ ] Migration aplicada em produção e versão presente no ledger (`supabase_migrations.schema_migrations`)
  - [ ] CI da PR verde e PR mergeada na `main`
  - [ ] Inventário atualizado: INT-03 → resolvido (E184)
- **Evidência a anexar no fechamento:** link da PR, registro da aprovação, backup do dado, consultas de antes e depois e a versão no ledger.
- **Rollback:** recriar as duas entradas com valor vazio, com a mesma aprovação (o valor antigo não tinha uso).
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E185 — Tabelas tributárias com dois desenhos: descobrir qual o código usa

- **Rastreio:** FIS-17 (auditoria 14/12)
- **Onda / ordem:** Onda 9 · sem dependência de etapa anterior · paralelizável com E183, E184, E187
- **Objetivo de negócio:** saber quais colunas duplicadas podem sair sem quebrar nada.
- **Tipo:** verificação (somente leitura) · **Risco:** R0 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** Em produção `simulacoes`, `projecoes_reforma`, `simulacao_tributos_detalhados` e `operacoes_icms` têm dois conjuntos de colunas lado a lado; as quatro estão com 0 linhas (reconferido em 25/12; os dois desenhos são o registro da auditoria). O plano de 60 etapas que tratava disso foi encerrado sem a convergência.
- **Escopo — fazer:**
  1. Para cada tabela, listar as colunas dos dois desenhos (`information_schema`).
  2. `git grep` das colunas em `src` e `supabase/functions` para saber qual desenho o código lê e grava.
  3. Confirmar que as quatro continuam vazias.
- **Escopo — NÃO fazer:** não alterar nada.
- **Arquivos/objetos esperados:** tabelas `simulacoes`, `projecoes_reforma`, `simulacao_tributos_detalhados` e `operacoes_icms` (leitura); `docs/plano-execucao-2026-12-25/evidencias/fis17-colunas.md` (novo)
- **Checklist de conclusão:**
  - [ ] Tabela coluna × usada/não usada no código anexada para as quatro tabelas
  - [ ] `SELECT count(*)` das quatro tabelas registrado
  - [ ] Fluxo: há colunas sem uso → E186; não há → FIS-17 fecha aqui
  - [ ] Resultado registrado nesta etapa + decisão de fluxo (seguir para a etapa indicada ou fechar o item)
  - [ ] Inventário atualizado: FIS-17 → levantado (E185); fecha em E186 se houver coluna a remover
- **Evidência a anexar no fechamento:** saídas do checklist e a decisão de fluxo.
- **Rollback:** não se aplica (somente leitura).
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E186 — Remover das quatro tabelas tributárias as colunas do desenho que o código não usa

- **Rastreio:** FIS-17 (auditoria 14/12)
- **Onda / ordem:** Onda 9 · depois de E185 · paralelizável com E182, E183, E187
- **Objetivo de negócio:** cada tabela fica com um desenho só.
- **Tipo:** banco-DDL · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim (registrada antes de aplicar/mergear)
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** A E185 entrega a lista de colunas sem uso. As tabelas estão vazias, o que reduz o risco; ainda assim é `DROP COLUMN` em produção.
- **Escopo — fazer:**
  1. Migration com `DROP COLUMN` das colunas listadas como sem uso.
  2. Regenerar `src/integrations/supabase/types.ts` e rodar `bun run type-check`.
- **Escopo — NÃO fazer:** não remover coluna que o `git grep` tenha encontrado; não aplicar se alguma tabela tiver ganhado linhas.
- **Arquivos/objetos esperados:** `supabase/migrations/<novo>_fis17_convergencia_colunas.sql`; `src/integrations/supabase/types.ts`
- **Checklist de conclusão:**
  - [ ] PR aberta com a migration (timestamp maior que o último da `main`) e o SQL de rollback no corpo — sem mergear
  - [ ] Estado anterior registrado na PR (consultas de antes; backup do dado afetado, se houver)
  - [ ] Aprovação humana registrada na PR (quem/quando) antes de aplicar
  - [ ] `information_schema.columns` das quatro tabelas = só o desenho usado (consulta anexada)
  - [ ] `bun run type-check` verde depois de regenerar os tipos
  - [ ] Migration aplicada em produção e versão presente no ledger (`supabase_migrations.schema_migrations`)
  - [ ] CI da PR verde e PR mergeada na `main`
  - [ ] Inventário atualizado: FIS-17 → resolvido (E186)
- **Evidência a anexar no fechamento:** link da PR, registro da aprovação, consultas de antes e depois e a versão no ledger.
- **Rollback:** executar o SQL de rollback da PR (com a mesma aprovação) e reverter a PR.
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E187 — Tabelas soltas de log: backup e plano do destino

- **Rastreio:** BD-17 (auditoria 14/12)
- **Onda / ordem:** Onda 9 · sem dependência de etapa anterior · paralelizável com E184, E185, E186
- **Objetivo de negócio:** nada é apagado sem cópia e sem o dono saber o que sai.
- **Tipo:** verificação (somente leitura) · **Risco:** R0 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** D29 (Sobras no banco: tabelas soltas de log e as migrations 001–003) — etapa bloqueada até a resposta
- **Contexto mínimo (da auditoria):** Em produção `audit_logs` e `frontend_error_logs` não são particionadas, e `frontend_error_logs_2026_01` a `_2026_10` seguem como tabelas soltas (reconferido em 25/12). O repositório declara as duas como particionadas (`20260711164339:77,132`).
- **Escopo — fazer:**
  1. Contar as linhas das 10 tabelas soltas e exportar o conteúdo para backup.
  2. Escrever o plano conforme a D29: apagar (A) ou converter em partições (B), com o SQL de ida e de volta.
- **Escopo — NÃO fazer:** não apagar nem alterar tabela nesta etapa.
- **Arquivos/objetos esperados:** tabelas `frontend_error_logs_2026_01` a `frontend_error_logs_2026_10` (leitura); `docs/plano-execucao-2026-12-25/evidencias/bd17-plano.md` (novo)
- **Checklist de conclusão:**
  - [ ] Contagem de linhas das 10 tabelas e local do backup registrados
  - [ ] Plano com SQL de ida e de volta anexado
  - [ ] Fluxo: seguir para E188
  - [ ] Resultado registrado nesta etapa + decisão de fluxo (seguir para a etapa indicada ou fechar o item)
  - [ ] Inventário atualizado: BD-17 → backup e plano (E187); fecha em E188
- **Evidência a anexar no fechamento:** saídas do checklist e a decisão de fluxo.
- **Rollback:** não se aplica (somente leitura).
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E188 — Executar o destino aprovado das tabelas soltas de log e alinhar o repositório

- **Rastreio:** BD-17 (auditoria 14/12)
- **Onda / ordem:** Onda 9 · depois de E187 · paralelizável com E182, E183, E185
- **Objetivo de negócio:** a retenção de log por período volta a funcionar e o banco não carrega tabelas mortas.
- **Tipo:** banco-DDL · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim (registrada antes de aplicar/mergear)
- **Decisão pendente:** D29 (Sobras no banco: tabelas soltas de log e as migrations 001–003) — etapa bloqueada até a resposta
- **Contexto mínimo (da auditoria):** Plano e backup vêm da E187.
- **Escopo — fazer:**
  1. Aplicar o plano aprovado.
  2. Deixar o repositório descrevendo `audit_logs` e `frontend_error_logs` como estão em produção depois da mudança.
- **Escopo — NÃO fazer:** não aplicar sem o backup conferido; não tocar em outras tabelas de log.
- **Arquivos/objetos esperados:** `supabase/migrations/<novo>_bd17_logs.sql`
- **Checklist de conclusão:**
  - [ ] PR aberta com a migration (timestamp maior que o último da `main`) e o SQL de rollback no corpo — sem mergear
  - [ ] Estado anterior registrado na PR (consultas de antes; backup do dado afetado, se houver)
  - [ ] Aprovação humana registrada na PR (quem/quando) antes de aplicar
  - [ ] `SELECT count(*) FROM pg_class WHERE relname LIKE 'frontend_error_logs_2026_%' AND relkind = 'r' AND NOT relispartition` → 0
  - [ ] O cron de manutenção de partições roda com sucesso na execução seguinte
  - [ ] Migration aplicada em produção e versão presente no ledger (`supabase_migrations.schema_migrations`)
  - [ ] CI da PR verde e PR mergeada na `main`
  - [ ] Inventário atualizado: BD-17 → resolvido (E188)
- **Evidência a anexar no fechamento:** link da PR, registro da aprovação, consultas de antes e depois e a versão no ledger.
- **Rollback:** restaurar as tabelas a partir do backup da E187 com o SQL de volta do plano.
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E189 — Migrations 001–003 tratadas conforme a decisão

- **Rastreio:** BD-18 (auditoria 14/12)
- **Onda / ordem:** Onda 9 · depois de E068, E188 · paralelizável com E182, E183, E185
- **Objetivo de negócio:** a ordem de aplicação das migrations deixa de ser ambígua.
- **Tipo:** banco-DDL · **Risco:** R3 · **Esforço:** P · **Aprovação humana:** sim (registrada antes de aplicar/mergear)
- **Decisão pendente:** D29 (Sobras no banco: tabelas soltas de log e as migrations 001–003) — etapa bloqueada até a resposta
- **Contexto mínimo (da auditoria):** `001_create_tables.sql`, `002_rls_policies.sql` e `003_seed_data.sql` seguem em `supabase/migrations/` e as versões 001, 002 e 003 estão no ledger de produção; a 003 cria funções de categorias padrão. Arquivos e ledger reconferidos em 25/12.
- **Escopo — fazer:**
  1. Opção A da D29: se o baseline da E068 foi feito, conferir que as três saíram junto e fechar.
  2. Opção B: renomear ou remover as três e reparar o ledger, com backup do ledger.
- **Escopo — NÃO fazer:** não reaplicar o seed em produção; não editar o ledger sem backup.
- **Arquivos/objetos esperados:** `supabase/migrations/001_create_tables.sql`; `supabase/migrations/002_rls_policies.sql`; `supabase/migrations/003_seed_data.sql`; tabela `supabase_migrations.schema_migrations`
- **Checklist de conclusão:**
  - [ ] PR aberta com a migration (timestamp maior que o último da `main`) e o SQL de rollback no corpo — sem mergear
  - [ ] Estado anterior registrado na PR (consultas de antes; backup do dado afetado, se houver)
  - [ ] Aprovação humana registrada na PR (quem/quando) antes de aplicar
  - [ ] `ls supabase/migrations | grep -E "^00[123]_"` → vazio
  - [ ] Medição pelo método da E005 → listas A e B vazias
  - [ ] Migration aplicada em produção e versão presente no ledger (`supabase_migrations.schema_migrations`)
  - [ ] CI da PR verde e PR mergeada na `main`
  - [ ] Inventário atualizado: BD-18 → resolvido (E189)
- **Evidência a anexar no fechamento:** link da PR, registro da aprovação, consultas de antes e depois e a versão no ledger.
- **Rollback:** restaurar os três arquivos e o ledger a partir do backup.
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E190 — Verificação da Onda 9 em produção

- **Rastreio:** IDs verificados na onda: OBS-11, INT-17, INT-03, FIS-17, BD-17, BD-18 (auditoria 14/12)
- **Onda / ordem:** Onda 9 · depois de E182–E189 · sequencial
- **Objetivo de negócio:** confirmar que as remoções não deixaram nada quebrado.
- **Tipo:** verificação (somente leitura) · **Risco:** R0 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** Fecha a Onda 9 (E182–E189).
- **Escopo — fazer:**
  1. Refazer a medição da E004 (funções) e da E005 (ledger) e a comparação da E066.
  2. Conferir os crons das últimas 24 h.
  3. Registrar o resultado, etapa a etapa, e o motivo de cada bloqueada (D01, D03, D11, D29).
- **Escopo — NÃO fazer:** não corrigir nada aqui: falha reabre a etapa de origem.
- **Arquivos/objetos esperados:** `docs/plano-execucao-2026-12-25/plano_200_etapas.csv`
- **Checklist de conclusão:**
  - [ ] Medições da E004, E005 e E066 refeitas e anexadas
  - [ ] `cron.job_run_details` das últimas 24 h sem falha nova
  - [ ] Toda etapa E182–E189 está `✅ concluída` ou `⛔ bloqueada — motivo` no CSV
  - [ ] Resultado registrado nesta etapa + decisão de fluxo (seguir para a etapa indicada ou fechar o item)
  - [ ] Inventário atualizado: situação de cada ID da onda conferida na matriz
- **Evidência a anexar no fechamento:** saídas do checklist e a decisão de fluxo.
- **Rollback:** não se aplica (somente leitura).
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

---

## Fechamento — Corrigir a documentação que a auditoria apontou como falsa e fechar o inventário (E191–E200)

### E191 — Regras para agentes com a stack real e índice de memórias sem link quebrado

- **Rastreio:** GOV-02 (auditoria 14/12)
- **Onda / ordem:** Fechamento · depois de E016, E033, E057, E065, E094, E125, E160, E181, E190 · sequencial
- **Objetivo de negócio:** os agentes que seguem as regras param de gerar código para a stack errada.
- **Tipo:** documentação · **Risco:** R0 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** `AI_RULES.md:5-6` diz React 18, Vite 5, Router v6 e "ALL routes in src/App.tsx"; `:25` cita next-themes e `:44-46` manda usar npm. O `package.json` tem React 19, Vite 8 e react-router-dom 7, e o projeto usa bun. Em `.lovable/memory/index.md`, a auditoria mediu 42 de 54 links sem arquivo.
- **Escopo — fazer:**
  1. Corrigir `AI_RULES.md` com as versões do `package.json`, a estrutura real de rotas (`src/routes/`) e os comandos com bun.
  2. Remover ou corrigir os links quebrados do índice de memórias.
- **Escopo — NÃO fazer:** não mudar regra de produto; não apagar memória que exista.
- **Arquivos/objetos esperados:** `AI_RULES.md`; `.lovable/memory/index.md`
- **Checklist de conclusão:**
  - [ ] `git grep -n -E "React 18|Vite 5|Router v6" AI_RULES.md` → 0
  - [ ] Script de conferência dos links do índice → 0 quebrados (saída anexada)
  - [ ] CI da PR verde e PR mergeada na `main`
  - [ ] Inventário atualizado: GOV-02 → resolvido (E191)
- **Evidência a anexar no fechamento:** link da PR e saídas do checklist.
- **Rollback:** reverter a PR.
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E192 — README de workflows e evidência de CI com os checks reais

- **Rastreio:** GOV-03 (auditoria 14/12)
- **Onda / ordem:** Fechamento · depois de E191 · sequencial
- **Objetivo de negócio:** a documentação do CI diz o que o CI faz de verdade.
- **Tipo:** documentação · **Risco:** R0 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** `.github/workflows/README.md:26-36` lista 7 checks obrigatórios e a `main` exige 12; `docs/evidencias/AUDITORIA_WORKFLOWS_2026-09-27.md:53` afirma `--max-warnings 0` e o CI usa 512; o E2E usa `--reporter=list`. `docs/agentes/github-ci.md` também cita 8 checks.
- **Escopo — fazer:**
  1. Atualizar os três documentos com a lista real de checks obrigatórios (ler da proteção da branch), o limite real do lint e o reporter real do E2E.
- **Escopo — NÃO fazer:** não alterar workflow; não mudar a proteção da branch.
- **Arquivos/objetos esperados:** `.github/workflows/README.md`; `docs/evidencias/AUDITORIA_WORKFLOWS_2026-09-27.md`; `docs/agentes/github-ci.md`
- **Checklist de conclusão:**
  - [ ] A lista de checks nos três documentos é igual à devolvida por `github_get_branch_protection(main)` (comparação anexada)
  - [ ] `git grep -n "max-warnings 0" docs/evidencias/AUDITORIA_WORKFLOWS_2026-09-27.md` → 0
  - [ ] CI da PR verde e PR mergeada na `main`
  - [ ] Inventário atualizado: GOV-03 → resolvido (E192)
- **Evidência a anexar no fechamento:** link da PR e saídas do checklist.
- **Rollback:** reverter a PR.
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E193 — Inventário de segredos aponta para o lugar certo

- **Rastreio:** INT-15 (auditoria 14/12)
- **Onda / ordem:** Fechamento · depois de E192 · sequencial
- **Objetivo de negócio:** num ambiente novo ninguém esquece um segredo que derruba integração.
- **Tipo:** documentação · **Risco:** R0 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** Oito nomes usados pelas funções estão fora do `.env.example`, e `docs/DEPLOYMENT.md:52` diz que o inventário completo está lá. O inventário autoritativo é `env.manifest.json`, que marca `BLING_WEBHOOK_SECRET` e `EDGE_SENTRY_DSN` como não obrigatórios, embora a falta deles feche o webhook com 503.
- **Escopo — fazer:**
  1. `docs/DEPLOYMENT.md:52` e o cabeçalho do `.env.example` passam a apontar para `env.manifest.json`.
  2. Corrigir no manifest a obrigatoriedade dos dois nomes.
- **Escopo — NÃO fazer:** não incluir valor de segredo; não alterar o gerador do manifest além do necessário.
- **Arquivos/objetos esperados:** `docs/DEPLOYMENT.md`; `.env.example`; `env.manifest.json`
- **Checklist de conclusão:**
  - [ ] `git grep -n "Inventory completo em .env.example" docs/DEPLOYMENT.md` → 0
  - [ ] No manifest, os dois nomes aparecem como obrigatórios, e o gate do CI que confere o manifest fica verde
  - [ ] CI da PR verde e PR mergeada na `main`
  - [ ] Inventário atualizado: INT-15 → resolvido (E193)
- **Evidência a anexar no fechamento:** link da PR e saídas do checklist.
- **Rollback:** reverter a PR.
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E194 — Documento de deploy descreve como a Vercel publica de verdade

- **Rastreio:** CI-06 (auditoria 14/12)
- **Onda / ordem:** Fechamento · depois de E056, E193 · sequencial
- **Objetivo de negócio:** quem lê o documento entende que a Vercel publica independente do CI e como isso é conferido.
- **Tipo:** documentação · **Risco:** R0 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** `docs/DEPLOYMENT.md:42-45` diz que o push na `main` roda os testes antes do deploy; na prática a Vercel publica independente do CI. A conferência nova vem da E056.
- **Escopo — fazer:**
  1. Reescrever as linhas 42-45 com o fluxo real e com a conferência da E056 (ou com a falta dela, se a E056 estiver bloqueada).
- **Escopo — NÃO fazer:** não alterar workflow nem configuração da Vercel.
- **Arquivos/objetos esperados:** `docs/DEPLOYMENT.md`
- **Checklist de conclusão:**
  - [ ] O trecho não afirma mais que os testes rodam antes do deploy (`git diff` anexado)
  - [ ] CI da PR verde e PR mergeada na `main`
  - [ ] Inventário atualizado: CI-06 → resolvido (E194)
- **Evidência a anexar no fechamento:** link da PR e saídas do checklist.
- **Rollback:** reverter a PR.
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E195 — Regra de segurança do retorno do N8N descreve o que o código faz

- **Rastreio:** INT-10 (auditoria 14/12)
- **Onda / ordem:** Fechamento · depois de E122, E194 · sequencial
- **Objetivo de negócio:** a regra escrita bate com a proteção que existe.
- **Tipo:** documentação · **Risco:** R0 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** `SECURITY_RULES.md:77` ainda diz "Validação por CRON_SECRET" para o retorno do N8N; o código usa assinatura própria e, até a E122, aceitava também um segredo estático.
- **Escopo — fazer:**
  1. Corrigir a linha 77 com o mecanismo real e o estado do modo antigo depois da E122.
- **Escopo — NÃO fazer:** não descrever detalhe que ajude a burlar a proteção; não alterar código.
- **Arquivos/objetos esperados:** `SECURITY_RULES.md`
- **Checklist de conclusão:**
  - [ ] `git grep -n "CRON_SECRET" SECURITY_RULES.md` não aparece mais na regra do retorno do N8N
  - [ ] CI da PR verde e PR mergeada na `main`
  - [ ] Inventário atualizado: INT-10 → resolvido (E195)
- **Evidência a anexar no fechamento:** link da PR e saídas do checklist.
- **Rollback:** reverter a PR.
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E196 — Matriz de decisões antigas (D1–D12) atualizada com as respostas do dono

- **Rastreio:** GOV-04 (auditoria 14/12)
- **Onda / ordem:** Fechamento · depois de E195 · sequencial
- **Objetivo de negócio:** as 12 decisões que travavam produto, custo e segurança ficam registradas como respondidas.
- **Tipo:** documentação · **Risco:** R0 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** D32 (As 12 decisões antigas da matriz (D1–D12 de `MATRIZ_DECISOES.md`)) — etapa bloqueada até a resposta
- **Contexto mínimo (da auditoria):** `docs/execucao-cline/MATRIZ_DECISOES.md:9-108` mantém D1–D12 em aberto e `:129` diz que nenhuma ação foi executada. Quatro delas correspondem a decisões deste plano (D28, D05, D25 e D26).
- **Escopo — fazer:**
  1. Registrar na matriz a resposta e a data de cada uma das 12, com a etapa deste plano que a executou.
  2. As que seguirem sem resposta ficam marcadas como abertas, com a data da última cobrança.
- **Escopo — NÃO fazer:** não responder pelo dono.
- **Arquivos/objetos esperados:** `docs/execucao-cline/MATRIZ_DECISOES.md`
- **Checklist de conclusão:**
  - [ ] As 12 linhas têm resposta e data, ou a marca "aberta em <data>"
  - [ ] `git grep -n "Nenhuma das ações acima foi executada" docs/execucao-cline/MATRIZ_DECISOES.md` → 0, se ao menos uma foi executada
  - [ ] CI da PR verde e PR mergeada na `main`
  - [ ] Inventário atualizado: GOV-04 → resolvido (E196)
- **Evidência a anexar no fechamento:** link da PR e saídas do checklist.
- **Rollback:** reverter a PR.
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E197 — Procedimento de restauração escrito e estado do backup atualizado

- **Rastreio:** BD-09 (auditoria 14/12)
- **Onda / ordem:** Fechamento · depois de E078, E196 · sequencial
- **Objetivo de negócio:** quem precisar recuperar o banco sabe o passo a passo e quanto tempo leva.
- **Tipo:** documentação · **Risco:** R0 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** `docs/SECURITY.md:49-50` registra "Restore testado: NÃO" e "Procedimento de restore documentado: NÃO". O teste vem da E078.
- **Escopo — fazer:**
  1. Escrever o procedimento de restauração (passos, tempo medido na E078, quem aciona).
  2. Atualizar as linhas 49-50 com o resultado da E078, ou manter "NÃO" com a data se a E078 estiver bloqueada.
- **Escopo — NÃO fazer:** não registrar credencial nem endereço de conexão.
- **Arquivos/objetos esperados:** `docs/SECURITY.md`
- **Checklist de conclusão:**
  - [ ] `docs/SECURITY.md` traz o procedimento e as duas linhas refletem a E078 (`git diff` anexado)
  - [ ] CI da PR verde e PR mergeada na `main`
  - [ ] Inventário atualizado: BD-09 → resolvido (E197)
- **Evidência a anexar no fechamento:** link da PR e saídas do checklist.
- **Rollback:** reverter a PR.
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E198 — Reconciliar o inventário: todo ID em aberto vira resolvido, bloqueado ou descartado com motivo

- **Rastreio:** todos os 139 IDs em aberto do inventário (lista completa na matriz de rastreabilidade, seção 7): de BD-05 a UX-04 e ORF-A01 a ORF-C01
- **Onda / ordem:** Fechamento · depois de E197 · sequencial
- **Objetivo de negócio:** ao fim do plano não sobra item sem destino claro.
- **Tipo:** verificação (somente leitura) · **Risco:** R0 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** O inventário é a matriz de rastreabilidade (seção 7) mais a coluna `status` do CSV.
- **Escopo — fazer:**
  1. Para cada ID da matriz: conferir a etapa que o fecha e marcar resolvido (com a etapa), bloqueado (com a decisão ou a aprovação que falta) ou descartado (com o motivo).
  2. Conferir que nenhuma etapa do CSV está "pendente" ou "em andamento".
- **Escopo — NÃO fazer:** não marcar como resolvido item cuja etapa não tem a evidência anexada.
- **Arquivos/objetos esperados:** `docs/plano-execucao-2026-12-25/PLANO_200_ETAPAS.md` (seção 7); `docs/plano-execucao-2026-12-25/plano_200_etapas.csv`
- **Checklist de conclusão:**
  - [ ] Toda linha da matriz tem estado final e referência (etapa, decisão ou motivo)
  - [ ] `grep -c -E ",(pendente|em andamento)" plano_200_etapas.csv` → 0
  - [ ] Resultado registrado nesta etapa + decisão de fluxo (seguir para a etapa indicada ou fechar o item)
- **Evidência a anexar no fechamento:** saídas do checklist e a decisão de fluxo.
- **Rollback:** não se aplica (somente leitura).
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E199 — Relatório final de cobertura

- **Rastreio:** todos os 139 IDs em aberto do inventário (lista completa na matriz de rastreabilidade, seção 7): de BD-05 a UX-04 e ORF-A01 a ORF-C01
- **Onda / ordem:** Fechamento · depois de E198 · sequencial
- **Objetivo de negócio:** o dono vê em uma página o que foi entregue, o que ficou parado e por quê.
- **Tipo:** documentação · **Risco:** R0 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** Fecha o plano com os números reais da execução.
- **Escopo — fazer:**
  1. Escrever `RELATORIO_FINAL.md` na pasta do plano: itens resolvidos, bloqueados e descartados; etapas concluídas, bloqueadas e revertidas; decisões respondidas e pendentes; achados fora de escopo.
  2. Cada número acompanhado da consulta ou do comando que o gera.
- **Escopo — NÃO fazer:** não incluir avaliação sem evidência; não incluir detalhe de falha de segurança.
- **Arquivos/objetos esperados:** `docs/plano-execucao-2026-12-25/RELATORIO_FINAL.md` (novo)
- **Checklist de conclusão:**
  - [ ] Os totais do relatório batem com a matriz e com o CSV (script de conferência anexado)
  - [ ] CI da PR verde e PR mergeada na `main`
- **Evidência a anexar no fechamento:** link da PR e saídas do checklist.
- **Rollback:** reverter a PR.
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

### E200 — Mini-auditoria só dos itens tocados

- **Rastreio:** todos os 139 IDs em aberto do inventário (lista completa na matriz de rastreabilidade, seção 7): de BD-05 a UX-04 e ORF-A01 a ORF-C01
- **Onda / ordem:** Fechamento · depois de E199 · sequencial
- **Objetivo de negócio:** confirmar, com olhar independente, que o que o plano marcou como resolvido está resolvido.
- **Tipo:** verificação (somente leitura) · **Risco:** R0 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** Repete o método da auditoria de 14/12 (um agente confere, outro contesta) apenas para os IDs marcados como resolvidos e para os achados fora de escopo.
- **Escopo — fazer:**
  1. Para cada ID resolvido, reexecutar a verificação de produção da etapa que o fechou.
  2. Registrar divergências como itens reabertos.
  3. Registrar o que da cauda da auditoria de 05/12 tiver reaparecido durante a execução.
- **Escopo — NÃO fazer:** não ampliar para o sistema inteiro; não corrigir nada aqui.
- **Arquivos/objetos esperados:** `docs/plano-execucao-2026-12-25/MINI_AUDITORIA.md` (novo)
- **Checklist de conclusão:**
  - [ ] Cada ID resolvido tem a verificação reexecutada e o resultado registrado
  - [ ] Lista de itens reabertos (pode ser vazia) registrada, com a etapa de origem
  - [ ] Resultado registrado nesta etapa + decisão de fluxo (seguir para a etapa indicada ou fechar o item)
- **Evidência a anexar no fechamento:** saídas do checklist e a decisão de fluxo.
- **Rollback:** não se aplica (somente leitura).
- **Se travar:** marcar `⛔ bloqueada — motivo` aqui e no CSV, não pular para etapa dependente e não ampliar o escopo.

---

## 7. Matriz de rastreabilidade

Uma linha por ID em aberto. "Etapas" lista todas as etapas de trabalho que tocam o ID; "Fecha em" é a etapa cujo checklist traz o item `Inventário atualizado`. As verificações de onda e as etapas E198–E200 conferem todos os IDs e não aparecem aqui. A coluna "Risco" é o maior risco entre as etapas do ID. `🔄` = houve commit ou PR aberta depois do HEAD auditado; a primeira ação da etapa é revalidar.

| ID      | Item (resumo)                                                                                                          | Classificação em 25/12                     | Risco | Etapas                 | Fecha em |
| ------- | ---------------------------------------------------------------------------------------------------------------------- | ------------------------------------------ | ----- | ---------------------- | -------- |
| BD-05   | O repositório não descreve o banco de produção: tabelas, policies, views, funções, FKs e índices divergem ou foram fe… | 🟨 Parcial                                 | R3    | E005, E066–E068        | E068     |
| BD-06   | Colunas divergentes entre o repositório e produção, inclusive tipos numéricos e colunas fiscais                        | ⚠️ Não verificável                         | R3    | E066, E069             | E069     |
| BD-08   | Sem gate de CI que barre migration mergeada e não aplicada no banco                                                    | 🟦 Órfão (falta ligar) · 🔄                | R3    | E001, E005, E036–E037  | E037     |
| BD-09   | Backup/PITR não confirmado e restore nunca testado, sem plano de recuperação de desastre                               | ❌ Não iniciado (bloqueado por terceiro)   | R3    | E002, E078, E197       | E197     |
| BD-12   | Constraints CHECK/UNIQUE/FK divergentes entre o repositório e produção                                                 | 🟨 Parcial                                 | R3    | E066, E070–E071        | E071     |
| BD-13   | Sobrecargas conflitantes de funções RPC (watch_cron_failures, can_access_saved_filter)                                 | 🟨 Parcial                                 | R3    | E073                   | E073     |
| BD-14   | Funções de limpeza: o repositório versiona stubs e a produção tem o corpo real                                         | 🟨 Parcial · 🔄                            | R3    | E001, E074             | E074     |
| BD-15   | Tabelas de auditoria e de histórico de cobrança sem nenhuma FK                                                         | 🟨 Parcial                                 | R3    | E070–E071              | E071     |
| BD-16   | Embeddings PostgREST sem FK garantida (profiles em auditoria e no SCIM, boletos) e types.ts defasado em relação à pro… | 🟨 Parcial                                 | R3    | E071–E072              | E072     |
| BD-17   | Particionamento de audit_logs/frontend_error_logs declarado no repo, mas não em produção; há partições órfãs           | 🟨 Parcial                                 | R3    | E187–E188              | E188     |
| BD-18   | Migrations fora do padrão de nome, incluindo seed de dados de teste                                                    | ❌ Não iniciado (decisão do dono)          | R3    | E189                   | E189     |
| BD-19   | Funções SQL de dinheiro sem versionamento por domínio nem teste pgTAP                                                  | 🟦 Órfão (falta ligar)                     | R3    | E075–E076              | E076     |
| BD-20   | Não existe staging: os secrets STAGING_* não existem e o deploy vai direto para produção, sem healthcheck pós-corte    | ❌ Não iniciado (bloqueado por terceiro)   | R3    | E077                   | E077     |
| CX-06   | Sugestões automáticas de conciliação são um stub vazio, e a edge responde ok:true                                      | 🟨 Parcial                                 | R3    | E052–E053              | E053     |
| CX-07   | Open Finance sem provedor homologado (a edge responde 503), embora o CHANGELOG e a documentação digam que funciona     | ❌ Não iniciado (bloqueado por terceiro)   | R0    | E006, E180             | E180     |
| CX-09   | Importação de extrato sem idempotência no banco (FITID/chave sem UNIQUE)                                               | 🟨 Parcial                                 | R3    | E144–E145              | E145     |
| CX-10   | Conciliação limitada a 500 transações, sem paginação                                                                   | 🟨 Parcial                                 | R1    | E146                   | E146     |
| CI-04   | Gates SQL de integridade e de isolamento entre empresas (16_isolamento, 09_views e outros) fora do CI                  | 🟦 Órfão (falta ligar)                     | R3    | E079–E080              | E080     |
| CI-06   | A Vercel publica em produção independente do CI, e nenhum job verifica o deploy nem testa o Preview                    | ❌ Não iniciado                            | R3    | E056, E194             | E194     |
| CI-07   | 19 de 30 specs E2E fora dos gates (incluindo contas a pagar, conciliação e SPED), specs com credencial pulam e há ass… | 🟨 Parcial                                 | R3    | E081–E082              | E082     |
| CI-09   | Imports de CDN externo (deno.land) em 78 funções, incluindo zod v3, contra a regra npm:/jsr:                           | 🟨 Parcial                                 | R2    | E083–E084              | E084     |
| CI-10   | O deploy de Edge Functions não roda smoke pós-deploy, não é guiado por diff e a lista omite 4 funções (incl. XML de N… | 🟦 Órfão (falta ligar)                     | R3    | E035                   | E035     |
| CI-11   | Gates de CI fracos: E2E contra dev server, CI sem lint:strict e cobertura sem include                                  | 🟨 Parcial                                 | R1    | E085                   | E085     |
| CI-12   | Contratos de Edge sem teste HTTP real (34 de 106 têm teste; proxies críticos como bling-proxy não têm)                 | 🟦 Órfão (falta ligar)                     | R3    | E086–E087              | E087     |
| CI-13   | CI Deno parcial: deno check em allowlist, --no-lock, --no-check na integração e lint com regras excluídas              | 🟨 Parcial                                 | R3    | E088–E089              | E089     |
| CI-14   | O required check de integração chama sso-test-login em produção                                                        | 🟨 Parcial                                 | R3    | E090                   | E090     |
| CI-15   | Os E2E de cobrança e da reforma tributária só renderizam ou conferem títulos, sem percorrer o fluxo                    | 🟨 Parcial                                 | R1    | E091                   | E091     |
| CI-16   | Segredos do Vault para o deploy controlado de Edge (29) sem confirmação                                                | ⚠️ Não verificável                         | R3    | E002–E003, E038        | E038     |
| COB-01  | Fila de cobrança sem a RPC processar_fila_cobrancas em produção e sem cron                                             | 🟦 Órfão (falta ligar) · 🔄                | R3    | E001, E041–E042        | E042     |
| COB-03  | Cobrança por WhatsApp sem provedor real: só links wa.me, a configuração não salva e a régua não manda mensagem         | ❌ Não iniciado (decisão do dono) · 🔄     | R3    | E001, E149–E150        | E150     |
| COB-06  | Webhook Asaas: pagamento sem título local é marcado como processado e se perde; não existe baixa automática (handle_a… | 🟨 Parcial · 🔄                            | R2    | E001, E043             | E043     |
| COB-07  | Régua de cobrança sem UI para confirmar envio, editar etapa e ver status e contas vencidas                             | 🟦 Órfão (falta ligar) · 🔄                | R1    | E001, E060             | E060     |
| COB-09  | Cobrança por SMS marcada como pronta, mas aparece 'em breve'                                                           | 🟦 Órfão (falta ligar)                     | R1    | E151                   | E151     |
| COB-11  | Número de boleto gerado no cliente (último + 1), sem UNIQUE no banco                                                   | 🟨 Parcial                                 | R3    | E147–E148              | E148     |
| COB-12  | Emissão de boleto pelo Banco Inter não implementada                                                                    | ❌ Não iniciado (bloqueado por terceiro)   | R3    | E152–E154              | E154     |
| CT-01   | Sem trava de período contábil fechado                                                                                  | ❌ Não iniciado                            | R3    | E141–E142              | E142     |
| CT-02   | Contabilização automática sem unicidade por origem (risco de lançamento contábil em dobro)                             | 🟨 Parcial                                 | R3    | E143                   | E143     |
| CP-02   | Status de título fora de um vocabulário canônico ('pago'/'recebido'/sinônimos): telas, views e o CHECK enxergam subco… | 🟨 Parcial                                 | R3    | E126–E127              | E127     |
| CP-03   | valor_pago/valor_recebido têm vários escritores (gatilho, conciliação, diálogos e baixa em massa) que se sobrescrevem  | 🟨 Parcial · 🔄                            | R2    | E001, E043, E128–E129  | E129     |
| CP-04   | Não há máquina de estados nos títulos: um título pago pode virar cancelado, e um cancelado pode voltar a pendente      | 🟨 Parcial                                 | R2    | E129                   | E129     |
| CP-05   | Exclusão física de contas a pagar e a receber, sem soft delete nem cancelamento com motivo                             | 🟨 Parcial                                 | R3    | E130–E131              | E131     |
| CP-06   | Não existe estorno de pagamento nem nota de crédito                                                                    | ❌ Não iniciado                            | R3    | E132–E134              | E134     |
| CP-08   | Contas a pagar sem proteção contra duplicidade: faltam idempotency_key, o escritor de bloqueios_duplicidade e os índi… | 🟨 Parcial                                 | R3    | E135                   | E135     |
| CP-09   | Pagamento direto sem segregação de funções (a SoD só vale na aprovação)                                                | ❌ Não iniciado (decisão do dono)          | R3    | E136                   | E136     |
| CP-11   | KPIs de contas a pagar/receber calculados no navegador, baixando a view inteira                                        | 🟦 Órfão (falta ligar)                     | R1    | E137                   | E137     |
| CP-13   | A checagem de 'precisa de aprovação' e a edição de nível do fluxo de aprovação não estão ligadas a nenhuma tela        | 🟦 Órfão (falta ligar) · 🔄                | R0    | E001, E059             | E059     |
| CP-14   | Portal do cliente: os tokens são gerados, mas nenhuma rota ou edge os consome                                          | 🟦 Órfão (falta ligar) · 🔄                | R3    | E001, E004, E012, E034 | E034     |
| CP-15   | Indexadores do BCB (Selic, IPCA, PTAX) inexistentes                                                                    | ❌ Não iniciado                            | R3    | E138–E140              | E140     |
| FIS-03  | Apuração mensal de IBS/CBS soma as notas de compra como débito (notas_fiscais não tem coluna de direção)               | 🟨 Parcial                                 | R3    | E018–E019              | E019     |
| FIS-04  | Split payment ativado antes do ato conjunto: o botão 'Processar' grava status processado com protocolo fabricado       | 🟨 Parcial                                 | R1    | E017                   | E017     |
| FIS-06  | O motor ignora a base de cálculo oficial: usa valorOperacao cru, e base-calculo.ts não está ligado ao motor            | 🟦 Órfão (falta ligar)                     | R1    | E020–E021              | E021     |
| FIS-07  | Reduções de alíquota fixas no código por regime (ZFM 100/100, artigos errados) em vez do catálogo cClassTrib           | 🟨 Parcial                                 | R1    | E022                   | E022     |
| FIS-08  | Tabelas paralelas de alíquotas com valores errados (CBS 8,8 / IBS 17,8) em edges, hooks e telas, fora do cronograma o… | 🟨 Parcial · 🔄                            | R2    | E001, E023–E024        | E024     |
| FIS-14  | SPED EFD-Contribuições incompleto no front e na edge: o arquivo não é transmissível, mas a tela mostra sucesso         | 🟨 Parcial                                 | R2    | E008, E161–E163        | E163     |
| FIS-15  | CNPJ alfanumérico rejeitado: a edge e o hook cnpja-lookup apagam as letras, e a constraint do banco só aceita 14 dígi… | 🟨 Parcial                                 | R3    | E030–E031              | E031     |
| FIS-16  | Dinheiro sem helper central de centavos, e datas fiscais ainda com toISOString().slice(0,10)                           | 🟨 Parcial                                 | R1    | E027                   | E027     |
| FIS-17  | Tabelas tributárias de design conflitante não convergidas (decisão pendente)                                           | ❌ Não iniciado                            | R3    | E185–E186              | E186     |
| FIS-20  | EFD-IBS/CBS, DCTF e PER/DCOMP aparecem como 'Em breve', sem gerador, e o processamento é simulado                      | ❌ Não iniciado                            | R1    | E008, E164–E165        | E165     |
| FIS-21  | Transmissão de PER/DCOMP e da apuração (SPED/eSocial) indisponível, com o botão de transmitir ativo e falhando sempre  | 🟨 Parcial                                 | R1    | E007, E166             | E166     |
| FIS-22  | Formulários de cliente, fornecedor e empresa não validam CPF/CNPJ                                                      | 🟨 Parcial                                 | R1    | E029                   | E029     |
| FIS-23  | Tributos residuais e créditos sem arredondamento, e o crédito não usa a alíquota de origem                             | 🟨 Parcial                                 | R1    | E028                   | E028     |
| FIS-26  | As calculadoras não usam as alíquotas de referência do catálogo, e não há resolução por UF/município                   | 🟦 Órfão (falta ligar) · 🔄                | R1    | E001, E025–E026        | E026     |
| FIS-27  | O motor não trata monofasia/diferimento de IBS/CBS nem compras governamentais                                          | ❌ Não iniciado                            | R1    | E167–E168              | E168     |
| FIS-28  | Simples Nacional na reforma não implementado: faixas oficiais, atividades, tpRegimeIBSCBS e alíquotas efetivas         | ❌ Não iniciado                            | R3    | E169–E171              | E171     |
| FIS-29  | Alertas tributários sem as regras novas (crédito, monofasia, IS)                                                       | ❌ Não iniciado                            | R2    | E172                   | E172     |
| FIS-30  | Os jobs sync-catalogo/aliquota/fundamentação apontam para o host piloto da RFB, e a execução real não foi confirmada   | ❌ Não iniciado (bloqueado por terceiro)   | R0    | E049                   | E049     |
| FIS-31  | O cron diário de recarga de seeds fiscais não faz nada (NO-OP)                                                         | 🟨 Parcial                                 | R3    | E048                   | E048     |
| FIS-32  | Motor tributário duplicado entre o front e a Edge                                                                      | ❌ Não iniciado                            | R2    | E173–E174              | E174     |
| FIS-33  | A constraint faixas_simples_reparticao_soma_chk está NOT VALID (14 linhas legadas inválidas)                           | 🟨 Parcial                                 | R3    | E032                   | E032     |
| FIS-35  | Sem badge de situação cadastral nem reconsulta de CNPJ no cadastro                                                     | 🟦 Órfão (falta ligar) · 🔄                | R0    | E001, E061             | E061     |
| GOV-02  | AI_RULES com stack errada e índice de memórias com 42 de 54 links quebrados                                            | 🟨 Parcial                                 | R0    | E191                   | E191     |
| GOV-03  | A auditoria de workflows marca como feitos itens que não existem (lint:strict, JUnit, README de CI, triggers)          | 🟨 Parcial                                 | R0    | E192                   | E192     |
| GOV-04  | 12 decisões do proprietário (D1-D12) não executadas, incluindo orçamento de IA e staging                               | ❌ Não iniciado (decisão do dono)          | R0    | E196                   | E196     |
| GOV-05  | Branch protection fraca: sem revisão obrigatória, sem histórico linear e sem ruleset                                   | ❌ Não iniciado (decisão do dono)          | R3    | E093                   | E093     |
| IA-01   | LOVABLE_API_KEY ausente nos secrets das Edge Functions: IA, OCR, copilotos e assistente especialista falham em produç… | 🟨 Parcial · 🔄                            | R3    | E001, E003, E039–E040  | E040     |
| IA-02   | Rate limit e teto de custo ausentes nas edges de IA (processar-nf-ocr, gerar-acoes-recomendadas e outras)              | ❌ Não iniciado (decisão do dono)          | R3    | E124                   | E124     |
| INT-03  | Credenciais de Asaas e Bling no Vault com valor placeholder, e segredos de produção alterados fora do git              | ❌ Não iniciado (bloqueado por terceiro)   | R3    | E003, E038, E184       | E184     |
| INT-05  | Webhooks aceitam por padrão o HMAC legado, sem timestamp/nonce (sem anti-replay)                                       | 🟦 Órfão (falta ligar)                     | R3    | E121–E122              | E122     |
| INT-07  | Autenticação de origem dos webhooks externos não unificada: o Asaas usa checagem própria e o n8n não tem webhook dedi… | 🟦 Órfão (falta ligar)                     | R2    | E123                   | E123     |
| INT-08  | Outros secrets de produção sem confirmação (CNPJá, Resend, Sentry etc.)                                                | ⚠️ Não verificável                         | R3    | E002–E003, E038        | E038     |
| INT-09  | Endereço do Supabase montado à mão em vários pontos do front                                                           | 🟦 Órfão (falta ligar)                     | R1    | E092                   | E092     |
| INT-10  | n8n-callback ainda aceita o segredo estático por padrão (HMAC opcional) e importa zod de CDN; a doc fala em CRON_SECR… | 🟨 Parcial                                 | R3    | E083, E122, E195       | E195     |
| INT-12  | bling-webhook sem discriminador de empresa: o evento do Bling não é roteado por empresa                                | ❌ Não iniciado                            | R2    | E156                   | E156     |
| INT-13  | A consulta de CNPJ depende de um único provedor (CNPJá), sem fallback, cache de origem nem kill-switch                 | ❌ Não iniciado                            | R2    | E157                   | E157     |
| INT-14  | Circuit breaker só em memória, com 30 s fixos e só em bling-proxy/asaas-proxy; não há estado de integração indisponív… | ❌ Não iniciado                            | R3    | E158–E159              | E159     |
| INT-15  | 8 secrets usados pelas edges estão fora do inventário .env.example                                                     | 🟨 Parcial                                 | R0    | E193                   | E193     |
| INT-16  | external-data dá timeout ao listar clientes e fornecedores do banco externo                                            | 🟨 Parcial · 🔄                            | R2    | E001, E051             | E051     |
| INT-17  | A tela documenta uma API REST pública que não existe, e as chaves de API criadas não são validadas por nenhum endpoint | 🟨 Parcial · 🔄                            | R3    | E001, E014, E183       | E183     |
| NF-02   | Emissão, cancelamento, inutilização e contingência de NF-e na SEFAZ não existem, embora o CHANGELOG e a documentação … | ❌ Não iniciado (bloqueado por terceiro)   | R2    | E006, E175, E178       | E178     |
| NF-03   | Não há emissor de NF-e com o grupo IBS/CBS (obrigatório desde 03/08/2026): o payload criar_nfe do Bling não traz IBS/… | ❌ Não iniciado (decisão do dono)          | R3    | E175–E176              | E176     |
| NF-04   | Captação e manifestação de DF-e dependem de certificado A1, e a tabela certificados_digitais não existe em produção    | ❌ Não iniciado (bloqueado por terceiro)   | R0    | E050                   | E050     |
| NF-05   | A pré-validação IBS/CBS, o CST/cClassTrib por item e o cClassTrib padrão do produto ficam fora do caminho real de emi… | ❌ Não iniciado (bloqueado por terceiro)   | R1    | E177                   | E177     |
| NF-06   | Regras fiscais prontas sem consumidor: totalização da NT 2025.002 (rejeição 1091) e CFOP por UF                        | 🟦 Órfão (falta ligar)                     | R1    | E177                   | E177     |
| NF-08   | A manifestação do destinatário assina com SHA1 sobre a string crua (C14N simplificado)                                 | 🟨 Parcial                                 | R2    | E179                   | E179     |
| NF-09   | Cursores de DF-e da SEFAZ parados há mais de 6 h e timeouts nos crons da SEFAZ                                         | ❌ Não iniciado (bloqueado por terceiro)   | R0    | E050                   | E050     |
| OBS-01  | Correções mergeadas sem deploy de Edge Function desde 2026-12-01 e possível drift entre o código e as funções em prod… | 🟨 Parcial                                 | R3    | E004, E034             | E034     |
| OBS-03  | Rotinas automáticas sem agendador: SLO diário, relatório diário de anomalias, alertas-dispatcher, relatórios agendado… | 🟦 Órfão (falta ligar) · 🔄                | R3    | E001, E044–E045        | E045     |
| OBS-04  | Falha de cron sem alerta em canal externo                                                                              | 🟦 Órfão (falta ligar)                     | R3    | E046                   | E046     |
| OBS-07  | Health score operacional falha: a coluna detalhes não existe                                                           | 🟨 Parcial                                 | R3    | E047                   | E047     |
| OBS-11  | Functions órfãs implantadas sem invocador (calculo-iva, n8n-dispatch, webhook-replay, get-mapbox-token etc.)           | 🟦 Órfão (falta ligar) · 🔄                | R3    | E001, E044, E182       | E182     |
| OBS-12  | main vermelha sem alerta, auditoria pós-merge desligada e sem monitor de uptime externo                                | ❌ Não iniciado · 🔄                       | R3    | E001, E054–E055        | E055     |
| REL-03  | Benchmark setorial da edge é stub: cai em referência fixa (a tabela está vazia, a MV e o refresh foram dropados)       | 🟦 Órfão (falta ligar)                     | R0    | E155                   | E155     |
| SEG-01  | Segredos de produção (PROD_DB_URL, SUPABASE_SERVICE_ROLE_KEY) estão no escopo do repositório, fora do environment Pro… | 🟨 Parcial                                 | R3    | E095–E096              | E096     |
| SEG-03  | Repositório público com 23 credenciais no histórico (incl. a service_role do projeto externo xyykivpcdbfukaongpbw), s… | 🟨 Parcial                                 | R3    | E097–E098              | E098     |
| SEG-05  | anon (sem login) executa funções SECURITY DEFINER                                                                      | 🟨 Parcial · 🔄                            | R3    | E001, E099             | E099     |
| SEG-06  | 55 funções SECURITY DEFINER liberadas a qualquer usuário logado, e o REVOKE das RPCs foi aplicado à mão, fora do vers… | 🟨 Parcial                                 | R3    | E100–E101              | E101     |
| SEG-09  | Papéis globais em vez de por empresa (ADR-003 só proposto): admin e financeiro têm poder em todas as empresas, inclus… | ❌ Não iniciado (decisão do dono)          | R3    | E102–E104              | E104     |
| SEG-12  | O papel 'contador' recebe as permissões de 'financeiro' (escrita e aprovação), quando deveria só ler                   | 🟨 Parcial                                 | R1    | E105                   | E105     |
| SEG-13  | 62 Edge Functions com verify_jwt=false, sem justificativa e sem teste negativo; o gate de justificativa está só na PR… | 🟦 Órfão (falta ligar)                     | R1    | E106–E107              | E107     |
| SEG-14  | Service role usada em 85 Edge Functions sem auditoria nem lista de exceções                                            | 🟦 Órfão (falta ligar)                     | R1    | E108                   | E108     |
| SEG-21  | Possível usuário de teste E2E ativo em produção e papéis/vínculos de empresa desalinhados                              | ❌ Não iniciado (decisão do dono)          | R3    | E109                   | E109     |
| SEG-23  | Sem teste automatizado de 403 entre empresas nas guardas de asaas-proxy e sefaz-manifestar                             | ❌ Não iniciado · 🔄                       | R1    | E001, E110             | E110     |
| SEG-24  | Asaas: policy de asaas_config não verificada e consulta de saldo sem vínculo de empresa                                | ❌ Não iniciado (decisão do dono)          | R2    | E111                   | E111     |
| SEG-26  | A rota /status segue pública em produção                                                                               | ❌ Não iniciado (decisão do dono)          | R1    | E013                   | E013     |
| SEG-27  | O login social ainda depende do broker Lovable Cloud Auth                                                              | ❌ Não iniciado                            | R3    | E112                   | E112     |
| SEG-32  | CSP de produção com 'unsafe-eval', 'unsafe-inline', img-src https: amplo, hosts Lovable/Bitrix e sem report-to         | 🟨 Parcial · 🔄                            | R2    | E001, E113             | E113     |
| SEG-33  | Bloqueio de tentativas de login só no cliente, sem Auth Hook no servidor                                               | ❌ Não iniciado                            | R3    | E114                   | E114     |
| SEG-34  | MFA de admin é opcional e aal2 não é exigido no banco para operações sensíveis                                         | ❌ Não iniciado                            | R3    | E115–E116              | E116     |
| SEG-35  | Advisors do Supabase pendentes: proteção contra senha vazada desligada, initplan em policies {public} e policies perm… | ⚠️ Não verificável                         | R3    | E002, E117             | E117     |
| SEG-36  | FORCE ROW LEVEL SECURITY só em 14 de 284 tabelas                                                                       | 🟦 Órfão (falta ligar)                     | R3    | E118–E120              | E120     |
| SEG-39  | Passkeys (WebAuthn) desligadas: não há verificação no servidor e a RPC falta em types.ts                               | 🟦 Órfão (falta ligar)                     | R1    | E004, E063             | E063     |
| SEG-40  | Views: o repo declara mcp_probe sem security_invoker (objeto de teste), mas em produção as 17 views são security_invo… | 🟨 Parcial                                 | R3    | E064                   | E064     |
| UX-01   | Ações que mostram sucesso sem executar nada: reenvio com bypass de duplicidade, sugestões de IA do pré-SPED, resolver… | 🟨 Parcial · 🔄                            | R1    | E001, E015             | E015     |
| UX-02   | ErrorBoundary único para o app inteiro e contatos de suporte inválidos                                                 | ❌ Não iniciado                            | R1    | E010–E011              | E011     |
| UX-03   | Sessão expirada (401) recarrega a página inteira e perde o formulário em edição                                        | 🟦 Órfão (falta ligar)                     | R1    | E062                   | E062     |
| UX-04   | A fila de sincronização offline não existe; o botão 'sincronizar' é um setTimeout                                      | 🟨 Parcial · 🔄                            | R1    | E001, E009             | E009     |
| ORF-A01 | `src/components/nfe/SefazStatusPanel.tsx` — painel de status SEFAZ usado só por teste                                  | 🟦 Órfão (bloqueado: SEFAZ não homologada) | R2    | E178                   | E178     |
| ORF-A02 | `src/hooks/useCancelamentoNFe.ts` — cancelamento de NF-e usado só por teste                                            | 🟦 Órfão (bloqueado: SEFAZ não homologada) | R2    | E178                   | E178     |
| ORF-B01 | `src/components/auth/PermissionGate.hoc.tsx` — substituído por `PermissionGate`                                        | 🟦 Órfão (substituído)                     | R0    | E058                   | E058     |
| ORF-B02 | `src/components/contabilidade/sped-ecd-atoms.tsx` — substituído por `SpedEcdWizard`                                    | 🟦 Órfão (substituído)                     | R0    | E058                   | E058     |
| ORF-B03 | `src/components/contabilidade/sped-ecd-types.ts` — ilha do anterior                                                    | 🟦 Órfão (substituído)                     | R0    | E058                   | E058     |
| ORF-B04 | `src/components/layout/page-transition.constants.ts` — `@deprecated`                                                   | 🟦 Órfão (substituído)                     | R0    | E058                   | E058     |
| ORF-B05 | `src/components/reforma-tributaria/KPIComparativo.tsx` — badge já existe inline                                        | 🟦 Órfão (substituído)                     | R0    | E058                   | E058     |
| ORF-B06 | `src/components/reforma-tributaria/ObrigacoesAcessorias.helpers.ts` — substituído por `lib/tributario/obrigacoes`      | 🟦 Órfão (substituído)                     | R0    | E058                   | E058     |
| ORF-B07 | `src/components/reforma-tributaria/ObrigacoesAcessorias.types.ts` — idem                                               | 🟦 Órfão (substituído)                     | R0    | E058                   | E058     |
| ORF-B08 | `src/components/tributario/calculadora/schemas.ts` — schemas sem importador                                            | 🟦 Órfão (substituído)                     | R0    | E058                   | E058     |
| ORF-B09 | `src/hooks/usePrefetchRoutes.tsx` — duplicata de `usePrefetchRoutes.ts`                                                | 🟦 Órfão (substituído)                     | R0    | E058                   | E058     |
| ORF-B10 | `src/pages/tributario/oportunidades-elisao/CatalogoTab.tsx` — portado para `CatalogoEstrategiasTab`                    | 🟦 Órfão (substituído)                     | R0    | E058                   | E058     |
| ORF-C01 | `src/hooks/useGlobalFilterSync.ts` — só mostra um aviso falso; a auditoria diz "não ligar"                             | 🟦 Órfão (morto)                           | R0    | E058                   | E058     |

Itens fora do plano (motivo no apêndice): BD-01, BD-02, BD-03, BD-04, BD-07, BD-10, BD-11, CI-01, CI-02, CI-03, CI-05, CI-08, COB-02, COB-04, COB-05, COB-08, COB-10, CP-01, CP-07, CP-10, CP-12, CP-16, CT-03, CT-04, CT-05, CX-01, CX-02, CX-03, CX-04, CX-05, CX-08, FIS-01, FIS-02, FIS-05, FIS-09, FIS-10, FIS-11, FIS-12, FIS-13, FIS-18, FIS-19, FIS-24, FIS-25, FIS-34, GOV-01, IA-03, IA-04, IA-05, INT-01, INT-02, INT-04, INT-06, INT-11, NF-01, NF-07, OBS-02, OBS-05, OBS-06, OBS-08, OBS-09, OBS-10, OBS-13, REL-01, REL-02, REL-04, REL-05, SEG-02, SEG-04, SEG-07, SEG-08, SEG-10, SEG-11, SEG-15, SEG-16, SEG-17, SEG-18, SEG-19, SEG-20, SEG-22, SEG-25, SEG-28, SEG-29, SEG-30, SEG-31, SEG-37, SEG-38, UX-05.

## 8. Apêndice — Excluídos

Cada item fora do plano, com o motivo em uma linha.

### 8.1 Resolvidos depois da auditoria (entre `786aad68d` e `479ab2a06`) — 19 itens

Conferidos pelo planejador no código do HEAD e, quando o item é de banco, por `SELECT` em produção em 25/12.

| ID     | Motivo da exclusão (evidência)                                                                                                                                           |
| ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| CT-03  | ✅ resolvido: os literais '100% CONFORME' e '8.4' saíram de `LancamentosTab.tsx` e `ElisaoStatCards.tsx` (`git grep` = 0); sem simulação o card mostra "—"               |
| CT-04  | ✅ resolvido: #1230 — `contabilizar-evento/index.ts` passou a tratar o erro da conferência e dos registros de log                                                        |
| CP-10  | ✅ resolvido: #1329 — baixas individuais e em massa enviam `p_expected_updated_at`; migration `20261224002100` (remove a sobrecarga sem lock) está no ledger de produção |
| FIS-09 | ✅ resolvido: #1195 — o heatmap tributário lê `apuracoes_tributarias` (dado real)                                                                                        |
| FIS-10 | ✅ resolvido: #1226 — `gerar-dre-tributaria/index.ts:75-90` trata `erroFat` em vez de sair zerada                                                                        |
| FIS-19 | ✅ resolvido: #1100 — `efd-contribuicoes.ts:39` não inventa mais a UF 'SP'                                                                                               |
| FIS-24 | ✅ resolvido: #1205 — `aplicarOrdemBeneficios` é chamado em `src/lib/reforma-tributaria/regras.ts` e tem teste (`regimes-ordem-beneficios.test.ts`)                      |
| FIS-25 | ✅ resolvido: #1101, #1206 e #1248 — a conciliação tributária compara CBS/IBS das operações, não o ICMS                                                                  |
| FIS-34 | ✅ resolvido: #1104 — `useOperacoesTributaveis.ts:202` calcula pelo motor único (`calcularTributosReforma`)                                                              |
| NF-01  | ✅ resolvido: #1092 — `useImportacaoXMLNFe.ts` não envia mais `natureza_operacao` nem `created_by`                                                                       |
| NF-07  | ✅ resolvido: #1339 — a chave de acesso passa a exigir o dígito verificador (`_shared/sefaz/parser.ts`)                                                                  |
| REL-01 | ✅ resolvido: os 6 literais citados (94.2%, -2.4%, 12.4%, 98.5%, +2.4%, Confiança Alpha IA) saíram de `src` (`git grep` = 0)                                             |
| REL-02 | ✅ resolvido: #1227 — o literal '35% atingido' saiu (`git grep` = 0); o painel mostra o realizado do mês                                                                 |
| SEG-02 | ✅ resolvido: #1202 — a função valida a empresa do registro antes de gravar; o import por CDN que sobrou é tratado em CI-09                                              |
| SEG-17 | ✅ resolvido: a policy do vigia de saúde ganhou filtro de empresa em produção (migration `20261219140000` no ledger)                                                     |
| SEG-25 | ✅ resolvido: #1228 — a função exige prova de origem (`exigirInternaOuUsuarioComPapel`)                                                                                  |
| UX-05  | ✅ resolvido: #1061 — formato de data e fuso são lidos em `src/lib/formatters.ts`; backup já estava resolvido na #927                                                    |
| IA-04  | ✅ resolvido: #1270 — nenhum arquivo de `supabase/functions` cita mais `ai.gateway.lovable.dev` (`git grep` = 0)                                                         |
| OBS-08 | ✅ resolvido: #1105 — sem provedor, `enviar-alerta-email` responde `success:false, delivered:false` (`index.ts:70-84`)                                                   |

### 8.2 Resolvidos na própria auditoria de 14/12 — 68 itens

Situação "Resolvido desde 05/12" em `itens-213.csv`; o planejador não reconferiu estes itens.

| ID     | Motivo da exclusão                                                                                                  |
| ------ | ------------------------------------------------------------------------------------------------------------------- |
| BD-01  | ✅ resolvido até 14/12 — #768 (b236fa0f0), #838 (814c0ea21); #749/#750 fechadas sem merge, conteúdo absorvido pela… |
| BD-02  | ✅ resolvido até 14/12 — #838 (814c0ea21); #729 fechada sem merge                                                   |
| BD-03  | ✅ resolvido até 14/12 — #838 (814c0ea21, inclui renumeração da #839)                                               |
| BD-04  | ✅ resolvido até 14/12 — #838 (814c0ea21)                                                                           |
| BD-07  | ✅ resolvido até 14/12 — reconcile do ledger em 14/11 (docs/prod-readiness.md:811); #838                            |
| BD-10  | ✅ resolvido até 14/12                                                                                              |
| BD-11  | ✅ resolvido até 14/12                                                                                              |
| CX-01  | ✅ resolvido até 14/12 — #838 (814c0ea21)                                                                           |
| CX-02  | ✅ resolvido até 14/12 — #784 (bace51dd4), #838 (814c0ea21)                                                         |
| CX-03  | ✅ resolvido até 14/12 — #838 (814c0ea21)                                                                           |
| CX-04  | ✅ resolvido até 14/12 — #838 (814c0ea21)                                                                           |
| CX-05  | ✅ resolvido até 14/12 — #838 (814c0ea21)                                                                           |
| CX-08  | ✅ resolvido até 14/12 — #838 (814c0ea21)                                                                           |
| CI-01  | ✅ resolvido até 14/12 — #838 (814c0ea21)                                                                           |
| CI-02  | ✅ resolvido até 14/12                                                                                              |
| CI-03  | ✅ resolvido até 14/12 — #838 (814c0ea21)                                                                           |
| CI-05  | ✅ resolvido até 14/12 — #838 (814c0ea21)                                                                           |
| CI-08  | ✅ resolvido até 14/12 — #838 (814c0ea21)                                                                           |
| COB-02 | ✅ resolvido até 14/12 — #838 (814c0ea21)                                                                           |
| COB-04 | ✅ resolvido até 14/12 — #838 (814c0ea21)                                                                           |
| COB-05 | ✅ resolvido até 14/12 — #838 (814c0ea21), #768 (b236fa0f0)                                                         |
| COB-08 | ✅ resolvido até 14/12 — #838 (814c0ea21)                                                                           |
| COB-10 | ✅ resolvido até 14/12 — 814c0ea21 (#838)                                                                           |
| CT-05  | ✅ resolvido até 14/12                                                                                              |
| CP-01  | ✅ resolvido até 14/12 — #743 fechada sem merge; correção não identificada                                          |
| CP-07  | ✅ resolvido até 14/12 — 814c0ea21 (#838)                                                                           |
| CP-12  | ✅ resolvido até 14/12 — #858 (6a237e206)                                                                           |
| CP-16  | ✅ resolvido até 14/12 — #885 (cfd39e61f)                                                                           |
| FIS-01 | ✅ resolvido até 14/12 — dcc5c506c (branch claude/fix-fechamento-tributario-tabelas-261212-2300)                    |
| FIS-02 | ✅ resolvido até 14/12 — 0fc1e66f2 (branch claude/fix-residuais-transicao-261212-0230)                              |
| FIS-05 | ✅ resolvido até 14/12 — 0fc1e66f2                                                                                  |
| FIS-11 | ✅ resolvido até 14/12 — f6caa8a0c (branch claude/fix-previsao-carga-real-261212-2100)                              |
| FIS-12 | ✅ resolvido até 14/12 — #918 (commit b51aa419c, mergeada em 2026-12-12)                                            |
| FIS-13 | ✅ resolvido até 14/12 — #923 (commit 166e7fdd5)                                                                    |
| FIS-18 | ✅ resolvido até 14/12 — #850 (commit 6e7c84da4)                                                                    |
| GOV-01 | ✅ resolvido até 14/12 — #838                                                                                       |
| IA-03  | ✅ resolvido até 14/12 — #838                                                                                       |
| IA-05  | ✅ resolvido até 14/12 — #932                                                                                       |
| INT-01 | ✅ resolvido até 14/12 — #838                                                                                       |
| INT-02 | ✅ resolvido até 14/12 — #838                                                                                       |
| INT-04 | ✅ resolvido até 14/12 — #838 (814c0ea21)                                                                           |
| INT-06 | ✅ resolvido até 14/12 — #695 (714a94569), #838                                                                     |
| INT-11 | ✅ resolvido até 14/12 — #838 (814c0ea21)                                                                           |
| OBS-02 | ✅ resolvido até 14/12 — #838 (c6e07496b)                                                                           |
| OBS-05 | ✅ resolvido até 14/12 — #838 (814c0ea21)                                                                           |
| OBS-06 | ✅ resolvido até 14/12 — #768                                                                                       |
| OBS-09 | ✅ resolvido até 14/12                                                                                              |
| OBS-10 | ✅ resolvido até 14/12 — #967, #768                                                                                 |
| OBS-13 | ✅ resolvido até 14/12 — #838 (commit 814c0ea21, resgate das #735/#750)                                             |
| REL-04 | ✅ resolvido até 14/12 — #848 (3d8bdf22d) e commit fdf43a868                                                        |
| REL-05 | ✅ resolvido até 14/12 — #838 (814c0ea21)                                                                           |
| SEG-04 | ✅ resolvido até 14/12 — #838 (814c0ea21, resgate da #750)                                                          |
| SEG-07 | ✅ resolvido até 14/12 — #838 (814c0ea21)                                                                           |
| SEG-08 | ✅ resolvido até 14/12 — #838 (814c0ea21)                                                                           |
| SEG-10 | ✅ resolvido até 14/12 — #838 (814c0ea21) e migrations 20261210130000/20261213140000                                |
| SEG-11 | ✅ resolvido até 14/12 — #838 (814c0ea21)                                                                           |
| SEG-15 | ✅ resolvido até 14/12 — #838 (814c0ea21)                                                                           |
| SEG-16 | ✅ resolvido até 14/12 — #838 (814c0ea21)                                                                           |
| SEG-18 | ✅ resolvido até 14/12 — #838 (814c0ea21)                                                                           |
| SEG-19 | ✅ resolvido até 14/12                                                                                              |
| SEG-20 | ✅ resolvido até 14/12 — migration 20261211120000 (main)                                                            |
| SEG-22 | ✅ resolvido até 14/12                                                                                              |
| SEG-28 | ✅ resolvido até 14/12 — #838 (814c0ea21); #716 fechada sem merge                                                   |
| SEG-29 | ✅ resolvido até 14/12 — #838 (814c0ea21)                                                                           |
| SEG-30 | ✅ resolvido até 14/12 — #838 (814c0ea21); complemento em #1036 (aberta)                                            |
| SEG-31 | ✅ resolvido até 14/12 — #838 (814c0ea21)                                                                           |
| SEG-37 | ✅ resolvido até 14/12 — 20260913120000                                                                             |
| SEG-38 | ✅ resolvido até 14/12 — #962                                                                                       |

### 8.3 Órfãos e rotas fora do plano

| Item                                                                                                                                                                                                                                                        | Motivo da exclusão                                                                                                                             |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| ORF-D (34 arquivos: 27 em `src/components/ui/`, 2 em `src/lib/arquitetura/`, 5 em `src/types/reforma-tributaria/`)                                                                                                                                          | intencionais — kit de design system, ferramentas de arquitetura usadas pelos gates e tipos expostos por barrel (17/12, §2 categoria D)         |
| ORF-A03 `src/lib/conciliacao-tributaria.ts`                                                                                                                                                                                                                 | ✅ religado pela #1248 (17/12, §4)                                                                                                             |
| Exports mortos `calcularFatorR` e `determinarAnexoPorFatorR` em `src/lib/tributario/fator-r.ts`                                                                                                                                                             | a auditoria de 17/12 (§3) registra "fica como registro, sem alteração" — não pede ação                                                         |
| Órfãos de 14/12 que não constam em 17/12 (`QuickCreateModal.hooks.tsx`, `brazilian-validators/{bank,cep,documento,pix}.ts`, `sefaz-simulator/handlers.ts`, `sefaz-contingency/xml.ts`, `rbt12.ts`, `obrigacoes/digest.ts`, 3 tipos de `reforma-tributaria`) | reclassificados como consumidos na varredura por grafo de 17/12 (§3) ou somados à categoria D; em 25/12 nenhum está na lista do gate de órfãos |
| 7 rotas sem menu de 14/12 (`/tributario/auditoria-overlay`, `glossario`, `onboarding`, `pf-vinculada`, `calculadora`, `catalogos-fiscais`, `recomendacao`)                                                                                                  | ✅ ganharam menu na #1033; a varredura de 17/12 mede 0 rota sem menu                                                                           |
| 4 rotas sem menu intencionais (`/status`, `/reset-password`, `/contador/:token`, `/theme-diagnostics`)                                                                                                                                                      | categoria D em `rotas-sem-menu.csv`; a `/status` é tratada como SEG-26                                                                         |

### 8.4 Linhagem substituída

| Fonte                                                        | Motivo da exclusão                                                                                                    |
| ------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------- |
| Auditoria de 12/10 (PR 149)                                  | substituída pelas seguintes; o cabeçalho pede para não usar como fila de trabalho                                     |
| Auditoria de 20/11 (PR 480)                                  | substituída; o cabeçalho pede para não usar como lista de pendências                                                  |
| Auditoria de 05/12 — entradas não consolidadas nos 213 itens | sem correspondência de ID com 14/12 e sem reconferência desde `1a48b2d`; não verificadas (ver "Limites" no cabeçalho) |

### 8.5 "Won't Have" e abandonados

A auditoria de 14/12 não rotula nenhum item aberto como "Won't Have/Futuro". O único "Iniciado e abandonado" (FIS-24) foi concluído depois (8.1). Onde o plano recomenda "não fazer agora" (D06, D07, D09, D11, D16), a escolha é do dono e está na seção 3.

## 9. Achados fora de escopo

_Seção reservada aos executores (regra global 4). Vazia na entrega do plano._

| Data | Etapa | Achado | Evidência | Quem registrou |
| ---- | ----- | ------ | --------- | -------------- |
