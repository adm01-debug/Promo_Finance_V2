import React, { useRef, useState } from 'react';
import { useResumosSemanais, type ResumoSemanal } from '@/hooks/useRelatoriosData';
import { supabase } from '@/integrations/supabase/client';
import { abrirAbaVazia } from '@/lib/open-external';
import { escapeHtml } from '@/lib/export-utils';
import { toast } from 'sonner';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Skeleton } from '@/components/ui/skeleton';
import { FileText, Calendar, Sparkles, Download, Mail } from 'lucide-react';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import ReactMarkdown from 'react-markdown';
import { motion, AnimatePresence } from 'framer-motion';
import { parseDateOnly } from '@/lib/formatters';

export function RelatoriosResumosSemanais() {
  const { data: resumos = [], isLoading } = useResumosSemanais();
  const [selectedResumo, setSelectedResumo] = useState<ResumoSemanal | null>(null);
  const [reenviando, setReenviando] = useState(false);
  const conteudoRef = useRef<HTMLDivElement>(null);

  const handlePDF = () => {
    if (!selectedResumo) return;
    // Abre a aba dentro do gesto do usu?rio: depois do await o popup ? bloqueado.
    const aba = abrirAbaVazia();
    if (!aba) {
      toast.error('Permita pop-ups para gerar o PDF');
      return;
    }
    const corpo = conteudoRef.current?.innerHTML ?? '';
    const periodo = `${format(parseDateOnly(selectedResumo.semana_inicio), 'dd/MM/yyyy')} a ${format(
      parseDateOnly(selectedResumo.semana_fim),
      'dd/MM/yyyy'
    )}`;
    aba.document.write(
      `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Resumo Semanal ${escapeHtml(
        periodo
      )}</title><style>body{font-family:system-ui,sans-serif;max-width:760px;margin:32px auto;line-height:1.6;color:#111}h1,h2,h3{line-height:1.25}table{border-collapse:collapse;width:100%}td,th{border:1px solid #ddd;padding:6px}pre{white-space:pre-wrap}</style></head><body><h1>Resumo Executivo Semanal</h1><p><strong>Per?odo:</strong> ${escapeHtml(
        periodo
      )}</p>${corpo}</body></html>`
    );
    aba.document.close();
    aba.focus();
    aba.print();
  };

  const handleReenviar = async () => {
    if (!selectedResumo?.empresa_id) {
      toast.error('Resumo sem empresa vinculada.');
      return;
    }
    setReenviando(true);
    try {
      const { error } = await supabase.functions.invoke('gerar-resumo-executivo-semanal', {
        body: { empresa_id: selectedResumo.empresa_id },
      });
      if (error) throw error;
      toast.success('Resumo regenerado e reenviado aos destinatários configurados.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Falha ao reenviar o resumo.');
    } finally {
      setReenviando(false);
    }
  };

  if (isLoading) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="space-y-4">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-24 w-full rounded-xl" />
          ))}
        </div>
        <div className="md:col-span-2">
          <Skeleton className="h-[600px] w-full rounded-xl" />
        </div>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
      {/* List of Summaries */}
      <div className="space-y-4">
        <h3 className="text-sm font-bold uppercase tracking-wider text-foreground/40 px-2">
          Histórico de Resumos
        </h3>
        <ScrollArea className="h-[600px] pr-4">
          <div className="space-y-3">
            {resumos.length === 0 ? (
              <div className="text-center py-12 text-foreground/20">
                <FileText className="h-12 w-12 mx-auto mb-4 opacity-10" />
                <p>Nenhum resumo gerado ainda.</p>
              </div>
            ) : (
              resumos.map((resumo) => (
                <button
                  key={resumo.id}
                  onClick={() => setSelectedResumo(resumo)}
                  className={`w-full text-left p-4 rounded-xl border transition-all ${
                    selectedResumo?.id === resumo.id
                      ? 'bg-primary/10 border-primary/30 ring-1 ring-primary/20'
                      : 'bg-card/5 border-line-2 hover:border-line-2 hover:bg-card/10'
                  }`}
                >
                  <div className="flex justify-between items-start mb-2">
                    <Badge
                      variant="outline"
                      className="bg-primary/10 text-primary border-primary/20 text-[10px] uppercase"
                    >
                      Semana {format(parseDateOnly(resumo.semana_inicio), 'dd/MM')} -{' '}
                      {format(parseDateOnly(resumo.semana_fim), 'dd/MM')}
                    </Badge>
                    {resumo.enviado_em && (
                      <Badge
                        variant="outline"
                        className="bg-success/10 text-success border-success/20 text-[10px]"
                      >
                        Enviado
                      </Badge>
                    )}
                  </div>
                  <h4 className="text-foreground font-bold text-sm truncate">
                    Resumo Executivo Quantum
                  </h4>
                  <div className="flex items-center gap-2 mt-2 text-[10px] text-foreground/40">
                    <Calendar className="h-3 w-3" />
                    {format(new Date(resumo.created_at), 'PPP', { locale: ptBR })}
                  </div>
                </button>
              ))
            )}
          </div>
        </ScrollArea>
      </div>

      {/* Content Area */}
      <div className="md:col-span-2">
        <AnimatePresence mode="wait">
          {selectedResumo ? (
            <motion.div
              key={selectedResumo.id}
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="space-y-6"
            >
              <Card className="bg-card/5 border-line-2 backdrop-blur-xl h-[600px] flex flex-col">
                <CardHeader className="border-b border-line-2 flex-shrink-0">
                  <div className="flex justify-between items-center">
                    <div>
                      <CardTitle className="text-foreground flex items-center gap-2">
                        <Sparkles className="h-5 w-5 text-primary" />
                        Resumo Semanal
                      </CardTitle>
                      <CardDescription>
                        Análise de IA para o período de{' '}
                        {format(parseDateOnly(selectedResumo.semana_inicio), 'dd/MM/yyyy')} a{' '}
                        {format(parseDateOnly(selectedResumo.semana_fim), 'dd/MM/yyyy')}
                      </CardDescription>
                    </div>
                    <div className="flex gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        className="bg-card/5 border-line-2 text-foreground"
                        onClick={handlePDF}
                      >
                        <Download className="h-4 w-4 mr-2" />
                        PDF
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        className="bg-card/5 border-line-2 text-foreground"
                        onClick={handleReenviar}
                        disabled={reenviando}
                      >
                        <Mail className="h-4 w-4 mr-2" />
                        {reenviando ? 'Enviando...' : 'Reenviar'}
                      </Button>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="flex-grow overflow-hidden p-0">
                  <ScrollArea className="h-full p-6">
                    <div
                      ref={conteudoRef}
                      className="prose prose-invert max-w-none prose-p:text-foreground/70 prose-headings:text-white prose-strong:text-primary"
                    >
                      <ReactMarkdown>{selectedResumo.resumo_md}</ReactMarkdown>
                    </div>
                  </ScrollArea>
                </CardContent>
              </Card>
            </motion.div>
          ) : (
            <div className="h-[600px] rounded-xl border border-dashed border-line-2 flex flex-col items-center justify-center text-foreground/20 p-8 text-center">
              <Sparkles className="h-12 w-12 mb-4 opacity-10" />
              <h3 className="text-lg font-bold text-foreground/40 mb-2">Selecione um resumo</h3>
              <p className="max-w-xs text-sm">
                Escolha um resumo semanal no histórico ao lado para visualizar os insights e KPIs
                detalhados.
              </p>
            </div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
