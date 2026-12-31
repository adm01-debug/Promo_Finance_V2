// Rotas do domínio "financeiro" (extraídas de App.tsx; mesmas rotas, mesmos lazy chunks).
import { Route } from 'react-router-dom';
import { ProtectedRoute } from '@/components/auth/ProtectedRoute';
import {
  ContasPagar,
  ContasReceber,
  FluxoCaixa,
  Conciliacao,
  Cobrancas,
  Boletos,
  Clientes,
  Fornecedores,
  ContasBancarias,
  Aprovacoes,
  Financeiro,
  PagamentosRecorrentes,
  Asaas,
  BlingPage,
  Tesouraria,
  MetasFinanceirasPage,
  PortalTokensPage,
  ScoringClientesPage,
  AnaliseCreditoPage,
  DevolucoesSinalPage,
  Compras,
  Tarefas,
  RegistroOperacional,
} from './financeiroPages';

export function financeiroRoutes() {
  return (
    <>
      <Route
        path="/contas-pagar"
        element={
          <ProtectedRoute>
            <ContasPagar />
          </ProtectedRoute>
        }
      />
      <Route
        path="/tarefas"
        element={
          <ProtectedRoute>
            <Tarefas />
          </ProtectedRoute>
        }
      />
      <Route
        path="/contas-receber"
        element={
          <ProtectedRoute>
            <ContasReceber />
          </ProtectedRoute>
        }
      />
      <Route
        path="/fluxo-caixa"
        element={
          <ProtectedRoute>
            <FluxoCaixa />
          </ProtectedRoute>
        }
      />
      <Route
        path="/conciliacao"
        element={
          <ProtectedRoute>
            <Conciliacao />
          </ProtectedRoute>
        }
      />
      <Route
        path="/cobrancas"
        element={
          <ProtectedRoute>
            <Cobrancas />
          </ProtectedRoute>
        }
      />
      <Route
        path="/boletos"
        element={
          <ProtectedRoute>
            <Boletos />
          </ProtectedRoute>
        }
      />
      <Route
        path="/registro-operacional"
        element={
          <ProtectedRoute>
            <RegistroOperacional />
          </ProtectedRoute>
        }
      />
      <Route
        path="/clientes"
        element={
          <ProtectedRoute>
            <Clientes />
          </ProtectedRoute>
        }
      />
      <Route
        path="/fornecedores"
        element={
          <ProtectedRoute>
            <Fornecedores />
          </ProtectedRoute>
        }
      />
      <Route
        path="/contas-bancarias"
        element={
          <ProtectedRoute>
            <ContasBancarias />
          </ProtectedRoute>
        }
      />
      <Route
        path="/aprovacoes"
        element={
          <ProtectedRoute requiredRoles={['admin', 'financeiro']}>
            <Aprovacoes />
          </ProtectedRoute>
        }
      />
      <Route
        path="/financeiro"
        element={
          <ProtectedRoute>
            <Financeiro />
          </ProtectedRoute>
        }
      />
      <Route
        path="/pagamentos-recorrentes"
        element={
          <ProtectedRoute requiredRoles={['admin', 'financeiro']}>
            <PagamentosRecorrentes />
          </ProtectedRoute>
        }
      />
      <Route
        path="/asaas"
        element={
          <ProtectedRoute requiredRoles={['admin', 'financeiro']}>
            <Asaas />
          </ProtectedRoute>
        }
      />
      <Route
        path="/bling"
        element={
          <ProtectedRoute requiredRoles={['admin', 'financeiro']}>
            <BlingPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/tesouraria"
        element={
          <ProtectedRoute requiredRoles={['admin', 'financeiro']}>
            <Tesouraria />
          </ProtectedRoute>
        }
      />
      <Route
        path="/metas"
        element={
          <ProtectedRoute>
            <MetasFinanceirasPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/clientes/portal-tokens"
        element={
          <ProtectedRoute>
            <PortalTokensPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/clientes/scoring"
        element={
          <ProtectedRoute>
            <ScoringClientesPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/clientes/analise-credito"
        element={
          <ProtectedRoute requiredRoles={['admin', 'financeiro']}>
            <AnaliseCreditoPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/devolucoes-sinal"
        element={
          <ProtectedRoute requiredRoles={['admin', 'financeiro']}>
            <DevolucoesSinalPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/compras"
        element={
          <ProtectedRoute>
            <Compras />
          </ProtectedRoute>
        }
      />
    </>
  );
}
