import { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { ScrollArea } from '@/components/ui/scroll-area';
import { History, Search, CheckCircle2, XCircle, Eye, Filter, Activity, Zap } from 'lucide-react';
import { getEventos, getEstatisticas, eventTypeConfig } from '@/lib/sefaz-event-logger';
import { getEventIcon, formatTime } from './EventosHistorico.helpers';
import { EventoDetalhes } from './EventoDetalhes';

// Componente principal
export function EventosHistorico() {
  const [searchTerm, setSearchTerm] = useState('');
  const [tipoFilter, setTipoFilter] = useState<string>('todos');
  const eventos = getEventos();
  const stats = getEstatisticas();

  const filteredEventos = useMemo(() => {
    return eventos.filter((evento) => {
      const matchesSearch =
        evento.numeroNfe?.includes(searchTerm) ||
        evento.chaveAcesso?.includes(searchTerm) ||
        evento.xMotivo.toLowerCase().includes(searchTerm.toLowerCase()) ||
        evento.cStat.includes(searchTerm);

      const matchesTipo = tipoFilter === 'todos' || evento.tipo === tipoFilter;

      return matchesSearch && matchesTipo;
    });
  }, [eventos, searchTerm, tipoFilter]);

  const tiposDisponiveis: { value: string; label: string }[] = [
    { value: 'todos', label: 'Todos os Tipos' },
    { value: 'AUTORIZACAO', label: 'Autorização' },
    { value: 'REJEICAO', label: 'Rejeição' },
    { value: 'CONSULTA', label: 'Consulta' },
    { value: 'CANCELAMENTO', label: 'Cancelamento' },
    { value: 'ENVIO_LOTE', label: 'Envio de Lote' },
    { value: 'VALIDACAO', label: 'Validação' },
    { value: 'ERRO_CONEXAO', label: 'Erro de Conexão' },
  ];

  return (
    <div className="space-y-6">
      {/* Estatísticas */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-primary/10">
                <Activity className="h-5 w-5 text-primary" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Total Eventos</p>
                <p className="text-2xl font-bold">{stats.total}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-success/10">
                <CheckCircle2 className="h-5 w-5 text-success" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Autorizadas</p>
                <p className="text-2xl font-bold text-success">{stats.autorizadas}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-destructive/10">
                <XCircle className="h-5 w-5 text-destructive" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Rejeitadas</p>
                <p className="text-2xl font-bold text-destructive">{stats.rejeitadas}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-warning/10">
                <Zap className="h-5 w-5 text-warning" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Tempo Médio</p>
                {/* Sem nenhum evento registrado, getEstatisticas devolve 0 e a tela
                    anunciava "0ms de resposta da SEFAZ" — um tempo que ninguém mediu. */}
                <p className="text-2xl font-bold">
                  {stats.temposMedidos === 0 ? '—' : `${stats.tempoMedioResposta}ms`}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Filtros */}
      <Card>
        <CardContent className="p-4">
          <div className="flex flex-col md:flex-row gap-4">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                aria-label="Buscar eventos"
                placeholder="Buscar por número, chave, motivo ou status..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10"
              />
            </div>
            <Select value={tipoFilter} onValueChange={setTipoFilter}>
              <SelectTrigger aria-label="Tipo" className="w-full md:w-52">
                <Filter className="h-4 w-4 mr-2" />
                <SelectValue placeholder="Tipo" />
              </SelectTrigger>
              <SelectContent>
                {tiposDisponiveis.map((tipo) => (
                  <SelectItem key={tipo.value} value={tipo.value}>
                    {tipo.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Lista de Eventos */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <History className="h-5 w-5" />
            Histórico de Eventos SEFAZ
          </CardTitle>
          <CardDescription>{filteredEventos.length} evento(s) encontrado(s)</CardDescription>
        </CardHeader>
        <CardContent>
          <ScrollArea className="h-[500px] pr-4">
            <div className="space-y-3">
              <AnimatePresence mode="popLayout">
                {filteredEventos.map((evento, index) => {
                  const Icon = getEventIcon(evento.tipo);
                  const config = eventTypeConfig[evento.tipo];

                  return (
                    <motion.div
                      key={evento.id}
                      initial={{ opacity: 0, x: -20 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: 20 }}
                      transition={{ delay: index * 0.03 }}
                      className="border rounded-lg p-4 hover:bg-muted/50 transition-colors"
                    >
                      <div className="flex items-start justify-between gap-4">
                        <div className="flex items-start gap-3 flex-1 min-w-0">
                          <div className={`p-2 rounded-lg ${config.bgColor} shrink-0`}>
                            <Icon className={`h-4 w-4 ${config.color}`} />
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2 flex-wrap">
                              <Badge
                                variant="outline"
                                className={`${config.color} ${config.bgColor} border-0`}
                              >
                                {config.label}
                              </Badge>
                              <Badge variant="outline" className="font-mono text-xs">
                                {evento.cStat}
                              </Badge>
                              {evento.numeroNfe && (
                                <span className="text-sm text-muted-foreground">
                                  NF-e #{evento.numeroNfe}
                                </span>
                              )}
                            </div>
                            <p className="text-sm mt-1 truncate">{evento.xMotivo}</p>
                            {evento.protocolo && (
                              <p className="text-xs text-muted-foreground font-mono mt-1">
                                Protocolo: {evento.protocolo}
                              </p>
                            )}
                          </div>
                        </div>
                        <div className="text-right shrink-0 space-y-1">
                          <p className="text-sm text-muted-foreground">
                            {formatTime(evento.timestamp)}
                          </p>
                          {evento.tempoResposta && (
                            <p className="text-xs text-muted-foreground">
                              {evento.tempoResposta}ms
                            </p>
                          )}
                        </div>
                        <Dialog>
                          <DialogTrigger asChild>
                            <Button
                              aria-label="Ver detalhes do evento"
                              variant="ghost"
                              size="icon"
                              className="shrink-0"
                            >
                              <Eye className="h-4 w-4" />
                            </Button>
                          </DialogTrigger>
                          <DialogContent aria-describedby={undefined} className="max-w-lg">
                            <DialogHeader>
                              <DialogTitle className="flex items-center gap-2">
                                <History className="h-5 w-5" />
                                Detalhes do Evento
                              </DialogTitle>
                            </DialogHeader>
                            <EventoDetalhes evento={evento} />
                          </DialogContent>
                        </Dialog>
                      </div>
                    </motion.div>
                  );
                })}
              </AnimatePresence>

              {filteredEventos.length === 0 && (
                <div className="text-center py-12 text-muted-foreground">
                  <History className="h-12 w-12 mx-auto mb-4 opacity-50" />
                  {eventos.length === 0 ? (
                    <>
                      <p>Nenhum evento registrado</p>
                      <p className="text-sm">
                        O histórico passa a ser preenchido quando a comunicação com a SEFAZ for
                        homologada e registrar eventos de verdade.
                      </p>
                    </>
                  ) : (
                    <>
                      <p>Nenhum evento encontrado</p>
                      <p className="text-sm">Ajuste os filtros</p>
                    </>
                  )}
                </div>
              )}
            </div>
          </ScrollArea>
        </CardContent>
      </Card>
    </div>
  );
}
