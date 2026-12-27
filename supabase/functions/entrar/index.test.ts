Deno.env.set('RATE_LIMIT_DESLIGADO', '1');
import { assertEquals } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import { fakeEnv, fakeSupabase } from '../_shared/testing/contract-harness.ts';
import { createHandler } from './index.ts';

const ENV = { SUPABASE_URL: 'https://x.supabase.co', SUPABASE_ANON_KEY: 'anon' };

/** Chama a função real com o serviço de login e a contagem simulados. */
async function entrar(opcoes: {
  login?: () => Response;
  espera?: Record<string, number>;
  cabecalhos?: Record<string, string>;
  contagemFalha?: boolean;
}) {
  const etapas: string[] = [];
  const banco = fakeSupabase({
    rpc: {
      tentativa_de_entrada: (args: Record<string, unknown>) => {
        etapas.push(`${args.p_etapa}:${args.p_email}:${args.p_ip}`);
        return opcoes.contagemFalha
          ? { data: null, error: { message: 'fora' } }
          : { data: opcoes.espera?.[String(args.p_etapa)] ?? 0, error: null };
      },
    },
  });
  let conferiu = false;
  const original = globalThis.fetch;
  globalThis.fetch = () => {
    conferiu = true;
    return opcoes.login ? Promise.resolve(opcoes.login()) : Promise.reject(new Error('fora'));
  };
  try {
    const res = await createHandler({ supabase: () => banco.client, env: fakeEnv(ENV).get })(
      new Request('https://x/functions/v1/entrar', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'cf-connecting-ip': '200.1.1.1',
          ...opcoes.cabecalhos,
        },
        body: JSON.stringify({ email: ' Pessoa@Teste.invalid ', password: 'x' }),
      })
    );
    return { status: res.status, corpo: await res.json(), etapas, conferiu };
  } finally {
    globalThis.fetch = original;
  }
}
const json = (status: number, corpo: unknown) => () =>
  new Response(JSON.stringify(corpo), { status });
const ERRADA = json(400, { error_code: 'invalid_credentials' });

Deno.test('entrar: senha certa devolve só a sessão e zera a contagem', async () => {
  const r = await entrar({
    login: json(200, { access_token: 'a', refresh_token: 'r', user: { id: 1 } }),
  });
  assertEquals([r.status, r.corpo], [200, { access_token: 'a', refresh_token: 'r' }]);
  assertEquals(r.etapas, [
    'inicio:pessoa@teste.invalid:200.1.1.1',
    'certa:pessoa@teste.invalid:200.1.1.1',
  ]);
});

Deno.test('entrar: senha errada é contada e, na terceira, informa a espera', async () => {
  const primeira = await entrar({ login: ERRADA });
  assertEquals([primeira.status, primeira.corpo.message], [401, 'Email ou senha incorretos']);
  const terceira = await entrar({ login: ERRADA, espera: { errada: 60 } });
  assertEquals([terceira.status, terceira.corpo.espera_segundos], [429, 60]);
});

Deno.test('entrar: em espera, nem confere a senha', async () => {
  const r = await entrar({ login: ERRADA, espera: { inicio: 61 } });
  assertEquals([r.status, r.conferiu, r.etapas.length], [429, false, 1]);
  assertEquals(
    r.corpo.message,
    'Muitas tentativas com senha incorreta. Tente de novo em 2 minutos.'
  );
});

Deno.test(
  'entrar: serviço de login fora ou outra recusa não contam como senha errada',
  async () => {
    for (const login of [
      undefined,
      json(500, {}),
      json(400, { error_code: 'email_not_confirmed' }),
    ]) {
      const r = await entrar({ login });
      assertEquals(r.etapas.at(-1), 'desfaz:pessoa@teste.invalid:200.1.1.1');
    }
  }
);

Deno.test('entrar: usa o endereço da plataforma, e sem nenhum ninguém espera', async () => {
  const outros = { 'x-real-ip': '9.9.9.9', 'x-forwarded-for': '8.8.8.8, 7.7.7.7' };
  const ip = async (cabecalhos: Record<string, string>) =>
    (await entrar({ login: ERRADA, cabecalhos })).etapas.map((e) => e.split(':')[2])[0];
  assertEquals(await ip(outros), '200.1.1.1');
  assertEquals(await ip({ ...outros, 'cf-connecting-ip': '' }), '9.9.9.9');
  assertEquals(await ip({ ...outros, 'cf-connecting-ip': '', 'x-real-ip': '' }), '8.8.8.8');
  const sem = await entrar({ login: ERRADA, cabecalhos: { 'cf-connecting-ip': '' } });
  assertEquals([sem.status, sem.etapas], [401, []]);
});

Deno.test('entrar: contagem fora do ar não impede o login', async () => {
  const r = await entrar({
    login: json(200, { access_token: 'a', refresh_token: 'r' }),
    contagemFalha: true,
  });
  assertEquals(r.status, 200);
});
