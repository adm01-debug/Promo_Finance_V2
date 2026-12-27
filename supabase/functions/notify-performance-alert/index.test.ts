import { assertEquals } from 'https://deno.land/std@0.224.0/assert/mod.ts';

Deno.env.set('DENO_TESTING', '1');

const { createHandler } = await import('./index.ts');

function makeDeps(
  options: {
    guardResult?:
      | { ok: true; dados: { origem: 'service_role' | 'segredo_cron' } }
      | { ok: false; resposta: Response };
    readJsonResult?: unknown;
    env?: Record<string, string | undefined>;
    falharRegistro?: boolean;
    statusEnvio?: number;
    zapp?: 'enviado' | 'desligado' | 'erro';
  } = {}
) {
  const calls = {
    guard: 0,
    readJson: 0,
    fetch: 0,
    telemetry: 0,
  };
  const entregas: Array<{
    alertId: string | null;
    canais: Record<string, unknown>;
    entregueEm: string | null;
  }> = [];
  const recados: string[] = [];

  return {
    calls,
    entregas,
    recados,
    deps: {
      getEnv: (name: string) => options.env?.[name],
      guardInternal: () => {
        calls.guard++;
        return Promise.resolve(
          options.guardResult ?? { ok: true as const, dados: { origem: 'segredo_cron' as const } }
        );
      },
      readJson: () => {
        calls.readJson++;
        return Promise.resolve(options.readJsonResult ?? { severity: 'warning', source: 'pg' });
      },
      fetch: () => {
        calls.fetch++;
        return Promise.resolve(new Response(null, { status: options.statusEnvio ?? 202 }));
      },
      registrarEntrega: (entrega: {
        alertId: string | null;
        canais: Record<string, unknown>;
        entregueEm: string | null;
      }) => {
        calls.telemetry++;
        entregas.push(entrega);
        return options.falharRegistro
          ? Promise.reject(new Error('column does not exist'))
          : Promise.resolve();
      },
      nowIso: () => '2026-08-31T12:00:00.000Z',
      ...(options.zapp && {
        enviarZapp: (aviso: { titulo: string; texto: string; problema: string }) => {
          recados.push(`${aviso.titulo}\n${aviso.texto}\n${aviso.problema}`);
          return Promise.resolve(options.zapp!);
        },
      }),
    },
  };
}

function req(method = 'POST') {
  return new Request('http://localhost/notify-performance-alert', {
    method,
    headers: {
      'Content-Type': 'application/json',
      'x-cron-secret': 'cron-secret',
    },
    body: method === 'POST' ? '{}' : undefined,
  });
}

Deno.test('notify-performance-alert: OPTIONS responde 200 sem guard nem I/O', async () => {
  const { deps, calls } = makeDeps();
  const res = await createHandler(deps)(new Request('http://localhost/x', { method: 'OPTIONS' }));
  assertEquals(res.status, 200);
  assertEquals(calls.guard, 0);
  assertEquals(calls.readJson, 0);
  assertEquals(calls.fetch, 0);
  assertEquals(calls.telemetry, 0);
});

Deno.test('notify-performance-alert: 405 em método inválido', async () => {
  const { deps, calls } = makeDeps();
  const res = await createHandler(deps)(req('GET'));
  assertEquals(res.status, 405);
  assertEquals(calls.guard, 0);
  assertEquals(calls.readJson, 0);
  assertEquals(calls.fetch, 0);
  assertEquals(calls.telemetry, 0);
});

Deno.test(
  'notify-performance-alert: preserva falha de misconfig do guard e não toca body/fetch/DB',
  async () => {
    const { deps, calls } = makeDeps({
      guardResult: {
        ok: false,
        resposta: new Response(JSON.stringify({ error: 'secret_not_configured' }), {
          status: 503,
          headers: { 'Content-Type': 'application/json' },
        }),
      },
    });
    const res = await createHandler(deps)(req());
    assertEquals(res.status, 503);
    assertEquals(await res.json(), { error: 'secret_not_configured' });
    assertEquals(calls.guard, 1);
    assertEquals(calls.readJson, 0);
    assertEquals(calls.fetch, 0);
    assertEquals(calls.telemetry, 0);
  }
);

Deno.test('notify-performance-alert: 401 do guard bloqueia efeitos antes do body', async () => {
  const { deps, calls } = makeDeps({
    guardResult: {
      ok: false,
      resposta: new Response(JSON.stringify({ error: 'unauthorized' }), {
        status: 401,
        headers: { 'Content-Type': 'application/json' },
      }),
    },
  });
  const res = await createHandler(deps)(req());
  assertEquals(res.status, 401);
  assertEquals(await res.json(), { error: 'unauthorized' });
  assertEquals(calls.guard, 1);
  assertEquals(calls.readJson, 0);
  assertEquals(calls.fetch, 0);
  assertEquals(calls.telemetry, 0);
});

Deno.test(
  'notify-performance-alert: warning interno notifica canais configurados e grava telemetria',
  async () => {
    const { deps, calls } = makeDeps({
      env: {
        SLACK_WEBHOOK_URL: 'https://hooks.slack.test',
        RESEND_API_KEY: 'resend-key',
        ALERTS_EMAIL_TO: 'ops@empresa.com',
        ALERTS_EMAIL_FROM: 'alertas@empresa.com',
      },
      readJsonResult: {
        alert: {
          id: 'alert-1',
          severity: 'warning',
          source: 'pg_stat_statements',
          reason: 'ratio alto',
        },
      },
    });
    const res = await createHandler(deps)(req());
    const payload = await res.json();
    assertEquals(res.status, 200);
    assertEquals(payload.ok, true);
    assertEquals(calls.guard, 1);
    assertEquals(calls.readJson, 1);
    assertEquals(calls.fetch, 2);
    assertEquals(calls.telemetry, 1);
  }
);

Deno.test(
  'notify-performance-alert: trilha de entrega marca o alerta com os canais e a hora',
  async () => {
    const { deps, calls, entregas } = makeDeps({
      env: {
        RESEND_API_KEY: 'resend-key',
        ALERTS_EMAIL_TO: 'ops@empresa.com',
      },
      readJsonResult: {
        alert: { id: 'alert-7', severity: 'critical', source: 'cron', reason: 'job falhou' },
      },
    });
    const res = await createHandler(deps)(req());
    assertEquals(res.status, 200);
    assertEquals(calls.telemetry, 1);
    assertEquals(entregas.length, 1);
    assertEquals(entregas[0].alertId, 'alert-7');
    // 202 do fetch simulado => ok: true => entrega confirmada
    assertEquals(entregas[0].entregueEm, '2026-08-31T12:00:00.000Z');
    assertEquals((entregas[0].canais as { email?: { ok?: boolean } }).email?.ok, true);
  }
);

Deno.test(
  'notify-performance-alert: sem canal configurado registra entrega nula, sem I/O',
  async () => {
    const { deps, calls, entregas } = makeDeps({
      env: {},
      readJsonResult: {
        alert: { id: 'alert-8', severity: 'critical', source: 'cron', reason: 'job falhou' },
      },
    });
    const res = await createHandler(deps)(req());
    assertEquals(res.status, 200);
    assertEquals(calls.fetch, 0);
    assertEquals(entregas.length, 1);
    // ninguem foi avisado, e isso fica registrado em vez de desaparecer
    assertEquals(entregas[0].entregueEm, null);
    assertEquals(entregas[0].canais, {});
  }
);

Deno.test('notify-performance-alert: falha ao gravar a trilha não derruba a resposta', async () => {
  const { deps, calls } = makeDeps({
    falharRegistro: true,
    env: { RESEND_API_KEY: 'resend-key', ALERTS_EMAIL_TO: 'ops@empresa.com' },
    readJsonResult: {
      alert: { id: 'alert-9', severity: 'warning', source: 'pg', reason: 'ratio alto' },
    },
  });
  const res = await createHandler(deps)(req());
  const payload = await res.json();
  assertEquals(res.status, 200);
  assertEquals(payload.ok, true);
  assertEquals(calls.telemetry, 1);
});

Deno.test(
  'notify-performance-alert: mesmo alerta já avisado na janela não gera novo aviso',
  async () => {
    const { deps, calls } = makeDeps({
      env: {
        RESEND_API_KEY: 'resend-key',
        ALERTS_EMAIL_TO: 'ops@empresa.com',
      },
      readJsonResult: {
        alert: {
          id: 'alert-2',
          severity: 'critical',
          source: 'pg_stat_statements',
          alert_key: '123',
        },
      },
    });
    const consultas: unknown[] = [];
    const res = await createHandler({
      ...deps,
      jaAvisadoRecentemente: (alerta) => {
        consultas.push(alerta);
        return Promise.resolve(true);
      },
    })(req());
    const payload = await res.json();
    assertEquals(res.status, 200);
    assertEquals(payload, { ok: true, skipped: 'ja_avisado_24h' });
    assertEquals(consultas, [
      { alertId: 'alert-2', source: 'pg_stat_statements', alertKey: '123', severity: 'critical' },
    ]);
    assertEquals(calls.fetch, 0);
    assertEquals(calls.telemetry, 0);
  }
);

Deno.test(
  'notify-performance-alert: alerta ainda não avisado na janela segue avisando',
  async () => {
    const { deps, calls } = makeDeps({
      env: {
        RESEND_API_KEY: 'resend-key',
        ALERTS_EMAIL_TO: 'ops@empresa.com',
      },
      readJsonResult: {
        alert: { id: 'alert-3', severity: 'warning', source: 'pg_stat_statements', alert_key: '9' },
      },
    });
    const res = await createHandler({
      ...deps,
      jaAvisadoRecentemente: () => Promise.resolve(false),
    })(req());
    assertEquals(res.status, 200);
    assertEquals(calls.fetch, 1);
    assertEquals(calls.telemetry, 1);
  }
);

const alertaLento = {
  alert: {
    id: 'alert-9',
    severity: 'critical',
    source: 'pg_stat_statements',
    reason: 'mean_exec 4000ms',
    query_snippet: "select * from clientes where cpf = '52998224725'",
  },
};
const envEmail = { RESEND_API_KEY: 'chave-recusada', ALERTS_EMAIL_TO: 'ops@empresa.com' };

Deno.test(
  'notify-performance-alert: e-mail recusado, o aviso sai pelo Zapp sem a consulta',
  async () => {
    const { deps, entregas, recados } = makeDeps({
      env: envEmail,
      readJsonResult: alertaLento,
      statusEnvio: 401,
      zapp: 'enviado',
    });
    const payload = await (await createHandler(deps)(req())).json();
    assertEquals(payload.entregue, true);
    assertEquals(recados.length, 1);
    assertEquals(recados[0].includes('mean_exec 4000ms'), true);
    assertEquals(/select|cpf|52998224725/.test(recados[0]), false);
    assertEquals(entregas[0].entregueEm, '2026-08-31T12:00:00.000Z');
  }
);

Deno.test(
  'notify-performance-alert: e-mail e Zapp fora, fica registrado que ninguém foi avisado',
  async () => {
    const { deps, entregas } = makeDeps({
      env: envEmail,
      readJsonResult: alertaLento,
      statusEnvio: 401,
      zapp: 'desligado',
    });
    const payload = await (await createHandler(deps)(req())).json();
    assertEquals(payload.entregue, false);
    assertEquals(entregas[0].entregueEm, null);
    assertEquals(entregas[0].canais.zapp, { ok: false, resultado: 'desligado' });
  }
);

Deno.test('notify-performance-alert: e-mail saiu, o Zapp não é usado', async () => {
  const { deps, recados } = makeDeps({
    env: envEmail,
    readJsonResult: alertaLento,
    zapp: 'enviado',
  });
  await createHandler(deps)(req());
  assertEquals(recados.length, 0);
});
