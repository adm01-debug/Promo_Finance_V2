import { test } from 'node:test';
import assert from 'node:assert/strict';
import { analisar, orfas, EXCECOES, IGNORAR } from './check-chave-invalidada.mjs';

const ARQUIVO_A = 'src/a.tsx';
const ARQUIVO_B = 'src/b.tsx';

function fontes(mapa) {
  return (p) => {
    if (!(p in mapa)) throw new Error(`fonte ausente: ${p}`);
    return mapa[p];
  };
}

test('169: mutation que invalida chave lida por useQuery não é órfã', () => {
  const r = analisar(
    [ARQUIVO_A, ARQUIVO_B],
    fontes({
      [ARQUIVO_A]: `useQuery({ queryKey: ['clientes', id], queryFn: f });`,
      [ARQUIVO_B]: `qc.invalidateQueries({ queryKey: ['clientes'] });`,
    })
  );
  assert.deepEqual(orfas(r), []);
});

test('169: invalidação sem nenhum leitor é acusada (o caso real que motivou a etapa)', () => {
  const r = analisar(
    [ARQUIVO_A],
    fontes({
      [ARQUIVO_A]: `qc.invalidateQueries({ queryKey: ['extratos-bancarios'] });`,
    })
  );
  const achados = orfas(r);
  assert.equal(achados.length, 1);
  assert.equal(achados[0].raiz, 'extratos-bancarios');
  assert.deepEqual(achados[0].arquivos, [ARQUIVO_A]);
});

test('169: chave em variável e por atalho { queryKey } conta como leitura', () => {
  const r = analisar(
    [ARQUIVO_A, ARQUIVO_B],
    fontes({
      [ARQUIVO_A]: `const chave = ['analises-credito', filtro];
useQuery({ queryKey: chave, queryFn: f });
useQuery({ queryKey, queryFn: f });`,
      [ARQUIVO_B]: `qc.invalidateQueries({ queryKey: ['analises-credito'] });`,
    })
  );
  assert.deepEqual(orfas(r), []);
});

test('169: generic <T> no useQuery não esconde a chave', () => {
  const r = analisar(
    [ARQUIVO_A, ARQUIVO_B],
    fontes({
      [ARQUIVO_A]: `useQuery<IntegrityAlertRow[]>({ queryKey: ['integrity-alerts', limit], queryFn: f });`,
      [ARQUIVO_B]: `qc.invalidateQueries({ queryKey: ['integrity-alerts'] });`,
    })
  );
  assert.deepEqual(orfas(r), []);
});

test('169: constante de chave e spread contam como leitura', () => {
  const r = analisar(
    [ARQUIVO_A],
    fontes({
      [ARQUIVO_A]: `const ALERTAS_KEY = ['alertas'];
useQuery({ queryKey: [...ALERTAS_KEY, empresaId], queryFn: f });
qc.invalidateQueries({ queryKey: ALERTAS_KEY });`,
    })
  );
  assert.deepEqual(orfas(r), []);
});

test('169: exceção documentada não vira erro, exceção nova vira', () => {
  for (const [chave, motivo] of Object.entries(EXCECOES)) {
    assert.ok(chave && motivo, 'exceção precisa de chave e motivo');
  }
  const r = analisar(
    [ARQUIVO_A],
    fontes({ [ARQUIVO_A]: `qc.invalidateQueries({ queryKey: ['promo-finance'] });` })
  );
  assert.deepEqual(orfas(r), []);
  const semExcecao = analisar(
    [ARQUIVO_A],
    fontes({ [ARQUIVO_A]: `qc.invalidateQueries({ queryKey: ['chave-nova'] });` })
  );
  assert.equal(orfas(semExcecao, {}).length, 1);
});

test('169: cópia selada em src/vendor/ fica fora da varredura', () => {
  const ignora = (caminho) => IGNORAR.some((r) => r.test(caminho));
  assert.equal(ignora('src/vendor/promo-tarefas/hooks/tasks/useAvisosTarefa.ts'), true);
  assert.equal(ignora('src\\vendor\\promo-tarefas\\hooks\\tasks\\useAvisosTarefa.ts'), true);
  assert.equal(ignora('src/hooks/useVendorDeFornecedor.ts'), false);
  assert.equal(ignora('src/pages/Tarefas.tsx'), false);
});
