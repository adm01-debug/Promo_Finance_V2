// Testes do gate de colisao de timestamp de migration.
// node --test scripts/ci/check-colisao-migration.unit.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  avaliar,
  buscarOutrasPRs,
  maiorTimestamp,
  migrationsDe,
  timestampDe,
} from './check-colisao-migration.mjs';

test('timestampDe le o carimbo do nome e recusa nome fora do padrao', () => {
  assert.equal(
    timestampDe('supabase/migrations/20261224000700_fin13_auditoria.sql'),
    '20261224000700'
  );
  assert.equal(timestampDe('supabase/migrations/sem_carimbo.sql'), null);
  assert.equal(timestampDe('supabase/migrations/2026122400_curto.sql'), null);
});

test('migrationsDe ignora arquivo fora de supabase/migrations', () => {
  const m = migrationsDe([
    'supabase/migrations/20261224000800_a.sql',
    'src/components/X.tsx',
    'supabase/functions/x/index.ts',
    'docs/20261224000800_nao_e_migration.sql',
  ]);
  assert.deepEqual(m, [
    { arquivo: 'supabase/migrations/20261224000800_a.sql', ts: '20261224000800' },
  ]);
});

test('maiorTimestamp devolve o maior da base e null quando nao ha migration', () => {
  assert.equal(
    maiorTimestamp([
      'supabase/migrations/20261224000100_a.sql',
      'supabase/migrations/20261224000600_b.sql',
      'supabase/migrations/20261221115000_c.sql',
    ]),
    '20261224000600'
  );
  assert.equal(maiorTimestamp([]), null);
});

test('caso 1: duplicata de timestamp dentro do proprio diff reprova', () => {
  // Cenario real: #1316 e #1309 nasceram com 20261224000700; aqui as duas no mesmo diff.
  const r = avaliar({
    doPR: [
      'supabase/migrations/20261224000700_fin13_auditoria_arquivada_em_vez_de_apagada.sql',
      'supabase/migrations/20261224000700_fin17_n8n_configs_so_admin.sql',
    ],
    maxBase: '20261224000600',
    outrasPRs: [],
  });
  assert.equal(r.codigo, 1);
  assert.equal(r.erros.length, 1);
  assert.match(r.erros[0], /Timestamp 20261224000700 repetido dentro desta PR/);
  assert.match(r.erros[0], /fin13_auditoria_arquivada_em_vez_de_apagada\.sql/);
  assert.match(r.erros[0], /fin17_n8n_configs_so_admin\.sql/);
});

test('caso 2: timestamp menor que o maior da base reprova (sem duplicata)', () => {
  // Cenario real: #1293 traz 20261224000300 com a main em 20261224000600.
  const r = avaliar({
    doPR: ['supabase/migrations/20261224000300_fin_x.sql'],
    maxBase: '20261224000600',
    outrasPRs: [],
  });
  assert.equal(r.codigo, 1);
  assert.equal(r.erros.length, 1);
  assert.match(r.erros[0], /menor que o maior timestamp ja na base \(20261224000600\)/);
});

test('caso 2b: timestamp IGUAL ao maior da base tambem reprova', () => {
  const r = avaliar({
    doPR: ['supabase/migrations/20261224000600_repetida.sql'],
    maxBase: '20261224000600',
    outrasPRs: [],
  });
  assert.equal(r.codigo, 1);
  assert.match(r.erros[0], /igual ao maior timestamp ja na base/);
});

test('caso 3: colisao com migration de OUTRA PR aberta reprova e cita o numero', () => {
  const r = avaliar({
    doPR: ['supabase/migrations/20261224000700_fin13_auditoria.sql'],
    maxBase: '20261224000600',
    outrasPRs: [
      {
        numero: 1309,
        arquivos: ['supabase/migrations/20261224000700_fin17_n8n_configs_so_admin.sql'],
      },
      { numero: 1310, arquivos: ['src/App.tsx'] },
    ],
  });
  assert.equal(r.codigo, 1);
  assert.equal(r.erros.length, 1);
  assert.match(r.erros[0], /ja esta na PR aberta #1309/);
  assert.equal(r.avisos.length, 0);
});

test('caso 4: PR sem migration nenhuma passa', () => {
  const r = avaliar({
    doPR: ['src/components/contas-pagar/Lista.tsx', 'docs/agentes/fluxo-git.md'],
    maxBase: '20261224000600',
    outrasPRs: null,
  });
  assert.equal(r.codigo, 0);
  assert.deepEqual(r.erros, []);
  assert.deepEqual(r.avisos, []);
});

test('migration valida (timestamp maior, sem colisao) passa', () => {
  const r = avaliar({
    doPR: ['supabase/migrations/20261224001200_fin_nova.sql'],
    maxBase: '20261224000600',
    outrasPRs: [{ numero: 1309, arquivos: ['supabase/migrations/20261224000700_outra.sql'] }],
  });
  assert.equal(r.codigo, 0);
  assert.deepEqual(r.erros, []);
});

test('API indisponivel vira AVISO e nao derruba o build', () => {
  const r = avaliar({
    doPR: ['supabase/migrations/20261224001200_fin_nova.sql'],
    maxBase: '20261224000600',
    outrasPRs: null,
  });
  assert.equal(r.codigo, 0);
  assert.equal(r.avisos.length, 1);
  assert.match(r.avisos[0], /Colisao entre PRs NAO foi verificada/);
});

test('API indisponivel nao esconde as checagens 1 e 2', () => {
  const r = avaliar({
    doPR: [
      'supabase/migrations/20261224000300_atrasada.sql',
      'supabase/migrations/20261224000800_a.sql',
      'supabase/migrations/20261224000800_b.sql',
    ],
    maxBase: '20261224000600',
    outrasPRs: null,
  });
  assert.equal(r.codigo, 1);
  assert.equal(r.erros.length, 2);
  assert.match(r.erros[0], /repetido dentro desta PR/); // ordem: duplicata primeiro
  assert.match(r.erros[1], /menor que o maior timestamp ja na base/);
  assert.equal(r.avisos.length, 1);
});

test('buscarOutrasPRs devolve null sem token/repo/PR (fork) e nao chama a rede', async () => {
  let chamadas = 0;
  const buscar = async () => {
    chamadas += 1;
    return { ok: true, json: async () => [] };
  };
  assert.equal(await buscarOutrasPRs({ repo: 'o/r', token: '', prAtual: '1', buscar }), null);
  assert.equal(await buscarOutrasPRs({ repo: '', token: 't', prAtual: '1', buscar }), null);
  assert.equal(await buscarOutrasPRs({ repo: 'o/r', token: 't', prAtual: '', buscar }), null);
  assert.equal(chamadas, 0);
});

test('buscarOutrasPRs exclui a propria PR e devolve os arquivos das outras', async () => {
  const buscar = async (url) => {
    if (url.includes('/pulls?state=open')) {
      return { ok: true, json: async () => [{ number: 1316 }, { number: 1309 }] };
    }
    if (url.includes('/pulls/1309/files')) {
      return {
        ok: true,
        json: async () => [{ filename: 'supabase/migrations/20261224000700_fin17.sql' }],
      };
    }
    throw new Error(`URL inesperada: ${url}`);
  };
  const r = await buscarOutrasPRs({ repo: 'o/r', token: 't', prAtual: 1316, buscar });
  assert.deepEqual(r, [
    { numero: 1309, arquivos: ['supabase/migrations/20261224000700_fin17.sql'] },
  ]);
});

test('buscarOutrasPRs devolve null quando a API responde erro (rate limit)', async () => {
  const buscar = async () => ({ ok: false, status: 403, json: async () => ({}) });
  assert.equal(await buscarOutrasPRs({ repo: 'o/r', token: 't', prAtual: 1, buscar }), null);
});
