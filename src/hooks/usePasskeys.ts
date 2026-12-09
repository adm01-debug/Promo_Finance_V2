import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { invokeEdge } from '@/lib/edge-function-error';
import { useAuth } from '@/hooks/useAuth';
import {
  type OpcoesAutenticacaoJSON,
  type OpcoesCriacaoJSON,
  type Passkey,
  credencialAutenticacaoParaJson,
  credencialCriacaoParaJson,
  normalizarNome,
  opcoesAutenticacaoParaNavegador,
  opcoesCriacaoParaNavegador,
  validarNomePasskey,
  webauthnSuportado,
} from '@/lib/passkeys/regras';

/**
 * Passkeys (WebAuthn) do usuário logado — tabela `user_passkeys`.
 *
 * Leitura, renomear e remover passam pelo client (RLS: só as próprias linhas;
 * UPDATE liberado só na coluna `friendly_name`). Cadastrar e testar exigem
 * desafio e verificação no servidor, então vão pelas Edge Functions
 * `webauthn-registro` e `webauthn-autenticacao`.
 *
 * A chave não inclui empresa: passkey é da conta do usuário, não de uma empresa.
 */
export const passkeysQueryKey = (userId: string | undefined) => ['passkeys', userId] as const;

const COLUNAS =
  'id, credential_id, friendly_name, device_type, backed_up, transports, counter, created_at, last_used_at';

async function obterCredencial(
  publicKey: PublicKeyCredentialCreationOptions | PublicKeyCredentialRequestOptions,
  modo: 'criar' | 'usar'
): Promise<PublicKeyCredential> {
  const credencial =
    modo === 'criar'
      ? await navigator.credentials.create({
          publicKey: publicKey as PublicKeyCredentialCreationOptions,
        })
      : await navigator.credentials.get({
          publicKey: publicKey as PublicKeyCredentialRequestOptions,
        });
  if (!credencial) throw new Error('O dispositivo não devolveu a passkey.');
  return credencial as PublicKeyCredential;
}

export function usePasskeys() {
  const { user } = useAuth();
  const userId = user?.id;
  const queryClient = useQueryClient();
  const chave = passkeysQueryKey(userId);
  const invalidar = () => queryClient.invalidateQueries({ queryKey: chave });

  const lista = useQuery({
    queryKey: chave,
    enabled: !!userId,
    queryFn: async (): Promise<Passkey[]> => {
      const { data, error } = await supabase
        .from('user_passkeys')
        .select(COLUNAS)
        .eq('user_id', userId as string)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return (data ?? []) as Passkey[];
    },
  });

  const cadastrar = useMutation({
    mutationFn: async (nome: string) => {
      const erroNome = validarNomePasskey(nome);
      if (erroNome) throw new Error(erroNome);
      if (!webauthnSuportado()) throw new Error('Este navegador não suporta passkeys.');

      const { opcoes } = await invokeEdge<{ opcoes: OpcoesCriacaoJSON }>('webauthn-registro', {
        acao: 'opcoes',
      });
      const credencial = await obterCredencial(opcoesCriacaoParaNavegador(opcoes), 'criar');
      return invokeEdge<{ passkey: { id: string; friendly_name: string } }>('webauthn-registro', {
        acao: 'verificar',
        nome: normalizarNome(nome),
        resposta: credencialCriacaoParaJson(credencial),
      });
    },
    onSuccess: invalidar,
  });

  const renomear = useMutation({
    mutationFn: async ({ id, nome }: { id: string; nome: string }) => {
      const erroNome = validarNomePasskey(nome);
      if (erroNome) throw new Error(erroNome);
      const { error } = await supabase
        .from('user_passkeys')
        .update({ friendly_name: normalizarNome(nome) })
        .eq('id', id)
        .eq('user_id', userId as string);
      if (error) throw error;
    },
    onSuccess: invalidar,
  });

  const remover = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from('user_passkeys')
        .delete()
        .eq('id', id)
        .eq('user_id', userId as string);
      if (error) throw error;
    },
    onSuccess: invalidar,
  });

  /** Confirma no servidor que o dispositivo ainda tem a passkey (atualiza contador e último uso). */
  const testar = useMutation({
    mutationFn: async () => {
      if (!webauthnSuportado()) throw new Error('Este navegador não suporta passkeys.');
      const { opcoes } = await invokeEdge<{ opcoes: OpcoesAutenticacaoJSON }>(
        'webauthn-autenticacao',
        { acao: 'opcoes' }
      );
      const credencial = await obterCredencial(opcoesAutenticacaoParaNavegador(opcoes), 'usar');
      return invokeEdge<{ verificado: boolean; passkey_id: string }>('webauthn-autenticacao', {
        acao: 'verificar',
        resposta: credencialAutenticacaoParaJson(credencial),
      });
    },
    onSuccess: invalidar,
  });

  return { lista, cadastrar, renomear, remover, testar };
}
