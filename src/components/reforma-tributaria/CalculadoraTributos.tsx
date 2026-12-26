// CALCULADORA DE TRIBUTOS IBS/CBS/IS
// Cálculo em tempo real para operações

import { useState, useMemo } from 'react';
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
import { Separator } from '@/components/ui/separator';
import { Switch } from '@/components/ui/switch';
import { Calculator, AlertTriangle, Info } from 'lucide-react';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import useReformaTributaria from '@/hooks/useReformaTributaria';
import { ResultadoTributos } from './ResultadoTributos';
import { TipoOperacao, RegimeEspecial, CategoriaIS } from '@/types/reforma-tributaria';
import { DadosOperacao } from '@/lib/reforma-tributaria-calculator';

const UFS_BRASIL = [
  'AC',
  'AL',
  'AP',
  'AM',
  'BA',
  'CE',
  'DF',
  'ES',
  'GO',
  'MA',
  'MT',
  'MS',
  'MG',
  'PA',
  'PB',
  'PR',
  'PE',
  'PI',
  'RJ',
  'RN',
  'RS',
  'RO',
  'RR',
  'SC',
  'SP',
  'SE',
  'TO',
];

const ALIQUOTAS_CAMPOS = [
  { chave: 'ICMS', rotulo: 'ICMS (%)', padrao: '18' },
  { chave: 'ISS', rotulo: 'ISS (%)', padrao: '5' },
  { chave: 'PIS', rotulo: 'PIS (%)', padrao: '1,65' },
  { chave: 'COFINS', rotulo: 'COFINS (%)', padrao: '7,6' },
] as const;

function numeroOuUndefined(valor: string): number | undefined {
  const normalizado = valor.trim().replace(',', '.');
  if (!normalizado) return undefined;
  const numero = Number(normalizado);
  return Number.isFinite(numero) && numero >= 0 ? numero : undefined;
}

export function CalculadoraTributos() {
  const { anoReferencia, calcularTributos, regimesEspeciais, impostosSeletivos, faseAtual } =
    useReformaTributaria();

  // Estado do formulário
  const [valorOperacao, setValorOperacao] = useState<number>(10000);
  const [tipoOperacao, setTipoOperacao] = useState<TipoOperacao>('venda');
  const [ufOrigem, setUfOrigem] = useState('SP');
  const [ufDestino, setUfDestino] = useState('RJ');
  const [cfop, setCfop] = useState('5102');
  const [ncm, setNcm] = useState('');
  const [regimeEspecial, setRegimeEspecial] = useState<RegimeEspecial>('nenhum');
  const [categoriaIS, setCategoriaIS] = useState<CategoriaIS | undefined>();
  const [aliquotaISCustomizada, setAliquotaISCustomizada] = useState<number>(0);
  const [isExportacao, setIsExportacao] = useState(false);
  // Em branco significa "usar o padrão do motor", que sinaliza o que presumiu.
  const [aliquotas, setAliquotas] = useState({ ICMS: '', ISS: '', PIS: '', COFINS: '' });

  // Cálculo em tempo real
  const resultado = useMemo(() => {
    const dados: DadosOperacao = {
      valorOperacao,
      tipoOperacao,
      ufOrigem,
      ufDestino,
      cfop,
      ncm: ncm || undefined,
      regimeEspecial,
      categoriaIS,
      aliquotaISCustomizada: categoriaIS ? aliquotaISCustomizada : undefined,
      isExportacao,
      aliquotaICMS: numeroOuUndefined(aliquotas.ICMS),
      aliquotaISS: numeroOuUndefined(aliquotas.ISS),
      aliquotaPIS: numeroOuUndefined(aliquotas.PIS),
      aliquotaCOFINS: numeroOuUndefined(aliquotas.COFINS),
    };
    return calcularTributos(dados);
  }, [
    valorOperacao,
    tipoOperacao,
    ufOrigem,
    ufDestino,
    cfop,
    ncm,
    regimeEspecial,
    categoriaIS,
    aliquotaISCustomizada,
    isExportacao,
    aliquotas,
    calcularTributos,
  ]);

  return (
    <div className="grid gap-6 md:grid-cols-2">
      {/* Formulário de Entrada */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Calculator className="h-5 w-5" />
            Dados da Operação
          </CardTitle>
          <CardDescription>Informe os dados para cálculo dos tributos</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Valor */}
          <div className="space-y-2">
            <Label htmlFor="valor">Valor da Operação (R$)</Label>
            <Input
              id="valor"
              type="number"
              value={valorOperacao}
              onChange={(e) => setValorOperacao(Number(e.target.value))}
              min={0}
              step={100}
            />
          </div>

          {/* Tipo de Operação */}
          <div className="space-y-2">
            <Label>Tipo de Operação</Label>
            <Select value={tipoOperacao} onValueChange={(v) => setTipoOperacao(v as TipoOperacao)}>
              <SelectTrigger aria-label="Tipo de Operação">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="venda">Venda de Mercadoria</SelectItem>
                <SelectItem value="compra">Compra de Mercadoria</SelectItem>
                <SelectItem value="servico_prestado">Serviço Prestado</SelectItem>
                <SelectItem value="servico_tomado">Serviço Tomado</SelectItem>
                <SelectItem value="importacao">Importação</SelectItem>
                <SelectItem value="exportacao">Exportação</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* UF Origem e Destino */}
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>UF Origem</Label>
              <Select value={ufOrigem} onValueChange={setUfOrigem}>
                <SelectTrigger aria-label="UF Origem">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {UFS_BRASIL.map((uf) => (
                    <SelectItem key={uf} value={uf}>
                      {uf}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>UF Destino</Label>
              <Select value={ufDestino} onValueChange={setUfDestino}>
                <SelectTrigger aria-label="UF Destino">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {UFS_BRASIL.map((uf) => (
                    <SelectItem key={uf} value={uf}>
                      {uf}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* CFOP e NCM */}
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="cfop">CFOP</Label>
              <Input
                id="cfop"
                value={cfop}
                onChange={(e) => setCfop(e.target.value)}
                maxLength={4}
                placeholder="5102"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="ncm">NCM (opcional)</Label>
              <Input
                id="ncm"
                value={ncm}
                onChange={(e) => setNcm(e.target.value)}
                maxLength={8}
                placeholder="00000000"
              />
            </div>
          </div>

          {/* Alíquotas dos tributos atuais */}
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <span className="text-sm font-medium leading-none">
                Alíquotas dos tributos atuais
              </span>
              <TooltipProvider>
                <Tooltip>
                  <TooltipTrigger aria-label="Mais informações">
                    <Info className="h-4 w-4 text-muted-foreground" />
                  </TooltipTrigger>
                  <TooltipContent className="max-w-sm">
                    <p>
                      ICMS, ISS, PIS e COFINS são usados no cálculo do período de transição. Em
                      branco, o sistema usa o padrão nacional e avisa no resultado quais alíquotas
                      foram presumidas.
                    </p>
                  </TooltipContent>
                </Tooltip>
              </TooltipProvider>
            </div>
            <p className="text-xs text-muted-foreground">
              Em branco usa o padrão: ICMS 18%, ISS 5%, PIS 1,65% e COFINS 7,6%.
            </p>
            <div className="grid grid-cols-2 gap-4">
              {ALIQUOTAS_CAMPOS.map((campo) => (
                <div key={campo.chave} className="space-y-2">
                  <Label htmlFor={`aliquota-${campo.chave}`}>{campo.rotulo}</Label>
                  <Input
                    id={`aliquota-${campo.chave}`}
                    type="number"
                    min={0}
                    step="0.01"
                    inputMode="decimal"
                    placeholder={campo.padrao}
                    value={aliquotas[campo.chave]}
                    onChange={(e) =>
                      setAliquotas((atual) => ({ ...atual, [campo.chave]: e.target.value }))
                    }
                  />
                </div>
              ))}
            </div>
          </div>

          <Separator />

          {/* Regime Especial */}
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <Label>Regime Especial</Label>
              <TooltipProvider>
                <Tooltip>
                  <TooltipTrigger aria-label="Mais informações">
                    <Info className="h-4 w-4 text-muted-foreground" />
                  </TooltipTrigger>
                  <TooltipContent className="max-w-sm">
                    <p>Regimes com alíquotas diferenciadas conforme LC 214/2025</p>
                  </TooltipContent>
                </Tooltip>
              </TooltipProvider>
            </div>
            <Select
              value={regimeEspecial}
              onValueChange={(v) => setRegimeEspecial(v as RegimeEspecial)}
            >
              <SelectTrigger aria-label="Selecione se aplicável">
                <SelectValue placeholder="Selecione se aplicável" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="nenhum">Nenhum (alíquota padrão)</SelectItem>
                {regimesEspeciais.map((regime) => (
                  <SelectItem key={regime.regime} value={regime.regime}>
                    {regime.descricao} ({regime.reducaoAliquotaCBS}% redução)
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Imposto Seletivo */}
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <Label>Imposto Seletivo (IS)</Label>
              <TooltipProvider>
                <Tooltip>
                  <TooltipTrigger aria-label="Mais informações">
                    <AlertTriangle className="h-4 w-4 text-imposto-seletivo" />
                  </TooltipTrigger>
                  <TooltipContent className="max-w-sm">
                    <p>Incide sobre produtos nocivos à saúde ou meio ambiente</p>
                  </TooltipContent>
                </Tooltip>
              </TooltipProvider>
            </div>
            <Select
              value={categoriaIS || 'nenhum'}
              onValueChange={(v) => setCategoriaIS(v === 'nenhum' ? undefined : (v as CategoriaIS))}
            >
              <SelectTrigger aria-label="Selecione se aplicável">
                <SelectValue placeholder="Selecione se aplicável" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="nenhum">Não incide IS</SelectItem>
                {impostosSeletivos.map((is) => (
                  <SelectItem key={is.categoria} value={is.categoria}>
                    {is.descricao} ({is.fundamentoLegal})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {categoriaIS && (
              <div className="space-y-1">
                <Label htmlFor="aliquota-is" className="text-xs text-muted-foreground">
                  Alíquota do IS (%) — lei ainda não fixou valor por categoria, informe a alíquota
                  aplicável
                </Label>
                <Input
                  id="aliquota-is"
                  type="number"
                  min={0}
                  step="0.01"
                  value={aliquotaISCustomizada}
                  onChange={(e) =>
                    setAliquotaISCustomizada(Math.max(0, Number(e.target.value) || 0))
                  }
                />
              </div>
            )}
          </div>

          {/* Exportação */}
          <div className="flex items-center justify-between">
            <div className="space-y-0.5">
              <Label>Operação de Exportação</Label>
              <p className="text-xs text-muted-foreground">Imunidade tributária</p>
            </div>
            <Switch
              aria-label="Operação de Exportação"
              checked={isExportacao}
              onCheckedChange={setIsExportacao}
            />
          </div>
        </CardContent>
      </Card>

      {/* Resultado do Cálculo */}
      <ResultadoTributos
        resultado={resultado}
        anoReferencia={anoReferencia}
        faseAtual={faseAtual}
      />
    </div>
  );
}

export default CalculadoraTributos;
