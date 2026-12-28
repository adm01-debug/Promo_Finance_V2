/**
 * Porta `indicadores-360` do Finance — contrato do Promo 360.
 *
 * GET somente-leitura. A chave do consumidor vai em `X-Indicadores-Chave`
 * (a função roda atrás do gateway do Supabase, que já usa `Authorization`
 * e `apikey` para os cabeçalhos públicos). Chave errada ou ausente: 401.
 *
 * Nenhum dado pessoal e nenhum cálculo de outro sistema: devolve o que o
 * Finance já apurou, mais o bloco `cadastros.empresas`.
 */
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.45.4';

const CABECALHO_DA_CHAVE = 'X-Indicadores-Chave';
const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': `authorization, apikey, content-type, ${CABECALHO_DA_CHAVE.toLowerCase()}`,
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
};

function json(body: unknown, status: number): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS, 'Content-Type': 'application/json; charset=utf-8' },
  });
}

/** SHA-256 em hexadecimal, mesmo formato gravado em `indicadores_chaves_leitura`. */
export async function hashChave(chave: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(chave));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export interface Dependencias {
  clientDeServico: () => {
    rpc: (
      fn: string,
      params: Record<string, unknown>
    ) => Promise<{
      data: unknown;
      error: { message?: string; code?: string } | null;
    }>;
  };
}

export function createHandler(deps: Dependencias): (req: Request) => Promise<Response> {
  return async (req: Request): Promise<Response> => {
    if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
    if (req.method !== 'GET') {
      return json({ error: 'method_not_allowed', message: 'Use GET nesta porta.' }, 405);
    }

    const chave = (req.headers.get(CABECALHO_DA_CHAVE) ?? '').trim();
    if (!chave) {
      return json(
        { error: 'credencial_ausente', message: 'Cabeçalho X-Indicadores-Chave obrigatório.' },
        401
      );
    }

    const { data, error } = await deps.clientDeServico().rpc('indicadores_360_finance', {
      p_chave_hash: await hashChave(chave),
    });

    if (error) {
      if (error.message?.includes('chave_invalida') || error.code === 'P0001') {
        return json(
          { error: 'credencial_recusada', message: 'Chave de leitura inválida ou revogada.' },
          401
        );
      }
      return json(
        { error: 'erro_interno', message: 'Não foi possível calcular os indicadores.' },
        500
      );
    }

    return new Response(JSON.stringify(data), {
      status: 200,
      headers: {
        ...CORS,
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'no-store',
      },
    });
  };
}

export const handler = createHandler({
  clientDeServico: () =>
    createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    ) as unknown as ReturnType<Dependencias['clientDeServico']>,
});

if (import.meta.main) Deno.serve(handler);
