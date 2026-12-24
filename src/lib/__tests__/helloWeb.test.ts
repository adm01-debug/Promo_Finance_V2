import { describe, it, expect } from 'vitest';
import { buildHelloChamadaUrl, helloBaseUrl } from '@/lib/helloWeb';

describe('helloBaseUrl', () => {
  it('cai no endereço de produção sem VITE_HELLO_URL', () => {
    expect(helloBaseUrl()).toBe('https://hello-v3.vercel.app');
  });
});

describe('buildHelloChamadaUrl', () => {
  it('monta a rota de chamada com telefone e origem', () => {
    const url = buildHelloChamadaUrl('11987654321');
    expect(url).toBe('https://hello-v3.vercel.app/calls?tel=5511987654321&origem=finance');
  });

  it('inclui o id do título em ref e o nome do cliente', () => {
    const url = buildHelloChamadaUrl('(11) 98765-4321', {
      ref: 'cr-7',
      nome: 'Ana Souza',
    }) as string;
    const params = new URL(url).searchParams;
    expect(params.get('tel')).toBe('5511987654321');
    expect(params.get('ref')).toBe('cr-7');
    expect(params.get('nome')).toBe('Ana Souza');
  });

  it('aceita telefone fixo', () =>
    expect(buildHelloChamadaUrl('1132654321')).toContain('tel=551132654321'));

  it('não duplica o 55 de quem já vem com o país', () =>
    expect(buildHelloChamadaUrl('+55 11 98765-4321')).toContain('tel=5511987654321'));

  it('omite ref e nome quando não vêm', () => {
    const url = buildHelloChamadaUrl('11987654321') as string;
    expect(url).not.toContain('ref=');
    expect(url).not.toContain('nome=');
  });

  it('null quando o telefone não serve', () => {
    expect(buildHelloChamadaUrl('98765432')).toBeNull();
    expect(buildHelloChamadaUrl('5511987654321999')).toBeNull();
    expect(buildHelloChamadaUrl('')).toBeNull();
    expect(buildHelloChamadaUrl(null)).toBeNull();
    expect(buildHelloChamadaUrl(undefined)).toBeNull();
  });
});
