import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2.49.4';

/**
 * E-160: dependências mínimas de uma Edge Function que fala com o banco.
 *
 * Padrão do repositório:
 *
 * ```ts
 * export function createHandler(deps: DepsServico = depsServicoPadrao) {
 *   return (req: Request) => processar(req, deps);
 * }
 * export const handler = createHandler();
 * if (import.meta.main) Deno.serve(withEdgeObservability('<fn>', handler));
 * ```
 *
 * O teste chama `createHandler({ supabase: () => fake, env: fakeEnv })` e
 * exercita o handler real em memória, sem rede e sem mexer em `Deno.env`.
 * O `import.meta.main` impede que importar o módulo num teste suba um
 * servidor na porta 8000.
 */
export interface DepsServico {
  /** Client com service_role. Chamado só depois da autenticação da requisição. */
  supabase: () => SupabaseClient;
  /** Leitura de variável de ambiente (segredos, URLs). */
  env: (nome: string) => string | undefined;
}

export const depsServicoPadrao: DepsServico = {
  supabase: () =>
    createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
      { auth: { persistSession: false } }
    ),
  env: (nome) => Deno.env.get(nome),
};
