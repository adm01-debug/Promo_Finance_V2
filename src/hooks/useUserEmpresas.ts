import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import type { Database, Json } from '@/integrations/supabase/types';
import { toast } from 'sonner';
import { useAuth } from './useAuth';
import { validateCNPJ } from '@/lib/brazilian-validators/cnpj';
import { logger } from '@/lib/logger';

type AppRole = Extract<
  Database['public']['Enums']['app_role'],
  'admin' | 'financeiro' | 'operacional' | 'visualizador'
>;
type RawAppRole = Database['public']['Enums']['app_role'];
type ProvisionedVia = 'manual' | 'sso' | 'scim';

interface EmpresaSummary {
  id: string;
  razao_social: string;
  nome_fantasia: string | null;
  cnpj: string;
  /** Falso = empresa desativada; ausente quando a RLS esconde a empresa. */
  ativo?: boolean | null;
}

interface UserEmpresaQueryRow {
  id: string;
  empresa_id: string;
  role: Database['public']['Enums']['app_role'];
  is_default: boolean;
  provisioned_via: string;
  ativo: boolean;
  empresa: EmpresaSummary | EmpresaSummary[] | null;
}

export interface UserEmpresaLink {
  id: string;
  empresa_id: string;
  role: AppRole;
  is_default: boolean;
  provisioned_via: ProvisionedVia;
  ativo: boolean;
  empresa: EmpresaSummary;
}

const APP_ROLES: readonly AppRole[] = ['admin', 'financeiro', 'operacional', 'visualizador'];
const PROVISIONING_MODES: readonly ProvisionedVia[] = ['manual', 'sso', 'scim'];
const ROLE_ALIASES: Partial<Record<RawAppRole, AppRole>> = {
  admin: 'admin',
  manager: 'financeiro',
  financeiro: 'financeiro',
  contador: 'financeiro',
  operator: 'operacional',
  operacional: 'operacional',
  viewer: 'visualizador',
  visualizador: 'visualizador',
};

function normalizeProvisionedVia(value: string): ProvisionedVia {
  return PROVISIONING_MODES.includes(value as ProvisionedVia)
    ? (value as ProvisionedVia)
    : 'manual';
}

function normalizeRole(value: RawAppRole): AppRole | null {
  return ROLE_ALIASES[value] ?? null;
}

function normalizeUserEmpresa(row: UserEmpresaQueryRow): UserEmpresaLink | null {
  const role = normalizeRole(row.role);
  if (!role || !APP_ROLES.includes(role)) return null;
  const bruto = Array.isArray(row.empresa) ? row.empresa[0] : row.empresa;
  // A policy de `empresas` esconde a empresa de quem não é operacional,
  // financeiro ou admin (visualizador vê o vínculo, não o join). Descartar o
  // vínculo aqui fazia `vinculos.length === 0` e a tela caía em "nenhuma
  // empresa vinculada" mesmo com vínculo ativo. Mantém o vínculo com o
  // empresa_id e um resumo mínimo; nome/CNPJ aparecem quando a RLS permitir.
  const empresa: EmpresaSummary = bruto ?? {
    id: row.empresa_id,
    razao_social: '',
    nome_fantasia: null,
    cnpj: '',
  };

  return {
    id: row.id,
    empresa_id: row.empresa_id,
    role,
    is_default: row.is_default,
    provisioned_via: normalizeProvisionedVia(row.provisioned_via),
    ativo: row.ativo,
    empresa,
  };
}

/**
 * Quem vem primeiro é a empresa em que a tela abre no primeiro acesso. Empresa ativa e com CNPJ
 * válido passa à frente da de teste, mesmo que a de teste esteja marcada como padrão.
 */
export function ordenarEmpresas(vinculos: UserEmpresaLink[]): UserEmpresaLink[] {
  const peso = (v: UserEmpresaLink) =>
    (v.empresa.ativo === false ? 4 : 0) +
    (validateCNPJ(v.empresa.cnpj ?? '') ? 0 : 2) +
    (v.is_default ? 0 : 1);
  const nome = (v: UserEmpresaLink) => v.empresa.nome_fantasia || v.empresa.razao_social;
  return [...vinculos].sort((a, b) => peso(a) - peso(b) || nome(a).localeCompare(nome(b), 'pt-BR'));
}

export function useUserEmpresas() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ['user-empresas', user?.id],
    queryFn: async () => {
      if (!user) return [];
      const { data, error } = await supabase
        .from('user_empresas')
        .select(
          'id, empresa_id, role, is_default, provisioned_via, ativo, empresa:empresas(id,razao_social,nome_fantasia,cnpj,ativo)'
        )
        .eq('user_id', user.id)
        .eq('ativo', true)
        .order('is_default', { ascending: false });

      if (error) {
        logger.warn('[useUserEmpresas] Falha ao carregar vínculos de empresa', error);
        // Não transforme indisponibilidade em "usuário sem empresas": isso
        // poderia trocar o escopo ativo por vazio e induzir decisões erradas.
        throw error;
      }

      return ordenarEmpresas(
        ((data ?? []) as UserEmpresaQueryRow[])
          .map(normalizeUserEmpresa)
          .filter((link): link is UserEmpresaLink => link !== null)
      );
    },
    enabled: !!user,
    retry: 1,
    staleTime: 60_000,
  });
}

/**
 * Existe vínculo ativo em `user_empresas`, mesmo quando o join com `empresas`
 * volta vazio (a policy de `empresas` exige perfil operacional, financeiro ou
 * admin — visualizador não a enxerga). Sem esta consulta, `useUserEmpresas`
 * devolve [] para quem tem vínculo e a tela cai em "nenhuma empresa vinculada".
 */
export function useTemVinculoAtivo() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ['user-empresas-existe-vinculo', user?.id],
    queryFn: async () => {
      if (!user) return false;
      const { count, error } = await supabase
        .from('user_empresas')
        .select('id', { count: 'exact', head: true })
        .eq('user_id', user.id)
        .eq('ativo', true)
        .limit(1);

      if (error) {
        logger.warn('[useUserEmpresas] Falha ao checar vínculo ativo', error);
        throw error;
      }
      return (count ?? 0) > 0;
    },
    enabled: !!user,
    retry: 1,
    staleTime: 60_000,
  });
}

const STORAGE_KEY = 'pf:current-empresa-id';

/**
 * Empresa ativa DESTA aba (sessionStorage, gravado pelo EmpresaScopeContext),
 * com fallback na chave global. Ler só o localStorage fazia uma aba seguir a
 * troca de empresa feita em outra (evento 'storage' em useGlobalFinancialFilter).
 */
export function getCurrentEmpresaId(): string | null {
  return sessionStorage.getItem(STORAGE_KEY) ?? localStorage.getItem(STORAGE_KEY);
}
export async function setCurrentEmpresaId(id: string) {
  const previousId = getCurrentEmpresaId();
  if (previousId === id) return;

  sessionStorage.setItem(STORAGE_KEY, id);
  localStorage.setItem(STORAGE_KEY, id);

  // Registrar auditoria de troca de empresa
  try {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (user) {
      const { data: empresa, error: erroEmpresa } = await supabase
        .from('empresas')
        .select('nome_fantasia, razao_social')
        .eq('id', id)
        .maybeSingle();
      // Só nomeia a empresa no toast/auditoria: falha não impede a troca.
      if (erroEmpresa) logger.warn('[useUserEmpresas] nome da empresa indisponível', erroEmpresa);

      const nomeEmpresa = empresa?.nome_fantasia || empresa?.razao_social || 'Desconhecida';

      // Use safe RPC call with fallback
      try {
        // eslint-disable-next-line local/no-floating-supabase-write -- débito de integridade de escrita, herdado do inventário da Etapa 15
        await supabase.rpc('registrar_auditoria_config', {
          _tipo_acao: 'troca_empresa',
          _empresa_id: id,
          _detalhes: {
            previous_empresa_id: previousId,
            new_empresa_id: id,
            new_empresa_nome: nomeEmpresa,
            timestamp: new Date().toISOString(),
            context: 'EmpresaSwitcher QuickSwitch',
          } satisfies Json,
        });
      } catch (rpcErr) {
        logger.warn('[useUserEmpresas] Auditoria de troca de empresa indisponível', rpcErr);
      }

      // Notificar o usuário sobre a mudança crítica
      toast.info(`Ambiente alterado para: ${nomeEmpresa}`, {
        description: 'Os dados foram sincronizados para a nova empresa.',
        action: {
          label: 'Ver Log',
          onClick: () => (window.location.href = '/audit-logs'),
        },
        duration: 5000,
      });
    }
  } catch (err) {
    logger.error('[useUserEmpresas] Erro ao auditar troca de empresa', err);
  }

  // Notificar outras partes do sistema para manter filtros sincronizados
  window.dispatchEvent(
    new CustomEvent('current-empresa-changed', {
      detail: id,
      bubbles: true,
      composed: true,
    })
  );

  window.dispatchEvent(
    new CustomEvent('sync-financial-filters', {
      detail: { empresaId: id },
      bubbles: true,
      composed: true,
    })
  );
}

export function useDefinirEmpresaPadrao() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (linkId: string) => {
      if (!user) throw new Error('Usuário não autenticado');
      // Zera o flag para todos os vínculos do usuário
      const { error: e1 } = await supabase
        .from('user_empresas')
        .update({ is_default: false })
        .eq('user_id', user.id);
      if (e1) throw e1;
      // Marca o vínculo selecionado
      const { error: e2 } = await supabase
        .from('user_empresas')
        .update({ is_default: true })
        .eq('id', linkId);
      if (e2) throw e2;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['user-empresas'] });
    },
    onError: (err: Error) => {
      toast.error('Não foi possível definir a empresa padrão: ' + err.message);
    },
  });
}
