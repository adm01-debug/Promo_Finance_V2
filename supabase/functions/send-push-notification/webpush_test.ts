import { assertEquals, assertRejects } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import {
  assinaturaVapid,
  base64urlParaBytes,
  bytesParaBase64url,
  criptografarPayload,
} from './webpush.ts';

const TEXTO = new TextEncoder();

function concatenar(...partes: Uint8Array[]): Uint8Array {
  const total = partes.reduce((soma, parte) => soma + parte.length, 0);
  const saida = new Uint8Array(total);
  let offset = 0;
  for (const parte of partes) {
    saida.set(parte, offset);
    offset += parte.length;
  }
  return saida;
}

async function hkdf(
  ikm: Uint8Array,
  salt: Uint8Array,
  info: Uint8Array,
  bits: number
): Promise<Uint8Array> {
  const chave = await crypto.subtle.importKey(
    'raw',
    ikm as unknown as BufferSource,
    'HKDF',
    false,
    ['deriveBits']
  );
  const saida = await crypto.subtle.deriveBits(
    {
      name: 'HKDF',
      hash: 'SHA-256',
      salt: salt as unknown as BufferSource,
      info: info as unknown as BufferSource,
    },
    chave,
    bits
  );
  return new Uint8Array(saida);
}

function comNulo(info: string): Uint8Array {
  return concatenar(TEXTO.encode(info), new Uint8Array([0]));
}

/** Chave p256dh/auth de um navegador qualquer, para o teste. */
async function assinaturaFake() {
  const par = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, [
    'deriveBits',
  ]);
  const uaPublic = new Uint8Array(await crypto.subtle.exportKey('raw', par.publicKey));
  const authSecret = crypto.getRandomValues(new Uint8Array(16));
  return {
    p256dh: bytesParaBase64url(uaPublic),
    auth: bytesParaBase64url(authSecret),
    privada: par.privateKey,
    uaPublic,
    authSecret,
  };
}

/** Descriptografia do lado do navegador — prova o formato RFC 8291. */
async function descriptografar(
  corpo: Uint8Array,
  assinatura: { privada: CryptoKey; uaPublic: Uint8Array; authSecret: Uint8Array }
): Promise<string> {
  const salt = corpo.slice(0, 16);
  const idlen = corpo[20];
  const asPublic = corpo.slice(21, 21 + idlen);
  const cifra = corpo.slice(21 + idlen);

  const chaveAs = await crypto.subtle.importKey(
    'raw',
    asPublic as unknown as BufferSource,
    { name: 'ECDH', namedCurve: 'P-256' },
    false,
    []
  );
  const segredo = new Uint8Array(
    await crypto.subtle.deriveBits({ name: 'ECDH', public: chaveAs }, assinatura.privada, 256)
  );
  const ikm = await hkdf(
    segredo,
    assinatura.authSecret,
    concatenar(TEXTO.encode('WebPush: info'), new Uint8Array([0]), assinatura.uaPublic, asPublic),
    256
  );
  const cek = await hkdf(ikm, salt, comNulo('Content-Encoding: aes128gcm'), 128);
  const nonce = await hkdf(ikm, salt, comNulo('Content-Encoding: nonce'), 96);
  const chaveAes = await crypto.subtle.importKey(
    'raw',
    cek as unknown as BufferSource,
    'AES-GCM',
    false,
    ['decrypt']
  );
  const claro = new Uint8Array(
    await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: nonce as unknown as BufferSource, tagLength: 128 },
      chaveAes,
      cifra as unknown as BufferSource
    )
  );
  // O último byte do registro é o delimitador de padding (0x02).
  assertEquals(claro[claro.length - 1], 2);
  return new TextDecoder().decode(claro.slice(0, claro.length - 1));
}

Deno.test('corpo do push tem o cabeçalho aes128gcm (salt | rs | idlen | as_public)', async () => {
  const assinatura = await assinaturaFake();
  const { corpo } = await criptografarPayload({
    payload: '{"title":"x"}',
    p256dh: assinatura.p256dh,
    auth: assinatura.auth,
  });
  assertEquals(corpo[20], 65);
  const rs = new DataView(corpo.buffer, corpo.byteOffset + 16, 4).getUint32(0);
  assertEquals(rs, 4096);
  // cabeçalho (16+4+1+65) + registro (payload + delimitador + tag de 16 bytes)
  assertEquals(corpo.length, 86 + '{"title":"x"}'.length + 1 + 16);
});

Deno.test('o navegador consegue descriptografar o payload enviado', async () => {
  const assinatura = await assinaturaFake();
  const payload = JSON.stringify({ title: 'Alerta', body: 'Conta venceu', tag: 'security-alert' });
  const { corpo } = await criptografarPayload({
    payload,
    p256dh: assinatura.p256dh,
    auth: assinatura.auth,
  });
  assertEquals(await descriptografar(corpo, assinatura), payload);
});

Deno.test('p256dh/auth invalidos sao recusados (nao viram push silencioso)', async () => {
  await assertRejects(() =>
    criptografarPayload({
      payload: 'x',
      p256dh: bytesParaBase64url(new Uint8Array(10)),
      auth: bytesParaBase64url(new Uint8Array(16)),
    })
  );
  await assertRejects(() =>
    criptografarPayload({
      payload: 'x',
      p256dh: bytesParaBase64url(new Uint8Array(65)),
      auth: bytesParaBase64url(new Uint8Array(8)),
    })
  );
});

Deno.test('VAPID assina ES256 com aud do endpoint e devolve a chave publica', async () => {
  const par = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, [
    'sign',
    'verify',
  ]);
  const jwk = await crypto.subtle.exportKey('jwk', par.privateKey);
  const publica = concatenar(
    new Uint8Array([4]),
    base64urlParaBytes(jwk.x!),
    base64urlParaBytes(jwk.y!)
  );
  const privada = base64urlParaBytes(jwk.d!);

  const { authorization, publicKeyBase64url } = await assinaturaVapid({
    endpoint: 'https://fcm.googleapis.com/wp/abc123',
    publicKey: bytesParaBase64url(publica),
    privateKey: bytesParaBase64url(privada),
    subject: 'mailto:ti@promo.com',
    agoraSegundos: 1_700_000_000,
  });

  assertEquals(publicKeyBase64url, bytesParaBase64url(publica));
  const match = /^vapid t=([^,]+), k=(.+)$/.exec(authorization);
  assertEquals(match !== null, true);
  const [cabecalho, corpo, assinaturaJwt] = match![1].split('.');
  assertEquals(JSON.parse(new TextDecoder().decode(base64urlParaBytes(cabecalho))), {
    typ: 'JWT',
    alg: 'ES256',
  });
  assertEquals(JSON.parse(new TextDecoder().decode(base64urlParaBytes(corpo))), {
    aud: 'https://fcm.googleapis.com',
    exp: 1_700_000_000 + 12 * 60 * 60,
    sub: 'mailto:ti@promo.com',
  });
  const ok = await crypto.subtle.verify(
    { name: 'ECDSA', hash: 'SHA-256' },
    par.publicKey,
    base64urlParaBytes(assinaturaJwt) as unknown as BufferSource,
    TEXTO.encode(`${cabecalho}.${corpo}`)
  );
  assertEquals(ok, true);
});

Deno.test('VAPID recusa chave com tamanho errado', async () => {
  await assertRejects(() =>
    assinaturaVapid({
      endpoint: 'https://fcm.googleapis.com/wp/abc',
      publicKey: bytesParaBase64url(new Uint8Array(16)),
      privateKey: bytesParaBase64url(new Uint8Array(32)),
      subject: 'mailto:x@y.com',
    })
  );
});
