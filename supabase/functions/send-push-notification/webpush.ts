// Web Push de verdade (RFC 8291 / aes128gcm + VAPID RFC 8292).
//
// Etapa S-12: o envio era um POST cru com Content-Type octet-stream. Navegador
// nenhum aceita isso — o endpoint exige corpo criptografado com a chave p256dh
// do subscription e o JWT VAPID assinado com ES256. Sem isso o push falhava em
// 400/403 e a notificação só chegava pela tabela `alertas`.

const TEXTO = new TextEncoder();

export function bytesParaBase64url(bytes: Uint8Array): string {
  let binario = '';
  for (const byte of bytes) binario += String.fromCharCode(byte);
  return btoa(binario).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function base64urlParaBytes(valor: string): Uint8Array {
  const padding = '='.repeat((4 - (valor.length % 4)) % 4);
  const base64 = (valor + padding).replace(/-/g, '+').replace(/_/g, '/');
  const bruto = atob(base64);
  const bytes = new Uint8Array(bruto.length);
  for (let i = 0; i < bruto.length; i++) bytes[i] = bruto.charCodeAt(i);
  return bytes;
}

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

function comNulo(info: string): Uint8Array {
  return concatenar(TEXTO.encode(info), new Uint8Array([0]));
}

async function hkdf(
  ikm: Uint8Array,
  salt: Uint8Array,
  info: Uint8Array,
  tamanhoBits: number
): Promise<Uint8Array> {
  const chave = await crypto.subtle.importKey(
    'raw',
    ikm as unknown as BufferSource,
    'HKDF',
    false,
    ['deriveBits']
  );
  const bits = await crypto.subtle.deriveBits(
    {
      name: 'HKDF',
      hash: 'SHA-256',
      salt: salt as unknown as BufferSource,
      info: info as unknown as BufferSource,
    },
    chave,
    tamanhoBits
  );
  return new Uint8Array(bits);
}

export interface AssinaturaVapid {
  authorization: string;
  publicKeyBase64url: string;
}

/** JWT VAPID (RFC 8292) assinado com a chave privada P-256. */
export async function assinaturaVapid(opcoes: {
  endpoint: string;
  publicKey: string;
  privateKey: string;
  subject: string;
  agoraSegundos?: number;
}): Promise<AssinaturaVapid> {
  const url = new URL(opcoes.endpoint);
  const audiencia = `${url.protocol}//${url.host}`;
  const agora = opcoes.agoraSegundos ?? Math.floor(Date.now() / 1000);
  const publica = base64urlParaBytes(opcoes.publicKey);
  const privada = base64urlParaBytes(opcoes.privateKey);
  if (publica.length !== 65 || privada.length !== 32) {
    throw new Error('VAPID: chave publica deve ter 65 bytes e a privada 32');
  }
  const jwk = {
    kty: 'EC',
    crv: 'P-256',
    x: bytesParaBase64url(publica.slice(1, 33)),
    y: bytesParaBase64url(publica.slice(33, 65)),
    d: bytesParaBase64url(privada),
  };
  const chave = await crypto.subtle.importKey(
    'jwk',
    jwk,
    { name: 'ECDSA', namedCurve: 'P-256' },
    false,
    ['sign']
  );
  const cabecalho = bytesParaBase64url(TEXTO.encode(JSON.stringify({ typ: 'JWT', alg: 'ES256' })));
  const corpo = bytesParaBase64url(
    TEXTO.encode(JSON.stringify({ aud: audiencia, exp: agora + 12 * 60 * 60, sub: opcoes.subject }))
  );
  const semAssinatura = `${cabecalho}.${corpo}`;
  const assinatura = await crypto.subtle.sign(
    { name: 'ECDSA', hash: 'SHA-256' },
    chave,
    TEXTO.encode(semAssinatura)
  );
  return {
    authorization: `vapid t=${semAssinatura}.${bytesParaBase64url(new Uint8Array(assinatura))}, k=${opcoes.publicKey}`,
    publicKeyBase64url: opcoes.publicKey,
  };
}

export interface CorpoCriptografado {
  corpo: Uint8Array;
  salt: Uint8Array;
  asPublic: Uint8Array;
}

/**
 * Criptografa o payload com a `p256dh`/`auth` do subscription.
 * Registro único: corpo = salt(16) | rs(4) | idlen(1)=65 | as_public(65) | cifra.
 */
export async function criptografarPayload(opcoes: {
  payload: string;
  p256dh: string;
  auth: string;
  registroTamanho?: number;
  salt?: Uint8Array;
}): Promise<CorpoCriptografado> {
  const uaPublic = base64urlParaBytes(opcoes.p256dh);
  const authSecret = base64urlParaBytes(opcoes.auth);
  if (uaPublic.length !== 65) throw new Error('p256dh do subscription deve ter 65 bytes');
  if (authSecret.length !== 16) throw new Error('auth do subscription deve ter 16 bytes');

  const parEfemero = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, [
    'deriveBits',
  ]);
  const asPublic = new Uint8Array(
    await crypto.subtle.exportKey('raw', parEfemero.publicKey as CryptoKey)
  );
  const chaveUa = await crypto.subtle.importKey(
    'raw',
    uaPublic as unknown as BufferSource,
    { name: 'ECDH', namedCurve: 'P-256' },
    false,
    []
  );
  const segredo = new Uint8Array(
    await crypto.subtle.deriveBits({ name: 'ECDH', public: chaveUa }, parEfemero.privateKey, 256)
  );

  const salt = opcoes.salt ?? crypto.getRandomValues(new Uint8Array(16));
  const infoChave = concatenar(
    TEXTO.encode('WebPush: info'),
    new Uint8Array([0]),
    uaPublic,
    asPublic
  );
  const ikm = await hkdf(segredo, authSecret, infoChave, 256);
  const cek = await hkdf(ikm, salt, comNulo('Content-Encoding: aes128gcm'), 128);
  const nonce = await hkdf(ikm, salt, comNulo('Content-Encoding: nonce'), 96);

  const registro = concatenar(TEXTO.encode(opcoes.payload), new Uint8Array([2]));
  const chaveAes = await crypto.subtle.importKey(
    'raw',
    cek as unknown as BufferSource,
    'AES-GCM',
    false,
    ['encrypt']
  );
  const cifra = new Uint8Array(
    await crypto.subtle.encrypt(
      { name: 'AES-GCM', iv: nonce as unknown as BufferSource, tagLength: 128 },
      chaveAes,
      registro as unknown as BufferSource
    )
  );

  const tamanhoRegistro = opcoes.registroTamanho ?? 4096;
  const rs = new Uint8Array(4);
  new DataView(rs.buffer).setUint32(0, tamanhoRegistro, false);
  const cabecalho = concatenar(salt, rs, new Uint8Array([asPublic.length]), asPublic);
  return { corpo: concatenar(cabecalho, cifra), salt, asPublic };
}
