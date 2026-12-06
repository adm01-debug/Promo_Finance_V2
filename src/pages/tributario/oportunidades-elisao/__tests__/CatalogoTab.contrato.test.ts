/**
 * O selo "Avaliada automaticamente" do catálogo vale o que vale a lista
 * CODIGOS_AVALIADOS_PELO_MOTOR. Detector novo (ou removido) sem atualizar a
 * lista faria a tela mentir para o dono: este teste lê os próprios arquivos de
 * detector e falha na divergência.
 */
import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { CODIGOS_AVALIADOS_PELO_MOTOR } from '@/hooks/useCatalogoEstrategiasElisao';

const DIR = join(process.cwd(), 'src', 'lib', 'tributario', 'elisao');

function codigosDosDetectores(): string[] {
  const codigos = new Set<string>();
  for (const arquivo of readdirSync(DIR).filter((f) => /^detectar-.*\.ts$/.test(f))) {
    const fonte = readFileSync(join(DIR, arquivo), 'utf8');
    for (const m of fonte.matchAll(/estrategia:\s*'([A-Z0-9_]+)'/g)) codigos.add(m[1]);
  }
  return [...codigos].sort();
}

describe('contrato catálogo ↔ detectores do motor de elisão', () => {
  it('o parser enxerga os detectores', () => {
    expect(codigosDosDetectores().length).toBeGreaterThanOrEqual(13);
  });

  it('CODIGOS_AVALIADOS_PELO_MOTOR espelha os detectores em disco', () => {
    expect([...CODIGOS_AVALIADOS_PELO_MOTOR].sort()).toEqual(codigosDosDetectores());
  });
});
