import { useState, type ReactNode } from 'react';
import { AlertTriangle, CheckCircle2, FileSearch, Send, XCircle } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { cn } from '@/lib/utils';
import {
  MODO_FISCAL_LABEL,
  MOTIVO_RECUSA_LABEL,
  useAnalisesCredito,
  type AnaliseCredito,
  type FiltroAnaliseCredito,
} from '@/hooks/useAnalisesCredito';
import { formatBRL, formatData, formatPercentual } from './analiseCredito.utils';
import { AvisoMargem } from './AvisoMargem';
import { DialogoAnalise, type DialogoState, type ModoDialogo } from './DialogoAnaliseCredito';

const formatCnpj = (cnpj: string | null) =>
  cnpj && cnpj.length === 14
    ? cnpj.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, '$1.$2.$3/$4-$5')
    : (cnpj ?? 'sem CNPJ');

const STATUS_LABEL: Record<AnaliseCredito['status'], string> = {
  pendente: 'Pendente',
  em_analise: 'Em análise',
  aprovado: 'Aprovado',
  reprovado: 'Reprovado',
};

const STATUS_CLASS: Record<AnaliseCredito['status'], string> = {
  pendente: 'bg-warning/15 text-warning border-warning/30',
  em_analise: 'bg-primary/10 text-primary border-primary/30',
  aprovado: 'bg-success/15 text-success border-success/30',
  reprovado: 'bg-destructive/15 text-destructive border-destructive/30',
};

/** Mesmo prazo da edge function: aviso 'pendente' recém-gravado pode estar em curso. */
const CALLBACK_EM_CURSO_MS = 2 * 60_000;

const modoFiscalNaoAvisado = (analise: AnaliseCredito) =>
  analise.modo_fiscal_callback_status === 'falhou' ||
  analise.modo_fiscal_callback_status === 'pendente';

const podeReenviar = (analise: AnaliseCredito, desvioRelogioMs = 0) =>
  analise.callback_status === 'falhou' ||
  (analise.callback_status === 'enviado' && modoFiscalNaoAvisado(analise)) ||
  (analise.callback_status === 'pendente' &&
    Date.now() + desvioRelogioMs - Date.parse(analise.decidido_em ?? '') >= CALLBACK_EM_CURSO_MS);

export function AnaliseCreditoPanel() {
  const [filtro, setFiltro] = useState<FiltroAnaliseCredito>('pendente');
  const [dialogo, setDialogo] = useState<DialogoState | null>(null);
  const {
    analises,
    total,
    desvioRelogioMs,
    isLoading,
    isError,
    erroCarga,
    decidir,
    isDecidindo,
    atualizarDados,
    isAtualizando,
    alterarModoFiscal,
    isAlterandoModoFiscal,
    reenviarCallback,
    isReenviando,
  } = useAnalisesCredito(filtro);
  const truncada = total > analises.length;

  return (
    <div className="space-y-4">
      <Tabs value={filtro} onValueChange={(v) => setFiltro(v as FiltroAnaliseCredito)}>
        <TabsList>
          <TabsTrigger value="pendente">Pendentes</TabsTrigger>
          <TabsTrigger value="aprovado">Aprovadas</TabsTrigger>
          <TabsTrigger value="reprovado">Reprovadas</TabsTrigger>
          <TabsTrigger value="todos">Todas</TabsTrigger>
        </TabsList>
      </Tabs>

      {truncada && (
        <p className="text-xs text-muted-foreground">
          Mostrando as {analises.length} mais recentes de {total}. As anteriores entram na lista
          conforme o topo da fila é resolvido.
        </p>
      )}

      {isLoading && (
        <div className="space-y-3">
          <Skeleton className="h-36 rounded-xl" />
          <Skeleton className="h-36 rounded-xl" />
        </div>
      )}

      {isError && (
        <Card>
          <CardContent className="py-6 text-sm text-destructive">
            {erroCarga ?? 'Não foi possível carregar a fila de análise de crédito.'}
          </CardContent>
        </Card>
      )}

      {!isLoading && !isError && analises.length === 0 && (
        <Card>
          <CardContent className="py-10 text-center text-sm text-muted-foreground">
            Nenhuma análise {filtro === 'todos' ? 'registrada' : `com status "${filtro}"`}. As
            solicitações chegam automaticamente do Promo Champions na 1ª venda de cada cliente.
          </CardContent>
        </Card>
      )}

      {analises.map((a) => (
        <AnaliseCard
          key={a.id}
          analise={a}
          desvioRelogioMs={desvioRelogioMs}
          onAbrir={(modo) => setDialogo({ modo, analise: a })}
          onReenviar={() => reenviarCallback(a.id)}
          reenviando={isReenviando}
        />
      ))}

      {dialogo && (
        <DialogoAnalise
          estado={dialogo}
          ocupado={isDecidindo || isAtualizando || isAlterandoModoFiscal}
          onFechar={() => setDialogo(null)}
          onDecidir={(input) => {
            decidir(input, { onSuccess: () => setDialogo(null) });
          }}
          onAtualizar={(input) => {
            atualizarDados(input, { onSuccess: () => setDialogo(null) });
          }}
          onAlterarModoFiscal={(input) => {
            alterarModoFiscal(input, { onSuccess: () => setDialogo(null) });
          }}
        />
      )}
    </div>
  );
}

function AnaliseCard({
  analise,
  desvioRelogioMs,
  onAbrir,
  onReenviar,
  reenviando,
}: {
  analise: AnaliseCredito;
  desvioRelogioMs: number;
  onAbrir: (modo: ModoDialogo) => void;
  onReenviar: () => void;
  reenviando: boolean;
}) {
  const decidida = analise.status === 'aprovado' || analise.status === 'reprovado';
  const cnpja = analise.dados_cnpja;
  const naoAvisado =
    decidida && (analise.callback_status !== 'enviado' || modoFiscalNaoAvisado(analise));
  const mudancas = (analise.historico ?? [])
    .filter((h) => h.acao === 'modo_fiscal_alterado')
    .sort((a, b) => a.criado_em.localeCompare(b.criado_em));

  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-3 space-y-0">
        <div>
          <CardTitle className="text-base">
            {analise.cliente_empresa || analise.cliente_nome || 'Cliente sem nome'}
            <span className="ml-2 text-sm font-normal text-muted-foreground">
              {formatCnpj(analise.cnpj)}
            </span>
          </CardTitle>
          <p className="text-xs text-muted-foreground mt-1">
            Pedido {analise.pedido_numero ?? analise.referencia_externa} ·{' '}
            {formatBRL(analise.valor_pedido)}
            {analise.vendedor_email ? ` · vendedor ${analise.vendedor_email}` : ''} · solicitado em{' '}
            {formatData(analise.solicitado_em ?? analise.created_at)}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant="outline" className={cn('font-semibold', STATUS_CLASS[analise.status])}>
            {STATUS_LABEL[analise.status]}
          </Badge>
          {naoAvisado && (
            <Badge variant="destructive" title={analise.callback_erro ?? undefined}>
              Champions não avisado
            </Badge>
          )}
          {naoAvisado && podeReenviar(analise, desvioRelogioMs) && (
            <Button size="sm" variant="outline" onClick={onReenviar} disabled={reenviando}>
              <Send className="h-4 w-4 mr-1" /> Reenviar ao Champions
            </Button>
          )}
        </div>
      </CardHeader>
      <CardContent className="space-y-3 text-sm">
        <div className="grid gap-1 sm:grid-cols-2">
          <Linha rotulo="Receita (CNPJ.já)">
            {cnpja
              ? `${cnpja.razaoSocial || '—'} · ${cnpja.situacaoCadastral ?? 'situação ?'} · aberta em ${formatData(cnpja.dataAbertura)} · capital ${formatBRL(cnpja.capitalSocial)}${cnpja.porte ? ` · ${cnpja.porte}` : ''}${cnpja.endereco?.uf ? ` · ${cnpja.endereco.uf}` : ''}`
              : 'não consultado'}
          </Linha>
          <Linha rotulo="Escavador">{analise.dados_escavador?.resumo || 'não registrado'}</Linha>
          <Linha rotulo="Consulta financeira">
            {analise.dados_consulta_financeira?.resumo || 'não registrada'}
          </Linha>
          <Linha rotulo="Contato">
            {[analise.cliente_nome, analise.cliente_email, analise.cliente_telefone]
              .filter(Boolean)
              .join(' · ') || '—'}
          </Linha>
          <Linha rotulo="Modo fiscal sugerido pelo vendedor">
            {analise.modo_fiscal_sugerido
              ? MODO_FISCAL_LABEL[analise.modo_fiscal_sugerido]
              : 'não informado'}
          </Linha>
        </div>

        <AvisoMargem analise={analise} />

        {analise.alertas.length > 0 && (
          <ul className="space-y-1">
            {analise.alertas.map((al) => (
              <li
                key={al.codigo}
                className={cn(
                  'flex items-start gap-2 rounded-md border px-2 py-1 text-xs',
                  al.nivel === 'critico'
                    ? 'border-destructive/40 bg-destructive/10 text-destructive'
                    : 'border-warning/40 bg-warning/10 text-foreground'
                )}
              >
                <AlertTriangle className="h-3.5 w-3.5 mt-0.5 shrink-0" />
                <span>{al.mensagem}</span>
              </li>
            ))}
          </ul>
        )}

        {decidida && (
          <p className="text-xs text-muted-foreground">
            Decidido em {formatData(analise.decidido_em)}
            {analise.status === 'aprovado'
              ? ` · limite ${formatBRL(analise.limite_aprovado)}${analise.parcelas_max ? ` · até ${analise.parcelas_max}x` : ''}${analise.sinal_percentual != null ? ` · sinal ${formatPercentual(analise.sinal_percentual)}` : ''}${analise.modo_fiscal ? ` · ${MODO_FISCAL_LABEL[analise.modo_fiscal]}` : ''}`
              : analise.motivo_recusa
                ? ` · ${MOTIVO_RECUSA_LABEL[analise.motivo_recusa]}`
                : ''}
            {analise.parecer ? ` · ${analise.parecer}` : ''}
          </p>
        )}

        {mudancas.map((h) => (
          <p key={h.id} className="text-xs text-muted-foreground">
            Modo fiscal mudou em {formatData(h.criado_em)}:{' '}
            {h.modo_fiscal_anterior ? MODO_FISCAL_LABEL[h.modo_fiscal_anterior] : '—'} →{' '}
            {h.modo_fiscal ? MODO_FISCAL_LABEL[h.modo_fiscal] : '—'} · {h.motivo}
          </p>
        ))}

        {analise.status === 'aprovado' && (
          <Button size="sm" variant="outline" onClick={() => onAbrir('modo_fiscal')}>
            Mudar modo fiscal
          </Button>
        )}

        {!decidida && !analise.cnpj && (
          <p className="text-xs text-destructive">
            {analise.cliente_id
              ? 'Análise sem CNPJ: o limite é gravado no cadastro vinculado, e aprovar com limite é recusado se esse cadastro tiver outro CNPJ. Informar o CNPJ em “Registrar consultas” dispensa o vínculo.'
              : 'Análise sem CNPJ e sem vínculo: aprovar com limite é recusado até você informar o CNPJ em “Registrar consultas” — não há cadastro onde gravar o limite.'}
          </p>
        )}

        {!decidida && (
          <div className="flex flex-wrap gap-2 pt-1">
            <Button size="sm" variant="outline" onClick={() => onAbrir('dados')}>
              <FileSearch className="h-4 w-4 mr-1" /> Registrar consultas
            </Button>
            <Button size="sm" onClick={() => onAbrir('aprovar')}>
              <CheckCircle2 className="h-4 w-4 mr-1" /> Aprovar
            </Button>
            <Button size="sm" variant="destructive" onClick={() => onAbrir('reprovar')}>
              <XCircle className="h-4 w-4 mr-1" /> Reprovar
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function Linha({ rotulo, children }: { rotulo: string; children: ReactNode }) {
  return (
    <p>
      <span className="text-muted-foreground">{rotulo}: </span>
      <span>{children}</span>
    </p>
  );
}
