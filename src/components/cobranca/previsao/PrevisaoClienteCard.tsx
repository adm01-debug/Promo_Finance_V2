import { useState } from 'react';
import { motion } from 'framer-motion';
import {
  AlertTriangle,
  Target,
  Shield,
  DollarSign,
  Calendar,
  TrendingDown,
  MessageSquare,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { formatCurrency } from '@/lib/formatters';
import { cn } from '@/lib/utils';
import { WhatsAppHistoryIA } from '@/components/financeiro/cobranca/WhatsAppHistoryIA';

export interface ClienteRisco {
  /** Chave de agrupamento da analise: pode ser o nome digitado, nao e uuid. */
  id: string;
  /**
   * `clientes.id` de verdade, ou null para titulo sem cadastro. Separado do
   * `id` porque consumidores filtram coluna uuid com ele: mandar o nome
   * digitado derruba a consulta (achado P1 do Codex / Devin na PR #404).
   */
  clienteIdReal: string | null;
  nome: string;
  nomeFantasia: string | null;
  /**
   * Escala 0-1000, do unico produtor (useScoringClientes.ts:144). `null` =
   * nunca calculado -- hoje e o caso de todos os 12 clientes em producao, e
   * exibir "100" era numero inventado.
   */
  score: number | null;
  totalPendente: number;
  diasAteVencimento: number;
  historicoAtrasos: number;
  probabilidadeAtraso: number;
  nivelRisco: 'alto' | 'medio' | 'baixo';
  fatoresRisco: string[];
  acaoSugerida: string;
}

function getRiscoConfig(nivel: 'alto' | 'medio' | 'baixo') {
  switch (nivel) {
    case 'alto':
      return {
        color: 'text-destructive',
        bg: 'bg-destructive/10',
        icon: AlertTriangle,
        label: 'Alto Risco',
      };
    case 'medio':
      return { color: 'text-warning', bg: 'bg-warning/10', icon: Target, label: 'Médio Risco' };
    case 'baixo':
      return { color: 'text-success', bg: 'bg-success/10', icon: Shield, label: 'Baixo Risco' };
  }
}

export function PrevisaoClienteCard({ cliente }: { cliente: ClienteRisco }) {
  const [showWhatsApp, setShowWhatsApp] = useState(false);
  const config = getRiscoConfig(cliente.nivelRisco);

  return (
    <>
      <motion.div
        key={cliente.id}
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        className={cn('p-4 rounded-lg border transition-colors hover:bg-accent/50', config.bg)}
      >
        <div className="flex items-start justify-between gap-4">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-1">
              <config.icon className={cn('h-4 w-4', config.color)} />
              <span className="font-medium truncate">{cliente.nomeFantasia || cliente.nome}</span>
              <Badge variant="outline" className={cn('text-xs', config.color)}>
                {cliente.probabilidadeAtraso.toFixed(0)}% risco
              </Badge>
            </div>

            <div className="flex flex-wrap gap-4 text-sm text-muted-foreground mb-2">
              <span className="flex items-center gap-1">
                <DollarSign className="h-3 w-3" />
                {formatCurrency(cliente.totalPendente)}
              </span>
              <span className="flex items-center gap-1">
                <Calendar className="h-3 w-3" />
                Vence em {cliente.diasAteVencimento} dia(s)
              </span>
              <span className="flex items-center gap-1">
                <TrendingDown className="h-3 w-3" />
                Score: {cliente.score == null ? 'não calculado' : `${cliente.score}/1000`}
              </span>
            </div>

            <div className="flex flex-wrap gap-1 mb-2">
              {cliente.fatoresRisco.map((fator, i) => (
                <Badge key={i} variant="secondary" className="text-xs">
                  {fator}
                </Badge>
              ))}
            </div>

            <p className="text-xs text-primary font-medium">💡 {cliente.acaoSugerida}</p>
          </div>

          <div className="flex flex-col items-end gap-2">
            <Progress value={cliente.probabilidadeAtraso} className="w-20 h-2" />
            <div className="flex gap-1">
              {/*
                Sem cadastro de cliente nao existe conversa vinculada, e
                useWhatsAppConversas sem clienteId consulta whatsapp_conversas
                INTEIRA, sem filtro: o botao some em vez de abrir historico de
                outra pessoa.
              */}
              {cliente.clienteIdReal ? (
                <Button
                  aria-label="Enviar WhatsApp"
                  size="sm"
                  variant="ghost"
                  onClick={() => setShowWhatsApp(true)}
                >
                  <MessageSquare className="h-4 w-4" />
                </Button>
              ) : null}
              {/*
                O botao de chevron nao tinha onClick, link nem dialogo: clique,
                toque e teclado nao faziam nada, e a lista anunciava um
                detalhamento inexistente (achado P2 do Codex na PR #404). Sai
                até existir a tela de detalhe.
              */}
            </div>
          </div>
        </div>
      </motion.div>

      {/*
        Montado so com cliente cadastrado: WhatsAppHistoryIA chama
        useWhatsAppConversas no corpo, antes de olhar `open`, e o hook filtra
        `cliente_id` -- coluna uuid. Com a chave de agrupamento (que pode ser o
        nome digitado) a consulta quebra; sem clienteId, ela varre
        whatsapp_conversas inteira.
      */}
      {/*
        `showWhatsApp` no gate: antes cada cartao montava o dialogo mesmo
        fechado, e WhatsAppHistoryIA chama useWhatsAppConversas no corpo --
        abrir a aba disparava uma consulta de conversa por cliente da lista, sem
        ninguem abrir dialogo nenhum (achado P2 do Codex na PR #404).
      */}
      {showWhatsApp && cliente.clienteIdReal ? (
        <WhatsAppHistoryIA
          clienteId={cliente.clienteIdReal}
          clienteNome={cliente.nomeFantasia || cliente.nome}
          open={showWhatsApp}
          onOpenChange={setShowWhatsApp}
        />
      ) : null}
    </>
  );
}
