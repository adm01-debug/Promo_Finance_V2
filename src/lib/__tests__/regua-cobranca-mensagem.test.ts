import { describe, expect, it } from 'vitest';
import {
  aplicarVariaveis,
  CANAIS_REGUA,
  dataAlvoUtc,
  normalizarCanais,
  normalizarDiasGatilho,
} from '../../../supabase/functions/executar-regua-cobranca/domain.ts';
import {
  assuntoSeguro,
  textoParaHtml,
} from '../../../supabase/functions/enviar-alerta-email/html.ts';

const dados = { cliente: 'Maria Souza', valor: 'R$ 1.234,56', vencimento: '10/12/2026' };

describe('executar-regua-cobranca — texto da cobrança', () => {
  it('substitui as variáveis do catálogo no corpo e no assunto', () => {
    expect(aplicarVariaveis('{{cliente}}, vence {{vencimento}} ({{valor}})', dados)).toBe(
      'Maria Souza, vence 10/12/2026 (R$ 1.234,56)'
    );
    expect(aplicarVariaveis('{{nome_cliente}} / {{data_vencimento}}', dados)).toBe(
      'Maria Souza / 10/12/2026'
    );
  });

  it('mantém o texto quando o assunto não tem variável', () => {
    expect(aplicarVariaveis('Lembrete de Pagamento', dados)).toBe('Lembrete de Pagamento');
  });

  it('normaliza os dias de gatilho (inteiros, faixa, sem repetição, ordenado)', () => {
    expect(normalizarDiasGatilho([5, -3, 5, 1.5, '2', 400, -400, -3])).toEqual([-3, 5]);
    expect(normalizarDiasGatilho(null)).toEqual([]);
    expect(normalizarDiasGatilho('3')).toEqual([]);
  });

  it('normaliza os canais aceitos pelo provedor', () => {
    expect(normalizarCanais([' Email ', 'WHATSAPP', 'email', 'fax', 7])).toEqual([
      'email',
      'whatsapp',
    ]);
    expect(normalizarCanais(undefined)).toEqual([]);
    expect(normalizarCanais(CANAIS_REGUA)).toEqual([...CANAIS_REGUA]);
  });

  it('calcula a data alvo em UTC a partir dos dias desde o vencimento', () => {
    const agora = new Date('2026-12-10T23:30:00.000Z');
    expect(dataAlvoUtc(agora, 0)).toBe('2026-12-10');
    expect(dataAlvoUtc(agora, 3)).toBe('2026-12-07');
    expect(dataAlvoUtc(agora, -2)).toBe('2026-12-12');
  });

  it('o provedor de e-mail neutraliza marcação vinda do template', () => {
    expect(textoParaHtml('<img src=x onerror=alert(1)>Pague & pronto')).toBe(
      '&lt;img src=x onerror=alert(1)&gt;Pague &amp; pronto'
    );
    expect(textoParaHtml('aspas \' e " duplas')).toBe('aspas &#39; e &quot; duplas');
  });

  it('o provedor de e-mail preserva as quebras de linha do template', () => {
    expect(textoParaHtml('linha 1\nlinha 2')).toBe('linha 1<br />linha 2');
  });

  it('o assunto mantém o texto entre < e > e corta CR/LF (cabeçalho do e-mail)', () => {
    expect(assuntoSeguro('Aviso de vencimento <Maria Souza> — R$ 150,00')).toBe(
      'Aviso de vencimento <Maria Souza> — R$ 150,00'
    );
    expect(assuntoSeguro('Nota urgente\r\nBcc: outro@exemplo.com')).toBe(
      'Nota urgente Bcc: outro@exemplo.com'
    );
  });
});
