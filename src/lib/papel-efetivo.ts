import type { AppRole } from '@/hooks/useAuth';

/**
 * Papel que vale para a tela (E-032). Com empresa selecionada vale só o vínculo
 * em `user_empresas` daquela empresa: sem vínculo nela, não há papel — o papel
 * global (`user_roles`, o mais alto entre todas as empresas) não pode ser herdado,
 * senão um admin da empresa A via botões de admin na B. O global só vale sem
 * empresa selecionada ou nas telas de escopo global (`/usuarios`, `/admin/*`).
 */
export function papelEfetivo(
  role: AppRole | null,
  roleAtual: AppRole | null,
  currentEmpresaId: string | null
): AppRole | null {
  return currentEmpresaId ? roleAtual : role;
}

/** Rotas sem escopo de empresa: o papel global de `user_roles` vale nelas. */
export function isRotaEscopoGlobal(pathname: string): boolean {
  return pathname === '/usuarios' || pathname.startsWith('/admin/');
}
