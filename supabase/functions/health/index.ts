import { corsHeadersPara } from '../_shared/cors.ts';
import { clientDeServico, exigirUsuario } from '../_shared/auth-guard.ts';
import { withEdgeObservability } from '../_shared/edge-observability.ts';
import { pingRealtime, type StatusServico } from './realtime-probe.ts';

/**
 * Liveness probe público e mínimo; probe profundo para usuário autenticado.
 *
 * Visitante anônimo recebe `{status, timestamp, services}` com o status de
 * cada dependência (edge_runtime, database, realtime e as integrações ASAAS e
 * Bling: operational/degraded/outage), sem mensagem de erro — é o que a
 * StatusPage anônima da rota pública /status exibe. Com JWT válido o corpo é
 * praticamente o mesmo (só distingue banco 'degraded' de 'outage').
 */
Deno.serve(
  withEdgeObservability('health', async (req) => {
    const corsHeaders = corsHeadersPara(req);
    if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders });

    const json = (body: unknown, status = 200) =>
      new Response(JSON.stringify(body), {
        status,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });

    const usuario = await exigirUsuario(req);
    if (!usuario.ok) {
      // Probe público: roda os mesmos checks e devolve o status agregado mais o
      // status por dependência (nomes ASAAS/Bling inclusos), sem mensagem de erro.
      const url = Deno.env.get('SUPABASE_URL');
      const anonKey = Deno.env.get('SUPABASE_ANON_KEY');
      if (!url || !anonKey) return json({ status: 'ok', timestamp: new Date().toISOString() });
      const ping = async (u: string): Promise<string> => {
        try {
          const res = await fetch(u, { signal: AbortSignal.timeout(3000) });
          return res.ok ? 'operational' : res.status >= 500 ? 'outage' : 'degraded';
        } catch {
          return 'outage';
        }
      };
      // Probe público lê o root do PostgREST com a chave ANÔNIMA: responde 200
      // quando PostgREST + banco estão de pé e 503 quando o banco cai. Não usa
      // service_role — visitante anônimo não pode acionar credencial que ignora
      // RLS, nem uma query que atravesse dados de todas as empresas.
      const pingBanco = async (): Promise<StatusServico> => {
        try {
          const res = await fetch(`${url}/rest/v1/`, {
            headers: { apikey: anonKey },
            signal: AbortSignal.timeout(3000),
          });
          return res.ok ? 'operational' : res.status >= 500 ? 'outage' : 'degraded';
        } catch {
          return 'outage';
        }
      };
      const [banco, asaasRes, blingRes, realtime] = await Promise.all([
        pingBanco(),
        ping('https://api.asaas.com/v3/ping'),
        ping('https://api.bling.com.br/Api/v3/ping'),
        pingRealtime(url, anonKey),
      ]);
      // Banco fora = app fora ('outage'). Integração externa sem resposta 2xx
      // (ex.: ping sem credencial) só degrada — não derruba o status geral.
      const externaDegradada = asaasRes !== 'operational' || blingRes !== 'operational';
      const statusGeral =
        banco === 'outage'
          ? 'outage'
          : externaDegradada || banco !== 'operational'
            ? 'degraded'
            : 'ok';
      // Semântica de liveness: 503 só quando o app não consegue servir (banco
      // fora). APIs externas degradadas não mudam o HTTP — o corpo agregado
      // marca 'degraded' para monitores que o leem. O esqueleto de
      // services (só status agregado, sem internals) mantém a StatusPage
      // funcionando para visitantes anônimos da rota pública /status.
      return json(
        {
          status: statusGeral,
          timestamp: new Date().toISOString(),
          services: {
            edge_runtime: { status: 'operational' },
            database: { status: banco },
            realtime: { status: realtime },
            external_apis: {
              asaas: { status: asaasRes },
              bling: { status: blingRes },
            },
          },
        },
        banco === 'outage' ? 503 : 200
      );
    }

    const supabase = clientDeServico();
    const health: Record<string, unknown> = {
      timestamp: new Date().toISOString(),
      status: 'operational',
      services: {
        edge_runtime: { status: 'operational' },
        database: { status: 'unknown' },
        realtime: { status: 'unknown' },
        external_apis: {
          asaas: { status: 'unknown' },
          bling: { status: 'unknown' },
        },
      },
    };
    const services = health.services as Record<
      string,
      { status: string } | Record<string, { status: string }>
    >;
    const db = services.database as { status: string };
    const apis = services.external_apis as Record<string, { status: string }>;

    // Ping externo com prazo: uma API que segura a conexão aberta não pode
    // travar o painel de status — estoura em 'outage' após o timeout.
    const ping = async (url: string): Promise<string> => {
      try {
        const res = await fetch(url, { signal: AbortSignal.timeout(3000) });
        return res.ok ? 'operational' : 'degraded';
      } catch {
        return 'outage';
      }
    };

    const [dbRes, asaasStatus, blingStatus] = await Promise.all([
      (async () => {
        try {
          const { error } = await supabase
            .from('asaas_config')
            .select('count', { count: 'exact', head: true })
            .limit(1);
          return error ? 'degraded' : 'operational';
        } catch {
          return 'outage';
        }
      })(),
      ping('https://api.asaas.com/v3/ping'),
      ping('https://api.bling.com.br/Api/v3/ping'),
    ]);

    db.status = dbRes;
    apis.asaas.status = asaasStatus;
    apis.bling.status = blingStatus;

    // Realtime é serviço separado do banco: testa o handshake, não herda o
    // status do PostgREST.
    services.realtime = {
      status: await pingRealtime(Deno.env.get('SUPABASE_URL'), Deno.env.get('SUPABASE_ANON_KEY')),
    };
    if (db.status === 'outage') health.status = 'degraded';

    return json(health);
  })
);
