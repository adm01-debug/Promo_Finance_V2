import { describe, expect, it } from 'vitest';
import { aplicarVariaveis } from '../../../../supabase/functions/executar-regua-cobranca/domain.ts';
import {
  contaNaJanelaHoje,
  descreverOffset,
  EVENTO_ETAPA_SIMULADA,
  montarEventoSimulacao,
  montarLinhaDoTempo,
  proximaOrdem,
  renderizarMensagem,
  reordenarEtapa,
  somarDias,
  validarEtapasRegua,
  vencimentoAlvoHoje,
  type EtapaRascunho,
  type EtapaRegua,
  type TemplateRegua,
} from '../reguaEtapas';

const templates: TemplateRegua[] = [
  { id: 't-mail', nome: 'Lembrete', canal: 'email', ativo: true, corpo: 'Olá {{cliente}}' },
  { id: 't-zap', nome: 'Firme', canal: 'whatsapp', ativo: true, corpo: 'x' },
  { id: 't-off', nome: 'Antigo', canal: 'email', ativo: false, corpo: 'x' },
];

const rascunho = (p: Partial<EtapaRascunho> = {}): EtapaRascunho => ({
  template_id: 't-mail',
  dias_offset: 1,
  ordem: 1,
  ativo: true,
  ...p,
});

const etapa = (p: Partial<EtapaRegua> & { id: string }): EtapaRegua => ({
  regua_id: 'r1',
  template_id: 't-mail',
  dias_offset: 1,
  ordem: 1,
  ativo: true,
  ...p,
});

describe('descreverOffset', () => {
  it('descreve antes, no dia e depois', () => {
    expect(descreverOffset(-3)).toBe('3 dias antes');
    expect(descreverOffset(-1)).toBe('1 dia antes');
    expect(descreverOffset(0)).toBe('No dia do vencimento');
    expect(descreverOffset(1)).toBe('1 dia depois');
    expect(descreverOffset(7)).toBe('7 dias depois');
  });
});

describe('somarDias / vencimentoAlvoHoje', () => {
  it('soma dias atravessando mês e ano sem depender do fuso', () => {
    expect(somarDias('2026-12-30', 3)).toBe('2027-01-02');
    expect(somarDias('2026-03-01', -1)).toBe('2026-02-28');
  });

  it('o vencimento alvo é hoje menos o deslocamento (mesmo contrato do executor)', () => {
    expect(vencimentoAlvoHoje('2026-12-09', 7)).toBe('2026-12-02');
    expect(vencimentoAlvoHoje('2026-12-09', -3)).toBe('2026-12-12');
    expect(vencimentoAlvoHoje('2026-12-09', 0)).toBe('2026-12-09');
    expect(contaNaJanelaHoje('2026-12-02', '2026-12-09', 7)).toBe(true);
    expect(contaNaJanelaHoje('2026-12-03', '2026-12-09', 7)).toBe(false);
  });
});

describe('validarEtapasRegua', () => {
  it('aceita um conjunto coerente', () => {
    const r = validarEtapasRegua(
      [
        rascunho({ dias_offset: -3, ordem: 1 }),
        rascunho({ dias_offset: 0, ordem: 2 }),
        rascunho({ dias_offset: 3, ordem: 3, template_id: 't-zap' }),
      ],
      templates
    );
    expect(r.valido).toBe(true);
    expect(r.erros).toEqual([]);
    expect(r.avisos).toEqual([]);
  });

  it('exige template', () => {
    const r = validarEtapasRegua([rascunho({ template_id: null })], templates);
    expect(r.valido).toBe(false);
    expect(r.erros[0].codigo).toBe('template_obrigatorio');
  });

  it('recusa template que não é da empresa (fora da lista)', () => {
    const r = validarEtapasRegua([rascunho({ template_id: 'outro' })], templates);
    expect(r.erros[0].codigo).toBe('template_inexistente');
  });

  it('avisa (sem bloquear) quando o template está inativo', () => {
    const r = validarEtapasRegua([rascunho({ template_id: 't-off' })], templates);
    expect(r.valido).toBe(true);
    expect(r.avisos.map((a) => a.codigo)).toContain('template_inativo');
  });

  it('não avisa de template inativo em etapa desativada', () => {
    const r = validarEtapasRegua([rascunho({ template_id: 't-off', ativo: false })], templates);
    expect(r.avisos).toEqual([]);
  });

  it('recusa deslocamento vazio, fracionário ou fora da faixa', () => {
    expect(validarEtapasRegua([rascunho({ dias_offset: null })], templates).erros[0].codigo).toBe(
      'offset_invalido'
    );
    expect(validarEtapasRegua([rascunho({ dias_offset: 1.5 })], templates).erros[0].codigo).toBe(
      'offset_invalido'
    );
    expect(validarEtapasRegua([rascunho({ dias_offset: 400 })], templates).erros[0].codigo).toBe(
      'offset_fora_da_faixa'
    );
    expect(validarEtapasRegua([rascunho({ dias_offset: -366 })], templates).erros[0].codigo).toBe(
      'offset_fora_da_faixa'
    );
  });

  it('recusa o mesmo deslocamento no mesmo canal entre etapas ativas', () => {
    const r = validarEtapasRegua(
      [rascunho({ ordem: 1 }), rascunho({ ordem: 2, template_id: 't-mail' })],
      templates
    );
    expect(r.valido).toBe(false);
    expect(r.erros.map((e) => e.codigo)).toEqual(['offset_duplicado']);
    expect(r.erros[0].indice).toBe(1);
  });

  it('permite o mesmo deslocamento em canais diferentes e quando uma das etapas está inativa', () => {
    const canais = validarEtapasRegua(
      [rascunho({ ordem: 1 }), rascunho({ ordem: 2, template_id: 't-zap' })],
      templates
    );
    expect(canais.valido).toBe(true);
    const inativa = validarEtapasRegua(
      [rascunho({ ordem: 1 }), rascunho({ ordem: 2, ativo: false })],
      templates
    );
    expect(inativa.valido).toBe(true);
  });

  it('recusa ordem repetida', () => {
    const r = validarEtapasRegua(
      [rascunho({ ordem: 1, dias_offset: 1 }), rascunho({ ordem: 1, dias_offset: 2 })],
      templates
    );
    expect(r.erros.map((e) => e.codigo)).toEqual(['ordem_duplicada']);
  });

  it('avisa quando a ordem contradiz a cronologia', () => {
    const r = validarEtapasRegua(
      [rascunho({ ordem: 1, dias_offset: 7 }), rascunho({ ordem: 2, dias_offset: 1 })],
      templates
    );
    expect(r.valido).toBe(true);
    expect(r.avisos.map((a) => a.codigo)).toEqual(['ordem_fora_da_cronologia']);
    expect(r.avisos[0].indice).toBe(1);
  });

  it('os offsets 1, 3 e 7 dos registros existentes em produção são válidos', () => {
    const r = validarEtapasRegua(
      [
        rascunho({ dias_offset: 1, ordem: 1 }),
        rascunho({ dias_offset: 3, ordem: 2 }),
        rascunho({ dias_offset: 7, ordem: 3 }),
      ],
      templates
    );
    expect(r.valido).toBe(true);
    expect(r.avisos).toEqual([]);
  });
});

describe('proximaOrdem / reordenarEtapa', () => {
  it('próxima ordem é max + 1 (1 para lista vazia)', () => {
    expect(proximaOrdem([])).toBe(1);
    expect(proximaOrdem([{ ordem: 1 }, { ordem: 4 }])).toBe(5);
  });

  const lista = [
    etapa({ id: 'a', ordem: 1 }),
    etapa({ id: 'b', ordem: 2 }),
    etapa({ id: 'c', ordem: 3 }),
  ];

  it('troca a etapa com a vizinha', () => {
    expect(reordenarEtapa(lista, 'b', 'cima')).toEqual([
      { id: 'b', ordem: 1 },
      { id: 'a', ordem: 2 },
    ]);
    expect(reordenarEtapa(lista, 'b', 'baixo')).toEqual([
      { id: 'c', ordem: 2 },
      { id: 'b', ordem: 3 },
    ]);
  });

  it('não muda nada nas pontas nem para id desconhecido', () => {
    expect(reordenarEtapa(lista, 'a', 'cima')).toEqual([]);
    expect(reordenarEtapa(lista, 'c', 'baixo')).toEqual([]);
    expect(reordenarEtapa(lista, 'zzz', 'baixo')).toEqual([]);
  });

  it('renormaliza ordens com buracos ou repetidas', () => {
    const legada = [
      etapa({ id: 'a', ordem: 0 }),
      etapa({ id: 'b', ordem: 0 }),
      etapa({ id: 'c', ordem: 5 }),
    ];
    const mudancas = reordenarEtapa(legada, 'c', 'cima');
    const final = new Map(legada.map((e) => [e.id, e.ordem]));
    mudancas.forEach((m) => final.set(m.id, m.ordem));
    expect([...final.entries()].sort((x, y) => x[1] - y[1]).map(([id]) => id)).toEqual([
      'a',
      'c',
      'b',
    ]);
    expect(new Set(final.values()).size).toBe(3);
  });
});

describe('montarLinhaDoTempo', () => {
  it('ordena cronologicamente e calcula as datas a partir do vencimento', () => {
    const itens = montarLinhaDoTempo(
      [
        etapa({ id: 'c', dias_offset: 7, ordem: 3 }),
        etapa({ id: 'a', dias_offset: -3, ordem: 1 }),
        etapa({ id: 'b', dias_offset: 0, ordem: 2, template_id: 't-zap' }),
      ],
      templates,
      '2026-12-10'
    );
    expect(itens.map((i) => [i.etapaId, i.data, i.rotulo])).toEqual([
      ['a', '2026-12-07', '3 dias antes'],
      ['b', '2026-12-10', 'No dia do vencimento'],
      ['c', '2026-12-17', '7 dias depois'],
    ]);
    expect(itens[1].canal).toBe('whatsapp');
    expect(itens[1].templateNome).toBe('Firme');
  });

  it('marca etapa ativa com template inativo ou ausente como sem envio', () => {
    const itens = montarLinhaDoTempo(
      [
        etapa({ id: 'a', template_id: 't-off', ordem: 1 }),
        etapa({ id: 'b', template_id: 'fantasma', ordem: 2, dias_offset: 2 }),
        etapa({ id: 'c', template_id: 't-off', ordem: 3, dias_offset: 3, ativo: false }),
      ],
      templates,
      '2026-12-10'
    );
    expect(itens.map((i) => i.semEnvio)).toEqual([true, true, false]);
    expect(itens[1].templateNome).toBeNull();
  });

  it('desempata datas iguais pela ordem', () => {
    const itens = montarLinhaDoTempo(
      [
        etapa({ id: 'x', dias_offset: 1, ordem: 2, template_id: 't-zap' }),
        etapa({ id: 'y', dias_offset: 1, ordem: 1 }),
      ],
      templates,
      '2026-12-10'
    );
    expect(itens.map((i) => i.etapaId)).toEqual(['y', 'x']);
  });
});

describe('renderizarMensagem', () => {
  it('é idêntica ao aplicarVariaveis do executor', () => {
    const dados = { cliente: 'ACME', valor: 'R$ 10,00', vencimento: '10/12/2026' };
    const texto =
      '{{cliente}}/{{nome_cliente}} deve {{valor}} desde {{vencimento}} ({{data_vencimento}}) {{x}}';
    expect(renderizarMensagem(texto, dados)).toBe(aplicarVariaveis(texto, dados));
    expect(renderizarMensagem(texto, dados)).toBe(
      'ACME/ACME deve R$ 10,00 desde 10/12/2026 (10/12/2026) {{x}}'
    );
  });
});

describe('montarEventoSimulacao', () => {
  const base = {
    etapa: { id: 'e1', regua_id: 'r1', dias_offset: 7, ordem: 3 },
    conta: {
      id: 'c1',
      valor: 1500.5,
      data_vencimento: '2026-12-02',
      cliente: { nome: 'ACME', email: 'a@acme.com', telefone: '5511999999999' },
    },
    hoje: '2026-12-09',
  };

  it('renderiza a mensagem do template e direciona ao e-mail', () => {
    const ev = montarEventoSimulacao({
      ...base,
      template: {
        id: 't-mail',
        nome: 'Lembrete',
        canal: 'email',
        corpo: 'Olá {{cliente}}, {{valor}} venceu em {{vencimento}}.',
        assunto: null,
      },
    });
    expect(ev.evento).toBe(EVENTO_ETAPA_SIMULADA);
    expect(ev.contaId).toBe('c1');
    expect(ev.canal).toBe('email');
    expect(ev.destinatario).toBe('a@acme.com');
    expect(ev.mensagem).toContain('Olá ACME');
    expect(ev.mensagem).toContain('02/12/2026');
    expect(ev.metadata).toMatchObject({
      simulacao: true,
      regua_id: 'r1',
      etapa_id: 'e1',
      template_id: 't-mail',
      dias_offset: 7,
      na_janela_de_hoje: true,
    });
  });

  it('usa telefone no WhatsApp, nulo em canal sem provedor e marca fora da janela', () => {
    const zap = montarEventoSimulacao({
      ...base,
      conta: { ...base.conta, data_vencimento: '2026-12-08' },
      template: { id: 't', nome: 'n', canal: 'whatsapp', corpo: 'oi', assunto: null },
    });
    expect(zap.destinatario).toBe('5511999999999');
    expect(zap.metadata.na_janela_de_hoje).toBe(false);
    const tel = montarEventoSimulacao({
      ...base,
      template: { id: 't', nome: 'n', canal: 'telefone', corpo: 'oi', assunto: null },
    });
    expect(tel.destinatario).toBeNull();
  });

  it('tolera cliente ausente', () => {
    const ev = montarEventoSimulacao({
      ...base,
      conta: { ...base.conta, cliente: null },
      template: { id: 't', nome: 'n', canal: 'email', corpo: 'Oi {{cliente}}', assunto: null },
    });
    expect(ev.mensagem).toBe('Oi cliente');
    expect(ev.destinatario).toBeNull();
  });
});
