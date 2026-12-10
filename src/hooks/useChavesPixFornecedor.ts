/**
 * Chave PIX do fornecedor — trava antifraude da #772.
 *
 * As duas funções do banco (`cadastrar_chave_pix_fornecedor`,
 * `validar_chave_pix_fornecedor`) e a tabela `fornecedor_chaves_pix` existem em
 * produção desde a migration `20261213100000_trava_pix_fornecedor_alcada.sql` e
 * **não tinham nenhum chamador**: medido com grep em `src/` dos 13 repositórios
 * do ecossistema e em toda branch/PR aberta do Finance. Este hook é a porta de
 * entrada que faltava.
 *
 * As regras de negócio moram no banco e NÃO são reimplementadas aqui — a UI só
 * as antecipa para não gastar ida ao servidor, e traduz o erro de volta:
 *
 * 1. titular da chave = CNPJ do fornecedor (`titular_diferente_do_fornecedor`);
 * 2. cadastrar nova chave revoga a anterior (não há "duas chaves ativas");
 * 3. validar exige papel de alçada ativo (`sem_papel_para_validar`);
 * 4. validar exige referência da videochamada gravada (>= 8 caracteres,
 *    `video_validacao_obrigatorio`) e só sobre chave `pendente`
 *    (`chave_nao_pendente`);
 * 5. tipo da chave restrito a CPF/CNPJ/EMAIL/PHONE/EVP (`chave_pix_invalida`).
 */
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { mustSucceed } from '@/lib/supabase-write';
import { notify } from '@/lib/notify';
import { useAuth } from '@/hooks/useAuth';

export const TIPOS_CHAVE_PIX = ['CNPJ', 'CPF', 'EMAIL', 'PHONE', 'EVP'] as const;
export type TipoChavePix = (typeof TIPOS_CHAVE_PIX)[number];

export const STATUS_CHAVE_PIX = ['pendente', 'validada', 'revogada'] as const;
export type StatusChavePix = (typeof STATUS_CHAVE_PIX)[number];

/** Mínimo que o banco aceita em `video_validacao_ref`. */
export const MIN_REF_VIDEO = 8;

export interface ChavePixFornecedor {
  id: string;
  empresa_id: string;
  fornecedor_id: string;
  chave_pix: string;
  tipo_chave: TipoChavePix;
  titular_documento: string;
  status: StatusChavePix;
  cadastrada_por: string;
  cadastrada_em: string;
  video_validacao_ref: string | null;
  validada_por: string | null;
  validada_em: string | null;
  revogada_por: string | null;
  revogada_em: string | null;
  motivo_revogacao: string | null;
}

export const CHAVES_PIX_QUERY_KEY = 'chaves-pix-fornecedor';
export const PAPEL_ALCADA_QUERY_KEY = 'meu-papel-alcada-pagamento';

/** Só dígitos — o banco guarda e compara `titular_documento` assim. */
export function somenteDigitos(valor: string | null | undefined): string {
  return (valor ?? '').replace(/\D/g, '');
}

/**
 * Mensagem de negócio para cada `ERRCODE`/mensagem que as duas funções levantam.
 * Sem entrada no mapa, devolve a mensagem crua: esconder o erro do Postgres
 * atrás de um texto genérico foi o que mascarou o PGRST204 deste repositório.
 */
const MENSAGENS: Record<string, string> = {
  not_authenticated: 'Sessão expirada. Entre de novo para continuar.',
  fornecedor_inacessivel:
    'Você não tem acesso a este fornecedor. Cadastrar chave PIX exige papel admin ou financeiro na empresa dele.',
  fornecedor_sem_cnpj: 'Cadastre o CNPJ do fornecedor antes da chave PIX.',
  titular_diferente_do_fornecedor:
    'O titular da chave PIX tem de ser o próprio CNPJ do fornecedor. Chave de terceiro não entra.',
  chave_pix_invalida: 'Chave PIX vazia ou tipo fora de CPF, CNPJ, e-mail, telefone e aleatória.',
  chave_inacessivel: 'Esta chave pertence a uma empresa à qual você não tem acesso.',
  sem_papel_para_validar:
    'Validar chave PIX exige papel de alçada de pagamento ativo. Peça ao admin para atribuir o seu.',
  chave_nao_pendente:
    'Esta chave já foi validada ou revogada — só chave pendente pode ser validada.',
  video_validacao_obrigatorio:
    'Informe o link ou o arquivo da videochamada gravada com o fornecedor (mínimo 8 caracteres).',
};

export function mensagemDoErroPix(erro: unknown): string {
  const cru = erro instanceof Error ? erro.message : String(erro);
  for (const [chave, texto] of Object.entries(MENSAGENS)) {
    if (cru.includes(chave)) return texto;
  }
  return cru;
}

/** Histórico completo do fornecedor: a ativa primeiro, depois as revogadas. */
export function useChavesPixFornecedor(fornecedorId: string | null | undefined) {
  return useQuery({
    queryKey: [CHAVES_PIX_QUERY_KEY, fornecedorId],
    queryFn: async (): Promise<ChavePixFornecedor[]> => {
      const { data, error } = await supabase
        .from('fornecedor_chaves_pix')
        .select('*')
        .eq('fornecedor_id', fornecedorId as string)
        .order('cadastrada_em', { ascending: false });
      if (error) throw new Error(error.message);
      return (data ?? []) as ChavePixFornecedor[];
    },
    enabled: !!fornecedorId,
  });
}

/** A chave que vale hoje: a que não está revogada. */
export function chaveVigente(chaves: ChavePixFornecedor[] | undefined): ChavePixFornecedor | null {
  return chaves?.find((c) => c.status !== 'revogada') ?? null;
}

/**
 * O usuário atual tem papel de alçada ativo? A policy
 * `papeis_alcada_pagamento_select` deixa cada um ler a própria linha, então
 * esta pergunta é respondível pelo próprio usuário.
 */
export function useTenhoPapelDeAlcada() {
  const { user } = useAuth();
  return useQuery({
    queryKey: [PAPEL_ALCADA_QUERY_KEY, user?.id],
    queryFn: async (): Promise<boolean> => {
      const { data, error } = await supabase
        .from('papeis_alcada_pagamento')
        .select('id')
        .eq('user_id', user?.id as string)
        .eq('ativo', true)
        .limit(1);
      if (error) throw new Error(error.message);
      return (data ?? []).length > 0;
    },
    enabled: !!user?.id,
  });
}

export interface ChaveParaCadastrar {
  fornecedorId: string;
  chavePix: string;
  tipoChave: TipoChavePix;
  titularDocumento: string;
}

export function useCadastrarChavePix() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (entrada: ChaveParaCadastrar): Promise<string> => {
      return await mustSucceed(
        supabase.rpc('cadastrar_chave_pix_fornecedor', {
          p_fornecedor_id: entrada.fornecedorId,
          p_chave_pix: entrada.chavePix.trim(),
          p_tipo_chave: entrada.tipoChave,
          p_titular_documento: somenteDigitos(entrada.titularDocumento),
        }),
        'cadastrar_chave_pix_fornecedor'
      );
    },
    onSuccess: (_id, entrada) => {
      void qc.invalidateQueries({ queryKey: [CHAVES_PIX_QUERY_KEY, entrada.fornecedorId] });
      notify.ok('Chave PIX cadastrada', {
        description: 'Entra como pendente: só paga depois de validada em videochamada gravada.',
      });
    },
    onError: (erro) =>
      notify.err('Chave PIX não cadastrada', { description: mensagemDoErroPix(erro) }),
  });
}

export interface ChaveParaValidar {
  chaveId: string;
  fornecedorId: string;
  videoValidacaoRef: string;
}

export function useValidarChavePix() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (entrada: ChaveParaValidar): Promise<void> => {
      await mustSucceed(
        supabase.rpc('validar_chave_pix_fornecedor', {
          p_chave_id: entrada.chaveId,
          p_video_validacao_ref: entrada.videoValidacaoRef.trim(),
        }),
        'validar_chave_pix_fornecedor'
      );
    },
    onSuccess: (_vazio, entrada) => {
      void qc.invalidateQueries({ queryKey: [CHAVES_PIX_QUERY_KEY, entrada.fornecedorId] });
      notify.ok('Chave PIX validada', {
        description: 'O fornecedor já pode receber pagamento nesta chave.',
      });
    },
    onError: (erro) =>
      notify.err('Chave PIX não validada', { description: mensagemDoErroPix(erro) }),
  });
}
