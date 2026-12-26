// Edge Function: upload-anexo
// Proxy de upload para o bucket `financeiro`: valida magic bytes no
// servidor (o cliente faz a mesma checagem só por UX — quem chama o HTTP
// direto pula o front), grava via service_role e registra a linha em
// `anexos_financeiros`. A policy restritiva na migration 20261002 bloqueia
// INSERT direto do role `authenticated` no bucket, então esta função é a
// única porta de escrita.

import { createClient } from 'npm:@supabase/supabase-js@2.49.4';
import { exigirUsuario } from '../_shared/auth-guard.ts';
import { corsHeadersPara } from '../_shared/cors.ts';
import {
  detectarTipo,
  diretorioCentralZipRemoto,
  entradasDiretorioCentral,
  validarMagicBytesServidor,
  validarZipDiretorioCompleto,
} from '../_shared/magic-bytes.ts';
import { createLogger } from '../_shared/logger.ts';
import { problem, type CodigoErro } from '../_shared/http-errors.ts';
import { withEdgeObservability } from '../_shared/edge-observability.ts';
import type { SupabaseClient } from 'npm:@supabase/supabase-js@2.49.4';
import { erroDoUpload, RequestSchema } from './schema.ts';
const log = createLogger('upload-anexo');

/** E-160: dependências injetáveis (guard de usuário e client de serviço). */
export interface DepsUploadAnexo {
  exigirUsuario: typeof exigirUsuario;
  supabase: () => SupabaseClient;
}

const depsPadrao: DepsUploadAnexo = {
  exigirUsuario,
  supabase: () =>
    createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
      auth: { persistSession: false, autoRefreshToken: false },
    }),
};

const BUCKET = 'financeiro';

/**
 * Erro no envelope canônico (E-157). `codigo` segue legível em `reason`;
 * entrada inválida é 422 (VALIDATION_ERROR) e 413/415 mantêm o status específico.
 */
function erro(
  req: Request,
  status: number,
  codigo: string,
  mensagem: string,
  campos: unknown = undefined
): Response {
  const code: CodigoErro =
    status === 405 ? 'METHOD_NOT_ALLOWED' : status >= 500 ? 'INTERNAL' : 'VALIDATION_ERROR';
  return problem(req, code, mensagem, campos, { reason: codigo }, status);
}

async function processar(req: Request, deps: DepsUploadAnexo): Promise<Response> {
  const corsHeaders = corsHeadersPara(req);
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }
  if (req.method !== 'POST') {
    return erro(req, 405, 'method_not_allowed', 'Apenas POST.');
  }

  try {
    const auth = await deps.exigirUsuario(req);
    if (!auth.ok) return auth.resposta;
    const { userId } = auth.dados;

    // Corpo que não é multipart/form-data era 500 (exceção do parser).
    const form = await req.formData().catch(() => null);
    if (!form)
      return erro(req, 422, 'form_invalido', 'Envie multipart/form-data.', [
        { path: '$', message: 'Envie multipart/form-data.', code: 'invalid_form' },
      ]);

    // E-167: contrato do multipart em Zod (schema.ts), com os mesmos
    // status/códigos de antes — o front lê `error` para a mensagem.
    const validacao = RequestSchema.safeParse({
      arquivo: form.get('arquivo'),
      entidade_tipo: String(form.get('entidade_tipo') ?? ''),
      entidade_id: String(form.get('entidade_id') ?? ''),
      // Ausente = 'documento' (comportamento de sempre).
      finalidade: form.get('finalidade') ?? undefined,
    });
    if (!validacao.success) {
      const falha = erroDoUpload(validacao.error.issues);
      return erro(req, falha.status, falha.codigo, falha.mensagem, validacao.error);
    }
    const {
      arquivo,
      entidade_tipo: entidadeTipo,
      entidade_id: entidadeId,
      finalidade,
    } = validacao.data;

    // 32 KiB: mesma janela do validador do front — precisa cobrir as
    // primeiras entradas do zip para identificar pacotes de escritório.
    const head = new Uint8Array(await arquivo.slice(0, 32768).arrayBuffer());
    const erroConteudo = validarMagicBytesServidor(arquivo.name, head);
    if (erroConteudo) {
      return erro(req, 415, 'conteudo_invalido', erroConteudo);
    }
    // RB-011: comprovante de pagamento é PDF ou imagem — nada de zip, texto ou XML.
    if (
      finalidade === 'comprovante_pagamento' &&
      !['pdf', 'png', 'jpeg'].includes(detectarTipo(head))
    ) {
      return erro(req, 415, 'conteudo_invalido', 'Comprovante precisa ser PDF, PNG ou JPEG.');
    }

    // Zip: a janela de 32 KiB cobre só as ~40 primeiras entradas — um JAR
    // renomeado com META-INF depois delas passaria. O diretório central, na
    // cauda do arquivo, lista TODAS as entradas; sem ele, falha fechado.
    if (detectarTipo(head) === 'zip') {
      // Janela da cauda: EOCD (22 B) + comentário máximo (65.535 B) +
      // ZIP64 locator (20 B) + EOCD64 mínimo (56 B) + margem p/ setor
      // extensível do EOCD64 — sem a margem, um zip64 com comentário
      // grande deixaria o registro EOCD64 fora da janela e o parser
      // rejeitaria um arquivo válido.
      const tail = new Uint8Array(
        await arquivo.slice(Math.max(0, arquivo.size - 69_729)).arrayBuffer()
      );
      // Se o EOCD64 ficar fora da janela (comentário + setor extensível
      // grandes), a variante remota faz uma segunda leitura pontual de
      // 56 B no offset declarado pelo locator.
      const dir = await diretorioCentralZipRemoto(tail, arquivo.size, async (off, tam) => {
        return new Uint8Array(await arquivo.slice(off, off + tam).arrayBuffer());
      });
      if (!dir) {
        return erro(req, 415, 'conteudo_invalido', 'Zip sem diretório central legível.');
      }
      const cd = new Uint8Array(
        await arquivo.slice(dir.offset, dir.offset + dir.tamanho).arrayBuffer()
      );
      const entradas = entradasDiretorioCentral(cd);
      if (!entradas) {
        return erro(
          req,
          415,
          'conteudo_invalido',
          'Diretório do zip excede o limite inspecionável.'
        );
      }
      const erroZip = validarZipDiretorioCompleto(arquivo.name, entradas);
      if (erroZip) {
        return erro(req, 415, 'conteudo_invalido', erroZip);
      }
    }

    const supabase = deps.supabase();

    // entidade_id é só um UUID — sem a checagem abaixo qualquer usuário
    // autenticado anexaria arquivo a uma entidade de outra empresa (IDOR).
    const { data: entidade } = await supabase
      .from(entidadeTipo)
      .select('empresa_id')
      .eq('id', entidadeId)
      .maybeSingle();
    if (!entidade?.empresa_id) {
      return erro(req, 403, 'sem_acesso', 'Entidade inexistente ou fora das empresas do usuário.');
    }
    // Vínculo ativo + papel de escrita na empresa da entidade:
    // `visualizador` e `contador` são somente leitura
    // (docs/MATRIZ_PAPEIS.md) e o service_role abaixo não passa por RLS —
    // allowlist positiva, nunca denylist de papel.
    const PAPEIS_ESCRITA = new Set(['admin', 'financeiro', 'operacional']);
    const { data: vinculo } = await supabase
      .from('user_empresas')
      .select('role')
      .eq('user_id', userId)
      .eq('empresa_id', entidade.empresa_id)
      .eq('ativo', true)
      .maybeSingle();
    if (!vinculo || !PAPEIS_ESCRITA.has(vinculo.role)) {
      return erro(req, 403, 'sem_acesso', 'Entidade inexistente ou fora das empresas do usuário.');
    }

    const ext = arquivo.name.split('.').pop()?.toLowerCase() ?? 'bin';
    // O path usa a forma canônica (minúsculas) do UUID — uuid::text no
    // Postgres também gera minúsculas, e as policies de RLS do bucket
    // resolvem a entidade comparando com esse segmento.
    const caminho = `${entidadeTipo}/${entidadeId.toLowerCase()}/${crypto.randomUUID()}.${ext}`;

    const { error: erroUpload } = await supabase.storage.from(BUCKET).upload(caminho, arquivo, {
      contentType: arquivo.type || 'application/octet-stream',
    });
    if (erroUpload) {
      log.error('falha no upload ao storage', {
        caminho,
        erro: erroUpload.message,
      });
      return erro(req, 500, 'upload_falhou', 'Falha ao gravar o arquivo.');
    }

    // Bucket privado: não existe URL pública — persistir a de
    // `/object/public/` seria guardar um link já quebrado. O endereço
    // interno (`/<bucket>/<caminho>`) é o locator parseável por
    // caminhoNoStorage; o download gera URL assinada na hora a partir do
    // storage_path.
    const enderecoObjeto = `/${BUCKET}/${caminho}`;

    const { error: erroInsert } = await supabase.from('anexos_financeiros').insert({
      entidade_id: entidadeId,
      entidade_tipo: entidadeTipo,
      empresa_id: entidade.empresa_id,
      nome_arquivo: arquivo.name,
      mime_type: arquivo.type,
      tamanho_bytes: arquivo.size,
      url: enderecoObjeto,
      url_publica: null,
      storage_path: caminho,
      user_id: userId,
      // Só o comprovante manda a coluna nova (migration RB-011): o upload de
      // documento segue idêntico mesmo se a edge subir antes da migration.
      ...(finalidade === 'comprovante_pagamento' ? { finalidade } : {}),
    });

    if (erroInsert) {
      // Sem a linha o arquivo fica invisível na tela e imorrível — desfaz
      // o upload para não deixar órfão no bucket.
      await supabase.storage.from(BUCKET).remove([caminho]);
      log.error('falha ao registrar anexo', {
        caminho,
        erro: erroInsert.message,
      });
      return erro(req, 500, 'registro_falhou', 'Falha ao registrar o anexo.');
    }

    log.info('anexo registrado', { caminho, tamanho: arquivo.size });
    return new Response(JSON.stringify({ url: enderecoObjeto, caminho }), {
      status: 200,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (e) {
    log.error('erro inesperado', {
      erro: e instanceof Error ? e.message : String(e),
    });
    return erro(req, 500, 'erro_interno', 'Erro interno.');
  }
}

/** E-160: handler testável em memória (deps injetáveis). */
export function createHandler(deps: DepsUploadAnexo = depsPadrao) {
  return (req: Request) => processar(req, deps);
}

export const handler = createHandler();

if (import.meta.main) {
  Deno.serve(withEdgeObservability('upload-anexo', handler));
}
