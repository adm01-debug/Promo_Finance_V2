import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  STATUS_CONTAS_PAGAR,
  STATUS_CONTAS_RECEBER,
  estaEmAberto,
  estaEmAtraso,
  estaEncerrado,
  estaQuitado,
  statusEmAberto,
  statusEmAtraso,
  statusQuitados,
} from '@/lib/financeiro/status-titulo';

const MIGRATIONS = join(process.cwd(), 'supabase', 'migrations');

/**
 * Lê a última definição de cada CHECK no histórico de migrations: é o que vai
 * para produção quando as migrations pendentes forem aplicadas. Se o CHECK
 * mudar e o módulo não, este teste fica vermelho.
 */
function valoresDoCheck(constraint: string): string[] | null {
  const arquivos = readdirSync(MIGRATIONS)
    .filter((f) => f.endsWith('.sql'))
    .sort();
  let valores: string[] | null = null;
  for (const arquivo of arquivos) {
    const sql = readFileSync(join(MIGRATIONS, arquivo), 'utf8');
    // Só a cláusula que (re)define a constraint interessa; menções em
    // comentários não contam.
    if (!new RegExp(`ADD CONSTRAINT ${constraint}\\b`).test(sql)) continue;
    const trecho = sql.slice(sql.search(new RegExp(`ADD CONSTRAINT ${constraint}\\b`)));
    const check = trecho.slice(0, trecho.indexOf(';'));
    const lista = check.match(/ARRAY\[([^\]]+)\]|CHECK \(status IN \(([^)]+)\)\)/);
    if (!lista) continue;
    const fonte = lista[1] ?? lista[2];
    valores = [...fonte.matchAll(/'([^']+)'/g)].map((m) => m[1]);
  }
  return valores;
}

describe('status-titulo — vocabulário canônico', () => {
  it('cobre exatamente o domínio de contas_receber declarado no CHECK', () => {
    expect(valoresDoCheck('contas_receber_status_check')).toEqual([...STATUS_CONTAS_RECEBER]);
  });

  it('cobre exatamente o domínio de contas_pagar declarado no CHECK', () => {
    expect(valoresDoCheck('chk_contas_pagar_status')).toEqual([...STATUS_CONTAS_PAGAR]);
  });

  it('trata pago e recebido como quitado, e vencido e atrasado como atraso', () => {
    // Etapa 177: os helpers devolvem `readonly string[]`; copiar antes de ordenar.
    expect([...statusQuitados('contas_receber')].sort()).toEqual(['pago', 'recebido']);
    expect([...statusEmAtraso('contas_receber')].sort()).toEqual(['atrasado', 'vencido']);
    expect(estaQuitado({ status: 'recebido' })).toBe(true);
    expect(estaQuitado({ status: 'pago' })).toBe(true);
    expect(estaQuitado({ status: 'pago' }, 'contas_pagar')).toBe(true);
    expect(estaQuitado({ status: 'recebido' }, 'contas_pagar')).toBe(false);
  });

  it('mantém vencido, atrasado, parcial e em_acordo no saldo em aberto', () => {
    expect([...statusEmAberto('contas_receber')].sort()).toEqual([
      'atrasado',
      'em_acordo',
      'parcial',
      'pendente',
      'vencido',
    ]);
    for (const status of ['vencido', 'atrasado', 'parcial', 'em_acordo', 'pendente']) {
      expect(estaEmAberto({ status })).toBe(true);
    }
    expect([...statusEmAberto('contas_pagar')].sort()).toEqual(['parcial', 'pendente', 'vencido']);
  });

  it('encerrado cobre quitação e cancelamento, sem misturar com em aberto', () => {
    for (const status of STATUS_CONTAS_RECEBER) {
      const c = { status };
      expect(estaEncerrado(c) || estaEmAberto(c)).toBe(true);
      expect(estaEncerrado(c) && estaEmAberto(c)).toBe(false);
    }
    expect(estaEncerrado({ status: 'cancelado' })).toBe(true);
    expect(estaEmAtraso({ status: 'cancelado' })).toBe(false);
    expect(estaEmAberto(null)).toBe(false);
    expect(estaEmAberto({ status: undefined })).toBe(false);
  });
});
