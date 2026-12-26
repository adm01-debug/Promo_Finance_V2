import { useState, type ReactNode } from 'react';
import { AlertTriangle, CheckCircle2, FileSearch, Send, Unlink, XCircle } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';
import { parseCurrency } from '@/lib/currency';
import { cn } from '@/lib/utils';
import {
  MODO_FISCAL_LABEL,
  MOTIVO_RECUSA_LABEL,
  useAnalisesCredito,
  type AlterarModoFiscalInput,
  type AnaliseCredito,
  type DecisaoCreditoInput,
  type FiltroAnaliseCredito,
  type ModoFiscal,
  type MotivoRecusa,
} from '@/hooks/useAnalisesCredito';

const formatBRL = (v: number | null | undefined) =>
  typeof v === 'number' ? v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }) : '—';

const formatData = (iso: string | null | undefined) =>
  iso ? new Date(iso).toLocaleDateString('pt-BR') : '—';

/** Valor em pt-BR ("1.500,00") ou plano ("1500.5"); null quando vazio/inválido. */
function parseValorBRL(texto: string): number | null {
  if (!texto.trim()) return null;
  // Parser único do sistema: recusa separador ambíguo ("1,500.00") em vez de
  // gravar um limite mil vezes menor.
  const n = parseCurrency(texto, 'BRL');
  return Number.isFinite(n) && n > 0 ? n : null;
}

/** Percentual digitado ("30" ou "33,5"); null quando vazio ou fora de 0–100. */
function parsePercentual(texto: string): number | null {
  const limpo = texto.trim().replace('%', '').trim();
  if (!/^\d{1,3}([.,]\d{1,2})?$/.test(limpo)) return null;
  const n = Number(limpo.replace(',', '.'));
  return n > 0 && n <= 100 ? n : null;
}

const formatPercentual = (v: number) =>
  `${v.toLocaleString('pt-BR', { maximumFractionDigits: 2 })}%`;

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

type ModoDialogo = 'aprovar' | 'reprovar' | 'dados' | 'modo_fiscal';

interface DialogoState {
  modo: ModoDialogo;
  analise: AnaliseCredito;
}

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

/** Margem abaixo de 2x: informa e mostra o motivo comercial; quem decide é o Financeiro. */
function AvisoMargem({ analise }: { analise: AnaliseCredito }) {
  if (!analise.margem_abaixo_de_2x) return null;
  const comercial = analise.aprovacao_comercial;
  return (
    <div className="flex items-start gap-2 rounded-md border border-warning/40 bg-warning/10 px-2 py-1 text-xs">
      <AlertTriangle className="h-3.5 w-3.5 mt-0.5 shrink-0" />
      <span>
        Venda abaixo de 2x o custo
        {analise.margem_multiplo_custo != null
          ? ` (${analise.margem_multiplo_custo.toLocaleString('pt-BR', { maximumFractionDigits: 2 })}x)`
          : ''}
        .{' '}
        {comercial
          ? `Aprovada pelo Coordenador Comercial${comercial.aprovado_por ? ` (${comercial.aprovado_por})` : ''}${comercial.aprovado_em ? ` em ${formatData(comercial.aprovado_em)}` : ''}: ${comercial.motivo}`
          : 'Sem aprovação do Coordenador Comercial registrada.'}{' '}
        O Financeiro ainda pode recusar.
      </span>
    </div>
  );
}

function SeletorModoFiscal({
  valor,
  onMudar,
}: {
  valor: ModoFiscal | '';
  onMudar: (modo: ModoFiscal) => void;
}) {
  return (
    <div className="space-y-1">
      <Label htmlFor="credito-modo-fiscal">Modo fiscal do pedido (obrigatório)</Label>
      <Select value={valor} onValueChange={(v) => onMudar(v as ModoFiscal)}>
        <SelectTrigger id="credito-modo-fiscal">
          <SelectValue placeholder="Escolha o modo fiscal" />
        </SelectTrigger>
        <SelectContent>
          {Object.entries(MODO_FISCAL_LABEL).map(([codigo, rotulo]) => (
            <SelectItem key={codigo} value={codigo}>
              {rotulo}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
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

function DialogoAnalise({
  estado,
  ocupado,
  onFechar,
  onDecidir,
  onAtualizar,
  onAlterarModoFiscal,
}: {
  estado: DialogoState;
  ocupado: boolean;
  onFechar: () => void;
  onDecidir: (input: DecisaoCreditoInput) => void;
  onAlterarModoFiscal: (input: AlterarModoFiscalInput) => void;
  onAtualizar: (input: {
    analiseId: string;
    cnpj?: string | null;
    escavador?: string | null;
    consultaFinanceira?: string | null;
    desvincularCliente?: boolean;
  }) => void;
}) {
  const { modo, analise } = estado;
  // Pré-preenchido no formato do campo ("1.500,75"): o parser é estrito e
  // recusaria o ponto decimal do JavaScript, travando a aprovação.
  const [limite, setLimite] = useState<string>(
    analise.valor_pedido != null
      ? analise.valor_pedido.toLocaleString('pt-BR', {
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        })
      : ''
  );
  const [parcelas, setParcelas] = useState<string>('1');
  const [parecer, setParecer] = useState<string>('');
  // Sinal e modo fiscal nascem vazios de propósito: o Financeiro define caso a
  // caso e o sistema não sugere valor.
  const [sinal, setSinal] = useState<string>('');
  const [modoFiscal, setModoFiscal] = useState<ModoFiscal | ''>('');
  const [alinhado, setAlinhado] = useState(false);
  const [motivoRecusa, setMotivoRecusa] = useState<MotivoRecusa | ''>('');
  const [cnpj, setCnpj] = useState<string>(analise.cnpj ?? '');
  const [escavador, setEscavador] = useState<string>(analise.dados_escavador?.resumo ?? '');
  const [consulta, setConsulta] = useState<string>(analise.dados_consulta_financeira?.resumo ?? '');

  // Texto digitado que não vira valor bloqueia a aprovação (ex.: "1.500,00" mal colado).
  const limiteInvalido =
    modo === 'aprovar' && limite.trim() !== '' && parseValorBRL(limite) === null;

  const sinalInvalido =
    modo === 'aprovar' && sinal.trim() !== '' && parsePercentual(sinal) === null;

  const titulo = {
    aprovar: 'Aprovar crédito',
    reprovar: 'Reprovar crédito',
    dados: 'Registrar consultas',
    modo_fiscal: 'Mudar modo fiscal',
  }[modo];

  const incompleto = {
    aprovar:
      limiteInvalido ||
      sinalInvalido ||
      (analise.cliente_novo && !sinal.trim()) ||
      !modoFiscal ||
      !alinhado,
    reprovar: !motivoRecusa || !parecer.trim(),
    dados: false,
    modo_fiscal: !modoFiscal || modoFiscal === analise.modo_fiscal || !parecer.trim(),
  }[modo];

  const confirmar = () => {
    if (modo === 'dados') {
      // Só o que o analista mexeu vai na requisição; campo intocado não
      // sobrescreve o que outro analista salvou enquanto o diálogo estava aberto.
      const mudou = (atual: string, inicial: string) =>
        atual.trim() !== inicial.trim() ? atual.trim() || null : undefined;
      onAtualizar({
        analiseId: analise.id,
        cnpj: mudou(cnpj, analise.cnpj ?? ''),
        escavador: mudou(escavador, analise.dados_escavador?.resumo ?? ''),
        consultaFinanceira: mudou(consulta, analise.dados_consulta_financeira?.resumo ?? ''),
      });
      return;
    }
    if (modo === 'modo_fiscal') {
      if (modoFiscal) {
        onAlterarModoFiscal({ analiseId: analise.id, modoFiscal, motivo: parecer.trim() });
      }
      return;
    }
    const parcelasNum = Number(parcelas);
    onDecidir({
      analiseId: analise.id,
      decisao: modo === 'aprovar' ? 'aprovado' : 'reprovado',
      limiteAprovado: modo === 'aprovar' ? parseValorBRL(limite) : null,
      parcelasMax:
        modo === 'aprovar' && Number.isInteger(parcelasNum) && parcelasNum > 0 ? parcelasNum : null,
      parecer: parecer.trim() || null,
      sinalPercentual: parsePercentual(sinal),
      modoFiscal: modoFiscal || null,
      modoFiscalAlinhado: alinhado,
      motivoRecusa: motivoRecusa || null,
    });
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onFechar()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{titulo}</DialogTitle>
          <DialogDescription>
            {analise.cliente_empresa || analise.cliente_nome} · pedido{' '}
            {analise.pedido_numero ?? analise.referencia_externa} ·{' '}
            {formatBRL(analise.valor_pedido)}
          </DialogDescription>
        </DialogHeader>

        {modo === 'dados' && (
          <div className="space-y-3">
            <div className="space-y-1">
              <Label htmlFor="credito-cnpj">CNPJ (reconsulta o CNPJ.já ao salvar)</Label>
              <Input
                id="credito-cnpj"
                value={cnpj}
                onChange={(e) => setCnpj(e.target.value)}
                placeholder="00.000.000/0000-00"
              />
            </div>
            {analise.cliente_id && (
              <div className="space-y-1">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => onAtualizar({ analiseId: analise.id, desvincularCliente: true })}
                  disabled={ocupado}
                >
                  <Unlink className="h-4 w-4 mr-1" /> Desvincular cadastro
                </Button>
                <p className="text-xs text-muted-foreground">
                  Solta o cadastro de cliente ligado a esta análise (não altera o cadastro). Use
                  quando o vínculo veio do e-mail e o cadastro é de outro cliente.
                </p>
              </div>
            )}
            <div className="space-y-1">
              <Label htmlFor="credito-escavador">Escavador (processos, protestos)</Label>
              <Textarea
                id="credito-escavador"
                value={escavador}
                onChange={(e) => setEscavador(e.target.value)}
                rows={3}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="credito-consulta">Consulta financeira (Serasa/SCR/referências)</Label>
              <Textarea
                id="credito-consulta"
                value={consulta}
                onChange={(e) => setConsulta(e.target.value)}
                rows={3}
              />
            </div>
          </div>
        )}

        {(modo === 'aprovar' || modo === 'reprovar') && <AvisoMargem analise={analise} />}

        {modo === 'aprovar' && (
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <Label htmlFor="credito-limite">Limite aprovado (R$)</Label>
              <Input
                id="credito-limite"
                inputMode="decimal"
                value={limite}
                onChange={(e) => setLimite(e.target.value)}
                aria-invalid={limiteInvalido}
              />
              {limiteInvalido && (
                <p className="text-xs text-destructive">Informe um valor válido, ex.: 1.500,00</p>
              )}
            </div>
            <div className="space-y-1">
              <Label htmlFor="credito-parcelas">Parcelas (máx.)</Label>
              <Input
                id="credito-parcelas"
                inputMode="numeric"
                value={parcelas}
                onChange={(e) => setParcelas(e.target.value)}
              />
            </div>
          </div>
        )}

        {modo === 'aprovar' && (
          <div className="space-y-3">
            <div className="space-y-1">
              <Label htmlFor="credito-sinal">
                Sinal (%) {analise.cliente_novo ? '— cliente novo, obrigatório' : '(opcional)'}
              </Label>
              <Input
                id="credito-sinal"
                inputMode="decimal"
                value={sinal}
                onChange={(e) => setSinal(e.target.value)}
                aria-invalid={sinalInvalido}
                placeholder="Definido caso a caso"
              />
              {sinalInvalido && (
                <p className="text-xs text-destructive">
                  Informe um percentual maior que 0 e até 100.
                </p>
              )}
            </div>
            <SeletorModoFiscal valor={modoFiscal} onMudar={setModoFiscal} />
            <div className="flex items-center gap-2">
              <Checkbox
                id="credito-modo-alinhado"
                checked={alinhado}
                onCheckedChange={(v) => setAlinhado(v === true)}
              />
              <Label htmlFor="credito-modo-alinhado">
                Combinei o modo fiscal com o vendedor
                {analise.modo_fiscal_sugerido
                  ? ` (ele sugeriu: ${MODO_FISCAL_LABEL[analise.modo_fiscal_sugerido]})`
                  : ''}
              </Label>
            </div>
          </div>
        )}

        {modo === 'modo_fiscal' && <SeletorModoFiscal valor={modoFiscal} onMudar={setModoFiscal} />}

        {modo === 'reprovar' && (
          <div className="space-y-1">
            <Label htmlFor="credito-motivo-recusa">Motivo da recusa (obrigatório)</Label>
            <Select value={motivoRecusa} onValueChange={(v) => setMotivoRecusa(v as MotivoRecusa)}>
              <SelectTrigger id="credito-motivo-recusa">
                <SelectValue placeholder="Escolha o motivo" />
              </SelectTrigger>
              <SelectContent>
                {Object.entries(MOTIVO_RECUSA_LABEL).map(([codigo, rotulo]) => (
                  <SelectItem key={codigo} value={codigo}>
                    {rotulo}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}

        {modo !== 'dados' && (
          <div className="space-y-1">
            <Label htmlFor="credito-parecer">
              {modo === 'modo_fiscal' ? 'Motivo da mudança' : 'Parecer'}{' '}
              {modo === 'aprovar' ? '(opcional)' : '(obrigatório — vai para o vendedor)'}
            </Label>
            <Textarea
              id="credito-parecer"
              value={parecer}
              onChange={(e) => setParecer(e.target.value)}
              rows={3}
            />
          </div>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={onFechar} disabled={ocupado}>
            Cancelar
          </Button>
          <Button
            onClick={confirmar}
            disabled={ocupado || incompleto}
            variant={modo === 'reprovar' ? 'destructive' : 'default'}
          >
            {ocupado ? 'Enviando…' : titulo}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
