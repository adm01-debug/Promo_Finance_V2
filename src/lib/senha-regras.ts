/**
 * Regras de senha forte compartilhadas pela redefinição de senha e pelo
 * indicador de força do `PasswordInput` (E-034): "caractere especial" é
 * qualquer coisa fora de letras e números — `_`, `-` e `+` contam.
 */
export interface RegraSenha {
  id: 'tamanho' | 'maiuscula' | 'numero' | 'especial';
  rotulo: string;
  mensagem: string;
  ok: (senha: string) => boolean;
}

export const REGRAS_SENHA: readonly RegraSenha[] = [
  {
    id: 'tamanho',
    rotulo: 'Mínimo 8 caracteres',
    mensagem: 'Senha deve ter no mínimo 8 caracteres',
    ok: (s) => s.length >= 8,
  },
  {
    id: 'maiuscula',
    rotulo: 'Uma letra maiúscula',
    mensagem: 'Senha deve conter pelo menos uma letra maiúscula',
    ok: (s) => /[A-Z]/.test(s),
  },
  {
    id: 'numero',
    rotulo: 'Um número',
    mensagem: 'Senha deve conter pelo menos um número',
    ok: (s) => /[0-9]/.test(s),
  },
  {
    id: 'especial',
    rotulo: 'Um caractere especial',
    mensagem: 'Senha deve conter pelo menos um caractere especial',
    ok: (s) => /[^A-Za-z0-9]/.test(s),
  },
];

/** Primeira regra violada (mensagem) ou `null` se a senha atende a todas. */
export function erroSenhaForte(senha: string): string | null {
  return REGRAS_SENHA.find((r) => !r.ok(senha))?.mensagem ?? null;
}

/** Pontuação 0–5 do indicador de força: as 4 regras + letra minúscula. */
export function pontuacaoSenha(senha: string): number {
  return REGRAS_SENHA.filter((r) => r.ok(senha)).length + (/[a-z]/.test(senha) ? 1 : 0);
}
