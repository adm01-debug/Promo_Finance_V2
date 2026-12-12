/**
 * Fonte única da lista de rotas documentadas na aba "API & Webhooks".
 * O Hub de Integrações deriva o contador "Endpoints" daqui — antes ele era o
 * literal 54, número que não correspondia a nada no sistema.
 */
export const ENDPOINTS_API = [
  { method: 'GET', path: '/api/contas-receber', desc: 'Listar contas a receber' },
  { method: 'POST', path: '/api/contas-receber', desc: 'Criar conta a receber' },
  { method: 'GET', path: '/api/contas-pagar', desc: 'Listar contas a pagar' },
  { method: 'POST', path: '/api/contas-pagar', desc: 'Criar conta a pagar' },
  { method: 'GET', path: '/api/clientes', desc: 'Listar clientes' },
  { method: 'GET', path: '/api/fluxo-caixa', desc: 'Projeção de fluxo de caixa' },
];
