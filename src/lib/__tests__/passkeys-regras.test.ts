import { describe, expect, it } from 'vitest';
import {
  MAX_PASSKEYS,
  NOME_PASSKEY_MAX,
  type SessaoMfa,
  base64urlParaBuffer,
  bufferParaBase64url,
  classificarSessoesMfa,
  credencialAutenticacaoParaJson,
  credencialCriacaoParaJson,
  limiteDePasskeys,
  mensagemErroPasskey,
  nomeDaPasskey,
  normalizarNome,
  opcoesAutenticacaoParaNavegador,
  opcoesCriacaoParaNavegador,
  resumirDispositivo,
  rotuloTipoPasskey,
  sessaoMfaAtiva,
  tempoRestanteMfa,
  validarNomePasskey,
} from '../passkeys/regras';

const AGORA = new Date('2026-12-09T12:00:00.000Z');
const horas = (h: number) => new Date(AGORA.getTime() + h * 3600_000).toISOString();

function sessao(parcial: Partial<SessaoMfa>): SessaoMfa {
  return {
    id: 's1',
    factor_id: 'f1',
    verified: true,
    verified_at: horas(-1),
    expires_at: horas(7),
    ip_address: null,
    user_agent: null,
    created_at: horas(-1),
    ...parcial,
  };
}

describe('nome da passkey', () => {
  it('recusa vazio e acima do limite; aceita nome normal', () => {
    expect(validarNomePasskey('   ')).toMatch(/Informe um nome/);
    expect(validarNomePasskey('x'.repeat(NOME_PASSKEY_MAX + 1))).toMatch(/no máximo/);
    expect(validarNomePasskey('iPhone 15')).toBeNull();
    expect(validarNomePasskey('x'.repeat(NOME_PASSKEY_MAX))).toBeNull();
  });

  it('normaliza espaços e rotula passkey sem nome', () => {
    expect(normalizarNome('  Notebook   Dell ')).toBe('Notebook Dell');
    expect(nomeDaPasskey({ friendly_name: null })).toBe('Passkey sem nome');
    expect(nomeDaPasskey({ friendly_name: '  ' })).toBe('Passkey sem nome');
    expect(nomeDaPasskey({ friendly_name: 'Touch ID' })).toBe('Touch ID');
  });

  it('rotula o tipo conforme o autenticador', () => {
    expect(rotuloTipoPasskey({ device_type: 'multiDevice', backed_up: true })).toBe(
      'Sincronizada na nuvem'
    );
    expect(rotuloTipoPasskey({ device_type: 'multiDevice', backed_up: false })).toBe(
      'Multi-dispositivo'
    );
    expect(rotuloTipoPasskey({ device_type: 'singleDevice', backed_up: false })).toBe(
      'Somente neste dispositivo'
    );
    expect(rotuloTipoPasskey({ device_type: null, backed_up: null })).toBe('Tipo não informado');
  });

  it('limite de passkeys', () => {
    expect(limiteDePasskeys(MAX_PASSKEYS - 1)).toBe(false);
    expect(limiteDePasskeys(MAX_PASSKEYS)).toBe(true);
  });
});

describe('sessões MFA ativas', () => {
  it('ativa = verificada e dentro da validade', () => {
    expect(sessaoMfaAtiva(sessao({}), AGORA)).toBe(true);
    expect(sessaoMfaAtiva(sessao({ expires_at: horas(-0.01) }), AGORA)).toBe(false);
    expect(sessaoMfaAtiva(sessao({ expires_at: AGORA.toISOString() }), AGORA)).toBe(false);
    expect(sessaoMfaAtiva(sessao({ verified: false }), AGORA)).toBe(false);
    expect(sessaoMfaAtiva(sessao({ verified: null }), AGORA)).toBe(false);
    expect(sessaoMfaAtiva(sessao({ verified_at: null }), AGORA)).toBe(false);
    expect(sessaoMfaAtiva(sessao({ expires_at: 'lixo' }), AGORA)).toBe(false);
  });

  it('separa ativas de anteriores preservando a ordem recebida', () => {
    const a = sessao({ id: 'a' });
    const b = sessao({ id: 'b', expires_at: horas(-2) });
    const c = sessao({ id: 'c' });
    const { ativas, anteriores } = classificarSessoesMfa([a, b, c], AGORA);
    expect(ativas.map((s) => s.id)).toEqual(['a', 'c']);
    expect(anteriores.map((s) => s.id)).toEqual(['b']);
  });

  it('tempo restante legível', () => {
    expect(tempoRestanteMfa(horas(3 + 20 / 60), AGORA)).toBe('3 h 20 min');
    expect(tempoRestanteMfa(horas(2), AGORA)).toBe('2 h');
    expect(tempoRestanteMfa(horas(45 / 60), AGORA)).toBe('45 min');
    expect(tempoRestanteMfa(new Date(AGORA.getTime() + 30_000).toISOString(), AGORA)).toBe(
      'menos de 1 min'
    );
    expect(tempoRestanteMfa(horas(-1), AGORA)).toBe('expirada');
    expect(tempoRestanteMfa('lixo', AGORA)).toBe('expirada');
  });

  it('resume o dispositivo pelo user-agent', () => {
    expect(
      resumirDispositivo(
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36'
      )
    ).toBe('Chrome em Windows');
    expect(
      resumirDispositivo(
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/130.0.0.0 Safari/537.36 Edg/130.0.0.0'
      )
    ).toBe('Edge em Windows');
    expect(
      resumirDispositivo(
        'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Version/17.0 Mobile Safari/604.1'
      )
    ).toBe('Safari em iOS');
    expect(resumirDispositivo(null)).toBe('Dispositivo desconhecido');
  });
});

describe('mensagens de erro', () => {
  it('traduz os erros do navegador', () => {
    expect(mensagemErroPasskey(new DOMException('x', 'NotAllowedError'))).toMatch(/cancelada/);
    expect(mensagemErroPasskey(new DOMException('x', 'InvalidStateError'))).toMatch(/já está/);
    expect(mensagemErroPasskey(new DOMException('x', 'SecurityError'))).toMatch(/HTTPS/);
    expect(mensagemErroPasskey(new DOMException('x', 'NotSupportedError'))).toMatch(/suporta/);
  });

  it('usa a mensagem do servidor ou um texto padrão', () => {
    expect(mensagemErroPasskey(new Error('Limite de passkeys atingido.'))).toBe(
      'Limite de passkeys atingido.'
    );
    expect(mensagemErroPasskey(null)).toBe('Não foi possível concluir a operação.');
    expect(mensagemErroPasskey('texto solto')).toBe('Não foi possível concluir a operação.');
  });
});

describe('conversões WebAuthn', () => {
  it('base64url ida e volta', () => {
    const bytes = new Uint8Array([0, 1, 250, 251, 252, 253, 254, 255]);
    const texto = bufferParaBase64url(bytes.buffer);
    expect(texto).not.toMatch(/[+/=]/);
    expect(Array.from(new Uint8Array(base64urlParaBuffer(texto)))).toEqual(Array.from(bytes));
  });

  it('opções de criação viram buffers para o navegador', () => {
    const opcoes = opcoesCriacaoParaNavegador({
      challenge: bufferParaBase64url(new Uint8Array([1, 2, 3]).buffer),
      rp: { name: 'Promo Finance', id: 'app.test' },
      user: {
        id: bufferParaBase64url(new Uint8Array([9]).buffer),
        name: 'a@b.c',
        displayName: 'a@b.c',
      },
      pubKeyCredParams: [{ type: 'public-key', alg: -7 }],
      excludeCredentials: [
        {
          id: bufferParaBase64url(new Uint8Array([7, 7]).buffer),
          type: 'public-key',
          transports: ['internal'],
        },
      ],
      authenticatorSelection: { residentKey: 'preferred', userVerification: 'required' },
    });
    expect(Array.from(new Uint8Array(opcoes.challenge as ArrayBuffer))).toEqual([1, 2, 3]);
    expect(Array.from(new Uint8Array(opcoes.user.id as ArrayBuffer))).toEqual([9]);
    expect(Array.from(new Uint8Array(opcoes.excludeCredentials?.[0].id as ArrayBuffer))).toEqual([
      7, 7,
    ]);
    expect(opcoes.excludeCredentials?.[0].transports).toEqual(['internal']);
    expect(opcoes.authenticatorSelection?.userVerification).toBe('required');
  });

  it('opções de autenticação convertem desafio e credenciais permitidas', () => {
    const opcoes = opcoesAutenticacaoParaNavegador({
      challenge: bufferParaBase64url(new Uint8Array([4, 5]).buffer),
      rpId: 'app.test',
      allowCredentials: [
        { id: bufferParaBase64url(new Uint8Array([1]).buffer), type: 'public-key' },
      ],
      userVerification: 'required',
    });
    expect(Array.from(new Uint8Array(opcoes.challenge as ArrayBuffer))).toEqual([4, 5]);
    expect(Array.from(new Uint8Array(opcoes.allowCredentials?.[0].id as ArrayBuffer))).toEqual([1]);
    expect(opcoes.rpId).toBe('app.test');
  });

  it('serializa a credencial criada e a asserção para o servidor', () => {
    const buf = (...n: number[]) => new Uint8Array(n).buffer;
    const criada = credencialCriacaoParaJson({
      id: 'cred',
      rawId: buf(1, 2),
      type: 'public-key',
      authenticatorAttachment: 'platform',
      getClientExtensionResults: () => ({}),
      response: {
        clientDataJSON: buf(3),
        attestationObject: buf(4),
        getTransports: () => ['internal'],
      },
    } as unknown as PublicKeyCredential);
    expect(criada).toEqual({
      id: 'cred',
      rawId: bufferParaBase64url(buf(1, 2)),
      type: 'public-key',
      authenticatorAttachment: 'platform',
      clientExtensionResults: {},
      response: {
        clientDataJSON: bufferParaBase64url(buf(3)),
        attestationObject: bufferParaBase64url(buf(4)),
        transports: ['internal'],
      },
    });

    const assinada = credencialAutenticacaoParaJson({
      id: 'cred',
      rawId: buf(1, 2),
      type: 'public-key',
      authenticatorAttachment: null,
      getClientExtensionResults: () => ({}),
      response: {
        clientDataJSON: buf(3),
        authenticatorData: buf(5),
        signature: buf(6),
        userHandle: null,
      },
    } as unknown as PublicKeyCredential);
    expect(assinada.response).toEqual({
      clientDataJSON: bufferParaBase64url(buf(3)),
      authenticatorData: bufferParaBase64url(buf(5)),
      signature: bufferParaBase64url(buf(6)),
      userHandle: undefined,
    });
    expect(assinada.authenticatorAttachment).toBeUndefined();
  });
});
