import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { FileUpload, SimpleFileInput } from '../file-upload';

const validarMagicBytes = vi.fn(async () => null as string | null);
vi.mock('@/lib/magic-bytes', () => ({
  validarMagicBytes: (...a: unknown[]) =>
    validarMagicBytes(...(a as Parameters<typeof validarMagicBytes>)),
}));

function arquivo(nome: string, tamanho = 100, tipo = 'application/pdf'): File {
  const f = new File(['x'], nome, { type: tipo });
  Object.defineProperty(f, 'size', { value: tamanho });
  return f;
}

/** Dispara a seleção de arquivos no input escondido do componente. */
function selecionar(container: HTMLElement, arquivos: File[]) {
  const input = container.querySelector('input[type="file"]') as HTMLInputElement;
  Object.defineProperty(input, 'files', { value: arquivos, configurable: true });
  fireEvent.change(input);
  return input;
}

beforeEach(() => {
  validarMagicBytes.mockClear().mockResolvedValue(null);
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('FileUpload — área de soltar', () => {
  it('mostra o texto padrão, o limite de tamanho e os formatos aceitos', () => {
    render(<FileUpload accept=".pdf,.xml" maxSize={2 * 1024 * 1024} multiple maxFiles={5} />);
    expect(screen.getByText('Arraste arquivos aqui ou clique para selecionar')).toBeInTheDocument();
    expect(screen.getByText(/Formatos: \.pdf,\.xml/)).toBeInTheDocument();
    expect(screen.getByText(/Máx: 2 MB/)).toBeInTheDocument();
    expect(screen.getByText(/Até 5 arquivos/)).toBeInTheDocument();
  });

  it('aceita texto de placeholder próprio', () => {
    render(<FileUpload placeholder="Solte o XML da nota" />);
    expect(screen.getByText('Solte o XML da nota')).toBeInTheDocument();
  });

  it('o clique na área abre o seletor de arquivos', () => {
    const { container } = render(<FileUpload />);
    const input = container.querySelector('input[type="file"]') as HTMLInputElement;
    const click = vi.spyOn(input, 'click');
    fireEvent.click(screen.getByRole('button', { name: /arraste arquivos/i }));
    expect(click).toHaveBeenCalled();
  });

  it('desabilitado não abre o seletor', () => {
    const { container } = render(<FileUpload disabled />);
    const input = container.querySelector('input[type="file"]') as HTMLInputElement;
    const click = vi.spyOn(input, 'click');
    const area = container.querySelector('.border-dashed') as HTMLElement;
    fireEvent.click(area);
    expect(click).not.toHaveBeenCalled();
    expect(area.className).toContain('cursor-not-allowed');
  });

  it('realça a área ao arrastar e desfaz ao sair', () => {
    const { container } = render(<FileUpload />);
    const area = container.querySelector('.border-dashed') as HTMLElement;
    fireEvent.dragEnter(area);
    expect(area.className).toContain('border-primary');
    fireEvent.dragLeave(area);
    expect(area.className).not.toContain('border-primary');
  });

  it('não realça quando está desabilitado', () => {
    const { container } = render(<FileUpload disabled />);
    const area = container.querySelector('.border-dashed') as HTMLElement;
    fireEvent.dragEnter(area);
    expect(area.className).not.toContain('border-primary');
  });

  it('dragOver é absorvido sem mudar estado', () => {
    const { container } = render(<FileUpload />);
    const area = container.querySelector('.border-dashed') as HTMLElement;
    expect(() => fireEvent.dragOver(area)).not.toThrow();
  });

  it('soltar arquivo aceita o upload; soltar desabilitado não', async () => {
    const onChange = vi.fn();
    const { container } = render(<FileUpload onChange={onChange} />);
    const area = container.querySelector('.border-dashed') as HTMLElement;
    fireEvent.drop(area, { dataTransfer: { files: [arquivo('nota.pdf')] } });
    await waitFor(() => expect(onChange).toHaveBeenCalledTimes(1));

    const onChange2 = vi.fn();
    const r2 = render(<FileUpload disabled onChange={onChange2} />);
    fireEvent.drop(r2.container.querySelector('.border-dashed') as HTMLElement, {
      dataTransfer: { files: [arquivo('nota.pdf')] },
    });
    await new Promise((r) => setTimeout(r, 0));
    expect(onChange2).not.toHaveBeenCalled();
  });
});

describe('FileUpload — validação', () => {
  it('recusa arquivo acima do tamanho máximo', async () => {
    const onChange = vi.fn();
    const { container } = render(<FileUpload maxSize={1000} onChange={onChange} />);
    selecionar(container, [arquivo('grande.pdf', 5000)]);
    expect(await screen.findByText(/grande\.pdf excede o tamanho máximo/)).toBeInTheDocument();
    expect(onChange).not.toHaveBeenCalled();
  });

  it('recusa tipo fora da lista de accept, por extensão e por MIME', async () => {
    const { container } = render(<FileUpload accept=".pdf" />);
    selecionar(container, [arquivo('planilha.xlsx', 10, 'application/vnd.ms-excel')]);
    expect(await screen.findByText(/não é um tipo de arquivo aceito/)).toBeInTheDocument();
  });

  it('aceita por extensão, por MIME exato e por curinga de tipo', async () => {
    const onChange = vi.fn();
    const { container } = render(
      <FileUpload accept=".pdf,image/*,text/csv" multiple onChange={onChange} />
    );
    selecionar(container, [
      arquivo('a.PDF', 10, 'application/octet-stream'),
      arquivo('b.png', 10, 'image/png'),
      arquivo('c.csv', 10, 'text/csv'),
    ]);
    await waitFor(() => expect(onChange).toHaveBeenCalled());
    expect(onChange.mock.calls[0][0]).toHaveLength(3);
    expect(screen.queryByText(/não é um tipo/)).not.toBeInTheDocument();
  });

  it('recusa quando os magic bytes contradizem a extensão', async () => {
    validarMagicBytes.mockResolvedValue('conteudo.pdf não é um PDF de verdade');
    const onChange = vi.fn();
    const { container } = render(<FileUpload accept=".pdf" onChange={onChange} />);
    selecionar(container, [arquivo('conteudo.pdf')]);
    expect(await screen.findByText('conteudo.pdf não é um PDF de verdade')).toBeInTheDocument();
    expect(onChange).not.toHaveBeenCalled();
  });

  it('bloqueia o lote inteiro quando passa do máximo de arquivos', async () => {
    const onChange = vi.fn();
    const { container } = render(<FileUpload multiple maxFiles={2} onChange={onChange} />);
    selecionar(container, [arquivo('a.pdf'), arquivo('b.pdf'), arquivo('c.pdf')]);
    await new Promise((r) => setTimeout(r, 0));
    expect(onChange).not.toHaveBeenCalled();
    expect(screen.queryByText('a.pdf')).not.toBeInTheDocument();
  });

  it('mistura válidos e inválidos: aceita os bons e lista os erros', async () => {
    validarMagicBytes.mockResolvedValue(null);
    const onChange = vi.fn();
    const { container } = render(<FileUpload multiple maxSize={1000} onChange={onChange} />);
    selecionar(container, [arquivo('ok.pdf', 10), arquivo('enorme.pdf', 9999)]);
    await waitFor(() => expect(onChange).toHaveBeenCalled());
    expect(onChange.mock.calls[0][0].map((f: File) => f.name)).toEqual(['ok.pdf']);
    expect(screen.getByText(/enorme\.pdf excede/)).toBeInTheDocument();
  });

  it('sem multiple, a segunda seleção substitui a primeira', async () => {
    const onChange = vi.fn();
    const { container } = render(<FileUpload onChange={onChange} />);
    selecionar(container, [arquivo('primeiro.pdf')]);
    await waitFor(() => expect(screen.getByText('primeiro.pdf')).toBeInTheDocument());
    selecionar(container, [arquivo('segundo.pdf')]);
    await waitFor(() => expect(screen.getByText('segundo.pdf')).toBeInTheDocument());
    expect(screen.queryByText('primeiro.pdf')).not.toBeInTheDocument();
  });

  it('com multiple, as seleções acumulam', async () => {
    const { container } = render(<FileUpload multiple />);
    selecionar(container, [arquivo('a.pdf')]);
    await waitFor(() => expect(screen.getByText('a.pdf')).toBeInTheDocument());
    selecionar(container, [arquivo('b.pdf')]);
    await waitFor(() => expect(screen.getByText('b.pdf')).toBeInTheDocument());
    expect(screen.getByText('a.pdf')).toBeInTheDocument();
    expect(screen.getByText('2 arquivos')).toBeInTheDocument();
  });

  it('limpa o valor do input para permitir reescolher o mesmo arquivo', async () => {
    const { container } = render(<FileUpload />);
    const input = selecionar(container, [arquivo('a.pdf')]);
    await waitFor(() => expect(screen.getByText('a.pdf')).toBeInTheDocument());
    expect(input.value).toBe('');
  });
});

describe('FileUpload — lista e remoção', () => {
  it('mostra nome, tamanho e o singular/plural da contagem', async () => {
    const { container } = render(<FileUpload multiple />);
    selecionar(container, [arquivo('unico.pdf', 2048)]);
    expect(await screen.findByText('unico.pdf')).toBeInTheDocument();
    expect(screen.getByText('2 KB')).toBeInTheDocument();
    expect(screen.getByText('1 arquivo')).toBeInTheDocument();
  });

  it('remove um arquivo da lista e avisa o onChange', async () => {
    const onChange = vi.fn();
    const { container } = render(<FileUpload multiple onChange={onChange} />);
    selecionar(container, [arquivo('a.pdf'), arquivo('b.pdf')]);
    await waitFor(() => expect(screen.getByText('b.pdf')).toBeInTheDocument());
    onChange.mockClear();

    const remover = container.querySelectorAll('button.p-1');
    fireEvent.click(remover[0]);
    await waitFor(() => expect(screen.queryByText('a.pdf')).not.toBeInTheDocument());
    expect(screen.getByText('b.pdf')).toBeInTheDocument();
    expect(onChange).toHaveBeenLastCalledWith([expect.objectContaining({ name: 'b.pdf' })]);
  });

  it('"Limpar todos" zera a lista e os erros', async () => {
    const onChange = vi.fn();
    const { container } = render(<FileUpload multiple maxSize={1000} onChange={onChange} />);
    selecionar(container, [arquivo('ok.pdf', 10), arquivo('enorme.pdf', 9999)]);
    await waitFor(() => expect(screen.getByText('ok.pdf')).toBeInTheDocument());

    fireEvent.click(screen.getByRole('button', { name: 'Limpar todos' }));
    await waitFor(() => expect(screen.queryByText('ok.pdf')).not.toBeInTheDocument());
    expect(screen.queryByText(/enorme\.pdf excede/)).not.toBeInTheDocument();
    expect(onChange).toHaveBeenLastCalledWith([]);
  });

  it('showPreview=false esconde a lista mas mantém a validação', async () => {
    const onChange = vi.fn();
    const { container } = render(<FileUpload showPreview={false} onChange={onChange} />);
    selecionar(container, [arquivo('escondido.pdf')]);
    await waitFor(() => expect(onChange).toHaveBeenCalled());
    expect(screen.queryByText('escondido.pdf')).not.toBeInTheDocument();
  });

  it('escolhe o ícone pelo tipo do arquivo', async () => {
    const { container } = render(<FileUpload multiple />);
    selecionar(container, [
      arquivo('foto.png', 10, 'image/png'),
      arquivo('doc.pdf', 10, 'application/pdf'),
      arquivo('pacote.zip', 10, 'application/zip'),
      arquivo('outro.bin', 10, 'application/octet-stream'),
    ]);
    await waitFor(() => expect(screen.getByText('pacote.zip')).toBeInTheDocument());
    // quatro linhas, cada uma com seu ícone de 8x8
    expect(container.querySelectorAll('.w-8.h-8')).toHaveLength(4);
  });
});

describe('FileUpload — upload com callback', () => {
  it('marca sucesso quando o onUpload resolve', async () => {
    const onUpload = vi.fn(async (_arquivos: File[]) => {});
    const { container } = render(<FileUpload onUpload={onUpload} />);
    selecionar(container, [arquivo('envia.pdf')]);
    await waitFor(() => expect(onUpload).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(container.querySelector('.text-success')).toBeInTheDocument());
    expect(onUpload.mock.calls[0][0]).toHaveLength(1);
  });

  it('marca erro e mostra a mensagem quando o onUpload rejeita', async () => {
    const onUpload = vi.fn(async (_arquivos: File[]) => {
      throw new Error('500');
    });
    const { container } = render(<FileUpload onUpload={onUpload} />);
    selecionar(container, [arquivo('falha.pdf')]);
    expect(await screen.findByText('Falha no upload')).toBeInTheDocument();
    expect(container.querySelector('.border-destructive\\/30')).toBeInTheDocument();
  });

  it('envia um arquivo por vez quando há vários', async () => {
    const onUpload = vi.fn(async (_arquivos: File[]) => {});
    const { container } = render(<FileUpload multiple onUpload={onUpload} />);
    selecionar(container, [arquivo('a.pdf'), arquivo('b.pdf')]);
    await waitFor(() => expect(onUpload).toHaveBeenCalledTimes(2));
    expect(onUpload.mock.calls[0][0]).toHaveLength(1);
    expect(onUpload.mock.calls[1][0]).toHaveLength(1);
  });

  it('sem onUpload os arquivos ficam pendentes e removíveis', async () => {
    const { container } = render(<FileUpload />);
    selecionar(container, [arquivo('pendente.pdf')]);
    await waitFor(() => expect(screen.getByText('pendente.pdf')).toBeInTheDocument());
    expect(container.querySelectorAll('button.p-1')).toHaveLength(1);
    expect(container.querySelector('.animate-spin')).not.toBeInTheDocument();
  });
});

describe('SimpleFileInput', () => {
  it('mostra o rótulo padrão e abre o seletor no clique', () => {
    const { container } = render(<SimpleFileInput />);
    const input = container.querySelector('input[type="file"]') as HTMLInputElement;
    const click = vi.spyOn(input, 'click');
    fireEvent.click(screen.getByRole('button', { name: /Selecionar arquivo/ }));
    expect(click).toHaveBeenCalled();
  });

  it('aceita rótulo próprio e fica desabilitado quando pedido', () => {
    render(<SimpleFileInput placeholder="Anexar contrato" disabled />);
    const botao = screen.getByRole('button', { name: /Anexar contrato/ });
    expect(botao).toBeDisabled();
  });

  it('avisa o onChange com o arquivo escolhido e com null quando nada é escolhido', () => {
    const onChange = vi.fn();
    const { container } = render(<SimpleFileInput onChange={onChange} />);
    const input = container.querySelector('input[type="file"]') as HTMLInputElement;

    Object.defineProperty(input, 'files', { value: [arquivo('contrato.pdf')], configurable: true });
    fireEvent.change(input);
    expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ name: 'contrato.pdf' }));

    Object.defineProperty(input, 'files', { value: [], configurable: true });
    fireEvent.change(input);
    expect(onChange).toHaveBeenLastCalledWith(null);
  });

  it('mostra o nome do arquivo selecionado e o botão de limpar', () => {
    const onChange = vi.fn();
    const { container } = render(
      <SimpleFileInput value={arquivo('nota-fiscal.xml', 10, 'text/xml')} onChange={onChange} />
    );
    expect(screen.getByText('nota-fiscal.xml')).toBeInTheDocument();
    const limpar = container.querySelectorAll('button')[1];
    fireEvent.click(limpar);
    expect(onChange).toHaveBeenCalledWith(null);
  });

  it('sem valor não mostra nome nem botão de limpar', () => {
    const { container } = render(<SimpleFileInput />);
    expect(container.querySelectorAll('button')).toHaveLength(1);
  });
});
