# Guia de Testes

## Tipos de Testes

### Unit Tests

```bash
bun run test          # vitest em modo watch
bun run test:run      # uma passada (critério de pronto)
bun run test:changed  # só o que mudou contra origin/main
bun run test:coverage
```

### E2E Tests (Playwright)

```bash
bun run test:e2e
bun run test:e2e:ui
```

Os testes ponta a ponta ficam em `e2e/` (config em `playwright.config.ts`, mais as variantes
`playwright.critical.config.ts`, `playwright.financeiro.config.ts` e `playwright.destructive.config.ts`
usadas pelo CI).

### Integration Tests (Edge Functions)

Não há script `test:integration` no `package.json`. Os testes das Edge Functions são Deno
(`supabase/functions/**/*_test.ts` e `*.test.ts`) e rodam no workflow `deno-tests.yml`;
localmente: `deno test --allow-all supabase/functions/<funcao>/`.

## Cobertura Mínima

- Unit: 80%
- E2E: Critical paths
- Integration: Main flows

## Writing Tests

### Hooks

```typescript
import { renderHook } from '@testing-library/react';

it('should work', () => {
  const { result } = renderHook(() => useMyHook());
  expect(result.current).toBeDefined();
});
```

### Components

```typescript
import { render, screen } from '@testing-library/react';

it('should render', () => {
  render(<MyComponent />);
  expect(screen.getByText('Hello')).toBeInTheDocument();
});
```

## CI/CD

Tests run automatically on:

- Every commit
- Every PR
- Before deploy
