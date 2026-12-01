import { describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { checarBackendNoBoot, isErroConfigBackend } from '../boot-health';

describe('boot health-check (E-071)', () => {
  it.each([401, 403, 404])('status %i é erro de configuração: mostra a tela de erro', async (s) => {
    const aoErro = vi.fn();
    await checarBackendNoBoot(() => Promise.resolve({ ok: false, status: s }), aoErro);
    expect(aoErro).toHaveBeenCalledWith(s);
  });

  it.each([500, 502, 503, 429])('status %i (transitório) não impede o app', async (s) => {
    const aoErro = vi.fn();
    await checarBackendNoBoot(() => Promise.resolve({ ok: false, status: s }), aoErro);
    expect(aoErro).not.toHaveBeenCalled();
  });

  it('falha de rede (offline/PWA) e exceção não impedem o app', async () => {
    const aoErro = vi.fn();
    await checarBackendNoBoot(() => Promise.resolve({ ok: false, error: 'aborted' }), aoErro);
    await checarBackendNoBoot(() => Promise.reject(new Error('boom')), aoErro);
    expect(aoErro).not.toHaveBeenCalled();
    expect(isErroConfigBackend({ ok: true, status: 200 })).toBe(false);
  });

  it('main.tsx renderiza antes do health-check (sem await bloqueando o createRoot)', () => {
    const main = readFileSync(resolve(__dirname, '../../main.tsx'), 'utf8');
    const render = main.indexOf('root.render(<App />)');
    const check = main.indexOf('checarBackendNoBoot(');
    expect(render).toBeGreaterThan(-1);
    expect(check).toBeGreaterThan(render);
    expect(main).not.toMatch(/await\s+verifySupabaseHealth/);
  });
});
