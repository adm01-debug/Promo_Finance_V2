/**
 * E-013 — `zodResolver` com o zod instalado (4.x): campo inválido tem que virar
 * `FormMessage` na tela, não exceção no submit.
 */
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { Input } from '@/components/ui/input';

const schema = z.object({
  email: z.string().email('E-mail inválido'),
  valor: z.coerce.number().positive('Valor deve ser positivo'),
});

function Formulario({ onValid }: { onValid: (v: z.infer<typeof schema>) => void }) {
  const form = useForm({
    resolver: zodResolver(schema),
    defaultValues: { email: '', valor: 0 },
  });
  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onValid)}>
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
        <FormField
          control={form.control}
          name="valor"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Valor</FormLabel>
              <FormControl>
                <Input type="number" {...field} value={String(field.value ?? '')} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <button type="submit">Salvar</button>
      </form>
    </Form>
  );
}

describe('zodResolver + zod 4 (E-013)', () => {
  it('campo inválido mostra FormMessage e não chama onValid', async () => {
    const onValid = vi.fn();
    render(<Formulario onValid={onValid} />);

    fireEvent.change(screen.getByLabelText('E-mail'), { target: { value: 'nao-e-email' } });
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }));

    expect(await screen.findByText('E-mail inválido')).toBeInTheDocument();
    expect(await screen.findByText('Valor deve ser positivo')).toBeInTheDocument();
    expect(onValid).not.toHaveBeenCalled();
  });

  it('payload válido chega convertido ao onValid', async () => {
    const onValid = vi.fn();
    render(<Formulario onValid={onValid} />);

    fireEvent.change(screen.getByLabelText('E-mail'), { target: { value: 'a@b.com' } });
    fireEvent.change(screen.getByLabelText('Valor'), { target: { value: '10' } });
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }));

    await vi.waitFor(() => expect(onValid).toHaveBeenCalled());
    expect(onValid.mock.calls[0][0]).toEqual({ email: 'a@b.com', valor: 10 });
  });
});
