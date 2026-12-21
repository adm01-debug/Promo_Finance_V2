/// <reference types="vite/client" />

interface Window {
  /** Exposto por Boletos.tsx para o painel de preview registrar o boleto no Registro Operacional. */
  syncBitrixBoleto?: (boletoId: string) => void;
}
