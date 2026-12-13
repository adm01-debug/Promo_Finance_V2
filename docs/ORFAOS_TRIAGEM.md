# Órfãos triados — Promo Finance V2 (2026-12-13)

> Componentes e hooks sem nenhum consumidor em `src/`, triados um a um com veredito e evidência
> `arquivo:linha`. O objetivo é impedir que outro agente "resgate" um protótipo achando que é
> funcionalidade pronta — e impedir o contrário: apagar algo que só está esperando homologação.
>
> Nenhum arquivo foi removido nesta triagem. Todos continuam no repositório.

## Resumo

| Item | Linhas | Veredito | Motivo em uma linha |
| --- | ---: | --- | --- |
| `components/nfe/SefazStatusPanel.tsx` | 130 | **Não ligar** — pertence a fluxo desligado | Emissão de NF-e está bloqueada até homologação SEFAZ |
| `components/reforma-tributaria/KPIComparativo.tsx` | 50 | **Ligar quando houver KPI com período anterior** | Padrão útil, mas nenhum dos KPIs atuais guarda série histórica |
| `hooks/useGlobalFilterSync.ts` | 24 | **Stub enganoso — não ligar** | Promete sincronizar filtros e só emite um toast |
| `components/quick-create/QuickCreateModal.hooks.tsx` | 15 | **Stub redundante — não ligar** | Existe `QuickCreateButton`/`QuickCreateModal` reais |

---

## 1. `SefazStatusPanel` — não ligar

**O que faz:** barra de progresso de 5 etapas (validando → conectando → enviando → processando →
finalizado) mais `cStat`, motivo e protocolo da resposta.

**Por que está órfão:** o único produtor de `SefazResponse` para ele é `processarSefaz` do
`src/lib/sefaz-simulator/`. E esse módulo **simula** a SEFAZ: `handlers.ts:31` sorteia rejeição
aleatória com `Math.random() < 0.05`, e `handlers.ts:43-45` gera chave, protocolo e recibo localmente.
Nenhuma edge de autorização de NF-e existe — as edges fiscais do repo são
`sefaz-dfe-dispatcher`, `sefaz-dfe-puxar`, `sefaz-manifestar`, `guardar-xml-nfe-autorizada` e
`nfe-upload-certificado`; todas de distribuição/consulta/guarda, nenhuma de emissão.

**A decisão já está tomada no código, por outro agente, e por escrito:**

- `components/nfe/NovaNFeForm.tsx:255-260` — o `handleSubmit` só mostra
  *"Emissão indisponível: a integração SEFAZ ainda precisa ser homologada e confirmar protocolo real."*
- `components/nfe/InutilizacaoNFe.tsx:76-85` — comentário explicando que `processarSefaz` devolvia
  `cStat: '102'` com protocolo gerado localmente, e que a tela recusa em vez de inventar número fiscal.
  Cita a PR #408 (mesma família de problema nos boletos) e o achado F12/P0.

**Conclusão:** ligar o painel significaria mostrar ao usuário "NF-e Autorizada" com protocolo
fabricado. É exatamente o que o repo decidiu não fazer. O componente e seu teste
(`__tests__/sefaz-status-panel.test.tsx`) ficam no lugar: no dia da homologação SEFAZ eles são a UI
pronta para o retorno real.

---

## 2. `KPIComparativo` — ligar quando houver série histórica

**O que faz:** recebe `valorAtual`, `valorAnterior` e a flag `invertido` (para KPIs em que cair é
bom, como inadimplência) e renderiza um badge de variação com seta e cor.

**Por que está órfão:** nenhum dos cards de KPI atuais tem período anterior para comparar. Os
painéis (`RelatoriosKpis.tsx`, `KPIComparativo` se ligado) recebem um número já calculado pelo hook;
a série anterior não é buscada em lugar nenhum.

**Veredito:** é trabalho parcial legítimo — o padrão está correto e reutilizável. Falta dado, não
UI. Ligar exige decidir quais KPIs ganham comparativo e buscar o período anterior (`mes_anterior`
em `contas_receber`/`contas_pagar` ou snapshots). Não é trabalho de uma linha e não será feito
sem essa decisão.

---

## 3. `useGlobalFilterSync` — stub enganoso

**O que faz:** escuta o evento global `current-empresa-changed` e dispara
`toast.info('Filtros sincronizados com a empresa ativa')`.

**Por que não ligar:** o nome e a mensagem prometem sincronização de filtros. O hook **não toca em
nenhum filtro** — não lê estado, não escreve estado, não emite evento. Se fosse montado, o usuário
veria um toast afirmando algo que não acontece. É propaganda, não funcionalidade.

**Veredito:** não ligar. Se algum dia a sincronização de filtros por empresa existir, este arquivo
é o lugar — mas hoje ele não pode ser promovido a feature.

---

## 4. `QuickCreateModal.hooks.tsx` — stub redundante

**O que faz:** `useQuickCreate` devolve um `QuickCreateTrigger`, que é um `<button>` cru.

**Por que não ligar:** o sistema real de criação rápida é `components/quick-create/QuickCreateButton`
+ `QuickCreateModal`, com tipos de entidade, formulários e submissão. Este arquivo é um esboço
anterior, sem nenhuma das duas peças.

**Veredito:** não ligar. O caminho do usuário já existe e é melhor.

---

## Como esta triagem foi feita

Varredura de imports em `src/`, `supabase/functions`, `scripts` e `.github` (excluindo `node_modules`,
`__tests__`, `dist`), restringindo a busca a `src` para o scan de componentes. Os 4 itens acima são
os únicos arquivos de `src/` sem import por outro arquivo que não sejam páginas registradas em rota.