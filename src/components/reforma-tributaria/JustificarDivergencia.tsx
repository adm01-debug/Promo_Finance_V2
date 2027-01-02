import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

interface Props {
  documento: string;
  /** Devolve `true` só quando a justificativa foi gravada. */
  onGravar: (texto: string) => Promise<boolean>;
}

export function JustificarDivergencia({ documento, onGravar }: Props) {
  const [aberto, setAberto] = useState(false);
  const [texto, setTexto] = useState('');
  const [gravando, setGravando] = useState(false);

  if (!aberto) {
    return (
      <Button size="sm" variant="outline" onClick={() => setAberto(true)}>
        Justificar
      </Button>
    );
  }

  return (
    <form
      className="flex items-center gap-2"
      onSubmit={async (e) => {
        e.preventDefault();
        setGravando(true);
        if (!(await onGravar(texto))) setGravando(false);
      }}
    >
      <Input
        aria-label={`Justificativa do documento ${documento}`}
        value={texto}
        maxLength={500}
        autoFocus
        onChange={(e) => setTexto(e.target.value)}
      />
      <Button size="sm" type="submit" disabled={gravando || !texto.trim()}>
        Gravar
      </Button>
    </form>
  );
}
