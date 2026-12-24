// Estado da conexão Bitrix24 a partir dos METADADOS do token da empresa.
//
// Fonte de verdade: `bitrix_oauth_tokens` (lida por `bitrix24-sync` em
// getValidToken e por `sync-profile-to-bitrix`). `bitrix24_tokens` é legado
// sem leitor nem escritor e não entra aqui. A tabela só é legível por
// service_role, então a tela nunca vê access_token/refresh_token: a edge
// `bitrix24-sync` (action `connection_status`) devolve apenas booleanos e datas.
//
// A janela de 5 min espelha getValidToken: abaixo dela a edge já renova.

export interface MetaConexaoBitrix {
  /** Existe linha de token para a empresa. */
  existe: boolean;
  tem_access_token: boolean;
  tem_refresh_token: boolean;
  expires_at: string | null;
  invalidado_em: string | null;
  invalidado_motivo: string | null;
  domain: string | null;
  scope: string | null;
  atualizado_em: string | null;
}

export type EstadoConexaoBitrix =
  'conectado' | 'renovar' | 'expirado' | 'invalidado' | 'incompleto' | 'nao_conectado';

export type VarianteConexao = 'success' | 'warning' | 'destructive' | 'secondary';

export interface StatusConexaoBitrix {
  estado: EstadoConexaoBitrix;
  rotulo: string;
  descricao: string;
  variante: VarianteConexao;
  /** A sincronização consegue usar a conexão (agora ou após renovar sozinha). */
  operacional: boolean;
  expiraEm: Date | null;
}

export const JANELA_RENOVACAO_MS = 5 * 60 * 1000;

function parseData(valor: string | null | undefined): Date | null {
  if (!valor) return null;
  const d = new Date(valor);
  return Number.isNaN(d.getTime()) ? null : d;
}

const MOTIVOS: Record<string, string> = {
  invalid_grant: 'o Bitrix recusou a renovação (autorização revogada ou vencida)',
};

export function classificarConexaoBitrix(
  meta: MetaConexaoBitrix | null | undefined,
  agora: Date = new Date()
): StatusConexaoBitrix {
  const expiraEm = parseData(meta?.expires_at);

  if (!meta || !meta.existe) {
    return {
      estado: 'nao_conectado',
      rotulo: 'Não conectado',
      descricao: 'Nenhum token do Bitrix24 foi autorizado para esta empresa.',
      variante: 'secondary',
      operacional: false,
      expiraEm: null,
    };
  }

  if (meta.invalidado_em) {
    const motivo = meta.invalidado_motivo
      ? (MOTIVOS[meta.invalidado_motivo] ?? meta.invalidado_motivo)
      : 'motivo não informado';
    return {
      estado: 'invalidado',
      rotulo: 'Reconexão necessária',
      descricao: `A autorização foi invalidada: ${motivo}. Reconecte o Bitrix24.`,
      variante: 'destructive',
      operacional: false,
      expiraEm,
    };
  }

  if (!meta.tem_access_token && !meta.tem_refresh_token) {
    return {
      estado: 'incompleto',
      rotulo: 'Token ausente',
      descricao: 'Existe registro de conexão, mas sem token de acesso nem de renovação.',
      variante: 'destructive',
      operacional: false,
      expiraEm,
    };
  }

  const valido =
    meta.tem_access_token &&
    expiraEm !== null &&
    expiraEm.getTime() - agora.getTime() > JANELA_RENOVACAO_MS;
  if (valido) {
    return {
      estado: 'conectado',
      rotulo: 'Conectado',
      descricao: meta.domain ? `Token válido para ${meta.domain}.` : 'Token de acesso válido.',
      variante: 'success',
      operacional: true,
      expiraEm,
    };
  }

  if (meta.tem_refresh_token) {
    return {
      estado: 'renovar',
      rotulo: 'Renovação pendente',
      descricao:
        'O token de acesso venceu; a sincronização renova sozinho no próximo uso (token de renovação presente).',
      variante: 'warning',
      operacional: true,
      expiraEm,
    };
  }

  return {
    estado: 'expirado',
    rotulo: 'Token expirado',
    descricao: 'O token de acesso venceu e não há token de renovação. Reconecte o Bitrix24.',
    variante: 'destructive',
    operacional: false,
    expiraEm,
  };
}
