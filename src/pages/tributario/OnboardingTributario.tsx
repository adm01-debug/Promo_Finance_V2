import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { confetti } from '@/lib/confetti-lazy';
import { ArrowRight, Building2, Loader2, Search, ShieldCheck } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { applyCnpjMask } from '@/lib/masks';
import { useCnpjaLookup, type CnpjaData } from '@/hooks/useCnpjaLookup';
import { useAllEmpresas, useCriarEmpresa } from '@/hooks/useEmpresas';
import { QueryErrorState } from '@/components/ui/query-boundary';
import { useAuth } from '@/hooks/useAuth';
import { toast } from 'sonner';
import { StepConvidarContador } from '@/components/tributario/onboarding/StepConvidarContador';
import { useResolucaoCnae } from '@/hooks/useCnaes';
import { CnaeCatalogoInfo } from '@/components/empresas/CnaeCatalogoInfo';
import { resolverFpasPorCnae } from '@/lib/tributario/folha/fpas-terceiros';
import {
  CnpjaPreview,
  InfoRow,
  StepImportarHistorico,
  StepIndicator,
  type Step,
} from './OnboardingTributario.parts';
import { passoComApoio, regimeLabel, regimeParaCadastro } from './OnboardingTributario.helpers';

/**
 * N-137: o rascunho era uma chave única por navegador, sem usuário. Em máquina
 * compartilhada, quem abrisse a tela retomava o onboarding de outra pessoa —
 * CNPJ consultado e empresa selecionada incluídos. Agora é uma chave por
 * usuário.
 */
const draftKey = (userId: string) => `tributario:onboarding:draft:${userId}`;

/** Chave antiga, sem usuário. Migrada uma vez e removida (o plano pede migrar,
 *  não descartar: havia rascunho em andamento nos navegadores). */
const DRAFT_KEY_LEGADO = 'tributario:onboarding:draft';

interface Draft {
  step: Step;
  cnpjInput: string;
  empresaSelecionadaId: string;
  /** Resultado do CNPJá: sem ele o passo 2 não tem o que mostrar ao retomar. */
  cnpjData?: CnpjaData | null;
}

function loadDraft(userId: string): Draft | null {
  try {
    const raw = localStorage.getItem(draftKey(userId));
    if (raw) return JSON.parse(raw) as Draft;
    // Rascunho da chave antiga: adota para este usuário e apaga a chave sem
    // dono, para não ser oferecido ao próximo que abrir a tela.
    const legado = localStorage.getItem(DRAFT_KEY_LEGADO);
    if (!legado) return null;
    localStorage.setItem(draftKey(userId), legado);
    localStorage.removeItem(DRAFT_KEY_LEGADO);
    return JSON.parse(legado) as Draft;
  } catch {
    return null;
  }
}

export default function OnboardingTributario() {
  const navigate = useNavigate();
  // `ProtectedRoute` só monta esta tela com sessão resolvida (retorna loader
  // enquanto `isRoleLoading` e redireciona sem `user`), então o id já está
  // disponível na primeira renderização — é o que o rascunho inicial precisa.
  const { user } = useAuth();
  const chaveRascunho = draftKey(user?.id ?? 'anonimo');
  const [draft] = useState(() => loadDraft(user?.id ?? 'anonimo'));
  const [step, setStep] = useState<Step>(draft?.step ?? 1);
  const [cnpjInput, setCnpjInput] = useState(draft?.cnpjInput ?? '');
  const [cnpjData, setCnpjData] = useState<CnpjaData | null>(draft?.cnpjData ?? null);
  const [cached, setCached] = useState<{ at?: string } | null>(null);
  const [empresaSelecionadaId, setEmpresaSelecionadaId] = useState<string>(
    draft?.empresaSelecionadaId ?? ''
  );

  // Passo exibido: recua quando o rascunho aponta para um passo sem o dado de
  // apoio (rascunho antigo sem cnpjData, empresa perdida), nunca tela vazia.
  const passo = passoComApoio(step, !!cnpjData, !!empresaSelecionadaId);

  const lookup = useCnpjaLookup();
  // Com as inativas: CNPJ de empresa desativada também não pode ser recriado.
  const empresasQuery = useAllEmpresas({ includeInactive: true });
  const { data: empresas = [] } = empresasQuery;
  const empresasAtivas = (empresas || []).filter((e) => e.ativo !== false);
  const criarEmpresa = useCriarEmpresa();

  const buscarPorCnpj = (cnpj: string) => {
    const mesmas = (empresas || []).filter(
      (e) => (e.cnpj || '').toUpperCase().replace(/[^0-9A-Z]/g, '') === cnpj
    );
    return mesmas.find((e) => e.ativo !== false) ?? mesmas[0];
  };
  const empresaExistente = buscarPorCnpj(cnpjData?.cnpj || '');
  const empresaDesativada = empresaExistente?.ativo === false;

  /** CNAE retornado pelo CNPJá validado contra o catálogo fiscal interno. */
  const resolucaoCnae = useResolucaoCnae(cnpjData?.cnaePrincipal?.codigo ?? null);

  // Persistência de rascunho
  useEffect(() => {
    try {
      localStorage.setItem(
        chaveRascunho,
        JSON.stringify({
          step: passo,
          cnpjInput,
          empresaSelecionadaId,
          // `raw` (resposta bruta da API) não é usado na tela: fica fora do rascunho.
          cnpjData: cnpjData ? { ...cnpjData, raw: null } : null,
        } satisfies Draft)
      );
    } catch {
      /* ignore */
    }
  }, [chaveRascunho, passo, cnpjInput, empresaSelecionadaId, cnpjData]);

  /** `manterSelecao` só na retomada do rascunho: é a mesma empresa de antes. */
  const handleBuscar = async (manterSelecao = false) => {
    // Resultado e empresa da busca anterior não valem para a nova.
    setCnpjData(null);
    setCached(null);
    if (!manterSelecao) setEmpresaSelecionadaId('');
    let result;
    try {
      result = await lookup.mutateAsync(cnpjInput);
    } catch {
      return; // useCnpjaLookup já avisa o erro
    }
    const data = result?.data;
    setCnpjData(data);
    setCached(result?.cached ? { at: result.cachedAt } : null);
    if (data) {
      const existente = buscarPorCnpj(data.cnpj);
      if (existente && existente.ativo !== false) setEmpresaSelecionadaId(existente.id);
    }
  };

  // Rascunho de antes de cnpjData ser salvo: refaz a consulta (cacheada no
  // CNPJá) com o CNPJ já preenchido; ao chegar o dado o passo salvo volta.
  useEffect(() => {
    if (
      draft &&
      draft.step >= 2 &&
      !draft.cnpjData &&
      cnpjInput.toUpperCase().replace(/[^0-9A-Z]/g, '').length === 14
    ) {
      void handleBuscar(true);
    }
    // Só na montagem: retomada do rascunho.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleCriarEmpresa = async () => {
    if (!cnpjData) return;
    // Parâmetros de folha derivados na criação: sem isso a empresa nasce com
    // RAT/Terceiros nulos e o comparativo de regimes subestima os encargos
    // patronais do Lucro Presumido/Real.
    const digitosCnae = (cnpjData.cnaePrincipal?.codigo || '').replace(/\D/g, '');
    const fpas = digitosCnae.length >= 2 ? resolverFpasPorCnae(digitosCnae) : null;
    try {
      const nova = await criarEmpresa.mutateAsync({
        razao_social: cnpjData.razaoSocial || `Empresa ${cnpjData.cnpj}`,
        nome_fantasia: cnpjData.nomeFantasia || null,
        cnpj: cnpjData.cnpj,
        cnae_principal: cnpjData.cnaePrincipal?.codigo || null,
        codigo_fpas: fpas?.codigo ?? null,
        aliquota_rat: resolucaoCnae.registro?.rat_padrao ?? 0.02,
        aliquota_terceiros: fpas?.aliquotaTerceiros ?? 0.058,
        endereco: cnpjData.endereco?.logradouro || null,
        cidade: cnpjData.endereco?.cidade || null,
        estado: cnpjData.endereco?.uf || null,
        cep: cnpjData.endereco?.cep || null,
        regime_tributario: regimeParaCadastro(cnpjData.regimeAtual),
        ativo: true,
      });
      setEmpresaSelecionadaId(nova.id);
      toast.success('Empresa criada com dados do CNPJá');
    } catch {
      // useCriarEmpresa já trata o erro via toast
    }
  };

  const handleConcluir = () => {
    if (!empresaSelecionadaId) {
      toast.error('Selecione ou crie uma empresa antes de concluir');
      return;
    }
    // Confetti final — paleta Vela em hex (canvas-confetti não resolve var())
    confetti({
      particleCount: 120,
      spread: 90,
      origin: { y: 0.6 },
      colors: ['#33d493', '#7c5cff', '#9d86ff', '#f7b84e'],
    });
    try {
      localStorage.removeItem(chaveRascunho);
    } catch {
      /* ignore */
    }
    navigate(`/tributario/recomendacao?empresa=${empresaSelecionadaId}`);
  };

  return (
    <div className="container mx-auto py-8 max-w-4xl space-y-8">
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        className="space-y-2"
      >
        <Badge variant="outline" className="bg-primary/10 text-primary border-primary/30">
          Onboarding Tributário
        </Badge>
        <h1 className="text-3xl font-bold tracking-tight">Configure sua empresa em 4 passos</h1>
        <p className="text-muted-foreground">
          CNPJ → empresa → recomendação → contador (opcional). Você pode pular qualquer etapa.
        </p>
      </motion.div>

      <StepIndicator current={passo} />

      <AnimatePresence mode="wait">
        {passo === 1 && (
          <motion.div
            key="step-1"
            initial={{ opacity: 0, x: 16 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -16 }}
            transition={{ duration: 0.2 }}
          >
            <Card className="bg-card/50 backdrop-blur border-border/60">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Search className="h-5 w-5 text-primary" />
                  1. Buscar CNPJ
                </CardTitle>
                <CardDescription>
                  Informe o CNPJ da empresa. Vamos consultar a base oficial e pré-preencher tudo.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="cnpj">CNPJ</Label>
                  <div className="flex flex-wrap gap-2">
                    <Input
                      id="cnpj"
                      placeholder="00.000.000/0000-00"
                      value={cnpjInput}
                      onChange={(e) => setCnpjInput(applyCnpjMask(e.target.value))}
                      maxLength={18}
                      className="font-mono flex-1 min-w-[200px]"
                    />
                    <Button
                      onClick={() => void handleBuscar()}
                      disabled={
                        lookup.isPending ||
                        cnpjInput.toUpperCase().replace(/[^0-9A-Z]/g, '').length !== 14
                      }
                    >
                      {lookup.isPending ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Search className="h-4 w-4" />
                      )}
                      Buscar
                    </Button>
                  </div>
                </div>

                {cached && (
                  <div className="rounded-md border border-primary/30 bg-primary/5 p-2.5 text-xs flex items-center gap-2">
                    <ShieldCheck className="h-3.5 w-3.5 text-primary" />
                    <span>
                      Dados em cache
                      {cached.at ? ` desde ${new Date(cached.at).toLocaleString('pt-BR')}` : ''} ·
                      sem novo consumo do CNPJá.
                    </span>
                  </div>
                )}

                {cnpjData && (
                  <CnpjaPreview
                    data={cnpjData}
                    empresaExistenteRazao={empresaExistente?.razao_social}
                  />
                )}

                <div className="flex justify-end pt-2">
                  <Button onClick={() => setStep(2)} disabled={!cnpjData}>
                    Avançar
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          </motion.div>
        )}

        {passo === 2 && cnpjData && (
          <motion.div
            key="step-2"
            initial={{ opacity: 0, x: 16 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -16 }}
            transition={{ duration: 0.2 }}
          >
            <Card className="bg-card/50 backdrop-blur border-border/60">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Building2 className="h-5 w-5 text-primary" />
                  2. Confirmar empresa
                </CardTitle>
                <CardDescription>
                  Vincule a uma empresa existente ou crie uma nova com os dados consultados.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label>Empresa existente</Label>
                  <QueryErrorState
                    queries={empresasQuery}
                    title="Não foi possível carregar as empresas"
                  />
                  <Select
                    value={empresaSelecionadaId}
                    onValueChange={setEmpresaSelecionadaId}
                    disabled={empresasQuery.isLoading || empresasQuery.isError}
                  >
                    <SelectTrigger aria-label="Empresa existente">
                      <SelectValue
                        placeholder={
                          empresasQuery.isLoading
                            ? 'Carregando empresas...'
                            : 'Selecione uma empresa...'
                        }
                      />
                    </SelectTrigger>
                    <SelectContent>
                      {empresasAtivas.map((e) => (
                        <SelectItem key={e.id} value={e.id}>
                          {e.razao_social} {e.cnpj ? `— ${e.cnpj}` : ''}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <Separator />

                <div className="rounded-lg border border-dashed border-border/60 p-4 space-y-3">
                  <p className="text-sm font-medium">Ou criar nova empresa com dados do CNPJá</p>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm">
                    <InfoRow label="Razão social" value={cnpjData.razaoSocial} />
                    <InfoRow label="CNPJ" value={cnpjData.cnpj} mono />
                    <InfoRow label="Regime atual" value={regimeLabel(cnpjData.regimeAtual)} />
                    <InfoRow label="CNAE principal" value={cnpjData.cnaePrincipal?.codigo || '—'} />
                  </div>
                  <CnaeCatalogoInfo
                    resolucao={resolucaoCnae}
                    digitos={(cnpjData.cnaePrincipal?.codigo || '').replace(/\D/g, '').length}
                  />

                  <Button
                    variant="outline"
                    onClick={handleCriarEmpresa}
                    disabled={
                      criarEmpresa.isPending ||
                      empresasQuery.isLoading ||
                      empresasQuery.isError ||
                      !!empresaExistente
                    }
                  >
                    {criarEmpresa.isPending ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Building2 className="h-4 w-4" />
                    )}
                    {empresaExistente ? 'Empresa já cadastrada' : 'Criar empresa'}
                  </Button>
                  {empresaDesativada && (
                    <p className="text-xs text-warning">
                      Este CNPJ pertence a uma empresa desativada. Reative-a em Empresas antes de
                      continuar.
                    </p>
                  )}
                </div>

                <div className="flex justify-between pt-2">
                  <Button variant="ghost" onClick={() => setStep(1)}>
                    Voltar
                  </Button>
                  <Button onClick={() => setStep(3)} disabled={!empresaSelecionadaId}>
                    Avançar
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          </motion.div>
        )}

        {passo === 3 && (
          <StepImportarHistorico
            key="step-3"
            empresaId={empresaSelecionadaId}
            onVoltar={() => setStep(2)}
            onAvancar={() => setStep(4)}
            onPular={() => setStep(4)}
          />
        )}

        {passo === 4 && (
          <motion.div
            key="step-4"
            initial={{ opacity: 0, x: 16 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -16 }}
            transition={{ duration: 0.2 }}
          >
            <StepConvidarContador
              empresaId={empresaSelecionadaId}
              onConcluir={handleConcluir}
              onPular={handleConcluir}
            />
            <div className="mt-3">
              <Button variant="ghost" size="sm" onClick={() => setStep(3)}>
                Voltar
              </Button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
