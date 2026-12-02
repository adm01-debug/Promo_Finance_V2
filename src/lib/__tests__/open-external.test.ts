import { describe, expect, it, vi, beforeEach } from 'vitest';
import { abrirAbaVazia, navegarAba, openExternal, urlExternaSegura } from '../open-external';

const openSpy = vi.fn();

beforeEach(() => {
  openSpy.mockReset();
  window.open = openSpy as unknown as typeof window.open;
});

describe('open-external (E-006)', () => {
  it.each([
    'javascript:alert(document.cookie)',
    'JaVaScRiPt:alert(1)',
    ' javascript:alert(1)',
    'data:text/html,<script>alert(1)</script>',
    'vbscript:msgbox(1)',
    'http://evil.example.com/x',
    'file:///etc/passwd',
    '',
    null,
    undefined,
  ])('recusa %s e não abre nada', (url) => {
    expect(urlExternaSegura(url)).toBeNull();
    expect(openExternal(url)).toBe(false);
    expect(openSpy).not.toHaveBeenCalled();
  });

  it.each([
    'https://wa.me/?text=ol%C3%A1',
    'mailto:?subject=Cobran%C3%A7a',
    'blob:https://app.example.com/1234',
  ])('aceita %s com noopener,noreferrer', (url) => {
    expect(openExternal(url)).toBe(true);
    expect(openSpy).toHaveBeenCalledWith(expect.any(String), '_blank', 'noopener,noreferrer');
  });

  it('aceita rota da própria origem (relativa)', () => {
    const url = urlExternaSegura('/audit-logs?table=x');
    expect(url).toBe(`${window.location.origin}/audit-logs?table=x`);
  });

  it('abrirAbaVazia corta o opener e navegarAba recusa javascript:', () => {
    const aba = { opener: {}, close: vi.fn(), location: { href: '' } };
    openSpy.mockReturnValue(aba);

    const aberta = abrirAbaVazia();
    expect(openSpy).toHaveBeenCalledWith('', '_blank');
    expect(aberta?.opener).toBeNull();

    expect(navegarAba(aberta as unknown as Window, 'javascript:alert(1)')).toBe(false);
    expect(aba.close).toHaveBeenCalled();
    expect(aba.location.href).toBe('');

    expect(navegarAba(aberta as unknown as Window, 'https://x.supabase.co/a.pdf')).toBe(true);
    expect(aba.location.href).toBe('https://x.supabase.co/a.pdf');
  });
});
