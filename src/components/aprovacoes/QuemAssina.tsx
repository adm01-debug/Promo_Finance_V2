import { useSituacaoAprovacaoConta } from '@/hooks/useSituacaoAprovacaoConta';
import { formatCurrency, formatDate, formatDateTime } from '@/lib/formatters';

const juntar = (nomes: string[]) =>
  nomes.length < 2 ? (nomes[0] ?? '') : `${nomes.slice(0, -1).join(', ')} e ${nomes.at(-1)}`;

/** Quem pode assinar este pagamento e quem já assinou. Sem nada a dizer, não aparece. */
export function QuemAssina({
  contaId,
  pendente,
  dia,
}: {
  contaId?: string;
  pendente: boolean;
  /** O mesmo dia que a tela já consultou, para não perguntar duas vezes. */
  dia?: string;
}) {
  const { data } = useSituacaoAprovacaoConta(contaId, dia, true);
  if (!data) return null;
  const {
    eu_pedi: euPedi,
    titular_ausente: fora,
    substitutos,
    assinaturas = [],
    somam = [],
  } = data;
  const linhas: { texto: string; erro?: boolean }[] = [];

  if (euPedi) {
    linhas.push({ texto: 'Você pediu ou lançou este pagamento: outra pessoa aprova e paga.' });
  }
  if (pendente && somam.length > 0) {
    const lista = somam
      .slice(0, 5)
      .map(
        (s) =>
          `${s.descricao}, ${formatCurrency(s.valor)}, ${s.pago ? 'já paga' : `vence em ${formatDate(s.vencimento)}`}`
      );
    const resto = somam.length - lista.length;
    linhas.push({
      texto: `Para a aprovação contam ${formatCurrency(data.valor_na_alcada)}, com ${somam.length === 1 ? 'outra conta' : 'outras contas'} de quem recebe: ${lista.join('; ')}${resto > 0 ? `; e mais ${resto}` : ''}.`,
    });
  }
  if (pendente && fora?.length) {
    const quem = fora.map(
      (f) => `${f.nome} (${f.origem === 'ferias' ? 'férias ' : ''}até ${formatDate(f.ate)})`
    );
    const podem = (substitutos ?? []).map((s) => s.nome);
    linhas.push({ texto: `Fora: ${juntar(quem)}.` });
    linhas.push(
      podem.length < 2
        ? {
            erro: true,
            texto: podem.length
              ? `Só ${podem[0]} pode assinar como substituto, e são precisas duas pessoas.`
              : 'Nenhum substituto pode assinar este pagamento.',
          }
        : { texto: `Podem assinar juntos: ${juntar(podem)}. São precisas duas assinaturas.` }
    );
  }
  if (pendente || assinaturas.some((a) => a.como === 'substituto')) {
    for (const a of assinaturas) {
      linhas.push({ texto: `Assinou: ${a.nome}, em ${formatDateTime(a.em)}.` });
    }
  }
  if (!pendente && data.libera_em && new Date(data.libera_em) > new Date()) {
    linhas.push({
      texto: `Sai depois de ${formatDateTime(data.libera_em)}. Até lá, um titular pode cancelar.`,
    });
  }
  if (linhas.length === 0) return null;
  return (
    <div className="rounded-lg border bg-muted/30 p-3 text-sm" data-testid="quem-assina">
      {linhas.map((l) => (
        <p key={l.texto} className={l.erro ? 'font-medium text-destructive' : undefined}>
          {l.texto}
        </p>
      ))}
    </div>
  );
}
