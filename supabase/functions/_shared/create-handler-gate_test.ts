/**
 * E-160: gate do padrão `createHandler(deps)` + `Deno.serve` protegido.
 *
 * Toda função precisa (a) exportar `createHandler` ou `handler`, para o teste
 * exercitar o handler real em memória, e (b) só chamar `Deno.serve` dentro de
 * `if (import.meta.main)`, para que importar o módulo num teste não suba um
 * servidor na porta 8000.
 *
 * `PENDENTES` é a dívida conhecida e só pode encolher: função nova fora do
 * padrão reprova, e função migrada que continua na lista também reprova
 * (obriga a tirar o nome daqui no mesmo PR).
 */
import { assert, assertEquals } from 'https://deno.land/std@0.224.0/assert/mod.ts';

const PENDENTES_CREATE_HANDLER: readonly string[] = [
  'aceitar-convite',
  'analise-preditiva',
  'bitrix24-sync',
  'bling-proxy',
  'calcular-health-score-operacional',
  'calculo-iva',
  'cnpja-lookup',
  'comparar-benchmark-setorial',
  'compare-schemas',
  'conciliacao-ia',
  'consulta-tributaria',
  'convidar-contador',
  'copilot-global',
  'copilot-tributario',
  'credito-analise',
  'credito-solicitacao',
  'decidir-regime',
  'detectar-anomalias-financeiras',
  'digest-silenciamentos-erro',
  'enviar-bitrix24-tributario',
  'enviar-convite-organizacao',
  'enviar-digest-conformidade',
  'enviar-relatorios-tributarios-agendados',
  // RB-009: cópia versionada do promo-tarefas (DEC-01); não se edita aqui. Sai da
  // lista quando o promo-tarefas exportar o handler com `import.meta.main`.
  'eventos-inbox',
  'executar-fechamento-tributario',
  'executar-regua-cobranca',
  'executar-relatorios',
  'exportar-sped-contribuicoes',
  'gerar-acoes-recomendadas',
  'gerar-alertas',
  'gerar-alertas-dispatcher',
  'gerar-dre-tributaria',
  'gerar-heatmap-tributario',
  'gerar-pacote-evidencias',
  'gerar-pdf-tributario',
  'gerar-relatorio-anual',
  'gerar-resumo-executivo-semanal',
  'gerar-snapshots-conformidade',
  'gerar-sped-ecd',
  'gerar-sped-ecf',
  'get-mapbox-token',
  'get-vapid-key',
  'health',
  'log-sped-bitrix24',
  'monitor-health',
  'monitorar-erros-frontend',
  'n8n-dispatch',
  'nfe-upload-certificado',
  'notify-saved-filter',
  'open-finance',
  'overlay-rejeicoes-auditoria',
  'prever-carga-tributaria',
  'processar-nf-ocr',
  'processar-solicitacao-lgpd',
  'projecao-reforma',
  'relatorio-diario-anomalias',
  'sefaz-dfe-dispatcher',
  'sefaz-dfe-puxar',
  'sefaz-manifestar',
  'send-device-alert',
  'simular-presumido',
  'simular-real',
  'simular-simples',
  'sincronizar-anomalia-bitrix24',
  'sso-callback',
  'sso-generate-metadata',
  'sso-initiate',
  'sso-test-login',
  'sso-validate-config',
  'sync-profile-to-bitrix',
  'validate-ip-geo',
  'verificar-conformidade-fiscal',
  'webhook-replay',
  'webhook-simulator',
  'whatsapp-ai-analyzer',
];

const RAIZ = new URL('../', import.meta.url);
const EXPORTA = new RegExp(
  String.raw`export\s+(async\s+)?function\s+createHandler\b|export\s+const\s+createHandler\b|` +
    String.raw`export\s+(const|async\s+function|function)\s+handler\b`
);
const SERVE = /^\s*(Deno\.)?serve\(/m;
const GUARDA = /if \(import\.meta\.main/;

function segueOPadrao(fonte: string): boolean {
  if (!EXPORTA.test(fonte)) return false;
  const serve = SERVE.exec(fonte);
  if (!serve) return true;
  const guarda = GUARDA.exec(fonte);
  return guarda !== null && guarda.index < serve.index;
}

async function funcoes(): Promise<Map<string, string>> {
  const fontes = new Map<string, string>();
  for await (const entrada of Deno.readDir(RAIZ)) {
    if (!entrada.isDirectory || entrada.name.startsWith('_')) continue;
    try {
      fontes.set(entrada.name, await Deno.readTextFile(new URL(`${entrada.name}/index.ts`, RAIZ)));
    } catch {
      // pasta sem index.ts (fixtures, utilitários) não é função
    }
  }
  return fontes;
}

Deno.test('E-160: toda função nova segue createHandler + serve protegido', async () => {
  const pendentes = new Set(PENDENTES_CREATE_HANDLER);
  const fora: string[] = [];
  for (const [nome, fonte] of await funcoes()) {
    if (!pendentes.has(nome) && !segueOPadrao(fonte)) fora.push(nome);
  }
  assertEquals(fora.sort(), [], `fora do padrão E-160: ${fora.join(', ')}`);
});

Deno.test('E-160: a lista de pendentes só encolhe', async () => {
  const fontes = await funcoes();
  const migradas: string[] = [];
  const inexistentes: string[] = [];
  for (const nome of PENDENTES_CREATE_HANDLER) {
    const fonte = fontes.get(nome);
    if (fonte === undefined) inexistentes.push(nome);
    else if (segueOPadrao(fonte)) migradas.push(nome);
  }
  assertEquals(migradas, [], `já migradas, tire de PENDENTES: ${migradas.join(', ')}`);
  assertEquals(inexistentes, [], `não existem mais, tire de PENDENTES: ${inexistentes.join(', ')}`);
  assert(fontes.size > PENDENTES_CREATE_HANDLER.length);
});
