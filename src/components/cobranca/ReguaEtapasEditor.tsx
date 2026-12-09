import { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, CalendarClock, ListOrdered, Plus } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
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
import { useReguaCobranca, useTemplatesCobranca } from '@/hooks/useReguaCobranca';
import {
  useAtualizarEtapaRegua,
  useCriarEtapaRegua,
  useEtapasRegua,
  useExcluirEtapaRegua,
  useReordenarEtapasRegua,
} from '@/hooks/useReguaEtapas';
import {
  descreverOffset,
  formatarDataBr,
  hojeUtcIso,
  montarLinhaDoTempo,
  offsetDoTexto,
  proximaOrdem,
  reordenarEtapa,
  validarEtapasRegua,
  type EtapaRascunho,
  type EtapaRegua,
  type TemplateRegua,
} from '@/lib/cobranca/reguaEtapas';
import { ReguaEtapaFormDialog, type FormEtapa } from './ReguaEtapaFormDialog';
import { ReguaEtapaLinha } from './ReguaEtapaLinha';
import { HistoricoReguaEtapas, SimularEtapaDialog } from './ReguaEtapasSimulacao';

/**
 * Editor das etapas da régua de cobrança (dias antes/depois do vencimento + template),
 * com linha do tempo de exemplo, simulação de disparo e histórico.
 */
export function ReguaEtapasEditor() {
  const { currentEmpresaId, isAdmin } = useAuth();
  const empresaId = currentEmpresaId ?? undefined;
  const podeEditar = !!isAdmin;

  const { data: reguas, isLoading: carregandoReguas } = useReguaCobranca(empresaId);
  const { data: templatesRaw } = useTemplatesCobranca(empresaId);
  const reguaIds = useMemo(() => (reguas ?? []).map((r) => r.id), [reguas]);
  const {
    data: etapas,
    isLoading: carregandoEtapas,
    isError: erroEtapas,
  } = useEtapasRegua(empresaId, reguaIds);

  const criar = useCriarEtapaRegua();
  const atualizar = useAtualizarEtapaRegua();
  const excluir = useExcluirEtapaRegua();
  const reordenar = useReordenarEtapasRegua();

  const [reguaId, setReguaId] = useState<string>('');
  const [form, setForm] = useState<FormEtapa | null>(null);
  const [paraExcluir, setParaExcluir] = useState<EtapaRegua | null>(null);
  const [paraSimular, setParaSimular] = useState<EtapaRegua | null>(null);
  const [vencimentoExemplo, setVencimentoExemplo] = useState(hojeUtcIso());

  // Seleciona a primeira régua e re-seleciona se a empresa mudar e a escolhida sumir.
  useEffect(() => {
    if (!reguas?.length) {
      if (reguaId) setReguaId('');
      return;
    }
    if (!reguas.some((r) => r.id === reguaId)) setReguaId(reguas[0].id);
  }, [reguas, reguaId]);

  const templates: TemplateRegua[] = useMemo(
    () =>
      (templatesRaw ?? []).map((t) => ({
        id: t.id,
        nome: t.nome,
        canal: t.canal,
        ativo: t.ativo,
        assunto: t.assunto,
        corpo: t.corpo,
      })),
    [templatesRaw]
  );
  const templatePorId = useMemo(() => new Map(templates.map((t) => [t.id, t])), [templates]);

  const etapasDaRegua = useMemo(
    () =>
      (etapas ?? [])
        .filter((e) => e.regua_id === reguaId)
        .sort((a, b) => a.ordem - b.ordem || a.id.localeCompare(b.id)),
    [etapas, reguaId]
  );

  const validacaoAtual = useMemo(
    () => validarEtapasRegua(etapasDaRegua, templates),
    [etapasDaRegua, templates]
  );
  const linhaDoTempo = useMemo(
    () => montarLinhaDoTempo(etapasDaRegua, templates, vencimentoExemplo),
    [etapasDaRegua, templates, vencimentoExemplo]
  );

  // Validação do formulário: o rascunho entra no conjunto das demais etapas da régua.
  const validacaoForm = useMemo(() => {
    if (!form) return { erros: [], avisos: [] };
    const outras: EtapaRascunho[] = etapasDaRegua.filter((e) => e.id !== form.id);
    const rascunho: EtapaRascunho = {
      id: form.id ?? undefined,
      template_id: form.template_id || null,
      dias_offset: offsetDoTexto(form.dias_offset),
      ordem: form.ordem,
      ativo: form.ativo,
    };
    const resultado = validarEtapasRegua([...outras, rascunho], templates);
    const indice = outras.length;
    return {
      erros: resultado.erros.filter((p) => p.indice === indice),
      avisos: resultado.avisos.filter((p) => p.indice === indice),
    };
  }, [form, etapasDaRegua, templates]);

  const abrirNova = () =>
    setForm({
      id: null,
      template_id: '',
      dias_offset: '',
      ordem: proximaOrdem(etapasDaRegua),
      ativo: true,
    });

  const abrirEdicao = (etapa: EtapaRegua) =>
    setForm({
      id: etapa.id,
      template_id: etapa.template_id,
      dias_offset: String(etapa.dias_offset),
      ordem: etapa.ordem,
      ativo: etapa.ativo,
    });

  const salvar = () => {
    if (!form || validacaoForm.erros.length > 0 || !reguaId) return;
    const dados = {
      template_id: form.template_id,
      dias_offset: Number(form.dias_offset),
      ordem: form.ordem,
      ativo: form.ativo,
    };
    const opcoes = { onSuccess: () => setForm(null) };
    if (form.id) atualizar.mutate({ id: form.id, ...dados }, opcoes);
    else criar.mutate({ regua_id: reguaId, ...dados }, opcoes);
  };

  const mover = (id: string, direcao: 'cima' | 'baixo') => {
    const mudancas = reordenarEtapa(etapasDaRegua, id, direcao);
    if (mudancas.length) reordenar.mutate(mudancas);
  };

  if (!empresaId) {
    return (
      <Card>
        <CardContent className="py-8 text-center text-muted-foreground">
          Selecione uma empresa no topo para editar as etapas da régua.
        </CardContent>
      </Card>
    );
  }

  if (carregandoReguas || carregandoEtapas) {
    return (
      <div className="space-y-3">
        <Skeleton className="h-24" />
        <Skeleton className="h-24" />
      </div>
    );
  }

  const problemas = [...validacaoAtual.erros, ...validacaoAtual.avisos];
  const templateSimulacao = paraSimular
    ? (templatePorId.get(paraSimular.template_id) ?? null)
    : null;

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-center gap-2">
              <ListOrdered className="h-5 w-5 text-primary" />
              <div>
                <CardTitle>Etapas da régua</CardTitle>
                <CardDescription>
                  Quantos dias antes ou depois do vencimento cada mensagem é enviada
                </CardDescription>
              </div>
            </div>
            <div className="flex items-center gap-2">
              {!!reguas?.length && (
                <Select value={reguaId} onValueChange={setReguaId}>
                  <SelectTrigger className="w-56" aria-label="Régua">
                    <SelectValue placeholder="Régua" />
                  </SelectTrigger>
                  <SelectContent>
                    {reguas.map((r, i) => {
                      const repetida = reguas.filter((x) => x.nome === r.nome).length > 1;
                      return (
                        <SelectItem key={r.id} value={r.id}>
                          {repetida ? `${r.nome} (#${i + 1})` : r.nome}
                          {r.ativo ? '' : ' · inativa'}
                        </SelectItem>
                      );
                    })}
                  </SelectContent>
                </Select>
              )}
              {podeEditar && (
                <Button size="sm" onClick={abrirNova} disabled={!reguaId}>
                  <Plus className="mr-1 h-4 w-4" />
                  Nova etapa
                </Button>
              )}
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          {!podeEditar && (
            <p className="text-xs text-muted-foreground">
              Somente administradores podem alterar as etapas. Você pode consultar e simular.
            </p>
          )}

          {erroEtapas && (
            <Alert variant="error">
              <AlertTitle>Não foi possível carregar as etapas</AlertTitle>
              <AlertDescription>Atualize a página e tente novamente.</AlertDescription>
            </Alert>
          )}

          {!reguas?.length ? (
            <p className="py-6 text-center text-muted-foreground">
              Nenhuma régua configurada para esta empresa.
            </p>
          ) : !etapasDaRegua.length ? (
            <p className="py-6 text-center text-muted-foreground">
              Esta régua ainda não tem etapas. {podeEditar ? 'Use “Nova etapa” para criar.' : ''}
            </p>
          ) : (
            etapasDaRegua.map((etapa, i) => (
              <ReguaEtapaLinha
                key={etapa.id}
                etapa={etapa}
                indice={i}
                total={etapasDaRegua.length}
                template={templatePorId.get(etapa.template_id)}
                podeEditar={podeEditar}
                ocupado={atualizar.isPending || reordenar.isPending}
                onAtivar={(ativo) => atualizar.mutate({ id: etapa.id, ativo })}
                onMover={(direcao) => mover(etapa.id, direcao)}
                onEditar={() => abrirEdicao(etapa)}
                onExcluir={() => setParaExcluir(etapa)}
                onSimular={() => setParaSimular(etapa)}
              />
            ))
          )}

          {problemas.length > 0 && (
            <Alert>
              <AlertTriangle className="h-4 w-4" />
              <AlertTitle>Pontos de atenção na régua</AlertTitle>
              <AlertDescription>
                <ul className="list-disc pl-4">
                  {problemas.map((p, k) => (
                    <li key={`${p.codigo}-${p.indice}-${k}`}>
                      Etapa {p.indice + 1}: {p.mensagem}
                    </li>
                  ))}
                </ul>
              </AlertDescription>
            </Alert>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-center gap-2">
              <CalendarClock className="h-5 w-5 text-primary" />
              <div>
                <CardTitle>Linha do tempo da régua</CardTitle>
                <CardDescription>
                  Quando cada mensagem sai para um vencimento de exemplo
                </CardDescription>
              </div>
            </div>
            <div className="space-y-1">
              <Label htmlFor="vencimento-exemplo" className="text-xs">
                Vencimento de exemplo
              </Label>
              <Input
                id="vencimento-exemplo"
                type="date"
                value={vencimentoExemplo}
                onChange={(e) => e.target.value && setVencimentoExemplo(e.target.value)}
              />
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {!linhaDoTempo.length ? (
            <p className="py-4 text-center text-sm text-muted-foreground">
              Cadastre etapas para ver a linha do tempo.
            </p>
          ) : (
            <ol className="space-y-2" aria-label="Linha do tempo da régua">
              {linhaDoTempo.map((item) => (
                <li
                  key={item.etapaId}
                  className={`flex flex-wrap items-center gap-3 rounded-md border p-2 text-sm ${
                    item.ativo ? '' : 'opacity-50'
                  }`}
                >
                  <span className="w-24 font-medium">{formatarDataBr(item.data)}</span>
                  <span className="w-40">{item.rotulo}</span>
                  <span className="text-muted-foreground">
                    {item.templateNome ?? 'sem template'}
                  </span>
                  {item.canal && <Badge variant="outline">{item.canal}</Badge>}
                  {!item.ativo && <Badge variant="secondary">inativa</Badge>}
                  {item.semEnvio && <Badge variant="destructive">sem envio</Badge>}
                </li>
              ))}
            </ol>
          )}
        </CardContent>
      </Card>

      <HistoricoReguaEtapas empresaId={empresaId} />

      <ReguaEtapaFormDialog
        form={form}
        templates={templates}
        erros={validacaoForm.erros}
        avisos={validacaoForm.avisos}
        salvando={criar.isPending || atualizar.isPending}
        onChange={setForm}
        onSalvar={salvar}
        onFechar={() => setForm(null)}
      />

      <AlertDialog open={!!paraExcluir} onOpenChange={(aberto) => !aberto && setParaExcluir(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir etapa?</AlertDialogTitle>
            <AlertDialogDescription>
              {paraExcluir
                ? `A etapa “${descreverOffset(paraExcluir.dias_offset)}” deixa de ser enviada. Para só pausar, desative-a.`
                : ''}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (paraExcluir) excluir.mutate({ id: paraExcluir.id });
                setParaExcluir(null);
              }}
            >
              Excluir
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <SimularEtapaDialog
        empresaId={empresaId}
        etapa={paraSimular}
        template={templateSimulacao}
        onClose={() => setParaSimular(null)}
      />
    </div>
  );
}
