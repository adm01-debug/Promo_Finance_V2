/**
 * Diálogos da chave PIX do fornecedor. Separados do card só por tamanho; as
 * regras continuam no banco (ver `src/hooks/useChavesPixFornecedor.ts`).
 */
import { useEffect, useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Alert, AlertDescription } from '@/components/ui/alert';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Video } from 'lucide-react';
import {
  MIN_REF_VIDEO,
  TIPOS_CHAVE_PIX,
  somenteDigitos,
  useCadastrarChavePix,
  useValidarChavePix,
  type ChavePixFornecedor,
  type TipoChavePix,
} from '@/hooks/useChavesPixFornecedor';

const ROTULO_TIPO: Record<TipoChavePix, string> = {
  CNPJ: 'CNPJ',
  CPF: 'CPF',
  EMAIL: 'E-mail',
  PHONE: 'Telefone',
  EVP: 'Aleatória (EVP)',
};

interface CadastrarChavePixDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  fornecedorId: string;
  fornecedorNome: string;
  /** Só dígitos. O banco recusa titular diferente deste valor. */
  cnpjFornecedor: string;
  temChaveVigente: boolean;
}

export function CadastrarChavePixDialog({
  open,
  onOpenChange,
  fornecedorId,
  fornecedorNome,
  cnpjFornecedor,
  temChaveVigente,
}: CadastrarChavePixDialogProps) {
  const [tipo, setTipo] = useState<TipoChavePix>('CNPJ');
  const [chave, setChave] = useState('');
  const cadastrar = useCadastrarChavePix();

  // Reabrir o diálogo não deve mostrar o que foi digitado na tentativa anterior.
  useEffect(() => {
    if (open) {
      setTipo('CNPJ');
      setChave(cnpjFornecedor);
    }
  }, [open, cnpjFornecedor]);

  const chaveLimpa = chave.trim();
  const podeEnviar = chaveLimpa.length > 0 && !!cnpjFornecedor && !cadastrar.isPending;

  const enviar = () => {
    cadastrar.mutate(
      {
        fornecedorId,
        chavePix: chaveLimpa,
        tipoChave: tipo,
        titularDocumento: cnpjFornecedor,
      },
      { onSuccess: () => onOpenChange(false) }
    );
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{temChaveVigente ? 'Trocar chave PIX' : 'Cadastrar chave PIX'}</DialogTitle>
          <DialogDescription>
            Fornecedor {fornecedorNome}. O titular da chave é sempre o CNPJ dele — chave de terceiro
            é recusada pelo banco.
          </DialogDescription>
        </DialogHeader>

        {temChaveVigente && (
          <Alert variant="error">
            <AlertDescription>
              Cadastrar uma nova chave <strong>revoga a atual na mesma operação</strong> e a nova
              entra como pendente, exigindo validação em videochamada antes de qualquer pagamento.
            </AlertDescription>
          </Alert>
        )}

        <div className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="pix-tipo">Tipo da chave</Label>
            <Select value={tipo} onValueChange={(v) => setTipo(v as TipoChavePix)}>
              <SelectTrigger id="pix-tipo">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {TIPOS_CHAVE_PIX.map((t) => (
                  <SelectItem key={t} value={t}>
                    {ROTULO_TIPO[t]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="pix-chave">Chave</Label>
            <Input
              id="pix-chave"
              value={chave}
              onChange={(e) => setChave(e.target.value)}
              placeholder={
                tipo === 'EVP' ? 'chave aleatória do banco do fornecedor' : 'valor da chave'
              }
              autoComplete="off"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="pix-titular">Titular (CNPJ do fornecedor)</Label>
            <Input id="pix-titular" value={somenteDigitos(cnpjFornecedor)} readOnly disabled />
            <p className="text-xs text-muted-foreground">
              Fixo de propósito: a função do banco compara este valor com o CNPJ do fornecedor e
              recusa a divergência.
            </p>
          </div>
        </div>

        <DialogFooter>
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={cadastrar.isPending}
          >
            Cancelar
          </Button>
          <Button onClick={enviar} disabled={!podeEnviar}>
            {cadastrar.isPending
              ? 'Cadastrando...'
              : temChaveVigente
                ? 'Revogar e cadastrar'
                : 'Cadastrar'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

interface ValidarChavePixDialogProps {
  chave: ChavePixFornecedor | null;
  onOpenChange: (open: boolean) => void;
}

export function ValidarChavePixDialog({ chave, onOpenChange }: ValidarChavePixDialogProps) {
  const [ref, setRef] = useState('');
  const validar = useValidarChavePix();

  useEffect(() => {
    if (chave) setRef('');
  }, [chave]);

  const refLimpa = ref.trim();
  const refCurta = refLimpa.length > 0 && refLimpa.length < MIN_REF_VIDEO;
  const podeEnviar = refLimpa.length >= MIN_REF_VIDEO && !validar.isPending;

  const enviar = () => {
    if (!chave) return;
    validar.mutate(
      { chaveId: chave.id, fornecedorId: chave.fornecedor_id, videoValidacaoRef: refLimpa },
      { onSuccess: () => onOpenChange(false) }
    );
  };

  return (
    <Dialog open={!!chave} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Validar chave PIX</DialogTitle>
          <DialogDescription>
            A validação é o que libera pagamento nesta chave. Registre a videochamada gravada em que
            o fornecedor confirmou a chave.
          </DialogDescription>
        </DialogHeader>

        {chave && (
          <div className="rounded-md border p-3 text-sm">
            <span className="text-muted-foreground">{chave.tipo_chave}: </span>
            <span className="font-mono break-all">{chave.chave_pix}</span>
          </div>
        )}

        <div className="space-y-2">
          <Label htmlFor="pix-video">Referência da videochamada</Label>
          <Input
            id="pix-video"
            value={ref}
            onChange={(e) => setRef(e.target.value)}
            placeholder="link da gravação ou identificador do arquivo"
            autoComplete="off"
          />
          {refCurta && (
            <p className="text-xs text-destructive">
              Mínimo de {MIN_REF_VIDEO} caracteres — é o que o banco exige para aceitar a validação.
            </p>
          )}
          <p className="flex items-center gap-1 text-xs text-muted-foreground">
            <Video className="h-3 w-3" /> Fica gravado em <code>video_validacao_ref</code> junto com
            quem validou e quando.
          </p>
        </div>

        <DialogFooter>
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={validar.isPending}
          >
            Cancelar
          </Button>
          <Button onClick={enviar} disabled={!podeEnviar}>
            {validar.isPending ? 'Validando...' : 'Validar chave'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
