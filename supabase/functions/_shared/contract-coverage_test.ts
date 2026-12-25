import { assertEquals } from 'https://deno.land/std@0.224.0/assert/mod.ts';

const FUNCTIONS_ROOT = new URL('../', import.meta.url);
const BODY_PATTERN = /req\.(json|text)\s*\(/;
const VALIDATION_PATTERN =
  /validatePayload|validateContract|validateVersionedContract|\.safeParse\s*\(/;
/**
 * Recorta o statement executado quando o schema falha.
 *
 * Precisa ser recorte exato, não janela de N caracteres: metade das funções
 * escreve `if (!_v.success) return _v.response;` e logo abaixo faz uma
 * checagem manual de campo que devolve 400 legitimamente. Uma janela fixa
 * engole esse 400 e acusa 7 funções inocentes.
 */
function corpoDoRamo(source: string, apos: number): string {
  let i = apos;
  while (i < source.length && /\s/.test(source[i])) i++;
  if (source[i] === '{') {
    let prof = 0;
    for (let j = i; j < source.length; j++) {
      if (source[j] === '{') prof++;
      else if (source[j] === '}' && --prof === 0) return source.slice(i, j + 1);
    }
    return source.slice(i);
  }
  // Statement solto: vai até o `;` de nível zero (ou o fim da linha, porque
  // este repositório tem arquivos sem ponto-e-vírgula).
  let prof = 0;
  for (let j = i; j < source.length; j++) {
    const c = source[j];
    if ('([{'.includes(c)) prof++;
    else if (')]}'.includes(c)) prof--;
    else if (prof === 0 && (c === ';' || c === '\n')) return source.slice(i, j + 1);
  }
  return source.slice(i);
}

/**
 * Endpoints cujo ramo de falha de schema responde 400 na prática.
 *
 * A versão anterior deste guard era um regex único exigindo a forma literal
 * `return new Response(JSON.stringify({ error: ... ` com o status 400 literal. Ele passava
 * verde sobre 21 violações, porque quase ninguém escreve a resposta assim: a
 * maioria usa um helper local (`json`, `jsonComCors`, `resposta`, `erro`) que
 * o regex não enxergava. Um guard que só reconhece uma forma de escrever não
 * é guard, é decoração — e este custou caro: `nfe-vinculo-proxy` tinha um
 * teste exigindo 422 que nunca rodou no CI, ao lado deste teste verde.
 *
 * Agora a detecção é pelo RAMO, não pela forma da resposta, então qualquer
 * jeito de montar a resposta é coberto — inclusive os que ainda não existem.
 *
 * Histórico: até o E-156 havia 26 chamadas `createErrorResponse(<validador>.error,
 * 400, ...)` (o `400` era literal morto — o helper devolvia 422) e mais 17
 * endpoints respondendo 400 à mão. Todas agora usam `<validador>.response`, que
 * vem de `erros.validacao` em `_shared/http-errors.ts`.
 */
const DIVIDA_400_CONHECIDA: readonly string[] = [];

/**
 * Exceções por PROTOCOLO, não dívida: o contrato externo manda 400.
 * `scim-server`: RFC 7644 §3.12 — erro de requisição SCIM é 400 com
 * `scimType` (invalidSyntax/invalidValue) no envelope SCIM, que é o que os
 * IdPs de provisionamento interpretam (E-167).
 */
const EXCECAO_PROTOCOLO_400: readonly string[] = ['scim-server'];

function endpointsComSchemaEm400(source: string): boolean {
  // `success` é o discriminante de todos os validadores do projeto
  // (`validatePayload`, `validateContract`, `safeParse`).
  for (const m of source.matchAll(/!\s*\(?\s*(\w+)\.success\s*\)/g)) {
    const corpo = corpoDoRamo(source, (m.index ?? 0) + m[0].length);
    // Sem exceção para `createErrorResponse(`: desde o E-155 ele respeita o
    // status pedido, então um `400` ali é 400 de verdade.
    if (!/\b400\b/.test(corpo)) continue;
    return true;
  }
  return false;
}

Deno.test('toda Edge Function que consome body declara validação de contrato', async () => {
  const missing: string[] = [];

  for await (const entry of Deno.readDir(FUNCTIONS_ROOT)) {
    if (!entry.isDirectory || entry.name === '_shared') continue;
    const indexUrl = new URL(`${entry.name}/index.ts`, FUNCTIONS_ROOT);
    try {
      const source = await Deno.readTextFile(indexUrl);
      if (BODY_PATTERN.test(source) && !VALIDATION_PATTERN.test(source)) {
        missing.push(entry.name);
      }
    } catch (error) {
      if (!(error instanceof Deno.errors.NotFound)) throw error;
    }
  }

  assertEquals(missing, [], `Endpoints com body sem validação: ${missing.join(', ')}`);
});

Deno.test('helpers compartilhados preservam o envelope 422 canônico', async () => {
  const contractValidator = await Deno.readTextFile(
    new URL('contract-validator.ts', import.meta.url)
  );
  const validation = await Deno.readTextFile(new URL('validation.ts', import.meta.url));
  const httpErrors = await Deno.readTextFile(new URL('http-errors.ts', import.meta.url));
  assertEquals(contractValidator.includes('createValidationErrorResponse'), true);
  // validation.ts passou a delegar ao modulo unico (E-155): o 422 sai de
  // `problem`, nao mais de createValidationErrorResponse.
  assertEquals(validation.includes('erros.validacao'), true);
  assertEquals(validation.includes('createValidationErrorResponse'), false);
  assertEquals(httpErrors.includes('VALIDATION_ERROR: 422'), true);
});

Deno.test('nenhum handler remonta o 422 a partir de `<validador>.error` (E-155)', async () => {
  const ofensores: string[] = [];
  for await (const entry of Deno.readDir(FUNCTIONS_ROOT)) {
    if (!entry.isDirectory || entry.name === '_shared') continue;
    try {
      const source = await Deno.readTextFile(new URL(`${entry.name}/index.ts`, FUNCTIONS_ROOT));
      if (/createErrorResponse\(\s*\w+\.error\b/.test(source)) ofensores.push(entry.name);
    } catch (error) {
      if (!(error instanceof Deno.errors.NotFound)) throw error;
    }
  }
  const validation = await Deno.readTextFile(new URL('validation.ts', import.meta.url));
  assertEquals(validation.includes('Contract Violation'), false);
  assertEquals(ofensores, [], `Use \`return <validador>.response\`: ${ofensores.join(', ')}`);
});

/** Arquivos de código de função (fora de `_shared/` e sem os testes) — E-157. */
async function* fontesDeFuncao(dir: URL = FUNCTIONS_ROOT, rel = ''): AsyncGenerator<string> {
  for await (const entry of Deno.readDir(dir)) {
    const caminho = rel ? `${rel}/${entry.name}` : entry.name;
    if (entry.isDirectory) {
      if (!rel && entry.name === '_shared') continue;
      if (entry.name === '__fixtures__' || entry.name === 'node_modules') continue;
      yield* fontesDeFuncao(new URL(`${entry.name}/`, dir), caminho);
    } else if (/\.tsx?$/.test(entry.name) && !/(_test|\.test)\.tsx?$|^test_/.test(entry.name)) {
      yield caminho;
    }
  }
}

Deno.test('nenhuma função monta erro ad-hoc `JSON.stringify({ error })` (E-157)', async () => {
  // Erro sai de `problem()`/`erros.*` em `_shared/http-errors.ts`:
  // `{ code, message, fields?, request_id }`. O corpo `{ error }` à mão era o
  // formato que o app e o n8n não conseguiam tratar de forma uniforme.
  const ofensores: string[] = [];
  for await (const caminho of fontesDeFuncao()) {
    const fonte = await Deno.readTextFile(new URL(caminho, FUNCTIONS_ROOT));
    if (/JSON\.stringify\(\s*\{\s*error\b/.test(fonte)) ofensores.push(caminho);
  }
  assertEquals(
    ofensores,
    [],
    `Use problem()/erros.* de _shared/http-errors.ts em vez de {error}: ${ofensores.join(', ')}`
  );
});

/**
 * Corpo de resposta com a chave `error` fora do envelope `{ code, message }`,
 * em qualquer forma de escrever: `JSON.stringify({ error })`, helper local
 * (`json({ error: ... }, 401)`, `jsonComCors(...)`, `res(...)`) e o envelope
 * `{ ok|success: false, error }`. Fica de fora a desestruturação
 * `.then(({ error: e }) => ...)`, o `{ data, error: null }` de mock e `push()`.
 */
const CORPO_COM_ERROR =
  /(\w+)\(\s*\{[^{}()]*?(?<=[{,]\s*)error\s*(?=[:,}])(?!:\s*null\b)(?![^{}]*\}\s*\)\s*=>)/g;

function corposComError(fonte: string): number {
  return [...fonte.matchAll(CORPO_COM_ERROR)].filter((m) => m[1] !== 'push').length;
}

/**
 * Dívida de corpo `{ error }` por arquivo (E-158), listada em docs/api/ERROS.md.
 * `external-data` (EXTERNAL_DB_NOT_CONFIGURED) e o evento SSE de erro de
 * `gerar-pacote-evidencias` são contrato lido pelo app; o resto é migrar para
 * `problem()` conferindo o consumidor.
 */
const DIVIDA_CORPO_ERROR: Readonly<Record<string, number>> = {
  'aceitar-convite/index.ts': 12,
  'api-keys-manage/index.ts': 1,
  'bling-proxy/index.ts': 15,
  'ci-security-gate-log/index.ts': 4,
  'comparar-benchmark-setorial/index.ts': 3,
  'consulta-tributaria/index.ts': 12,
  'convidar-contador/index.ts': 5,
  'convidar-usuario/index.ts': 1,
  'digest-silenciamentos-erro/index.ts': 2,
  'enviar-convite-organizacao/index.ts': 9,
  'enviar-digest-conformidade/index.ts': 12,
  'executar-regua-cobranca/index.ts': 4,
  'executar-relatorios/index.ts': 1,
  'external-data/index.ts': 1,
  'gerar-alertas-tributarios/index.ts': 1,
  'gerar-alertas/index.ts': 1,
  'gerar-dre-tributaria/index.ts': 4,
  'gerar-heatmap-tributario/index.ts': 6,
  'gerar-pacote-evidencias/index.ts': 1,
  'gerar-snapshots-conformidade/index.ts': 8,
  'mcp-query/index.ts': 29,
  'monitor-health/index.ts': 1,
  'monitorar-erros-frontend/index.ts': 2,
  'n8n-callback/index.ts': 7,
  'notify-performance-alert/index.ts': 2,
  'open-finance/index.ts': 1,
  'overlay-rejeicoes-auditoria/index.ts': 7,
  'prever-carga-tributaria/index.ts': 3,
  'reprocessar-creditos-ibscbs/index.ts': 1,
  'sefaz-dfe-dispatcher/index.ts': 1,
  'sso-callback/index.ts': 6,
  'sso-generate-metadata/index.ts': 2,
  'sso-initiate/index.ts': 6,
  'sso-logout/index.ts': 4,
  'sync-aliquota-referencia/index.ts': 2,
  'sync-catalogo-cclasstrib/index.ts': 4,
  'sync-catalogo-ncm-nbs/index.ts': 2,
  'sync-fundamentacao-legal/index.ts': 2,
<<<<<<< HEAD
  'sync-profile-to-bitrix/index.ts': 7,
  'validar-token-contador/index.ts': 8,
=======
  'sync-profile-to-bitrix/index.ts': 6,
  'validar-token-contador/index.ts': 9,
>>>>>>> c99961291 (feat(bitrix24): substitui espelho de perfil por persistencia nativa em profiles)
  'whatsapp-ia-proativo/index.ts': 17,
};

Deno.test('o regex de corpo `{ error }` pega as formas conhecidas e ignora as inocentes', () => {
  const pega = [
    `return new Response(JSON.stringify({ error: 'x' }), { status: 500 })`,
    `return json({ error: 'unauthorized' }, 401)`,
    `return jsonComCors({ error, message }, status, req)`,
    `return res(\n  { ok: false, error: 'sync_failed', details: 'y' },\n  500\n)`,
    `return new Response(JSON.stringify({ success: false, error: msg }), init)`,
  ];
  const ignora = [
    `supabase.from('t').insert(x).then(({ error: insertErr }) => insertErr)`,
    `Promise.resolve({ data: [], error: null })`,
    `results.push({ id, ok: !error, error: error?.message })`,
    `return problem(req, 'INTERNAL', msg, undefined, { details: error })`,
    `logger.error('falhou', err)`,
  ];
  assertEquals(pega.map(corposComError), [1, 1, 1, 1, 1]);
  assertEquals(ignora.map(corposComError), [0, 0, 0, 0, 0]);
});

Deno.test('a dívida de corpo `{ error }` fora do envelope não cresce (E-158)', async () => {
  // Catraca nos dois sentidos, como a do 400: cresceu → vermelho; diminuiu sem
  // atualizar DIVIDA_CORPO_ERROR (e o ERROS.md) → vermelho também.
  const encontrados: Record<string, number> = {};
  for await (const caminho of fontesDeFuncao()) {
    const n = corposComError(await Deno.readTextFile(new URL(caminho, FUNCTIONS_ROOT)));
    if (n > 0) encontrados[caminho] = n;
  }
  const cresceu = Object.entries(encontrados)
    .filter(([f, n]) => n > (DIVIDA_CORPO_ERROR[f] ?? 0))
    .map(([f, n]) => `${f} (${DIVIDA_CORPO_ERROR[f] ?? 0} → ${n})`);
  const diminuiu = Object.entries(DIVIDA_CORPO_ERROR)
    .filter(([f, n]) => (encontrados[f] ?? 0) < n)
    .map(([f, n]) => `${f} (${n} → ${encontrados[f] ?? 0})`);
  assertEquals(
    cresceu,
    [],
    `Erro sai de problem()/erros.* com {code,message}, não {error}: ${cresceu.join(', ')}`
  );
  assertEquals(
    diminuiu,
    [],
    `Dívida paga — atualize DIVIDA_CORPO_ERROR e docs/api/ERROS.md: ${diminuiu.join(', ')}`
  );
});

Deno.test('nenhuma função responde `status` 400 literal (E-158)', async () => {
  // Semântica em docs/api/ERROS.md: entrada inválida (schema, JSON, regra de
  // negócio) é 422; auth 401/403; segredo ausente 503. O 400 genérico
  // misturava esses casos e não dizia ao cliente o que corrigir.
  const ofensores: string[] = [];
  for await (const caminho of fontesDeFuncao()) {
    const fonte = await Deno.readTextFile(new URL(caminho, FUNCTIONS_ROOT));
    if (/\bstatus\s*:\s*400\b/.test(fonte)) ofensores.push(caminho);
  }
  assertEquals(
    ofensores,
    [],
    `Use problem()/erros.* (422/401/403/503) em vez de 400: ${ofensores.join(', ')}`
  );
});

Deno.test('a dívida de 400 para falha de schema não cresce', async () => {
  // Catraca, não asserção de lista vazia: a asserção limpa seria uma mentira
  // com 19 violações no disco, e a saída honesta não é apagar o teste nem
  // afrouxar o regex — é declarar a dívida e travá-la. Comparar conjuntos nos
  // dois sentidos faz o teste ficar vermelho tanto quando alguém ADICIONA uma
  // violação quanto quando alguém CORRIGE uma sem tirar da lista, que é o que
  // impede a lista de virar folclore.
  const encontrados: string[] = [];

  for await (const entry of Deno.readDir(FUNCTIONS_ROOT)) {
    if (!entry.isDirectory || entry.name === '_shared') continue;
    try {
      const source = await Deno.readTextFile(new URL(`${entry.name}/index.ts`, FUNCTIONS_ROOT));
      if (endpointsComSchemaEm400(source)) encontrados.push(entry.name);
    } catch (error) {
      if (!(error instanceof Deno.errors.NotFound)) throw error;
    }
  }

  const novos = encontrados.filter(
    (e) => !DIVIDA_400_CONHECIDA.includes(e) && !EXCECAO_PROTOCOLO_400.includes(e)
  );
  const jaCorrigidos = DIVIDA_400_CONHECIDA.filter((e) => !encontrados.includes(e));

  assertEquals(
    novos,
    [],
    `Falha de schema deve devolver 422 com {code,message,fields}. Novos em 400: ${novos.join(', ')}`
  );
  assertEquals(
    jaCorrigidos,
    [],
    `Já migrados para 422 — remova de DIVIDA_400_CONHECIDA: ${jaCorrigidos.join(', ')}`
  );
});

Deno.test('bling autentica o corpo bruto antes de validar ou gravar', async () => {
  const source = await Deno.readTextFile(new URL('../bling-webhook/index.ts', import.meta.url));
  const auth = source.indexOf('authenticateWebhook(');
  const parse = source.indexOf('JSON.parse(rawBody)');
  const validation = source.indexOf('validateVersionedContract(');
  const claim = source.indexOf('processWithIdempotency(');

  assertEquals(auth >= 0, true);
  assertEquals(auth < parse, true);
  assertEquals(parse < validation, true);
  assertEquals(validation < claim, true);
});

// E-171: auth → rate limit → parse → validate → idempotência nos 5 webhooks.
// Quem usa `webhookPipeline(` herda a ordem do helper (coberta em
// webhook-pipeline_test.ts); os demais são conferidos pela posição no fonte.
const ORDEM_WEBHOOKS: Record<string, string[]> = {
  'bling-webhook': [
    'authenticateWebhook(',
    'checkRateLimit(',
    'JSON.parse(rawBody)',
    'validateVersionedContract(',
    'processWithIdempotency(',
  ],
  'n8n-callback': [
    'authorizeHmacOrSharedSecret(',
    'deps.rateLimit(',
    'JSON.parse(',
    'validatePayload(',
    'deps.processar(',
  ],
};

Deno.test(
  'E-171: webhooks seguem auth → rate limit → parse → validate → idempotência',
  async () => {
    for (const endpoint of [
      'asaas-webhook',
      'bitrix24-webhook',
      'bling-webhook',
      'n8n-callback',
      'whatsapp-webhook',
    ]) {
      const source = await Deno.readTextFile(new URL(`../${endpoint}/index.ts`, import.meta.url));
      const ordem = ORDEM_WEBHOOKS[endpoint] ?? [
        'webhookPipeline(',
        'auth:',
        'rateLimit:',
        'validate:',
        'processWithIdempotency(',
      ];
      const posicoes = ordem.map((trecho) => source.indexOf(trecho));
      for (const [i, pos] of posicoes.entries()) {
        assertEquals(pos >= 0, true, `${endpoint}: não achei "${ordem[i]}"`);
        if (i > 0) {
          assertEquals(
            posicoes[i - 1] < pos,
            true,
            `${endpoint}: "${ordem[i - 1]}" deve vir antes de "${ordem[i]}"`
          );
        }
      }
    }
    const n8n = await Deno.readTextFile(new URL('../n8n-callback/index.ts', import.meta.url));
    assertEquals(n8n.includes('rateLimitPorIp('), true, 'n8n-callback sem rate limit real');
  }
);

Deno.test('webhooks com efeitos colaterais usam idempotência atômica', async () => {
  for (const endpoint of [
    'asaas-webhook',
    'bling-webhook',
    'bitrix24-webhook',
    'n8n-callback',
    'whatsapp-webhook',
  ]) {
    const source = await Deno.readTextFile(new URL(`../${endpoint}/index.ts`, import.meta.url));
    assertEquals(
      source.includes('processWithIdempotency('),
      true,
      `${endpoint} não usa processWithIdempotency`
    );
  }
});

Deno.test('bitrix24 não persiste application_token', async () => {
  const source = await Deno.readTextFile(new URL('../bitrix24-webhook/index.ts', import.meta.url));
  const sanitization = source.indexOf('delete (authPayload');
  const persistence = source.indexOf('processWithIdempotency(');
  assertEquals(sanitization >= 0, true);
  assertEquals(sanitization < persistence, true);
});

// ---------------------------------------------------------------------------
// Escopo de tenant (Etapa 10 do plano de 50 etapas)
//
// Clientes service_role ignoram RLS. Uma funcao que aceita empresa_id no corpo
// e consulta com service_role sem verificar o vinculo do usuario entrega dados
// de qualquer empresa a qualquer usuario autenticado — a falha corrigida em
// analise-preditiva (Etapa 3). Estes testes impedem a reintroducao.
// ---------------------------------------------------------------------------

/** Le empresa_id do corpo: campo de schema zod ou desestruturacao do payload. */
const EMPRESA_ID_DO_CORPO =
  /empresa_id\s*:\s*z\.|const\s*\{[^}]*empresa_id[^}]*\}\s*=\s*(?:corpo|body|payload|parsed)/;

/** Autentica um usuario final (em oposicao a chamada interna por segredo). */
const AUTENTICA_USUARIO = /exigirUsuario\(|exigirPapel\(|exigirInternaOuUsuario\(/;

/** Verifica o vinculo usuario<->empresa, via helper ou consulta direta. */
// exigirAlgumPapel NÃO entra aqui: verifica papel global, não vínculo com a
// empresa. Funções que aceitam empresa_id do corpo precisam de guarda de tenant.
const GUARDA_DE_TENANT =
  /exigirVinculoEmpresa|exigirUsuarioComEmpresa|exigirAdminOuVinculo|empresasDoUsuario|user_empresas|empresa_acessivel/;

async function lerFuncoes(): Promise<Array<{ nome: string; fonte: string }>> {
  const funcoes: Array<{ nome: string; fonte: string }> = [];
  for await (const entry of Deno.readDir(FUNCTIONS_ROOT)) {
    if (!entry.isDirectory || entry.name === '_shared') continue;
    try {
      const fonte = await Deno.readTextFile(new URL(`${entry.name}/index.ts`, FUNCTIONS_ROOT));
      funcoes.push({ nome: entry.name, fonte });
    } catch (error) {
      if (!(error instanceof Deno.errors.NotFound)) throw error;
    }
  }
  return funcoes;
}

Deno.test('funcao user-facing que recebe empresa_id no corpo valida o vinculo', async () => {
  const semGuarda: string[] = [];

  for (const { nome, fonte } of await lerFuncoes()) {
    if (!BODY_PATTERN.test(fonte)) continue;
    if (!EMPRESA_ID_DO_CORPO.test(fonte)) continue;
    if (!AUTENTICA_USUARIO.test(fonte)) continue;
    if (GUARDA_DE_TENANT.test(fonte)) continue;
    semGuarda.push(nome);
  }

  assertEquals(
    semGuarda,
    [],
    `Funcoes que aceitam empresa_id do corpo sem verificar user_empresas: ${semGuarda.join(
      ', '
    )}. Use exigirUsuarioComEmpresa() de _shared/auth-guard.ts.`
  );
});

/**
 * Divida conhecida: has_role() e tenant-agnostico (user_roles nao tem
 * empresa_id), entao usa-lo como desvio do vinculo concede leitura
 * cross-tenant a qualquer portador do papel. Ver docs/ADR-003-PAPEIS-POR-EMPRESA.md.
 * A lista so encolhe — e so apos a decisao registrada na ADR.
 */
const DESVIO_HAS_ROLE_CONHECIDO: readonly string[] = [
  'calcular-health-score-operacional',
  'comparar-benchmark-setorial',
  'contabilizar-evento',
  'gerar-dre-tributaria',
  'gerar-heatmap-tributario',
  'gerar-pdf-tributario',
  'prever-carga-tributaria',
];

Deno.test('has_role nao vira desvio novo do vinculo de empresa', async () => {
  const comDesvio: string[] = [];

  for (const { nome, fonte } of await lerFuncoes()) {
    if (!/user_empresas/.test(fonte)) continue;
    if (!/rpc\(\s*['"]has_role['"]/.test(fonte)) continue;
    comDesvio.push(nome);
  }

  const novos = comDesvio.filter((n) => !DESVIO_HAS_ROLE_CONHECIDO.includes(n));
  assertEquals(
    novos,
    [],
    `has_role() usado como desvio do vinculo de empresa em: ${novos.join(', ')}.`
  );

  const corrigidos = DESVIO_HAS_ROLE_CONHECIDO.filter((n) => !comDesvio.includes(n));
  assertEquals(
    corrigidos,
    [],
    `Remova de DESVIO_HAS_ROLE_CONHECIDO (ja corrigidos): ${corrigidos.join(', ')}`
  );
});
