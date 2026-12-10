import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { EmpresaForm } from '../EmpresaForm';

const mocks = vi.hoisted(() => ({
  criar: vi.fn(),
  atualizar: vi.fn(),
  celebrate: vi.fn(),
  showError: vi.fn(),
  resolucao: { registro: null as { rat_padrao: number | null } | null },
}));

vi.mock('@/hooks/useEmpresas', () => ({
  useCriarEmpresa: () => ({ mutateAsync: mocks.criar, isPending: false }),
  useAtualizarEmpresa: () => ({ mutateAsync: mocks.atualizar, isPending: false }),
}));

vi.mock('@/hooks/useSiglaEmpresa', () => ({
  useSiglaSugerida: (nome: string, habilitado: boolean) => ({
    data:
      habilitado && nome.length >= 2
        ? nome
            .replace(/[^a-zA-Z0-9]/g, '')
            .slice(0, 3)
            .toUpperCase()
        : undefined,
  }),
}));

vi.mock('@/components/wrappers/CelebrationActions', () => ({
  useCelebrations: () => ({ celebrateSuccess: mocks.celebrate, error: mocks.showError }),
}));

vi.mock('@/hooks/useCnaes', () => ({
  useResolucaoCnae: () => ({
    registro: mocks.resolucao.registro,
    naoCatalogado: false,
    carregando: false,
  }),
}));

vi.mock('../CnaeCatalogoInfo', () => ({ CnaeCatalogoInfo: () => null }));

vi.mock('@/components/custom-fields/CamposPersonalizados', () => ({
  CamposPersonalizados: () => null,
}));

const empresaBase = {
  id: 'emp-1',
  cnpj: '11.222.333/0001-81',
  razao_social: 'Empresa Teste LTDA',
  nome_fantasia: null,
  inscricao_estadual: null,
  telefone: null,
  email: null,
  endereco: null,
  cidade: null,
  estado: null,
  cep: null,
  ativo: true,
  cnae_principal: null,
  codigo_fpas: null,
  aliquota_rat: 0.02,
  aliquota_terceiros: 0.058,
};

function props(overrides: Record<string, unknown> = {}) {
  return {
    onSuccess: vi.fn(),
    onCancel: vi.fn(),
    ...overrides,
  } as Parameters<typeof EmpresaForm>[0];
}

describe('EmpresaForm', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.criar.mockResolvedValue(undefined);
    mocks.atualizar.mockResolvedValue(undefined);
    mocks.resolucao.registro = null;
  });

  it('cadastra empresa nova convertendo percentual em fração', async () => {
    const user = userEvent.setup();
    const p = props();
    render(<EmpresaForm {...p} />);

    await user.type(screen.getByLabelText(/CNPJ/), '11222333000181');
    await user.type(screen.getByLabelText(/Razão Social/), 'Nova Empresa LTDA');
    await user.click(screen.getByRole('button', { name: 'Cadastrar' }));

    await waitFor(() => expect(mocks.criar).toHaveBeenCalledTimes(1));
    const payload = mocks.criar.mock.calls[0][0];
    expect(payload.razao_social).toBe('Nova Empresa LTDA');
    expect(payload.aliquota_rat).toBeCloseTo(0.02, 6);
    expect(payload.aliquota_terceiros).toBeCloseTo(0.058, 6);
    expect(payload.nome_fantasia).toBeNull();
    expect(mocks.celebrate).toHaveBeenCalledWith('Empresa cadastrada com sucesso!');
    expect(p.onSuccess).toHaveBeenCalled();
  });

  it('sugere a sigla pelo nome na criação, permite editar e envia no payload', async () => {
    const user = userEvent.setup();
    render(<EmpresaForm {...props()} />);

    await user.type(screen.getByLabelText(/CNPJ/), '11222333000181');
    await user.type(screen.getByLabelText(/Razão Social/), 'Zeta Comércio LTDA');
    const sigla = screen.getByLabelText(/Sigla/) as HTMLInputElement;
    await waitFor(() => expect(sigla.value).toBe('ZET'));

    await user.clear(sigla);
    await user.type(sigla, 'zt-9');
    expect(sigla.value).toBe('ZT9');
    await user.type(screen.getByLabelText(/Nome Fantasia/), 'Outro Nome');
    expect(sigla.value).toBe('ZT9');

    await user.click(screen.getByRole('button', { name: 'Cadastrar' }));
    await waitFor(() => expect(mocks.criar).toHaveBeenCalledTimes(1));
    expect(mocks.criar.mock.calls[0][0].sigla).toBe('ZT9');
  });

  it('não envia sigla quando em branco (mantém o padrão do banco)', async () => {
    const user = userEvent.setup();
    render(<EmpresaForm {...props({ empresa: { ...empresaBase, sigla: null } })} />);
    await user.click(screen.getByRole('button', { name: 'Salvar Alterações' }));
    await waitFor(() => expect(mocks.atualizar).toHaveBeenCalledTimes(1));
    expect('sigla' in mocks.atualizar.mock.calls[0][0].data).toBe(false);
  });

  it('não envia com CNPJ e razão social vazios', async () => {
    const user = userEvent.setup();
    render(<EmpresaForm {...props()} />);

    await user.click(screen.getByRole('button', { name: 'Cadastrar' }));

    expect(mocks.criar).not.toHaveBeenCalled();
    expect(await screen.findByText('CNPJ é obrigatório')).toBeTruthy();
    expect(screen.getByText('Razão Social é obrigatória')).toBeTruthy();
  });

  it('edita empresa existente carregando os valores e chamando a atualização', async () => {
    const user = userEvent.setup();
    const p = props({ empresa: empresaBase });
    render(<EmpresaForm {...p} />);

    const razao = screen.getByLabelText(/Razão Social/) as HTMLInputElement;
    await waitFor(() => expect(razao.value).toBe('Empresa Teste LTDA'));
    expect((screen.getByLabelText(/Alíquota RAT/) as HTMLInputElement).value).toBe('2');

    await user.click(screen.getByRole('button', { name: 'Salvar Alterações' }));

    await waitFor(() => expect(mocks.atualizar).toHaveBeenCalledTimes(1));
    expect(mocks.atualizar.mock.calls[0][0]).toMatchObject({ id: 'emp-1' });
    expect(mocks.celebrate).toHaveBeenCalledWith('Empresa atualizada com sucesso!');
    expect(mocks.criar).not.toHaveBeenCalled();
  });

  it('exibe erro e não chama onSuccess quando a persistência falha', async () => {
    const user = userEvent.setup();
    mocks.criar.mockRejectedValue(new Error('boom'));
    const p = props();
    render(<EmpresaForm {...p} />);

    await user.type(screen.getByLabelText(/CNPJ/), '11222333000181');
    await user.type(screen.getByLabelText(/Razão Social/), 'Falha LTDA');
    await user.click(screen.getByRole('button', { name: 'Cadastrar' }));

    await waitFor(() => expect(mocks.showError).toHaveBeenCalledWith('Erro ao salvar empresa'));
    expect(p.onSuccess).not.toHaveBeenCalled();
  });

  it('aplica máscara de CNPJ, telefone, CEP e CNAE', async () => {
    const user = userEvent.setup();
    render(<EmpresaForm {...props()} />);

    const cnpj = screen.getByLabelText(/CNPJ/) as HTMLInputElement;
    await user.type(cnpj, '11222333000181');
    expect(cnpj.value).toBe('11.222.333/0001-81');

    const tel = screen.getByLabelText(/Telefone/) as HTMLInputElement;
    await user.type(tel, '11987654321');
    expect(tel.value).toBe('(11) 98765-4321');

    const cep = screen.getByLabelText(/CEP/) as HTMLInputElement;
    await user.type(cep, '01310100');
    expect(cep.value).toBe('01310-100');

    const cnae = screen.getByLabelText(/CNAE Principal/) as HTMLInputElement;
    await user.type(cnae, '6201500');
    expect(cnae.value).toBe('6201-5/00');
  });

  it('sugere FPAS a partir dos dois primeiros dígitos do CNAE', async () => {
    const user = userEvent.setup();
    render(<EmpresaForm {...props()} />);

    expect(screen.getByText(/Informe o CNAE para derivar o FPAS/)).toBeTruthy();

    await user.type(screen.getByLabelText(/CNAE Principal/), '62');

    expect(await screen.findByText(/Sugestão: FPAS/)).toBeTruthy();
  });

  it('aplica RAT do catálogo fiscal quando o CNAE é editado', async () => {
    const user = userEvent.setup();
    mocks.resolucao.registro = { rat_padrao: 0.03 };
    render(<EmpresaForm {...props()} />);

    await user.type(screen.getByLabelText(/CNAE Principal/), '1111111');

    expect((screen.getByLabelText(/CNAE Principal/) as HTMLInputElement).value).toBe('1111-1/11');
    await waitFor(
      () => expect((screen.getByLabelText(/Alíquota RAT/) as HTMLInputElement).value).toBe('3'),
      { timeout: 3000 }
    );
  });

  it('preserva o RAT persistido ao abrir empresa em edição sem trocar o CNAE', async () => {
    const user = userEvent.setup();
    mocks.resolucao.registro = { rat_padrao: 0.03 };
    render(
      <EmpresaForm {...props({ empresa: { ...empresaBase, cnae_principal: '1111-1/11' } })} />
    );

    await user.type(screen.getByLabelText(/Nome Fantasia/), 'A');

    expect((screen.getByLabelText(/Alíquota RAT/) as HTMLInputElement).value).toBe('2');
  });

  it('cancela chamando onCancel', async () => {
    const user = userEvent.setup();
    const p = props();
    render(<EmpresaForm {...p} />);

    await user.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(p.onCancel).toHaveBeenCalled();
  });
});
