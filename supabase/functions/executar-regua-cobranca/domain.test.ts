import { assertEquals } from 'jsr:@std/assert@1';
import {
  dataAlvoUtc,
  diasDoPlano,
  normalizarCanais,
  normalizarDiasGatilho,
  planejarDisparos,
} from './domain.ts';

Deno.test('normaliza dias, remove duplicados e rejeita valores inválidos', () => {
  assertEquals(normalizarDiasGatilho([3, -3, 0, 3, 1.5, '7', 999]), [-3, 0, 3]);
  assertEquals(normalizarDiasGatilho(null), []);
});

Deno.test('normaliza e limita canais ao contrato conhecido', () => {
  assertEquals(normalizarCanais([' Email ', 'WHATSAPP', 'email', 'fax', null]), [
    'email',
    'whatsapp',
  ]);
});

Deno.test('calcula datas antes, no dia e depois do vencimento em UTC', () => {
  const agora = new Date('2026-08-22T23:59:00-03:00');
  assertEquals(dataAlvoUtc(agora, -3), '2026-08-26');
  assertEquals(dataAlvoUtc(agora, 0), '2026-08-23');
  assertEquals(dataAlvoUtc(agora, 5), '2026-08-18');
});

const tpl = (canal: string, ativo = true) => ({
  canal,
  ativo,
  assunto: 'Assunto',
  corpo: 'Corpo {{cliente}}',
});

Deno.test('plano legado: sem etapas, dias_gatilho x canais com template por etapa/canal', () => {
  const plano = planejarDisparos({
    nome: 'Régua',
    etapa: null,
    dias_gatilho: [3, -1],
    canais: ['email', 'whatsapp'],
    regua_cobranca_etapas: [],
  });
  assertEquals(
    plano.map((d) => [d.dia, d.canal, d.etapa, d.template]),
    [
      [-1, 'email', 'Régua', null],
      [-1, 'whatsapp', 'Régua', null],
      [3, 'email', 'Régua', null],
      [3, 'whatsapp', 'Régua', null],
    ]
  );
  assertEquals(
    planejarDisparos({ nome: 'R', etapa: null, dias_gatilho: [1], canais: ['email'] }).length,
    1
  );
});

Deno.test(
  'plano por etapas: usa dias_offset e o template/canal da etapa, ignorando dias_gatilho',
  () => {
    const plano = planejarDisparos({
      nome: 'Régua Padrão',
      etapa: null,
      dias_gatilho: [99],
      canais: ['sms'],
      regua_cobranca_etapas: [
        { dias_offset: 7, ordem: 3, ativo: true, templates_cobranca: tpl('whatsapp') },
        { dias_offset: 1, ordem: 1, ativo: true, templates_cobranca: tpl('email') },
        { dias_offset: -3, ordem: 2, ativo: true, templates_cobranca: [tpl('email')] },
      ],
    });
    assertEquals(
      plano.map((d) => [d.dia, d.canal, d.etapa]),
      [
        [1, 'email', 'Régua Padrão D+1'],
        [-3, 'email', 'Régua Padrão D-3'],
        [7, 'whatsapp', 'Régua Padrão D+7'],
      ]
    );
    assertEquals(plano[0].template, { assunto: 'Assunto', corpo: 'Corpo {{cliente}}' });
    assertEquals(diasDoPlano(plano), [-3, 1, 7]);
  }
);

Deno.test(
  'plano por etapas: etapa inativa, template inativo ou canal sem provedor não disparam',
  () => {
    const plano = planejarDisparos({
      nome: 'R',
      etapa: 'E',
      dias_gatilho: [1],
      canais: ['email'],
      regua_cobranca_etapas: [
        { dias_offset: 1, ordem: 1, ativo: false, templates_cobranca: tpl('email') },
        { dias_offset: 2, ordem: 2, ativo: true, templates_cobranca: tpl('email', false) },
        { dias_offset: 3, ordem: 3, ativo: true, templates_cobranca: tpl('fax') },
        { dias_offset: 4, ordem: 4, ativo: true, templates_cobranca: null },
        { dias_offset: 1.5, ordem: 5, ativo: true, templates_cobranca: tpl('email') },
        { dias_offset: 5, ordem: 6, ativo: true, templates_cobranca: tpl('email') },
      ],
    });
    assertEquals(
      plano.map((d) => d.dia),
      [5]
    );
  }
);

Deno.test(
  'plano por etapas: régua com todas as etapas desligadas não envia (não cai no legado)',
  () => {
    const plano = planejarDisparos({
      nome: 'R',
      etapa: null,
      dias_gatilho: [1, 2],
      canais: ['email'],
      regua_cobranca_etapas: [
        { dias_offset: 1, ordem: 1, ativo: false, templates_cobranca: tpl('email') },
      ],
    });
    assertEquals(plano, []);
  }
);

Deno.test(
  'plano por etapas: mesmo dia e canal repetido fica só com a primeira (chave de idempotência)',
  () => {
    const plano = planejarDisparos({
      nome: 'R',
      etapa: null,
      dias_gatilho: [],
      canais: [],
      regua_cobranca_etapas: [
        {
          dias_offset: 2,
          ordem: 2,
          ativo: true,
          templates_cobranca: { ...tpl('email'), corpo: 'B' },
        },
        {
          dias_offset: 2,
          ordem: 1,
          ativo: true,
          templates_cobranca: { ...tpl('email'), corpo: 'A' },
        },
        { dias_offset: 2, ordem: 3, ativo: true, templates_cobranca: tpl('whatsapp') },
      ],
    });
    assertEquals(
      plano.map((d) => [d.canal, d.template?.corpo]),
      [
        ['email', 'A'],
        ['whatsapp', 'Corpo {{cliente}}'],
      ]
    );
  }
);
