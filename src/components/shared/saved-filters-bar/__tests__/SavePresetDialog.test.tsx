import { describe, it, expect, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { SavePresetDialog } from '../SavePresetDialog';

// Sem `autoFocus` (N-096): o foco inicial vem do próprio Dialog do Radix,
// que leva o foco ao primeiro campo tabulável ao abrir.
describe('SavePresetDialog', () => {
  it('foca o nome do preset ao abrir', async () => {
    render(
      <SavePresetDialog
        open
        onOpenChange={vi.fn()}
        name=""
        onNameChange={vi.fn()}
        makeDefault={false}
        onMakeDefaultChange={vi.fn()}
        shareEnabled={false}
        onShareEnabledChange={vi.fn()}
        shareRoles={[]}
        onShareRolesChange={vi.fn()}
        currentEmpresaId="emp-1"
        isSaving={false}
        saveError={null}
        onCancel={vi.fn()}
        onSave={vi.fn()}
      />
    );
    await waitFor(() => expect(screen.getByLabelText('Nome do preset')).toHaveFocus());
  });
});
