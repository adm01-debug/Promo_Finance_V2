import { createContext, useContext } from 'react';
import { User, Session } from '@supabase/supabase-js';
import type { Database } from '@/integrations/supabase/types';

export type AppRole = 'admin' | 'financeiro' | 'operacional' | 'visualizador';
export type RawAppRole = Database['public']['Enums']['app_role'];

export interface Profile {
  id: string;
  email: string;
  full_name: string | null;
  avatar_url: string | null;
}

export interface AuthContextType {
  user: User | null;
  session: Session | null;
  profile: Profile | null;
  /** Role global em `user_roles` (fallback) */
  role: AppRole | null;
  /** Role do vínculo `user_empresas` para a empresa atualmente selecionada */
  roleAtual: AppRole | null;
  /** Empresa atualmente ativa (sincronizada com getCurrentEmpresaId) */
  currentEmpresaId: string | null;
  isLoading: boolean;
  /**
   * true enquanto o papel ainda está sendo buscado. `isLoading` fica false
   * assim que a sessão é conhecida, então um gate que só olha `isLoading`
   * nega o acesso antes de o papel chegar (o "Acesso restrito" que piscava
   * em deep-link de rota administrativa).
   */
  isRoleLoading: boolean;
  isAdmin: boolean;
  /**
   * Admin pelo papel global (`user_roles`), sem olhar a empresa ativa. É o que
   * vale nas telas de escopo global (`/usuarios`, `/admin/*`), as mesmas em que
   * o ProtectedRoute avalia o papel global (E-032).
   */
  isAdminGlobal: boolean;
  isFinanceiro: boolean;
  isOperacional: boolean;
  hasRole: (roles: AppRole[]) => boolean;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

export const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
