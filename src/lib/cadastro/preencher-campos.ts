import type { FieldValues, UseFormReturn } from 'react-hook-form';

export interface ResultadoPreenchimento {
  /** Campos que estavam vazios e receberam o valor da consulta. */
  preenchidos: string[];
  /** Campos já preenchidos que foram preservados. */
  mantidos: string[];
}

/**
 * Preenche apenas os campos vazios com os dados da consulta de CNPJ.
 * O que o usuário já digitou nunca é sobrescrito.
 */
export function preencherCamposVazios(
  form: UseFormReturn<FieldValues>,
  dados: Record<string, string | undefined>,
  camposPermitidos?: readonly string[]
): ResultadoPreenchimento {
  const permitidos = camposPermitidos ? new Set(camposPermitidos) : null;
  const preenchidos: string[] = [];
  const mantidos: string[] = [];
  for (const [campo, valor] of Object.entries(dados)) {
    if (!valor) continue;
    if (permitidos && !permitidos.has(campo)) continue;
    const atual = String(form.getValues(campo) ?? '').trim();
    if (atual) {
      mantidos.push(campo);
      continue;
    }
    form.setValue(campo, valor, { shouldDirty: true, shouldValidate: true });
    preenchidos.push(campo);
  }
  return { preenchidos, mantidos };
}
