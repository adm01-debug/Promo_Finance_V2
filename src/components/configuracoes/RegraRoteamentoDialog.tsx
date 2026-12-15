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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Plus, Trash2 } from 'lucide-react';

import {
  lerCondicoes,
  type CondicaoRegra,
  type RegraRoteamento,
  type RegraRoteamentoInput,
} from '@/hooks/financial/useRegrasRoteamento';
import {
  rotuloConta,
  rotuloEmpresa,
  type ContaOpcao,
  type EmpresaOpcao,
} from './regra-roteamento.rotulos';

/** Campos e operadores presentes nas regras que já existem em produção. */
const CAMPOS = [
  { valor: 'valor', rotulo: 'Valor do lançamento' },
  { valor: 'uf', rotulo: 'UF' },
] as const;

const OPERADORES: Record<string, { valor: string; rotulo: string }[]> = {
  valor: [
    { valor: '>', rotulo: 'maior que' },
    { valor: '>=', rotulo: 'maior ou igual a' },
    { valor: '<', rotulo: 'menor que' },
    { valor: '<=', rotulo: 'menor ou igual a' },
    { valor: '=', rotulo: 'igual a' },
  ],
  uf: [
    { valor: 'in', rotulo: 'está em' },
    { valor: '=', rotulo: 'igual a' },
  ],
};

function valorParaTexto(valor: unknown): string {
  if (Array.isArray(valor)) return valor.join(', ');
  if (valor == null) return '';
  return String(valor);
}

function textoParaValor(campo: string, operador: string, texto: string): unknown {
  if (campo === 'uf') {
    const ufs = texto
      .split(',')
      .map((u) => u.trim().toUpperCase())
      .filter(Boolean);
    return operador === 'in' ? ufs : (ufs[0] ?? '');
  }
  const numero = Number(texto.replace(',', '.'));
  return Number.isFinite(numero) ? numero : 0;
}

interface Props {
  aberto: boolean;
  onFechar: () => void;
  onSalvar: (input: RegraRoteamentoInput) => void;
  salvando: boolean;
  regra: RegraRoteamento | null;
  empresas: EmpresaOpcao[];
  contas: ContaOpcao[];
  proximaPrioridade: number;
}

export function RegraRoteamentoDialog({
  aberto,
  onFechar,
  onSalvar,
  salvando,
  regra,
  empresas,
  contas,
  proximaPrioridade,
}: Props) {
  const [nome, setNome] = useState('');
  const [empresaId, setEmpresaId] = useState('');
  const [contaId, setContaId] = useState('');
  const [prioridade, setPrioridade] = useState('1');
  const [ativo, setAtivo] = useState(true);
  const [condicoes, setCondicoes] = useState<CondicaoRegra[]>([]);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    if (!aberto) return;
    setErro(null);
    setNome(regra?.nome ?? '');
    setEmpresaId(regra?.empresa_id ?? (empresas.length === 1 ? empresas[0].id : ''));
    setContaId(regra?.conta_bancaria_id ?? '');
    setPrioridade(String(regra?.prioridade ?? proximaPrioridade));
    setAtivo(regra ? regra.ativo !== false : true);
    setCondicoes(regra ? lerCondicoes(regra.condicoes) : []);
  }, [aberto, regra, empresas, proximaPrioridade]);

  const contasDaEmpresa = empresaId
    ? contas.filter((c) => !c.empresa_id || c.empresa_id === empresaId)
    : contas;

  const atualizarCondicao = (indice: number, patch: Partial<CondicaoRegra>) => {
    setCondicoes((atuais) => atuais.map((c, i) => (i === indice ? { ...c, ...patch } : c)));
  };

  const submeter = () => {
    if (!nome.trim()) return setErro('Dê um nome à regra.');
    if (!empresaId) return setErro('Escolha a empresa (CNPJ) da regra.');
    if (condicoes.some((c) => valorParaTexto(c.valor).trim() === ''))
      return setErro('Preencha o valor de cada condição.');

    setErro(null);
    onSalvar({
      empresa_id: empresaId,
      nome: nome.trim(),
      conta_bancaria_id: contaId || null,
      prioridade: Number(prioridade) || 0,
      ativo,
      condicoes,
    });
  };

  return (
    <Dialog open={aberto} onOpenChange={(v) => !v && onFechar()}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>
            {regra ? 'Editar regra de roteamento' : 'Nova regra de roteamento'}
          </DialogTitle>
          <DialogDescription>
            A regra fica gravada em `regras_roteamento_financeiro` e aparece na conta bancária de
            destino.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="regra-nome">Nome</Label>
            <Input
              id="regra-nome"
              value={nome}
              onChange={(e) => setNome(e.target.value)}
              placeholder="Ex.: Roteamento por UF SP/RJ"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="regra-empresa">Empresa (CNPJ)</Label>
              <Select value={empresaId} onValueChange={setEmpresaId}>
                <SelectTrigger id="regra-empresa">
                  <SelectValue placeholder="Selecione a empresa" />
                </SelectTrigger>
                <SelectContent>
                  {empresas.map((e) => (
                    <SelectItem key={e.id} value={e.id}>
                      {rotuloEmpresa(e)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="regra-conta">Conta de destino</Label>
              <Select
                value={contaId || 'nenhuma'}
                onValueChange={(v) => setContaId(v === 'nenhuma' ? '' : v)}
              >
                <SelectTrigger id="regra-conta">
                  <SelectValue placeholder="Sem conta definida" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="nenhuma">Sem conta definida</SelectItem>
                  {contasDaEmpresa.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {rotuloConta(c)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-1 items-end gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="regra-prioridade">Prioridade</Label>
              <Input
                id="regra-prioridade"
                type="number"
                min={0}
                value={prioridade}
                onChange={(e) => setPrioridade(e.target.value)}
              />
            </div>
            <div className="flex items-center gap-2 pb-2">
              <Switch id="regra-ativo" checked={ativo} onCheckedChange={setAtivo} />
              <Label htmlFor="regra-ativo">Regra ativa</Label>
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium leading-none">Condições</p>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                className="h-7 gap-1 px-2 text-xs"
                onClick={() =>
                  setCondicoes((atuais) => [...atuais, { campo: 'valor', operador: '>', valor: 0 }])
                }
              >
                <Plus className="h-3.5 w-3.5" /> Adicionar
              </Button>
            </div>

            {condicoes.length === 0 ? (
              <p className="text-xs text-muted-foreground">
                Sem condição: a regra vale para todos os lançamentos da empresa.
              </p>
            ) : (
              condicoes.map((condicao, indice) => (
                <div key={indice} className="flex items-center gap-2">
                  <Select
                    value={condicao.campo}
                    onValueChange={(campo) =>
                      atualizarCondicao(indice, {
                        campo,
                        operador: OPERADORES[campo]?.[0].valor ?? '=',
                        valor: campo === 'uf' ? [] : 0,
                      })
                    }
                  >
                    <SelectTrigger className="h-9 w-[150px]" aria-label="Campo da condição">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {CAMPOS.map((c) => (
                        <SelectItem key={c.valor} value={c.valor}>
                          {c.rotulo}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>

                  <Select
                    value={condicao.operador}
                    onValueChange={(operador) => atualizarCondicao(indice, { operador })}
                  >
                    <SelectTrigger className="h-9 w-[140px]" aria-label="Operador da condição">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {(OPERADORES[condicao.campo] ?? OPERADORES.valor).map((o) => (
                        <SelectItem key={o.valor} value={o.valor}>
                          {o.rotulo}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>

                  <Input
                    className="h-9"
                    aria-label="Valor da condição"
                    value={valorParaTexto(condicao.valor)}
                    placeholder={condicao.campo === 'uf' ? 'SP, RJ' : '10000'}
                    onChange={(e) =>
                      atualizarCondicao(indice, {
                        valor: textoParaValor(condicao.campo, condicao.operador, e.target.value),
                      })
                    }
                  />

                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    aria-label="Remover condição"
                    className="h-9 w-9 shrink-0 text-destructive"
                    onClick={() => setCondicoes((atuais) => atuais.filter((_, i) => i !== indice))}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              ))
            )}
          </div>

          {erro && <p className="text-sm text-destructive">{erro}</p>}
        </div>

        <DialogFooter>
          <Button type="button" variant="ghost" onClick={onFechar}>
            Cancelar
          </Button>
          <Button type="button" onClick={submeter} disabled={salvando}>
            {salvando ? 'Salvando…' : 'Salvar regra'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
