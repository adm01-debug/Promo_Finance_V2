import { z } from '../_shared/zod.ts';
import type { ZodIssue } from '../_shared/zod.ts';

/** E-167: campos do multipart do `upload-anexo` (src/components/financeiro/AnexoList.tsx). */
export const TAMANHO_MAX = 10 * 1024 * 1024;
export const ENTIDADES = ['contas_pagar', 'contas_receber', 'movimentacoes'] as const;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** `tipo/subtipo` opcionalmente com parâmetros; vazio é aceito (o navegador às vezes não sabe). */
const MIME_RE = /^$|^[\w.+-]+\/[\w.+-]+(\s*;.*)?$/;

/**
 * Status/código de cada violação. Entrada inválida é 422 (E-158); 413/415
 * mantêm o status específico. `codigo` sai em `reason` do envelope (E-157).
 */
export interface ErroCampo {
  status: number;
  codigo: string;
  mensagem: string;
}

export const RequestSchema = z.object({
  arquivo: z
    .instanceof(File, { message: 'Campo "arquivo" é obrigatório.' })
    .superRefine((arquivo, ctx) => {
      if (arquivo.size === 0 || arquivo.size > TAMANHO_MAX) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Arquivo vazio ou acima de 10MB.',
          params: { status: 413, codigo: 'arquivo_tamanho' },
        });
      } else if (!MIME_RE.test(arquivo.type)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Tipo MIME do arquivo inválido.',
          params: { status: 415, codigo: 'conteudo_invalido' },
        });
      }
    }),
  entidade_tipo: z.enum(ENTIDADES, {
    errorMap: () => ({ message: 'entidade_tipo fora da lista aceita.' }),
  }),
  entidade_id: z.string().regex(UUID_RE, 'entidade_id precisa ser UUID.'),
});

export type RequestUploadAnexo = z.infer<typeof RequestSchema>;

/**
 * Primeira violação na ordem em que o handler checava (arquivo ausente,
 * entidade_tipo, entidade_id, depois tamanho/MIME).
 */
export function erroDoUpload(issues: ZodIssue[]): ErroCampo {
  const ordem = (i: ZodIssue) => {
    const campo = String(i.path[0] ?? '');
    if (campo === 'arquivo') return i.code === 'custom' ? 3 : 0;
    return campo === 'entidade_tipo' ? 1 : 2;
  };
  const issue = [...issues].sort((a, b) => ordem(a) - ordem(b))[0];
  const params = (issue as { params?: { status?: number; codigo?: string } }).params;
  if (params?.status && params.codigo) {
    return { status: params.status, codigo: params.codigo, mensagem: issue.message };
  }
  if (issue.path[0] === 'arquivo') {
    return { status: 422, codigo: 'arquivo_ausente', mensagem: 'Campo "arquivo" é obrigatório.' };
  }
  return { status: 422, codigo: 'entidade_invalida', mensagem: issue.message };
}
