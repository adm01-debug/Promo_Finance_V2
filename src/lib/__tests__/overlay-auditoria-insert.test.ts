import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const ler = (caminho: string) => readFileSync(resolve(process.cwd(), caminho), 'utf8');

describe('edge overlay-rejeicoes-auditoria: insert', () => {
  it('envia todas as colunas obrigatórias da tabela', () => {
    const tipos = ler('src/integrations/supabase/types.ts');
    const bloco = /overlay_rejeicoes_auditoria: \{[\s\S]*?Insert: \{([\s\S]*?)\n {8}\}/.exec(
      tipos
    )?.[1];
    const obrigatorias = [...(bloco ?? '').matchAll(/^\s+(\w+): /gm)].map((m) => m[1]);
    const insert = /novos\.push\(\{([\s\S]*?)\n {8}\}\);/.exec(
      ler('supabase/functions/overlay-rejeicoes-auditoria/index.ts')
    )?.[1];

    expect(obrigatorias).toContain('codigo_rejeicao');
    for (const coluna of obrigatorias) {
      expect(insert, coluna).toMatch(new RegExp(`\\b${coluna}\\b`));
    }
  });
});
