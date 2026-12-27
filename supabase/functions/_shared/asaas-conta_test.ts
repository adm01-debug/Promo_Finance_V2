import { assertEquals } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import { chaveAsaasDaEmpresa, segredoAsaasDaEmpresa } from './asaas-conta.ts';

const A = '610db558-22b8-45e9-821f-f203cca01c3a';
const B = '00000000-0000-4000-8000-00000000000b';
const env = (v: Record<string, string>) => (nome: string) => v[nome];

Deno.test('asaas-conta: cada empresa usa a própria chave', () => {
  const e = env({ [segredoAsaasDaEmpresa(A)]: 'chave-a', [segredoAsaasDaEmpresa(B)]: ' chave-b ' });
  assertEquals(segredoAsaasDaEmpresa(A), 'ASAAS_API_KEY_610DB558_22B8_45E9_821F_F203CCA01C3A');
  assertEquals(
    [chaveAsaasDaEmpresa(A, e), chaveAsaasDaEmpresa(B.toUpperCase(), e)],
    ['chave-a', 'chave-b']
  );
});

Deno.test('asaas-conta: a chave geral só serve à empresa declarada', () => {
  const geral = { ASAAS_API_KEY: 'geral' };
  assertEquals(chaveAsaasDaEmpresa(A, env(geral)), null);
  assertEquals(chaveAsaasDaEmpresa(A, env({ ...geral, ASAAS_EMPRESA_ID: A })), 'geral');
  assertEquals(chaveAsaasDaEmpresa(B, env({ ...geral, ASAAS_EMPRESA_ID: A })), null);
});

Deno.test('asaas-conta: a chave própria vale mais que a geral, e sem empresa não há chave', () => {
  const e = env({
    ASAAS_API_KEY: 'geral',
    ASAAS_EMPRESA_ID: A,
    [segredoAsaasDaEmpresa(A)]: 'propria',
  });
  assertEquals(chaveAsaasDaEmpresa(A, e), 'propria');
  assertEquals([chaveAsaasDaEmpresa(null, e), chaveAsaasDaEmpresa(' ', e)], [null, null]);
});
