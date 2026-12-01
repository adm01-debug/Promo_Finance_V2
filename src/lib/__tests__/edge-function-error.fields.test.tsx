/**
 * E-159 — o 422 canônico das Edge Functions (`fields[]`) marca o campo certo
 * no formulário em vez de virar um toast genérico.
 */
import { describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { useForm } from 'react-hook-form';
import { FunctionsHttpError } from '@supabase/supabase-js';

vi.mock('sonner', () => ({ toast: { error: vi.fn(), warning: vi.fn() } }));
vi.mock('@/lib/error-tracking', () => ({ errorTracker: { captureException: vi.fn() } }));
vi.mock('@/lib/logger', () => ({ logger: { warn: vi.fn(), info: vi.fn(), error: vi.fn() } }));
vi.mock('@/integrations/supabase/client', () => ({
  supabase: { auth: { signOut: vi.fn() }, functions: { invoke: vi.fn() } },
}));

import {
  applyEdgeFieldErrors,
  edgeFieldErrors,
  EdgeFunctionError,
  normalizeEdgeError,
} from '../edge-function-error';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { Input } from '@/components/ui/input';

function erro422(fields: unknown) {
  return new FunctionsHttpError(
    new Response(
      JSON.stringify({ code: 'VALIDATION_ERROR', message: 'Payload inválido', fields }),
      {
        status: 422,
        headers: { 'Content-Type': 'application/json' },
      }
    )
  );
}

function FormularioEmail({ falha }: { falha: unknown }) {
  const form = useForm<{ email: string; nome: string }>({
    defaultValues: { email: '', nome: '' },
  });
  const enviar = form.handleSubmit(async () => {
    const err = await normalizeEdgeError('convidar-usuario', falha);
    applyEdgeFieldErrors(form, err);
  });
  return (
    <Form {...form}>
      <form onSubmit={enviar}>
        <FormField
          control={form.control}
          name="email"
          render={({ field }) => (
            <FormItem>
              <FormLabel>E-mail</FormLabel>
              <FormControl>
                <Input {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <button type="submit">Enviar</button>
      </form>
    </Form>
  );
}

describe('applyEdgeFieldErrors', () => {
  it('422 com fields:[{path:"email"}] marca o campo email', async () => {
    render(
      <FormularioEmail
        falha={erro422([{ path: 'email', message: 'E-mail inválido', code: 'invalid_string' }])}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: 'Enviar' }));

    expect(await screen.findByText('E-mail inválido')).toBeInTheDocument();
    await waitFor(() =>
      expect(screen.getByLabelText('E-mail')).toHaveAttribute('aria-invalid', 'true')
    );
  });

  it('mapPath traduz o caminho do servidor e ignora o que devolve null', () => {
    const setError = vi.fn();
    const err = new EdgeFunctionError({
      functionName: 'x',
      status: 422,
      code: 'VALIDATION_ERROR',
      message: 'Payload inválido',
      body: {
        fields: [
          { path: 'data.telefone', message: 'obrigatório' },
          { path: 'data.interno', message: 'ignorar' },
        ],
      },
    });

    const marcou = applyEdgeFieldErrors({ setError }, err, (p) =>
      p === 'data.telefone' ? 'telefone' : null
    );

    expect(marcou).toBe(true);
    expect(setError).toHaveBeenCalledTimes(1);
    expect(setError).toHaveBeenCalledWith(
      'telefone',
      { type: 'server', message: 'obrigatório' },
      { shouldFocus: true }
    );
  });

  it('não marca nada para erro sem fields nem para erro do corpo inteiro ($)', () => {
    const setError = vi.fn();
    const semCampos = new EdgeFunctionError({
      functionName: 'x',
      status: 500,
      code: 'INTERNAL',
      message: 'Erro interno',
    });
    const corpo = new EdgeFunctionError({
      functionName: 'x',
      status: 422,
      code: 'INVALID_JSON',
      message: 'JSON malformado',
      body: { fields: [{ path: '$', message: 'JSON malformado' }] },
    });

    expect(applyEdgeFieldErrors({ setError }, semCampos)).toBe(false);
    expect(applyEdgeFieldErrors({ setError }, corpo)).toBe(false);
    expect(applyEdgeFieldErrors({ setError }, new Error('rede'))).toBe(false);
    expect(setError).not.toHaveBeenCalled();
    expect(edgeFieldErrors(corpo)).toEqual({});
  });
});
