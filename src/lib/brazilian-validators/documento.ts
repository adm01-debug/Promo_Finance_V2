import { formatCNPJ, validateCNPJ } from './cnpj';
import { formatCPF, validateCPF } from './cpf';

export function validateCPFOrCNPJ(document: string): boolean {
  const alnum = document.toUpperCase().replace(/[^0-9A-Z]/g, '');
  const clean = document.replace(/\D/g, '');
  // CPF nunca tem letra; CNPJ alfanumérico pode.
  if (!/[A-Z]/.test(alnum) && clean.length === 11) return validateCPF(clean);
  if (alnum.length === 14) return validateCNPJ(alnum);
  return false;
}

export function formatCPFOrCNPJ(document: string): string {
  const alnum = document.toUpperCase().replace(/[^0-9A-Z]/g, '');
  const clean = document.replace(/\D/g, '');
  if (!/[A-Z]/.test(alnum) && clean.length === 11) return formatCPF(clean);
  if (alnum.length === 14) return formatCNPJ(alnum);
  return document;
}
