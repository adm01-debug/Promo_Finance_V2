import { useEffect, useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import { AlertCircle, Check, Copy, ExternalLink, Loader2, ShieldCheck, Wallet } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { supabase } from '@/integrations/supabase/client';

interface ContaPortal {
  id: string;
  descricao: string;
  valor: number;
  dataVencimento: string;
  status: string;
  vencida: boolean;
  numeroDocumento: string | null;
  linkBoleto: string | null;
  chavePix: string | null;
  parcela: string | null;
}

interface PortalResp {
  success?: boolean;
  error?: string;
  message?: string;
  cliente?: { nome: string; documento: string | null; email: string | null };
  contas?: ContaPortal[];
  totais?: { aberto: number; vencido: number; quantidade: number };
}

const moeda = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

function formatar(valor: number): string {
  return moeda.format(Number.isFinite(valor) ? valor : 0);
}

function formatarData(iso: string): string {
  if (!iso) return '?';
  const [ano, mes, dia] = iso.slice(0, 10).split('-');
  return dia && mes && ano ? `${dia}/${mes}/${ano}` : iso;
}

/**
 * CP-14: link p?blico do cliente final. A p?gina n?o tem sess?o; o token da URL
 * ? a credencial e a edge `portal-cliente` devolve s? as contas em aberto dele.
 */
export default function PortalClientePublico() {
  const { token } = useParams<{ token: string }>();
  const [estado, setEstado] = useState<{ carregando: boolean; dados?: PortalResp; erro?: string }>({
    carregando: true,
  });
  const [copiado, setCopiado] = useState<string | null>(null);

  useEffect(() => {
    if (!token) {
      setEstado({ carregando: false, erro: 'Link sem código de acesso' });
      return;
    }
    let ativo = true;
    (async () => {
      const { data, error } = await supabase.functions.invoke('portal-cliente', {
        body: { token },
      });
      if (!ativo) return;
      if (error) {
        // A edge recusa link inexistente (404), desativado/expirado (403) e malformado (422).
        const status = (error as { context?: { status?: number } }).context?.status;
        const recusado = status === 403 || status === 404 || status === 422;
        setEstado({
          carregando: false,
          erro: recusado ? 'Link inválido ou expirado' : 'Não foi possível abrir o portal agora',
        });
        return;
      }
      if (!data?.success) {
        setEstado({
          carregando: false,
          erro: data?.message || data?.error || 'Link inválido ou expirado',
        });
        return;
      }
      setEstado({ carregando: false, dados: data as PortalResp });
    })();
    return () => {
      ativo = false;
    };
  }, [token]);

  const contas = useMemo(() => estado.dados?.contas ?? [], [estado.dados]);

  async function copiarPix(conta: ContaPortal) {
    if (!conta.chavePix) return;
    try {
      await navigator.clipboard.writeText(conta.chavePix);
      setCopiado(conta.id);
      setTimeout(() => setCopiado(null), 2000);
    } catch {
      setCopiado(null);
    }
  }

  if (estado.carregando) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
      </div>
    );
  }

  if (estado.erro) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <Card className="max-w-md w-full border-destructive/30">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-destructive">
              <AlertCircle className="h-5 w-5" /> Acesso negado
            </CardTitle>
            <CardDescription>{estado.erro}</CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">
              Peça um link novo ao financeiro da empresa. Links vencem e podem ser desativados.
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  const cliente = estado.dados?.cliente;
  const totais = estado.dados?.totais;

  return (
    <div className="min-h-screen bg-background">
      <div className="container mx-auto py-10 max-w-4xl space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <h1 className="text-2xl font-semibold">{cliente?.nome ?? 'Portal do cliente'}</h1>
            <p className="text-sm text-muted-foreground">
              {cliente?.documento ? `Documento ${cliente.documento}` : 'Consulta de faturas'}
            </p>
          </div>
          <Badge variant="outline" className="bg-success/10 text-success border-success/30">
            <ShieldCheck className="h-3 w-3 mr-1" /> Acesso somente leitura
          </Badge>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <Card>
            <CardHeader className="pb-2">
              <CardDescription>Em aberto</CardDescription>
              <CardTitle className="text-xl">{formatar(totais?.aberto ?? 0)}</CardTitle>
            </CardHeader>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardDescription>Vencido</CardDescription>
              <CardTitle className="text-xl text-destructive">
                {formatar(totais?.vencido ?? 0)}
              </CardTitle>
            </CardHeader>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardDescription>Faturas em aberto</CardDescription>
              <CardTitle className="text-xl">{totais?.quantidade ?? 0}</CardTitle>
            </CardHeader>
          </Card>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Wallet className="h-4 w-4" /> Faturas em aberto
            </CardTitle>
            <CardDescription>
              Pagamento direto pelo boleto ou PIX. Em caso de dúvida, fale com o financeiro.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {contas.length === 0 ? (
              <div className="rounded-md border border-dashed p-6 text-center text-sm text-muted-foreground">
                Nenhuma fatura em aberto. Obrigado!
              </div>
            ) : (
              contas.map((conta) => (
                <div
                  key={conta.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-md border p-3"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-medium">{conta.descricao}</span>
                      {conta.parcela && (
                        <Badge variant="secondary" className="text-[11px]">
                          {conta.parcela}
                        </Badge>
                      )}
                      <Badge
                        variant={conta.vencida ? 'destructive' : 'secondary'}
                        className="text-[11px]"
                      >
                        {conta.vencida ? 'Vencida' : 'Em aberto'}
                      </Badge>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      Vencimento {formatarData(conta.dataVencimento)}
                      {conta.numeroDocumento ? ` ? Documento ${conta.numeroDocumento}` : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-semibold whitespace-nowrap">{formatar(conta.valor)}</span>
                    {conta.linkBoleto && (
                      <Button asChild size="sm" variant="outline">
                        <a href={conta.linkBoleto} target="_blank" rel="noopener noreferrer">
                          <ExternalLink className="h-3.5 w-3.5 mr-1" /> Boleto
                        </a>
                      </Button>
                    )}
                    {conta.chavePix && (
                      <Button size="sm" variant="outline" onClick={() => copiarPix(conta)}>
                        {copiado === conta.id ? (
                          <>
                            <Check className="h-3.5 w-3.5 mr-1" /> Copiado
                          </>
                        ) : (
                          <>
                            <Copy className="h-3.5 w-3.5 mr-1" /> PIX
                          </>
                        )}
                      </Button>
                    )}
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <p className="text-xs text-muted-foreground text-center">
          Este link é pessoal e dá acesso somente às suas faturas. Não compartilhe.
        </p>
      </div>
    </div>
  );
}
