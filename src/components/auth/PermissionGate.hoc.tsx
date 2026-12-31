import type { ComponentType } from 'react';
import { PermissionGate } from './PermissionGate';

/**
 * HOC de permissão para componentes que só devem montar para quem tem a
 * permissão. Mantido como API pública: `PermissionGate` cobre o caso inline,
 * este wrapper cobre quando a proteção precisa vir do módulo importador.
 */
export function withPermission<P extends object>(
  WrappedComponent: ComponentType<P>,
  permission: string
) {
  return function PermissionWrapper(props: P) {
    return (
      <PermissionGate permission={permission} showFallback>
        <WrappedComponent {...props} />
      </PermissionGate>
    );
  };
}
