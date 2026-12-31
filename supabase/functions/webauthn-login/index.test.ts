Deno.env.set('RATE_LIMIT_DESLIGADO', '1'); // rate limit real é testado em rate-limit-auth_test.ts
import { assertEquals } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import { expectProblem, fakeSupabase, invoke } from '../_shared/testing/contract-harness.ts';
import { origensPermitidas } from '../_shared/cors.ts';
import { bytesParaBase64url } from '../_shared/webauthn-regras.ts';
import { criarHandler } from './index.ts';

const ORIGEM = origensPermitidas.find((o) => o !== '*') as string;
const USUARIO = '11111111-1111-4111-8111-111111111111';
const EMAIL = 'pessoa@teste.com';
const CREDENCIAL = bytesParaBase64url(new Uint8Array(32).fill(7));
const MENSAGEM = 'Não foi possível entrar com esta passkey.';

const texto = (s: string) => new TextEncoder().encode(s);
const sha256 = async (b: Uint8Array) =>
  new Uint8Array(await crypto.subtle.digest('SHA-256', b as BufferSource));
const juntar = (...partes: Uint8Array[]) => new Uint8Array(partes.flatMap((p) => [...p]));

/** r||s (WebCrypto) → DER, o formato que o navegador entrega. */
function paraDer(assinatura: Uint8Array): Uint8Array {
  const inteiro = (b: Uint8Array) => {
    let i = 0;
    while (i < b.length - 1 && b[i] === 0) i++;
    const v = b[i] & 0x80 ? juntar(new Uint8Array([0]), b.slice(i)) : b.slice(i);
    return juntar(new Uint8Array([2, v.length]), v);
  };
  const corpo = juntar(inteiro(assinatura.slice(0, 32)), inteiro(assinatura.slice(32)));
  return juntar(new Uint8Array([0x30, corpo.length]), corpo);
}

/** Autenticador de software: par ES256 e chave pública em COSE. */
async function autenticador() {
  const par = (await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, [
    'sign',
    'verify',
  ])) as CryptoKeyPair;
  const ponto = new Uint8Array(await crypto.subtle.exportKey('raw', par.publicKey));
  const cose = juntar(
    new Uint8Array([0xa5, 1, 2, 3, 0x26, 0x20, 1, 0x21, 0x58, 0x20]),
    ponto.slice(1, 33),
    new Uint8Array([0x22, 0x58, 0x20]),
    ponto.slice(33)
  );
  const assinar = async (
    challenge: string,
    { contador = 6, origem = ORIGEM, dono = USUARIO, id = CREDENCIAL } = {}
  ) => {
    const clientData = texto(
      JSON.stringify({ type: 'webauthn.get', challenge, origin: origem, crossOrigin: false })
    );
    const authData = juntar(
      await sha256(texto(new URL(ORIGEM).hostname)),
      new Uint8Array([0x05, 0, 0, 0, contador])
    );
    const bruta = new Uint8Array(
      await crypto.subtle.sign(
        { name: 'ECDSA', hash: 'SHA-256' },
        par.privateKey,
        juntar(authData, await sha256(clientData)) as BufferSource
      )
    );
    return {
      id,
      rawId: id,
      type: 'public-key',
      clientExtensionResults: {},
      response: {
        clientDataJSON: bytesParaBase64url(clientData),
        authenticatorData: bytesParaBase64url(authData),
        signature: bytesParaBase64url(paraDer(bruta)),
        userHandle: bytesParaBase64url(texto(dono)),
      },
    };
  };
  return { chavePublica: bytesParaBase64url(cose), assinar };
}

async function cenario(o: { usuario?: Record<string, unknown> | null; bloqueada?: boolean } = {}) {
  const aparelho = await autenticador();
  const banco = fakeSupabase({
    tabelas: {
      webauthn_challenges: [],
      user_passkeys: [
        {
          id: 'pk-1',
          user_id: USUARIO,
          credential_id: CREDENCIAL,
          public_key: aparelho.chavePublica,
          counter: 5,
        },
      ],
    },
  });
  const links: string[] = [];
  const usuario =
    o.usuario === null
      ? null
      : { id: USUARIO, email: EMAIL, email_confirmed_at: '2026-01-01T00:00:00Z', ...o.usuario };
  const client = {
    from: (t: string) => banco.client.from(t),
    rpc: () => Promise.resolve({ data: o.bloqueada === true, error: null }),
    auth: {
      admin: {
        getUserById: () => Promise.resolve({ data: { user: usuario }, error: null }),
        generateLink: ({ email }: { email: string }) => {
          links.push(email);
          return Promise.resolve({ data: { properties: { hashed_token: 'hash-1' } }, error: null });
        },
      },
    },
  };
  // deno-lint-ignore no-explicit-any
  const handler = criarHandler(() => client as any);
  const chamar = (body: unknown, origem: string | null = ORIGEM) =>
    invoke(handler, { body, origin: origem });
  const desafio = async () => {
    const r = await chamar({ acao: 'opcoes' });
    assertEquals(r.status, 200, r.texto);
    return (r.corpo as { opcoes: { challenge: string; allowCredentials?: unknown } }).opcoes;
  };
  return { aparelho, banco, links, chamar, desafio };
}

Deno.test('webauthn-login: assinatura válida devolve o token e avança o contador', async () => {
  const c = await cenario();
  const { challenge, allowCredentials } = await c.desafio();
  assertEquals(allowCredentials, undefined);
  const r = await c.chamar({ acao: 'verificar', resposta: await c.aparelho.assinar(challenge) });
  assertEquals(r.status, 200, r.texto);
  assertEquals(r.corpo, { token_hash: 'hash-1' });
  assertEquals(r.headers.get('cache-control'), 'no-store');
  assertEquals(c.links, [EMAIL]);
  assertEquals(c.banco.tabelas.user_passkeys[0].counter, 6);
});

Deno.test('webauthn-login: o mesmo desafio não vale duas vezes', async () => {
  const c = await cenario();
  const { challenge } = await c.desafio();
  const resposta = await c.aparelho.assinar(challenge);
  assertEquals((await c.chamar({ acao: 'verificar', resposta })).status, 200);
  expectProblem(await c.chamar({ acao: 'verificar', resposta }), { status: 422 });
  assertEquals(c.links.length, 1);
});

Deno.test('webauthn-login: desafio de quem já está logado não serve para entrar', async () => {
  const c = await cenario();
  const { challenge } = await c.desafio();
  c.banco.tabelas.webauthn_challenges[0].user_id = USUARIO;
  const resposta = await c.aparelho.assinar(challenge);
  expectProblem(await c.chamar({ acao: 'verificar', resposta }), { status: 422 });
  assertEquals(c.links, []);
});

Deno.test('webauthn-login: toda recusa tem a mesma resposta e não emite sessão', async (t) => {
  const recusas: Array<
    [string, string, Parameters<typeof cenario>[0], Record<string, unknown>, 'outra_chave'?]
  > = [
    ['chave de outro aparelho', 'assinatura_invalida', {}, {}, 'outra_chave'],
    ['passkey desconhecida', 'passkey_desconhecida', {}, { id: 'bm9wZQ' }],
    ['dono divergente', 'dono_divergente', {}, { dono: 'outra-pessoa' }],
    ['origem assinada diferente', 'assinatura_invalida', {}, { origem: 'https://golpe.exemplo' }],
    ['contador repetido', 'assinatura_invalida', {}, { contador: 5 }],
    ['conta removida', 'conta_indisponivel', { usuario: null }, {}],
    [
      'e-mail não confirmado',
      'email_nao_confirmado',
      { usuario: { email_confirmed_at: null } },
      {},
    ],
    ['conta suspensa', 'conta_suspensa', { usuario: { banned_until: '2999-01-01T00:00:00Z' } }, {}],
    ['conta bloqueada por tentativas', 'conta_bloqueada', { bloqueada: true }, {}],
  ];
  for (const [nome, motivo, opcoes, assinatura, outra] of recusas) {
    await t.step(nome, async () => {
      const c = await cenario(opcoes);
      const { challenge } = await c.desafio();
      const aparelho = outra ? await autenticador() : c.aparelho;
      const resposta = await aparelho.assinar(challenge, assinatura);
      const avisos: unknown[][] = [];
      const original = console.warn;
      console.warn = (...args: unknown[]) => void avisos.push(args);
      const r = await c
        .chamar({ acao: 'verificar', resposta })
        .finally(() => (console.warn = original));
      assertEquals(avisos, [['[webauthn-login] recusado:', motivo]]);
      const corpo = expectProblem(r, { status: 422 });
      assertEquals(corpo.message, MENSAGEM, r.texto);
      assertEquals(c.links, []);
      assertEquals(c.banco.tabelas.user_passkeys[0].counter, 5);
    });
  }
});

Deno.test('webauthn-login: origem fora da lista, corpo inválido e GET são recusados', async () => {
  const c = await cenario();
  expectProblem(await c.chamar({ acao: 'opcoes' }, 'https://golpe.exemplo'), { status: 403 });
  expectProblem(await c.chamar({ acao: 'opcoes' }, null), { status: 403 });
  assertEquals((await c.chamar({ acao: 'verificar' })).status >= 400, true);
  assertEquals(c.banco.tabelas.webauthn_challenges.length, 0);
});
