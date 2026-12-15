import { useEffect, useState } from 'react';

import { Button } from '@/components/ui/button';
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
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';

import { validarCondicao, type RiskRule, type RiskRuleInput } from '@/hooks/financial/useRiskRules';

interface Props {
  aberto: boolean;
  onFechar: () => void;
  onSalvar: (input: RiskRuleInput) => void;
  salvando: boolean;
  regra: RiskRule | null;
}

export function RegraRiscoDialog({ aberto, onFechar, onSalvar, salvando, regra }: Props) {
  const [nome, setNome] = useState('');
  const [descricao, setDescricao] = useState('');
  const [condicao, setCondicao] = useState('');
  const [impacto, setImpacto] = useState('0');
  const [ativa, setAtiva] = useState(true);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    if (!aberto) return;
    setErro(null);
    setNome(regra?.name ?? '');
    setDescricao(regra?.description ?? '');
    setCondicao(regra ? JSON.stringify(regra.condition, null, 2) : '{\n  \n}');
    setImpacto(String(regra?.score_impact ?? 0));
    setAtiva(regra ? regra.is_active !== false : true);
  }, [aberto, regra]);

  const submeter = () => {
    if (!nome.trim()) return setErro('Dê um nome à regra.');
    const numero = Number(impacto.replace(',', '.'));
    if (impacto.trim() === '' || !Number.isFinite(numero))
      return setErro('Informe o impacto no score como número.');
    const validacao = validarCondicao(condicao);
    if (!validacao.ok) return setErro(validacao.erro);

    setErro(null);
    onSalvar({
      name: nome.trim(),
      description: descricao.trim() || null,
      condition: validacao.valor,
      score_impact: numero,
      is_active: ativa,
    });
  };

  return (
    <Dialog open={aberto} onOpenChange={(v) => !v && onFechar()}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>{regra ? 'Editar regra de risco' : 'Nova regra de risco'}</DialogTitle>
          <DialogDescription>
            A regra fica gravada por empresa em `risk_rules`: nome, condição em JSON e impacto no
            score.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="risco-nome">Nome</Label>
            <Input
              id="risco-nome"
              value={nome}
              onChange={(e) => setNome(e.target.value)}
              placeholder="Ex.: Atraso recorrente"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="risco-descricao">Descrição</Label>
            <Textarea
              id="risco-descricao"
              value={descricao}
              onChange={(e) => setDescricao(e.target.value)}
              rows={2}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="risco-condicao">Condição (JSON)</Label>
            <Textarea
              id="risco-condicao"
              value={condicao}
              onChange={(e) => setCondicao(e.target.value)}
              rows={6}
              className="font-mono text-xs"
              spellCheck={false}
            />
          </div>

          <div className="grid grid-cols-1 items-end gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="risco-impacto">Impacto no score</Label>
              <Input
                id="risco-impacto"
                inputMode="decimal"
                value={impacto}
                onChange={(e) => setImpacto(e.target.value)}
              />
            </div>
            <div className="flex items-center gap-2 pb-2">
              <Switch id="risco-ativa" checked={ativa} onCheckedChange={setAtiva} />
              <Label htmlFor="risco-ativa">Regra ativa</Label>
            </div>
          </div>

          {erro && (
            <p role="alert" className="text-sm text-destructive">
              {erro}
            </p>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onFechar} disabled={salvando}>
            Cancelar
          </Button>
          <Button onClick={submeter} disabled={salvando}>
            {salvando ? 'Salvando…' : 'Salvar regra'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
