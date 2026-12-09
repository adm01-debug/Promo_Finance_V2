import { describe, it, expect } from 'vitest';
import { infoStatusWebhook, mensagemReenfileirado, webhookReenfileiravel } from '../webhooks';

describe('webhooks do Asaas', () => {
  it('só falha, desistência e retentativa são reenfileiráveis', () => {
    expect(webhookReenfileiravel('failed')).toBe(true);
    expect(webhookReenfileiravel('dead')).toBe(true);
    expect(webhookReenfileiravel('retrying')).toBe(true);
    expect(webhookReenfileiravel('success')).toBe(false);
    expect(webhookReenfileiravel('pending')).toBe(false);
    expect(webhookReenfileiravel('processing')).toBe(false);
    expect(webhookReenfileiravel(null)).toBe(false);
  });

  it('rotula o status', () => {
    expect(infoStatusWebhook('success')).toEqual({ rotulo: 'Processado', variante: 'default' });
    expect(infoStatusWebhook('dead').variante).toBe('destructive');
    expect(infoStatusWebhook('xyz').rotulo).toBe('xyz');
    expect(infoStatusWebhook(null).rotulo).toBe('Desconhecido');
  });

  it('pluraliza a mensagem', () => {
    expect(mensagemReenfileirado(1)).toBe('1 evento reenfileirado');
    expect(mensagemReenfileirado(3)).toBe('3 eventos reenfileirados');
  });
});
