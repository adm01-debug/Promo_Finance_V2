import { Link } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { useAuth } from '@/hooks/useAuth';
import {
  usePapeisAlcadaPagamento,
  type PapelAlcadaPagamento,
} from '@/hooks/usePapeisAlcadaPagamento';

/** Usuário de teste usa endereço `.invalid`, reservado: nunca é uma pessoa. */
const ehPessoa = (p: PapelAlcadaPagamento) =>
  p.ativo && !!p.profile?.email && !p.profile.email.toLowerCase().endsWith('.invalid');

/** O que não será aprovado por falta de gente. Nulo = as duas faixas têm quem aprove. */
export function faixaSemAprovador(papeis: PapelAlcadaPagamento[]): string | null {
  const pessoas = papeis.filter(ehPessoa);
  // A Diretora Financeira não tem teto: sozinha, cobre as duas faixas.
  if (pessoas.some((p) => p.papel === 'diretora_financeira')) return null;
  return pessoas.some((p) => p.papel === 'analista_financeiro')
    ? 'Nenhum pagamento acima de R$ 5.000 será aprovado até alguém receber o papel de Diretora Financeira.'
    : 'Nenhum pagamento será aprovado até alguém receber o papel de Analista financeiro (até R$ 5.000) ou de Diretora Financeira (sem teto).';
}

/** Só o administrador vê: é ele quem atribui o papel. */
export function AvisoFaixaSemAprovador({ comLink = false }: { comLink?: boolean }) {
  const { isAdmin } = useAuth();
  if (!isAdmin) return null;
  return <Aviso comLink={comLink} />;
}

function Aviso({ comLink }: { comLink: boolean }) {
  const { data } = usePapeisAlcadaPagamento();
  const falta = data ? faixaSemAprovador(data) : null;
  if (!falta) return null;
  return (
    <Alert variant="error">
      <ShieldAlert className="h-4 w-4" />
      <AlertTitle>Falta quem aprove pagamentos</AlertTitle>
      <AlertDescription>
        {falta}{' '}
        {comLink && (
          <Link to="/admin/alcada-pagamento" className="font-medium underline">
            Atribuir o papel
          </Link>
        )}
      </AlertDescription>
    </Alert>
  );
}
