/**
 * Converte empresas cadastradas em candidatas do motor `recomendarEmpresa`.
 *
 * O motor exige um regime tributário e assume Lucro Real quando não recebe
 * nenhum. Regime ausente não pode ser inventado: a empresa é pontuada como
 * Lucro Real, mas a escolha mostra um aviso para o operador saber que a
 * sugestão foi calculada sobre dado incompleto.
 */
import type { EmpresaCandidata } from './recomendar-empresa';
import type { RegimeTributario } from './types';

const REGIMES: readonly RegimeTributario[] = ['simples_nacional', 'lucro_presumido', 'lucro_real'];

export const AVISO_REGIME_AUSENTE = 'Regime tributário não cadastrado — pontuada como Lucro Real';

export interface EmpresaCadastrada {
  id: string;
  razao_social: string;
  nome_fantasia?: string | null;
  cnpj?: string | null;
  regime_tributario?: string | null;
  ativo?: boolean | null;
}

export interface CandidatasDoFormulario {
  candidatas: EmpresaCandidata[];
  /** empresaId → aviso exibido junto da opção */
  avisos: Record<string, string>;
}

/** Normaliza o texto livre de `empresas.regime_tributario` para o union tipado. */
export function regimeTributarioValido(valor: string | null | undefined): RegimeTributario | null {
  if (!valor) return null;
  return REGIMES.includes(valor as RegimeTributario) ? (valor as RegimeTributario) : null;
}

export function empresasParaCandidatas(
  empresas: readonly EmpresaCadastrada[]
): CandidatasDoFormulario {
  const avisos: Record<string, string> = {};
  const candidatas = empresas.map((empresa) => {
    const regime = regimeTributarioValido(empresa.regime_tributario);
    if (!regime) avisos[empresa.id] = AVISO_REGIME_AUSENTE;
    return {
      id: empresa.id,
      nome: empresa.nome_fantasia || empresa.razao_social,
      cnpj: empresa.cnpj ?? '',
      regime: regime ?? 'lucro_real',
      ativa: empresa.ativo ?? true,
    };
  });
  return { candidatas, avisos };
}
