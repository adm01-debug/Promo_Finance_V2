// Testes do comando de poda de branches (node --test).
// Roda com: npm run check:branch-podaveis
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DIAS_MINIMOS,
  executar,
  lerEquivalentes,
  lerPrsAbertas,
  motivoNomeInseguro,
  selecionarPodaveis,
} from './branch-podaveis.mjs';

const DIA = 86_400_000;
const AGORA = 1_800_000_000_000; // epoch fixo: teste deterministico
const ANTIGA = Math.floor((AGORA - 30 * DIA) / 1000);
const ONTEM = Math.floor((AGORA - DIA) / 1000);

const base = { prsAbertas: [], protegidas: ['main', 'release'], agoraMs: AGORA };

test('branch patch-equivalente e antiga vira elegivel', () => {
  const { elegiveis } = selecionarPodaveis({
    ...base,
    equivalentes: [{ branch: 'claude/antiga', commitEpoch: ANTIGA }],
  });
  assert.deepEqual(elegiveis, ['claude/antiga']);
});

test('branch com commit recente fica fora', () => {
  const { elegiveis, fora } = selecionarPodaveis({
    ...base,
    equivalentes: [{ branch: 'claude/ontem', commitEpoch: ONTEM }],
  });
  assert.deepEqual(elegiveis, []);
  assert.deepEqual(fora.recentes, ['claude/ontem']);
});

test('branch com PR aberta fica fora', () => {
  const { elegiveis, fora } = selecionarPodaveis({
    ...base,
    prsAbertas: ['claude/com-pr'],
    equivalentes: [{ branch: 'claude/com-pr', commitEpoch: ANTIGA }],
  });
  assert.deepEqual(elegiveis, []);
  assert.deepEqual(fora.comPr, ['claude/com-pr']);
});

test('main, contexto e branches protegidas nunca entram no comando', () => {
  const { elegiveis, fora } = selecionarPodaveis({
    ...base,
    equivalentes: [
      { branch: 'main', commitEpoch: ANTIGA },
      { branch: 'contexto', commitEpoch: ANTIGA },
      { branch: 'release', commitEpoch: ANTIGA },
    ],
  });
  assert.deepEqual(elegiveis, []);
  assert.deepEqual(fora.principal, ['main', 'contexto']);
  assert.deepEqual(fora.protegidas, ['release']);
});

test('epoch ausente nao prova antiguidade e deixa a branch de fora', () => {
  const { elegiveis, fora } = selecionarPodaveis({
    ...base,
    equivalentes: [{ branch: 'claude/sem-epoch', commitEpoch: Number.NaN }],
  });
  assert.deepEqual(elegiveis, []);
  assert.deepEqual(fora.recentes, ['claude/sem-epoch']);
});

test('nome que o shell interpretaria e recusado, nao escapado', () => {
  for (const nome of ['-a', 'claude/$(whoami)', 'claude/x;rm -rf /', 'claude/../x']) {
    assert.notEqual(motivoNomeInseguro(nome), null, nome);
  }
  assert.equal(motivoNomeInseguro('claude/fix-branch-261213-0900'), null);
});

test('lista de PRs cheia no limite falha fechada', () => {
  const json = JSON.stringify([{ headRefName: 'a' }, { headRefName: 'b' }]);
  assert.throws(() => lerPrsAbertas(json, 2), /veio cheia/);
});

test('lerEquivalentes marca linha malformada como NaN', () => {
  const lidos = lerEquivalentes('claude/a\t1800000000\nclaude/b-sem-tab');
  assert.equal(lidos[0].commitEpoch, 1_800_000_000);
  assert.ok(Number.isNaN(lidos[1].commitEpoch));
});

test('executar sem --prs nao gera comando e avisa', () => {
  const { saida, aviso } = executar(['--equivalentes', 'eq.tsv', '--protegidas', 'p.txt']);
  assert.match(aviso, /falta --prs/);
  assert.match(saida, /Comando n.o gerado/);
});

test('executar monta o comando git push origin --delete', () => {
  const arquivos = {
    'eq.tsv': `claude/antiga\t${ANTIGA}`,
    'prs.json': '[]',
    'p.txt': 'main',
  };
  const { saida, aviso } = executar(
    ['--equivalentes', 'eq.tsv', '--prs', 'prs.json', '--protegidas', 'p.txt'],
    (p) => arquivos[p],
    AGORA
  );
  assert.equal(aviso, undefined);
  assert.match(saida, /git push origin --delete claude\/antiga/);
  assert.equal(DIAS_MINIMOS, 7);
});
