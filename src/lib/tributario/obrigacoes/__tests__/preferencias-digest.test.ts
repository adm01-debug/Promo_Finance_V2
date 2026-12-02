import { describe, it, expect } from 'vitest';
import type { AlertaDigest } from '../digest';
import {
  SEVERIDADES_DIGEST,
  FREQUENCIAS_DIGEST,
  normalizarPreferencia,
  estaNaJanela,
  filtrarAlertas,
  hashAlertas,
  planejarEnvios,
  type ContextoEnvio,
  type PreferenciaDigest,
} from '../preferencias-digest';

function alerta(over: Partial<AlertaDigest> = {}): AlertaDigest {
  return {
    empresaId: 'emp-1',
    empresaNome: 'Alfa',
    tipo: 'obrigacao_vencida',
    severidade: 'media',
    competencia: '2026-01',
    titulo: 'Título',
    mensagem: 'Mensagem',
    ...over,
  };
}

/** Preferência já normalizada, com os defaults do motor. */
const pref = (over: Partial<PreferenciaDigest> = {}): PreferenciaDigest => ({
  ...normalizarPreferencia({ user_id: 'u1', email: 'a@b.com' }),
  ...over,
});

const ctx = (over: Partial<ContextoEnvio> = {}): ContextoEnvio => ({
  diaSemana: 1,
  diaMes: 1,
  hora: 8,
  ...over,
});

describe('normalizarPreferencia', () => {
  it('aplica todos os defaults numa linha vazia', () => {
    expect(normalizarPreferencia({})).toEqual({
      userId: '',
      email: '',
      ativo: true,
      frequencia: 'diaria',
      diaSemana: 1,
      diaMes: 1,
      horaEnvio: 8,
      severidadeMinima: 'media',
      tiposIgnorados: [],
      empresasFiltro: [],
      maxAlertas: 50,
      ultimoHash: null,
    });
  });

  it('trata ativo ausente e nulo como ativo, e só true como ativo explícito', () => {
    expect(normalizarPreferencia({ ativo: undefined }).ativo).toBe(true);
    expect(normalizarPreferencia({ ativo: null }).ativo).toBe(true);
    expect(normalizarPreferencia({ ativo: true }).ativo).toBe(true);
    expect(normalizarPreferencia({ ativo: false }).ativo).toBe(false);
    expect(normalizarPreferencia({ ativo: 'sim' }).ativo).toBe(false);
    expect(normalizarPreferencia({ ativo: 1 }).ativo).toBe(false);
  });

  it('aceita as frequências e severidades do domínio e descarta o resto', () => {
    for (const f of FREQUENCIAS_DIGEST) {
      expect(normalizarPreferencia({ frequencia: f }).frequencia).toBe(f);
    }
    for (const s of SEVERIDADES_DIGEST) {
      expect(normalizarPreferencia({ severidade_minima: s }).severidadeMinima).toBe(s);
    }
    expect(normalizarPreferencia({ frequencia: 'quinzenal' }).frequencia).toBe('diaria');
    expect(normalizarPreferencia({ frequencia: 7 }).frequencia).toBe('diaria');
    expect(normalizarPreferencia({ severidade_minima: 'urgente' }).severidadeMinima).toBe('media');
  });

  it('trunca e valida os inteiros, caindo no default fora da faixa', () => {
    expect(normalizarPreferencia({ dia_semana: 0 }).diaSemana).toBe(0);
    expect(normalizarPreferencia({ dia_semana: 6 }).diaSemana).toBe(6);
    expect(normalizarPreferencia({ dia_semana: 7 }).diaSemana).toBe(1);
    expect(normalizarPreferencia({ dia_semana: -1 }).diaSemana).toBe(1);
    expect(normalizarPreferencia({ dia_semana: 3.9 }).diaSemana).toBe(3);
    expect(normalizarPreferencia({ dia_semana: '4' }).diaSemana).toBe(4);
    expect(normalizarPreferencia({ dia_semana: 'x' }).diaSemana).toBe(1);
    // `Number(null)` é 0, finito e dentro da faixa — vira domingo, não o default.
    expect(normalizarPreferencia({ dia_semana: null }).diaSemana).toBe(0);
    expect(normalizarPreferencia({ dia_semana: undefined }).diaSemana).toBe(1);

    expect(normalizarPreferencia({ dia_mes: 28 }).diaMes).toBe(28);
    expect(normalizarPreferencia({ dia_mes: 29 }).diaMes).toBe(1);
    expect(normalizarPreferencia({ hora_envio: 23 }).horaEnvio).toBe(23);
    expect(normalizarPreferencia({ hora_envio: 99 }).horaEnvio).toBe(8);
    expect(normalizarPreferencia({ hora_envio: 0 }).horaEnvio).toBe(0);
    expect(normalizarPreferencia({ max_alertas: 500 }).maxAlertas).toBe(500);
    expect(normalizarPreferencia({ max_alertas: 0 }).maxAlertas).toBe(50);
    expect(normalizarPreferencia({ max_alertas: 501 }).maxAlertas).toBe(50);
  });

  it('normaliza e-mail: minúscula, sem espaço, formato mínimo', () => {
    expect(normalizarPreferencia({ email: '  Ana@Exemplo.COM ' }).email).toBe('ana@exemplo.com');
    expect(normalizarPreferencia({ email: 'sem-arroba' }).email).toBe('');
    expect(normalizarPreferencia({ email: 'a@b' }).email).toBe('');
    expect(normalizarPreferencia({ email: 'a b@c.com' }).email).toBe('');
    expect(normalizarPreferencia({ email: 42 }).email).toBe('');
  });

  it('listas: só strings, sem espaço, sem vazio, sem repetição, ordenadas', () => {
    const p = normalizarPreferencia({
      tipos_ignorados: [' b ', 'a', 'a', '', 3, null, 'C'],
      empresas_filtro: 'não-é-array',
    });
    expect(p.tiposIgnorados).toEqual(['C', 'a', 'b']);
    expect(p.empresasFiltro).toEqual([]);
  });

  it('ultimoHash só aceita string não vazia', () => {
    expect(normalizarPreferencia({ ultimo_hash: 'abc12345' }).ultimoHash).toBe('abc12345');
    expect(normalizarPreferencia({ ultimo_hash: '' }).ultimoHash).toBeNull();
    expect(normalizarPreferencia({ ultimo_hash: 123 }).ultimoHash).toBeNull();
  });

  it('userId só aceita string', () => {
    expect(normalizarPreferencia({ user_id: 'u9' }).userId).toBe('u9');
    expect(normalizarPreferencia({ user_id: 9 }).userId).toBe('');
  });
});

describe('estaNaJanela', () => {
  it('preferência inativa nunca está na janela', () => {
    expect(estaNaJanela(pref({ ativo: false }), ctx())).toBe(false);
  });

  it('diária: dispara da hora marcada até a hora + tolerância', () => {
    const p = pref({ horaEnvio: 8, frequencia: 'diaria' });
    expect(estaNaJanela(p, ctx({ hora: 7 }))).toBe(false);
    expect(estaNaJanela(p, ctx({ hora: 8 }))).toBe(true);
    expect(estaNaJanela(p, ctx({ hora: 10 }))).toBe(true);
    expect(estaNaJanela(p, ctx({ hora: 11 }))).toBe(false);
  });

  it('tolerância configurável, com default 2 e fallback fora da faixa', () => {
    const p = pref({ horaEnvio: 8 });
    expect(estaNaJanela(p, ctx({ hora: 9, toleranciaHoras: 0 }))).toBe(false);
    expect(estaNaJanela(p, ctx({ hora: 13, toleranciaHoras: 5 }))).toBe(true);
    expect(estaNaJanela(p, ctx({ hora: 10, toleranciaHoras: 99 }))).toBe(true);
    expect(estaNaJanela(p, ctx({ hora: 11, toleranciaHoras: 99 }))).toBe(false);
  });

  it('hora de contexto inválida é tratada como 0', () => {
    expect(estaNaJanela(pref({ horaEnvio: 0 }), ctx({ hora: 99 }))).toBe(true);
    expect(estaNaJanela(pref({ horaEnvio: 8 }), ctx({ hora: 99 }))).toBe(false);
  });

  it('semanal: só no dia da semana configurado', () => {
    const p = pref({ frequencia: 'semanal', diaSemana: 3, horaEnvio: 8 });
    expect(estaNaJanela(p, ctx({ diaSemana: 3 }))).toBe(true);
    expect(estaNaJanela(p, ctx({ diaSemana: 4 }))).toBe(false);
    expect(estaNaJanela(p, ctx({ diaSemana: 9 }))).toBe(false);
  });

  it('mensal: compara o dia do mês, ancorando dia alto no último dia', () => {
    const p = pref({ frequencia: 'mensal', diaMes: 28, horaEnvio: 8 });
    expect(estaNaJanela(p, ctx({ diaMes: 28 }))).toBe(true);
    expect(estaNaJanela(p, ctx({ diaMes: 27 }))).toBe(false);

    // Fevereiro com 28 dias: o alvo continua 28.
    expect(estaNaJanela(p, ctx({ diaMes: 28, ultimoDiaDoMes: 28 }))).toBe(true);

    // Preferência para o dia 5 não é afetada pelo tamanho do mês.
    const p5 = pref({ frequencia: 'mensal', diaMes: 5, horaEnvio: 8 });
    expect(estaNaJanela(p5, ctx({ diaMes: 5, ultimoDiaDoMes: 30 }))).toBe(true);
    expect(estaNaJanela(p5, ctx({ diaMes: 30, ultimoDiaDoMes: 30 }))).toBe(false);
  });

  it('mensal: ultimoDiaDoMes inválido cai em 31 e diaMes de contexto inválido nunca casa', () => {
    const p = pref({ frequencia: 'mensal', diaMes: 10, horaEnvio: 8 });
    expect(estaNaJanela(p, ctx({ diaMes: 10, ultimoDiaDoMes: 2 }))).toBe(true);
    expect(estaNaJanela(p, ctx({ diaMes: 99 }))).toBe(false);
  });
});

describe('filtrarAlertas', () => {
  const todos = [
    alerta({ severidade: 'baixa', titulo: 'B' }),
    alerta({ severidade: 'critica', titulo: 'C' }),
    alerta({ severidade: 'media', titulo: 'M' }),
    alerta({ severidade: 'alta', titulo: 'A' }),
  ];

  it('corta por severidade mínima, do mais grave para o menos grave', () => {
    expect(
      filtrarAlertas(pref({ severidadeMinima: 'critica' }), todos).map((a) => a.titulo)
    ).toEqual(['C']);
    expect(filtrarAlertas(pref({ severidadeMinima: 'alta' }), todos).map((a) => a.titulo)).toEqual([
      'C',
      'A',
    ]);
    expect(filtrarAlertas(pref({ severidadeMinima: 'baixa' }), todos).map((a) => a.titulo)).toEqual(
      ['C', 'A', 'M', 'B']
    );
  });

  it('severidade desconhecida é tratada como baixa', () => {
    const lista = [alerta({ severidade: 'urgentissima', titulo: 'X' })];
    expect(filtrarAlertas(pref({ severidadeMinima: 'media' }), lista)).toEqual([]);
    expect(filtrarAlertas(pref({ severidadeMinima: 'baixa' }), lista)).toHaveLength(1);
  });

  it('ignora os tipos listados', () => {
    const lista = [
      alerta({ tipo: 'vencida', titulo: 'V' }),
      alerta({ tipo: 'proxima', titulo: 'P' }),
    ];
    expect(
      filtrarAlertas(pref({ tiposIgnorados: ['vencida'] }), lista).map((a) => a.titulo)
    ).toEqual(['P']);
  });

  it('filtro de empresas vazio significa todas', () => {
    const lista = [alerta({ empresaId: 'e1' }), alerta({ empresaId: 'e2' })];
    expect(filtrarAlertas(pref({ empresasFiltro: [] }), lista)).toHaveLength(2);
    expect(filtrarAlertas(pref({ empresasFiltro: ['e2'] }), lista)).toHaveLength(1);
    expect(filtrarAlertas(pref({ empresasFiltro: ['e9'] }), lista)).toHaveLength(0);
  });

  it('aplica o teto de volume depois de ordenar pela gravidade', () => {
    const r = filtrarAlertas(pref({ severidadeMinima: 'baixa', maxAlertas: 2 }), todos);
    expect(r.map((a) => a.titulo)).toEqual(['C', 'A']);
  });

  it('ordenação é total e determinística: severidade, empresa, competência desc, tipo, título', () => {
    const lista = [
      alerta({ severidade: 'alta', empresaNome: 'Beta', competencia: '2026-01', titulo: 'b' }),
      alerta({ severidade: 'alta', empresaNome: 'Alfa', competencia: '2026-01', titulo: 'z' }),
      alerta({ severidade: 'alta', empresaNome: 'Alfa', competencia: '2026-02', titulo: 'a' }),
      alerta({
        severidade: 'alta',
        empresaNome: 'Alfa',
        competencia: '2026-01',
        tipo: 'aaa',
        titulo: 'y',
      }),
      alerta({ severidade: 'alta', empresaNome: 'Alfa', competencia: '2026-01', titulo: 'y' }),
    ];
    const r = filtrarAlertas(pref({ severidadeMinima: 'alta', maxAlertas: 500 }), lista);
    expect(r.map((a) => [a.empresaNome, a.competencia, a.tipo, a.titulo])).toEqual([
      ['Alfa', '2026-02', 'obrigacao_vencida', 'a'],
      ['Alfa', '2026-01', 'aaa', 'y'],
      ['Alfa', '2026-01', 'obrigacao_vencida', 'y'],
      ['Alfa', '2026-01', 'obrigacao_vencida', 'z'],
      ['Beta', '2026-01', 'obrigacao_vencida', 'b'],
    ]);
  });

  it('não altera a lista recebida', () => {
    const lista = [...todos];
    filtrarAlertas(pref({ severidadeMinima: 'baixa' }), lista);
    expect(lista.map((a) => a.titulo)).toEqual(['B', 'C', 'M', 'A']);
  });
});

describe('hashAlertas', () => {
  it('é estável para o mesmo conteúdo e muda com qualquer campo relevante', () => {
    const base = [alerta()];
    expect(hashAlertas(base)).toBe(hashAlertas([alerta()]));
    expect(hashAlertas(base)).not.toBe(hashAlertas([alerta({ titulo: 'Outro' })]));
    expect(hashAlertas(base)).not.toBe(hashAlertas([alerta({ severidade: 'alta' })]));
    expect(hashAlertas(base)).not.toBe(hashAlertas([alerta({ competencia: '2026-02' })]));
  });

  it('ignora campos que não entram na fonte do hash', () => {
    expect(hashAlertas([alerta()])).toBe(
      hashAlertas([alerta({ mensagem: 'diferente', valor: 9 })])
    );
  });

  it('tem 8 dígitos hexadecimais, inclusive para lista vazia', () => {
    expect(hashAlertas([])).toMatch(/^[0-9a-f]{8}$/);
    expect(hashAlertas([alerta()])).toMatch(/^[0-9a-f]{8}$/);
  });

  it('depende da ordem dos alertas', () => {
    const a = alerta({ titulo: 'A' });
    const b = alerta({ titulo: 'B' });
    expect(hashAlertas([a, b])).not.toBe(hashAlertas([b, a]));
  });
});

describe('planejarEnvios', () => {
  const alertas = [alerta({ severidade: 'critica', titulo: 'Crítico' })];

  it('lista vazia devolve nada em envios e nada em ignorados', () => {
    expect(planejarEnvios([], alertas, ctx())).toEqual({ envios: [], ignorados: [] });
  });

  it('monta o envio com e-mail normalizado, alertas filtrados e hash', () => {
    const r = planejarEnvios(
      [{ user_id: 'u1', email: ' Ana@X.COM ', hora_envio: 8 }],
      alertas,
      ctx({ hora: 8 })
    );
    expect(r.ignorados).toEqual([]);
    expect(r.envios).toHaveLength(1);
    expect(r.envios[0].email).toBe('ana@x.com');
    expect(r.envios[0].alertas).toHaveLength(1);
    expect(r.envios[0].hash).toBe(hashAlertas(alertas));
    expect(r.envios[0].duplicado).toBe(false);
  });

  it('reporta cada motivo de descarte', () => {
    const r = planejarEnvios(
      [
        { user_id: 'inativo', email: 'a@b.com', ativo: false },
        { user_id: 'sem-mail', email: 'xxx' },
        { user_id: 'fora', email: 'c@d.com', hora_envio: 20 },
        { user_id: 'sem-alerta', email: 'e@f.com', hora_envio: 8, severidade_minima: 'critica' },
      ],
      [alerta({ severidade: 'baixa' })],
      ctx({ hora: 8 })
    );
    expect(r.envios).toEqual([]);
    expect(r.ignorados).toEqual([
      { userId: 'inativo', motivo: 'inativo' },
      { userId: 'sem-mail', motivo: 'sem-email' },
      { userId: 'fora', motivo: 'fora-da-janela' },
      { userId: 'sem-alerta', motivo: 'sem-alertas' },
    ]);
  });

  it('descarta quando o hash repete o último envio', () => {
    const hash = hashAlertas(alertas);
    const r = planejarEnvios(
      [{ user_id: 'u1', email: 'a@b.com', hora_envio: 8, ultimo_hash: hash }],
      alertas,
      ctx({ hora: 8 })
    );
    expect(r.envios).toEqual([]);
    expect(r.ignorados).toEqual([{ userId: 'u1', motivo: 'duplicado' }]);
  });

  it('envia quando o hash anterior é diferente', () => {
    const r = planejarEnvios(
      [{ user_id: 'u1', email: 'a@b.com', hora_envio: 8, ultimo_hash: 'deadbeef' }],
      alertas,
      ctx({ hora: 8 })
    );
    expect(r.envios).toHaveLength(1);
  });

  it('ordena os envios por e-mail', () => {
    const r = planejarEnvios(
      [
        { user_id: 'u3', email: 'zeta@x.com', hora_envio: 8 },
        { user_id: 'u1', email: 'alfa@x.com', hora_envio: 8 },
        { user_id: 'u2', email: 'meio@x.com', hora_envio: 8 },
      ],
      alertas,
      ctx({ hora: 8 })
    );
    expect(r.envios.map((e) => e.email)).toEqual(['alfa@x.com', 'meio@x.com', 'zeta@x.com']);
  });

  it('cada destinatário recebe o recorte da própria preferência', () => {
    const lista = [
      alerta({ empresaId: 'e1', severidade: 'critica', titulo: 'C1' }),
      alerta({ empresaId: 'e2', severidade: 'media', titulo: 'M2' }),
    ];
    const r = planejarEnvios(
      [
        { user_id: 'a', email: 'a@x.com', hora_envio: 8, empresas_filtro: ['e1'] },
        { user_id: 'b', email: 'b@x.com', hora_envio: 8, severidade_minima: 'media' },
      ],
      lista,
      ctx({ hora: 8 })
    );
    expect(r.envios[0].alertas.map((a) => a.titulo)).toEqual(['C1']);
    expect(r.envios[1].alertas.map((a) => a.titulo)).toEqual(['C1', 'M2']);
    expect(r.envios[0].hash).not.toBe(r.envios[1].hash);
  });
});
