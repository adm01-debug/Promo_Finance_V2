import { describe, expect, it } from 'vitest';
import {
  normalizarStatusBloqueio,
  podeResolverBloqueio,
  rotuloStatusBloqueio,
  validarResolucaoBloqueio,
} from '../bloqueios';

describe('status do bloqueio', () => {
  it('status nulo ou desconhecido vale como aguardando revisão', () => {
    expect(normalizarStatusBloqueio(null)).toBe('ativo');
    expect(normalizarStatusBloqueio('qualquer')).toBe('ativo');
    expect(normalizarStatusBloqueio(' LIBERADO ')).toBe('liberado');
  });

  it('rotula em PT-BR', () => {
    expect(rotuloStatusBloqueio('ativo')).toBe('Aguardando revisão');
    expect(rotuloStatusBloqueio('confirmado')).toBe('Duplicidade confirmada');
    expect(rotuloStatusBloqueio('liberado')).toBe('Liberado');
    expect(rotuloStatusBloqueio('utilizado')).toBe('Liberação utilizada');
  });

  it('só o bloqueio ativo pode ser resolvido', () => {
    expect(podeResolverBloqueio('ativo')).toBe(true);
    expect(podeResolverBloqueio(null)).toBe(true);
    expect(podeResolverBloqueio('liberado')).toBe(false);
    expect(podeResolverBloqueio('confirmado')).toBe(false);
    expect(podeResolverBloqueio('utilizado')).toBe(false);
  });
});

describe('validarResolucaoBloqueio', () => {
  it('liberar exige justificativa mínima', () => {
    expect(validarResolucaoBloqueio('liberar', '  curto ').ok).toBe(false);
    expect(validarResolucaoBloqueio('liberar', undefined).ok).toBe(false);
    expect(validarResolucaoBloqueio('liberar', 'Parcelas distintas da mesma NF')).toEqual({
      ok: true,
      acao: 'liberar',
      observacao: 'Parcelas distintas da mesma NF',
    });
  });

  it('confirmar aceita observação vazia', () => {
    expect(validarResolucaoBloqueio('confirmar', '')).toEqual({
      ok: true,
      acao: 'confirmar',
      observacao: null,
    });
  });

  it('limita o tamanho da observação', () => {
    expect(validarResolucaoBloqueio('confirmar', 'x'.repeat(501)).ok).toBe(false);
    expect(validarResolucaoBloqueio('confirmar', 'x'.repeat(500)).ok).toBe(true);
  });
});
