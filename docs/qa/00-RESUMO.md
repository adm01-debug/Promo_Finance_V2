# 00 — Resumo para o dono

> Auditoria de QA somente leitura. Varredura em `main` `2c2486f` (2026-11-22), achados pendentes reverificados contra a `main` de 2026-12-01.
> Uma página, sem jargão. Os detalhes técnicos estão em `03-ACHADOS.md` e o que fazer está em `04-PLANO.md`.

## Estado geral, em três frases

O sistema **não está quebrado** — ele está em produção, a suíte de testes passa inteira, não há erro de tipo, e todas as 269 tabelas do banco têm controle de acesso ligado. O que a auditoria encontrou foi outra coisa: **regras de acesso escritas de quatro maneiras diferentes**, **automações que falham em silêncio há dias**, **integrações que gravam dado errado sem reclamar** e **cálculos de dinheiro feitos em dois lugares com resultados que podem divergir**. Quase nada disso dói hoje, porque o sistema tem **uma empresa e três usuários** — e é exatamente por isso que vale corrigir agora: a maioria desses defeitos passa a custar dinheiro no dia em que entrar a segunda empresa ou o décimo usuário.

## O que foi verificado de verdade

Nesta auditoria nada foi corrigido — só lido, consultado e medido. O que foi **executado** (comando rodado, resultado observado), não apenas lido:

| Verificação | Resultado |
|---|---|
| Verificador de tipos do projeto | **0 erros** |
| Suíte de testes (294 arquivos) | **3.314 testes passaram**, 18 pulados, **0 falhas** |
| Banco de produção | 269 tabelas, **0 sem controle de acesso**, 621 regras de acesso, 1.067 migrações aplicadas |
| Automações agendadas | 33 ativas; histórico de falhas lido job por job |
| Cenários de uso simulados | **128**, dos quais **73 executados** de verdade e 55 rastreados pelo código |

## Os 10 maiores riscos, em linguagem de negócio

1. **Revogar o acesso de alguém pode não revogar nada.** A função que decide "esta pessoa tem este papel?" ignora os dois campos que dizem se o papel está ativo e quando ele expira. Hoje ninguém usa esses campos — são 3 papéis, nenhum inativo ou expirado —, então **ainda não houve dano**; o problema aparece na primeira vez que alguém desativar um papel em vez de apagar a linha, achando que cortou o acesso.
2. **Uma transferência de dinheiro pode ser gravada duas vezes.** A proteção que impediria a mesma transferência de entrar em duplicidade está declarada no projeto, mas **não existe no banco de produção**: o campo que serve de chave contra repetição aceita ficar vazio e não tem índice de unicidade.
3. **O sistema detecta os próprios problemas e guarda só para ele.** O vigia de automações funciona e já gerou mais de 130 alertas críticos sobre rotinas que falhavam — inclusive 18 sobre a cobrança automática e 112 sobre um relatório que falhou 309 vezes seguidas por uma senha ausente. Todos ficaram numa tabela do banco. Nenhum virou e-mail, mensagem ou aviso para uma pessoa. Os dois casos citados acabaram corrigidos, mas por outro caminho — não porque o alerta chegou a alguém.
4. **As regras de acesso dos clientes, em produção, não vêm de nenhuma migração do projeto.** Seis das onze regras da tabela de clientes aceitam um cliente "sem empresa" — e qualquer pessoa logada pode ler, alterar e apagar esse cliente. Pior que a brecha: essas regras foram criadas direto no banco, fora do histórico do projeto. Quem reconstruir o banco a partir do código não terá as mesmas regras — e ninguém consegue dizer quem as criou nem quando.
5. **Dezesseis funções privilegiadas do banco podem ser chamadas por qualquer usuário logado, sem checar quem está chamando** — e duas delas deveriam estar fechadas por uma ordem de revogação que está escrita numa migração mas não vigora em produção.
6. **A integração com o ERP (Bling) apaga as credenciais de todas as empresas quando uma reconecta** — e a credencial nova não é salva. Além disso, quando o sistema precisa de um token, ele pega "o mais recente de qualquer empresa", o que mistura dados de empresas diferentes.
7. **Um webhook do ERP marca eventos como processados sem ter processado.** Todas as tentativas de gravar o alerta correspondente falham por um campo obrigatório ausente, o erro não é verificado, e o evento é dado como concluído. O dado simplesmente não chega.
8. **A conciliação bancária pode quitar um título pelo valor cheio mesmo quando o valor que entrou no banco foi outro.** O título fica como "pago" sem que o dinheiro correspondente tenha entrado.
9. **A proteção mais importante do sistema não é testada.** O teste que verifica se um usuário comum é bloqueado nas telas de administração existe, mas não roda em nenhuma etapa automática — e várias telas administrativas abrem para qualquer pessoa logada (o banco barra a ação, mas a tela abre e a pessoa recebe um erro genérico).
10. **O projeto depende de um servidor de outra empresa para ser montado.** Um quinto dos pacotes vem de um repositório privado da Lovable. Se esse servidor sair do ar ou mudar de permissão, o sistema deixa de compilar em qualquer máquina nova — foi exatamente o que aconteceu no ambiente desta auditoria.

## Contagem por severidade

| Severidade | Quantidade | O que significa |
|---|---|---|
| **Crítica** | **0** | nenhum achado está causando perda ou vazamento de dado neste momento (ver a explicação no fim de `03-ACHADOS.md`) |
| **Alta** | **24** | função importante falha ou dá resultado errado |
| **Média** | **53** | funciona com defeito ou fragilidade |
| **Baixa** | **31** | acabamento e higiene |
| **Total de achados** | **108** | 12 do primeiro lote (reverificados) + 96 das dez camadas |
| Levantados e **derrubados** pela verificação | **16** | um verificador cético leu o código e provou que não se sustentavam |
| Já **corrigidos** por outros agentes desde a varredura | **8** na reverificação de 2026-12-01, mais 4 achados inteiros e 15 pedaços de achado que os redatores das etapas encontraram resolvidos | não geram etapa; cada um com a evidência da correção em "Backlog e itens sem etapa" de `04-PLANO.md` |

Como ler: **Crítica** = perda ou vazamento de dado, falha de segurança, fluxo principal quebrado · **Alta** = função importante falha ou dá resultado errado · **Média** = funciona com defeito ou fragilidade · **Baixa** = acabamento e higiene.

Um problema que aparece em dez arquivos conta como **um** achado com dez locais, não dez achados.

## O plano de correção

| | |
|---|---|
| Etapas escritas | **221** (`001`–`221`), cada uma com evidência, caminho de correção e verificação executável |
| Etapas que exigem seu aval antes do merge | **127** (mexem em banco de produção, CI, segredos, infraestrutura, dado ou custo) |
| Etapas que o agente executa e mergeia sozinho | **94** |
| Achados com pelo menos uma etapa | **100 de 108** |

As 8 restantes não geram etapa: 4 foram corrigidas por outros agentes entre a varredura e hoje e 4 já estão nos dois planos de front-end/UX que o repositório já tinha. Os motivos, com evidência, estão em "Backlog e itens sem etapa" no fim de `04-PLANO.md`.

**O pedido era 300 etapas; saíram 221.** As 79 que faltam não foram escritas porque não há achado que as sustente — inventá-las faria o agente executor gastar PR em problema inexistente. A ordem é por onda: 57 etapas de segurança e risco de perda de dado primeiro, depois 16 de fluxo quebrado, 38 de integridade de dado, 13 de funcionalidade pela metade, 19 de robustez, 12 de performance, 13 de experiência de uso e 18 de higiene (as 35 primeiras etapas se distribuem nas mesmas ondas).

## O que não foi coberto, e por quê

Isto é o limite honesto desta auditoria:

- **Nada foi testado clicando no sistema de verdade.** Não houve navegação pela interface em produção nem em ambiente de teste com login real. Tudo de interface foi verificado lendo o código e, onde havia teste, rodando o teste. Um defeito que só apareça ao clicar pode ter passado.
- **A instalação oficial do projeto não funciona em máquina nova** (é o risco nº 10). Para rodar os testes foi preciso instalar numa cópia separada, buscando os pacotes no repositório público em vez do privado da Lovable. Os testes passaram **sobre o mesmo código**, mas isso não prova que a instalação oficial funcione.
- **Nenhuma escrita foi feita em produção.** Cenários que só se confirmam gravando dado (duplicidade real de transferência, webhook entregue duas vezes, dois usuários salvando ao mesmo tempo) foram rastreados pelo código, não executados. Estão marcados como `RASTREADO` na matriz.
- **Não houve teste de carga nem medição de tempo de resposta pelo navegador.** Os números de lentidão vêm do que o próprio banco registra.
- **Dependências vulneráveis não foram verificadas**, porque a verificação precisa de rede que o ambiente da auditoria bloqueia. Os itens sobre dependências estão marcados como hipótese.
- **O subsistema de organizações** (que tem modelo de papéis próprio, separado do financeiro) foi inventariado mas não auditado em profundidade: as regras do projeto dizem que ele não participa das consultas financeiras, e a auditoria se concentrou no que mexe com dinheiro.

## Onde está o resto

| Arquivo | O que tem |
|---|---|
| `01-INVENTARIO.md` | Mapa do sistema e o registro de o que foi e o que não foi revisado |
| `02-CENARIOS.md` | Os 128 cenários simulados, com esperado × encontrado |
| `03-ACHADOS.md` | Todos os achados, com evidência e agrupados por causa raiz |
| `04-PLANO.md` | As 221 etapas de correção, em ordem, mais o backlog do que ficou fora |
| `05-PROGRESSO.md` | A lista que o executor vai marcando conforme entrega |
