// Utilitários para exportação de dados em PDF e Excel (CSV)

import DOMPurify from 'dompurify';
import { toast } from 'sonner';
import { formatCurrency, formatDate, todayISOLocal } from './formatters';
import { abrirAbaVazia } from '@/lib/open-external';
import { prepararExportacao, type FormatoExportacao } from '@/lib/seguranca/exportacao-auditada';

/**
 * FIN-06 — porta única de toda exportação: papel + trilha, antes de qualquer
 * byte ir para o disco. Devolve `false` quando o download não pode acontecer.
 */
async function liberarSaida(
  recurso: string,
  formato: FormatoExportacao,
  linhas: number,
  arquivo: string
): Promise<boolean> {
  return prepararExportacao({ recurso, formato, linhas, arquivo });
}

export interface ExportColumn<T> {
  key: keyof T | string;
  header: string;
  formatter?: (value: unknown, row: T) => string;
}

const ESCAPES_HTML: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

/** Escapa texto interpolado em HTML gravado numa janela da mesma origem. */
export function escapeHtml(value: unknown): string {
  return String(value ?? '').replace(/[&<>"']/g, (ch) => ESCAPES_HTML[ch]);
}

/**
 * Célula de planilha: célula iniciada por = + - @ ou TAB/CR é fórmula no Excel
 * e executa ao abrir o arquivo — o apóstrofo força texto.
 */
function neutralizarFormula(value: string): string {
  return /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
}

function celulaCsv(value: string, numerico = false): string {
  const seguro = numerico ? value : neutralizarFormula(value);
  return `"${seguro.replace(/"/g, '""')}"`;
}

// Exportar para CSV (Excel compatível)
// FIN-06: exige papel de exportação e registra quem exportou quantas linhas.
export async function exportToCSV<T extends object>(
  data: T[],
  columns: ExportColumn<T>[],
  filename: string,
  recurso = filename
): Promise<boolean> {
  if (!(await liberarSaida(recurso, 'csv', data.length, filename))) return false;
  // BOM para UTF-8 (Excel reconhecer acentos)
  const BOM = '\uFEFF';

  // Header
  const headers = columns.map((col) => celulaCsv(col.header)).join(';');

  // Rows
  const rows = data.map((row) => {
    return columns
      .map((col) => {
        const keys = col.key.toString().split('.');
        let value: unknown = row;
        for (const k of keys) {
          value = (value as Record<string, unknown>)?.[k];
        }

        if (col.formatter) {
          value = col.formatter(value, row);
        } else if (value === null || value === undefined) {
          value = '';
          return celulaCsv('');
        } else if (typeof value === 'number') {
          return celulaCsv(value.toString().replace('.', ','), true);
        }

        return celulaCsv(String(value));
      })
      .join(';');
  });

  const csvContent = BOM + headers + '\n' + rows.join('\n');

  // Download
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = `${filename}_${todayISOLocal()}.csv`;
  link.click();
  URL.revokeObjectURL(link.href);
  return true;
}

// Exportar para JSON (uso em auditoria/investigação — preserva estrutura completa)
// FIN-06: exige papel de exportação e registra quem exportou quantas linhas.
export async function exportToJSON<T extends object>(
  data: T[],
  filename: string,
  metadata?: Record<string, unknown>,
  recurso = filename
): Promise<boolean> {
  if (!(await liberarSaida(recurso, 'json', data.length, filename))) return false;
  const payload = {
    exported_at: new Date().toISOString(),
    total_records: data.length,
    ...(metadata ? { metadata } : {}),
    records: data,
  };
  const json = JSON.stringify(payload, null, 2);
  const blob = new Blob([json], { type: 'application/json;charset=utf-8;' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = `${filename}_${todayISOLocal()}.json`;
  link.click();
  URL.revokeObjectURL(link.href);
  return true;
}

// Exportar para PDF (usando print do browser)
// FIN-06: exige papel de exportação e registra quem exportou quantas linhas.
export async function exportToPDF<T extends object>(
  data: T[],
  columns: ExportColumn<T>[],
  title: string,
  options?: {
    empresa?: {
      nome_fantasia?: string;
      razao_social?: string;
      cnpj?: string;
    };
    kpis?: {
      totalReceber?: number;
      totalVencido?: number;
      totalRecebidoMes?: number;
      taxaInadimplencia?: number;
    };
    /** Identificador do recurso na trilha (default: o título). */
    recurso?: string;
  }
): Promise<boolean> {
  if (!(await liberarSaida(options?.recurso ?? title, 'pdf', data.length, title))) return false;
  // Criar HTML para impressão
  // abrirAbaVazia já corta o opener ('noopener' faria window.open devolver null).
  const printWindow = abrirAbaVazia();
  if (!printWindow) {
    toast.error('Permita pop-ups para exportar PDF');
    return false;
  }
  printWindow.opener = null;

  const tableRows = data
    .map((row) => {
      const cells = columns
        .map((col) => {
          const keys = col.key.toString().split('.');
          let value: unknown = row;
          for (const k of keys) {
            value = (value as Record<string, unknown>)?.[k];
          }

          if (col.formatter) {
            value = col.formatter(value, row);
          } else if (value === null || value === undefined) {
            value = '-';
          }

          return `<td style="padding: 8px 12px; border-bottom: 1px solid #e5e7eb; text-align: left;">${escapeHtml(value)}</td>`;
        })
        .join('');
      return `<tr>${cells}</tr>`;
    })
    .join('');

  const tableHeaders = columns
    .map(
      (col) =>
        `<th style="padding: 10px 12px; border-bottom: 2px solid #374151; text-align: left; font-weight: 600; background: #f9fafb;">${escapeHtml(col.header)}</th>`
    )
    .join('');

  const bodyHtml = `
      <h1>${escapeHtml(title)}</h1>
      <p class="date">Gerado em ${formatDate(new Date())} às ${new Date().toLocaleTimeString('pt-BR')}</p>
      
      ${
        options?.empresa
          ? `
        <div style="margin-bottom: 24px; padding: 16px; background: #f3f4f6; border-radius: 8px;">
          <h2 style="margin: 0; font-size: 16px;">${escapeHtml(options.empresa.nome_fantasia || options.empresa.razao_social)}</h2>
          <p style="margin: 4px 0 0 0; font-size: 12px; color: #4b5563;">CNPJ: ${escapeHtml(options.empresa.cnpj)}</p>
        </div>
      `
          : ''
      }

      ${
        options?.kpis
          ? `
        <div style="display: grid; grid-template-columns: repeat(4, 1fr); gap: 16px; margin-bottom: 24px;">
          <div style="padding: 12px; border: 1px solid #e5e7eb; border-radius: 8px;">
            <p style="margin: 0; font-size: 10px; text-transform: uppercase; color: #6b7280;">Total a Receber</p>
            <p style="margin: 4px 0 0 0; font-size: 16px; font-weight: bold;">${formatCurrency(options.kpis.totalReceber ?? 0)}</p>
          </div>
          <div style="padding: 12px; border: 1px solid #e5e7eb; border-radius: 8px;">
            <p style="margin: 0; font-size: 10px; text-transform: uppercase; color: #6b7280;">Vencido</p>
            <p style="margin: 4px 0 0 0; font-size: 16px; font-weight: bold; color: #dc2626;">${formatCurrency(options.kpis.totalVencido ?? 0)}</p>
          </div>
          <div style="padding: 12px; border: 1px solid #e5e7eb; border-radius: 8px;">
            <p style="margin: 0; font-size: 10px; text-transform: uppercase; color: #6b7280;">Recebido (Mês)</p>
            <p style="margin: 4px 0 0 0; font-size: 16px; font-weight: bold; color: #16a34a;">${formatCurrency(options.kpis.totalRecebidoMes ?? 0)}</p>
          </div>
          <div style="padding: 12px; border: 1px solid #e5e7eb; border-radius: 8px;">
            <p style="margin: 0; font-size: 10px; text-transform: uppercase; color: #6b7280;">Inadimplência</p>
            <p style="margin: 4px 0 0 0; font-size: 16px; font-weight: bold;">${(options.kpis.taxaInadimplencia ?? 0).toFixed(1)}%</p>
          </div>
        </div>
      `
          : ''
      }

      <table>
        <thead><tr>${tableHeaders}</tr></thead>
        <tbody>${tableRows}</tbody>
      </table>
  `;

  const doc = printWindow.document;
  doc.title = title;
  const style = doc.createElement('style');
  style.textContent = `
        body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; padding: 20px; }
        h1 { font-size: 24px; margin-bottom: 8px; color: #111827; }
        .date { color: #6b7280; font-size: 14px; margin-bottom: 24px; }
        table { width: 100%; border-collapse: collapse; font-size: 13px; }
        tr:nth-child(even) { background: #f9fafb; }
        @media print {
          body { padding: 0; }
          @page { margin: 1cm; }
        }
  `;
  doc.head.appendChild(style);
  // Dados do banco entram no body: sanitiza além do escape, sem document.write
  // nem <script> inline na janela da mesma origem.
  doc.body.innerHTML = DOMPurify.sanitize(bodyHtml);

  if (doc.readyState === 'complete') {
    printWindow.print();
  } else {
    printWindow.addEventListener('load', () => printWindow.print(), { once: true });
  }
  return true;
}

// Configurações de colunas pré-definidas para entidades comuns
export const contasPagarColumns: ExportColumn<Record<string, unknown>>[] = [
  { key: 'fornecedor_nome', header: 'Fornecedor' },
  { key: 'descricao', header: 'Descrição' },
  {
    key: 'valor',
    header: 'Valor',
    formatter: (v) => formatCurrency(typeof v === 'number' ? v : 0),
  },
  {
    key: 'data_vencimento',
    header: 'Vencimento',
    formatter: (v) => formatDate(typeof v === 'string' ? v : ''),
  },
  {
    key: 'status',
    header: 'Status',
    formatter: (v) => (typeof v === 'string' ? v.toUpperCase() : '-'),
  },
  { key: 'centro_custo.nome', header: 'Centro de Custo' },
];

export const contasReceberColumns: ExportColumn<Record<string, unknown>>[] = [
  { key: 'cliente_nome', header: 'Cliente' },
  { key: 'descricao', header: 'Descrição' },
  {
    key: 'valor',
    header: 'Valor',
    formatter: (v) => formatCurrency(typeof v === 'number' ? v : 0),
  },
  {
    key: 'data_vencimento',
    header: 'Vencimento',
    formatter: (v) => formatDate(typeof v === 'string' ? v : ''),
  },
  {
    key: 'status',
    header: 'Status',
    formatter: (v) => (typeof v === 'string' ? v.toUpperCase() : '-'),
  },
  {
    key: 'valor_recebido',
    header: 'Valor Recebido',
    formatter: (v) => formatCurrency(typeof v === 'number' ? v : 0),
  },
];

export const clientesColumns: ExportColumn<Record<string, unknown>>[] = [
  { key: 'razao_social', header: 'Razão Social' },
  { key: 'nome_fantasia', header: 'Nome Fantasia' },
  { key: 'cnpj_cpf', header: 'CNPJ/CPF' },
  { key: 'email', header: 'E-mail' },
  { key: 'telefone', header: 'Telefone' },
  { key: 'cidade', header: 'Cidade' },
  { key: 'estado', header: 'UF' },
  { key: 'score', header: 'Score' },
  {
    key: 'limite_credito',
    header: 'Limite de Crédito',
    formatter: (v) => formatCurrency(typeof v === 'number' ? v : 0),
  },
];

export const fornecedoresColumns: ExportColumn<Record<string, unknown>>[] = [
  { key: 'razao_social', header: 'Razão Social' },
  { key: 'nome_fantasia', header: 'Nome Fantasia' },
  { key: 'cnpj_cpf', header: 'CNPJ/CPF' },
  { key: 'email', header: 'E-mail' },
  { key: 'telefone', header: 'Telefone' },
  { key: 'cidade', header: 'Cidade' },
  { key: 'estado', header: 'UF' },
];
