// Gera src/lib/arquitetura/orfaos-conhecidos.json a partir do grafo real de imports.
//   bun run scripts/gerar-orfaos-conhecidos.ts           regenera a allowlist
//   bun run scripts/gerar-orfaos-conhecidos.ts --check   só compara (exit 1 se desatualizada)
// Executar da raiz do repositório.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { listarOrfaos } from '../src/lib/arquitetura/orfaos-src';

const args = process.argv.slice(2);
const desconhecidos = args.filter((a) => a !== '--check');
if (desconhecidos.length > 0) {
  console.error(`❌ Argumento desconhecido: ${desconhecidos.join(' ')} (uso: [--check])`);
  process.exit(2);
}

const raiz = process.cwd();
// Fora da raiz o detector não acha arquivo nenhum e gravaria uma lista vazia
// por cima da allowlist, desarmando o gate em silêncio.
if (!existsSync(resolve(raiz, 'src/lib/arquitetura/orfaos-src.ts'))) {
  console.error(
    '❌ Rode da raiz do repositório (src/lib/arquitetura/orfaos-src.ts não encontrado).'
  );
  process.exit(2);
}

const destino = resolve(raiz, 'src/lib/arquitetura/orfaos-conhecidos.json');
const resultado = listarOrfaos(raiz);
const conteudo =
  JSON.stringify(
    {
      geradoPor: 'bun run scripts/gerar-orfaos-conhecidos.ts',
      referencia: 'docs/auditoria/ORFAOS_CLASSIFICADOS_2026-12-17.md',
      totalProducao: resultado.totalProducao,
      totalAlcancaveis: resultado.totalAlcancaveis,
      orfaos: resultado.orfaos,
    },
    null,
    2
  ) + '\n';

if (args.includes('--check')) {
  const atual = existsSync(destino) ? readFileSync(destino, 'utf8') : '';
  if (atual !== conteudo) {
    console.error(
      '❌ orfaos-conhecidos.json desatualizado — rode `bun run scripts/gerar-orfaos-conhecidos.ts`.'
    );
    process.exit(1);
  }
  console.log(`✔ orfaos-conhecidos.json em dia (${resultado.orfaos.length} órfãos).`);
} else {
  writeFileSync(destino, conteudo);
  console.log(
    `✔ orfaos-conhecidos.json gerado: ${resultado.orfaos.length} órfãos, ${resultado.totalAlcancaveis}/${resultado.totalProducao} arquivos alcançáveis.`
  );
}
