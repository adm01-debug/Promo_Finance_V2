import { assertEquals } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import { detectSchema, parseDoc, chaveAcessoValida } from '../../_shared/sefaz/parser.ts';

Deno.test('detectSchema identifica procNFe, resNFe e procEventoNFe', async () => {
  const nfe = await Deno.readTextFile(
    new URL('../../_shared/sefaz/__fixtures__/procNFe-ok.xml', import.meta.url)
  );
  const res = await Deno.readTextFile(
    new URL('../../_shared/sefaz/__fixtures__/resNFe-resumo.xml', import.meta.url)
  );
  const ev = await Deno.readTextFile(
    new URL('../../_shared/sefaz/__fixtures__/procEventoNFe-ciencia.xml', import.meta.url)
  );
  assertEquals(detectSchema(nfe), 'procNFe');
  assertEquals(detectSchema(res), 'resNFe');
  assertEquals(detectSchema(ev), 'procEventoNFe');
});

Deno.test('parseDoc extrai chave de 44 dígitos de procNFe', async () => {
  const xml = await Deno.readTextFile(
    new URL('../../_shared/sefaz/__fixtures__/procNFe-ok.xml', import.meta.url)
  );
  const parsed = parseDoc(xml);
  assertEquals(parsed?.kind, 'nfe');
  if (parsed?.kind === 'nfe') {
    assertEquals(parsed.chaveAcesso.length, 44);
    assertEquals(parsed.xmlCompleto, true);
    assertEquals(parsed.schemaTipo, 'procNFe');
  }
});

Deno.test('parseDoc devolve null para XML sem schema conhecido', () => {
  assertEquals(parseDoc('<foo><bar/></foo>'), null);
});

Deno.test('chaveAcessoValida aceita chave real publicada e recusa DV errado', () => {
  // Chave real de NF-e emitida em 2016: o DV 5 e o que a SEFAZ publicou.
  assertEquals(chaveAcessoValida('52060433009911002506550120000007800267301615'), true);
  assertEquals(chaveAcessoValida('52060433009911002506550120000007800267301614'), false);
  assertEquals(chaveAcessoValida('5206043300991100250655012000000780026730161'), false);
  assertEquals(chaveAcessoValida('5206043300991100250655012000000780026730161X'), false);
  assertEquals(chaveAcessoValida(null), false);
});

Deno.test('parseDoc recusa procNFe com chave de DV invalido', async () => {
  const xml = await Deno.readTextFile(
    new URL('../../_shared/sefaz/__fixtures__/procNFe-ok.xml', import.meta.url)
  );
  const corrompido = xml.replace(
    '35240611222333000181550010000000011000000016',
    '35240611222333000181550010000000011000000015'
  );
  assertEquals(parseDoc(corrompido), null);
});

Deno.test('parseDoc recusa resNFe com chave de DV invalido', async () => {
  const xml = await Deno.readTextFile(
    new URL('../../_shared/sefaz/__fixtures__/resNFe-resumo.xml', import.meta.url)
  );
  const corrompido = xml.replace(
    '35240611222333000181550010000000021000000021',
    '35240611222333000181550010000000021000000024'
  );
  assertEquals(parseDoc(corrompido), null);
});

Deno.test('parseDoc aceita as fixtures com o DV corrigido', async () => {
  const ok = parseDoc(
    await Deno.readTextFile(
      new URL('../../_shared/sefaz/__fixtures__/procNFe-ok.xml', import.meta.url)
    )
  );
  const res = parseDoc(
    await Deno.readTextFile(
      new URL('../../_shared/sefaz/__fixtures__/resNFe-resumo.xml', import.meta.url)
    )
  );
  assertEquals(ok?.chaveAcesso, '35240611222333000181550010000000011000000016');
  assertEquals(res?.chaveAcesso, '35240611222333000181550010000000021000000021');
});
