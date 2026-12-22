import { motion } from 'framer-motion';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Eye, Download, type LucideIcon } from 'lucide-react';

export interface ModeloRelatorio {
  id: string;
  nome: string;
  categoria: string;
  icon: LucideIcon;
  /** Tela que entrega este relatorio; sem ela o modelo ainda nao e geravel. */
  rota?: string;
}

const itemVariants = {
  hidden: { opacity: 0, y: 10 },
  visible: { opacity: 1, y: 0 },
};

interface Props {
  modelos: ModeloRelatorio[];
  /** Abre a tela que produz o relatório. Sem handler, o botão fica desabilitado. */
  onVisualizar?: (modelo: ModeloRelatorio) => void;
  /** Exporta o arquivo. Só habilita para os ids listados em `exportaveis`. */
  onGerar?: (modelo: ModeloRelatorio) => void;
  exportaveis?: string[];
}

export function RelatoriosModelos({ modelos, onVisualizar, onGerar, exportaveis = [] }: Props) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
      {modelos.map((relatorio) => {
        const Icon = relatorio.icon;
        const podeGerar = Boolean(onGerar) && exportaveis.includes(relatorio.id);
        return (
          <motion.div key={relatorio.id} variants={itemVariants}>
            <Card className="hover:shadow-lg transition-all cursor-pointer group">
              <CardContent className="p-6">
                <div className="flex flex-col items-center text-center space-y-3">
                  <div className="p-3 rounded-xl bg-primary/10 group-hover:bg-primary/20 transition-colors">
                    <Icon className="h-6 w-6 text-primary" />
                  </div>
                  <div>
                    <h4 className="font-medium text-sm">{relatorio.nome}</h4>
                    <p className="text-xs text-muted-foreground mt-1">{relatorio.categoria}</p>
                  </div>
                  <div className="flex gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => onVisualizar?.(relatorio)}
                      disabled={!onVisualizar}
                      aria-label={`Visualizar ${relatorio.nome}`}
                    >
                      <Eye className="h-3 w-3 mr-1" />
                      Visualizar
                    </Button>
                    <Button
                      size="sm"
                      onClick={() => onGerar?.(relatorio)}
                      disabled={!podeGerar}
                      aria-label={`Gerar ${relatorio.nome}`}
                      title={
                        podeGerar
                          ? 'Gerar o arquivo deste relatório'
                          : 'Este modelo ainda não tem exportação própria — use "Visualizar" para abrir a tela que o gera'
                      }
                    >
                      <Download className="h-3 w-3 mr-1" />
                      Gerar
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          </motion.div>
        );
      })}
    </div>
  );
}
