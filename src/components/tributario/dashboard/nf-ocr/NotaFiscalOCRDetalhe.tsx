import { useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ExternalLink, Pencil, Trash2 } from 'lucide-react';
import { formatCpfCnpj } from '@/lib/formatters';
import type { NotaFiscalOCR } from '@/hooks/useProcessarNFOCR';
import { NotaFiscalOCRForm } from './NotaFiscalOCRForm';
import {
  arquivoLink,
  fmtBRL,
  fmtData,
  impostosNota,
  itensDaNota,
  mensagemDeErro,
  resumoNota,
  statusLabel,
  statusVariant,
} from './nfOcr.utils';

interface Props {
  nf: NotaFiscalOCR | null;
  onClose: () => void;
  podeEditar: boolean;
  podeExcluir: boolean;
  onExcluir: (nf: NotaFiscalOCR) => void;
}

function Campo({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <span className="text-muted-foreground">{label}:</span> {children}
    </div>
  );
}

export function NotaFiscalOCRDetalhe({ nf, onClose, podeEditar, podeExcluir, onExcluir }: Props) {
  const [editando, setEditando] = useState(false);
  const fechar = () => {
    setEditando(false);
    onClose();
  };

  return (
    <Dialog open={!!nf} onOpenChange={(open) => !open && fechar()}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        {nf && (
          <>
            <DialogHeader>
              <DialogTitle>Nota fiscal {resumoNota(nf).numero ?? 's/ número'}</DialogTitle>
              <DialogDescription>
                Dados extraídos por OCR. Confira com o documento original.
              </DialogDescription>
            </DialogHeader>
            {editando ? (
              <NotaFiscalOCRForm nf={nf} onCancel={() => setEditando(false)} onSaved={fechar} />
            ) : (
              <Visualizacao
                nf={nf}
                podeEditar={podeEditar}
                podeExcluir={podeExcluir}
                onEditar={() => setEditando(true)}
                onExcluir={() => onExcluir(nf)}
              />
            )}
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

interface VisProps {
  nf: NotaFiscalOCR;
  podeEditar: boolean;
  podeExcluir: boolean;
  onEditar: () => void;
  onExcluir: () => void;
}

function Visualizacao({ nf, podeEditar, podeExcluir, onEditar, onExcluir }: VisProps) {
  const r = resumoNota(nf);
  const itens = itensDaNota(nf);
  const impostos = impostosNota(nf);
  const link = arquivoLink(nf);
  const erro = mensagemDeErro(nf);

  return (
    <div className="space-y-4 text-sm">
      <div className="flex items-center gap-2">
        <Badge variant={statusVariant(nf.status)}>{statusLabel(nf.status)}</Badge>
        <span className="font-semibold">{fmtBRL(r.valorTotal)}</span>
      </div>
      {erro && (
        <p
          role="alert"
          className="rounded border border-destructive/40 bg-destructive/10 p-2 text-xs"
        >
          {erro}
        </p>
      )}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
        <Campo label="Número / série">
          {r.numero ?? '—'} / {r.serie ?? '—'}
        </Campo>
        <Campo label="Emissão">{fmtData(r.dataEmissao)}</Campo>
        <Campo label="Emitente">{r.emitenteNome ?? '—'}</Campo>
        <Campo label="CNPJ emitente">{r.emitenteCnpj ? formatCpfCnpj(r.emitenteCnpj) : '—'}</Campo>
        <Campo label="Destinatário">{r.destinatarioNome ?? '—'}</Campo>
        <Campo label="CNPJ destinatário">
          {r.destinatarioCnpj ? formatCpfCnpj(r.destinatarioCnpj) : '—'}
        </Campo>
        <div className="sm:col-span-2 break-all">
          <span className="text-muted-foreground">Chave de acesso:</span> {r.chaveAcesso ?? '—'}
        </div>
      </div>

      <section aria-label="Impostos">
        <h4 className="text-xs font-medium text-muted-foreground mb-1">Impostos</h4>
        {impostos.length === 0 ? (
          <p className="text-xs text-muted-foreground">Nenhum imposto informado.</p>
        ) : (
          <ul className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
            {impostos.map((i) => (
              <li key={i.nome} className="rounded bg-muted/20 p-2">
                <span className="text-muted-foreground">{i.nome}</span>
                <div className="font-medium">{fmtBRL(i.valor)}</div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-label="Itens">
        <h4 className="text-xs font-medium text-muted-foreground mb-1">Itens ({itens.length})</h4>
        {itens.length === 0 ? (
          <p className="text-xs text-muted-foreground">Nenhum item extraído.</p>
        ) : (
          <ul className="space-y-1 text-xs">
            {itens.map((it, idx) => (
              <li key={idx} className="flex justify-between gap-2 rounded bg-muted/20 p-2">
                <span className="truncate">
                  {it.descricao}
                  {it.quantidade != null && ` × ${it.quantidade}`}
                </span>
                <span className="font-medium shrink-0">{fmtBRL(it.valorTotal)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-label="Arquivo" className="text-xs">
        <span className="text-muted-foreground">Arquivo:</span> {nf.arquivo_nome ?? '—'}{' '}
        {link ? (
          <a
            href={link}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-primary underline"
          >
            Abrir <ExternalLink className="h-3 w-3" />
          </a>
        ) : (
          <span className="text-muted-foreground">(sem link para o arquivo)</span>
        )}
      </section>

      {(podeEditar || podeExcluir) && (
        <div className="flex justify-end gap-2 pt-2 border-t">
          {podeExcluir && (
            <Button variant="destructive" onClick={onExcluir}>
              <Trash2 className="h-4 w-4 mr-2" /> Excluir
            </Button>
          )}
          {podeEditar && (
            <Button onClick={onEditar}>
              <Pencil className="h-4 w-4 mr-2" /> Corrigir dados
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
