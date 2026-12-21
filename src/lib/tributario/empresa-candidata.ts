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
  /**
   * Receita bruta dos últimos 12 meses.
   *
   * NÃO existe coluna em `public.empresas` (conferido em produção em
   * 2026-12-13): a fonte real é `regimes_simulados.rbt12` via
   * `useRbt12PorEmpresa`. O campo aqui é só o fallback que os formulários
   * preenchem com `rbt12PorEmpresaMap[id] ?? empresa.rbt12 ?? null`.
   */
  rbt12?: number | null;
  /**
   * Saldo credor de ICMS declarado no cadastro da empresa
   * (`public.empresas.credito_icms`). NULL = nunca informado.
   */
  credito_icms?: number | null;
<<<<<<< HEAD
=======
  /**
   * Margem média histórica em pontos percentuais, derivada de
   * `contas_receber` menos `contas_pagar` por `useMargemPorEmpresa`.
   * Não existe coluna em `empresas`: é calculada, não cadastrada.
   */
  margem_media?: number | null;
>>>>>>> 9540ce9d0 (feat(seg): absorve as PRs #1242, #1220, #1201, #1165, #1249 e #1236)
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

/**
 * RBT12 igual a zero significa "nunca informado", não "receita zero": repassar
 * 0 faria o motor projetar o sublimite do Simples (`recomendar-empresa.ts:102`)
 * como se a empresa não tivesse faturamento.
 *
 * Duas colunas citadas pela auditoria de 2026-12 não existem em
 * `public.empresas` (conferido no pooler de produção em 2026-12-13):
 * `rbt12` — vem de `regimes_simulados.rbt12` (`useRbt12PorEmpresa`) — e
 * `credito_icms`, cadastrado no formulário da empresa desde 2026-12-17 e
 * repassado por `creditoIcmsValido`. Sem `rbt12` cadastrado a sugestão
 * ignora o limite de R$ 4,8M do Simples; sem `credito_icms` o critério de
 * crédito acumulado (`recomendar-empresa.ts:89`) fica inerte.
 */
export function rbt12Valido(valor: number | null | undefined): number | undefined {
  if (typeof valor !== 'number' || !Number.isFinite(valor) || valor <= 0) return undefined;
  return valor;
}

/**
 * Crédito de ICMS declarado: 0 é um valor legítimo (informado e zerado), ao
 * contrário de `rbt12Valido`. Só ausência/NaN viram `undefined`, para o motor
 * distinguir "sem crédito" de "nunca informado".
 */
<<<<<<< HEAD
=======
/**
 * Margem média declarada: aceita negativa e zero, que são resultados reais.
 * Só ausência/NaN ficam de fora.
 */
export function margemMediaValida(valor: number | null | undefined): number | undefined {
  if (typeof valor !== 'number' || !Number.isFinite(valor)) return undefined;
  return valor;
}

>>>>>>> 9540ce9d0 (feat(seg): absorve as PRs #1242, #1220, #1201, #1165, #1249 e #1236)
export function creditoIcmsValido(valor: number | null | undefined): number | undefined {
  if (typeof valor !== 'number' || !Number.isFinite(valor) || valor < 0) return undefined;
  return valor;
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
      rbt12: rbt12Valido(empresa.rbt12),
      creditoIcms: creditoIcmsValido(empresa.credito_icms),
<<<<<<< HEAD
=======
      margemMedia: margemMediaValida(empresa.margem_media),
>>>>>>> 9540ce9d0 (feat(seg): absorve as PRs #1242, #1220, #1201, #1165, #1249 e #1236)
      ativa: empresa.ativo ?? true,
    };
  });
  return { candidatas, avisos };
}
