import { useState } from 'react';
import { MessageCircle, Send, Mail, Phone, PhoneCall } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { formatCurrency, formatDate } from '@/lib/formatters';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import { openExternal } from '@/lib/open-external';
import { buildZappConversaUrl } from '@/lib/zappWeb';
import { buildHelloChamadaUrl } from '@/lib/helloWeb';
import { supabase } from '@/integrations/supabase/client';

interface ContaReceber {
  id: string;
  cliente_nome: string;
  descricao: string;
  valor: number;
  data_vencimento: string;
  status: string;
  /**
   * Necessário para o envio do SMS: a edge resolve o título por empresa.
   * Nulo apenas se a linha vier sem empresa (RLS nunca deixa passar), e nesse
   * caso o envio por SMS fica desabilitado em vez de falhar em silêncio.
   */
  empresa_id: string | null;
  /**
   * Necessário para a cobrança por WhatsApp: o telefone fica em `clientes` e é
   * buscado no clique (a lista de títulos não carrega telefone). Nulo só se a
   * linha vier sem cliente, e aí o canal avisa em vez de abrir link vazio.
   */
  cliente_id: string | null;
}

interface EnviarCobrancaDialogProps {
  conta: ContaReceber | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const canais = [
  {
    id: 'whatsapp',
    label: 'WhatsApp',
    icon: MessageCircle,
    color: 'bg-success/10 text-success hover:bg-success/20',
  },
  {
    id: 'email',
    label: 'E-mail',
    icon: Mail,
    color: 'bg-primary/10 text-primary hover:bg-primary/20',
  },
  {
    id: 'sms',
    label: 'SMS',
    icon: Phone,
    color: 'bg-warning/10 text-warning hover:bg-warning/20',
  },
  {
    id: 'ligacao',
    label: 'Telefone',
    icon: PhoneCall,
    color: 'bg-primary/10 text-primary hover:bg-primary/20',
  },
];

export function EnviarCobrancaDialog({ conta, open, onOpenChange }: EnviarCobrancaDialogProps) {
  const [canal, setCanal] = useState('whatsapp');
  const [mensagem, setMensagem] = useState('');
  const [enviando, setEnviando] = useState(false);

  if (!conta) return null;

  const mensagemPadrao = `Olá ${conta.cliente_nome}! Informamos que o título "${conta.descricao}" no valor de ${formatCurrency(conta.valor)}, com vencimento em ${formatDate(conta.data_vencimento)}, encontra-se pendente. Por favor, regularize o pagamento. Agradecemos!`;

  const handleEnviar = async () => {
    const textoFinal = mensagem || mensagemPadrao;

    if (canal === 'whatsapp') {
      // Antes: `wa.me/?text=` sem numero — abria o WhatsApp pessoal do cobrador
      // e ele escolhia o destinatario na mao. Agora a conversa abre no Zapp, no
      // numero da empresa, ja no contato certo e com a mensagem no input.
      if (!conta.cliente_id) {
        toast.error('Título sem cliente vinculado — não é possível cobrar por WhatsApp.');
        return;
      }
      setEnviando(true);
      try {
        const { data: cliente, error } = await supabase
          .from('clientes')
          .select('telefone')
          .eq('id', conta.cliente_id)
          .maybeSingle();
        if (error) {
          toast.error('Não foi possível ler o telefone do cliente.');
          return;
        }
        const url = buildZappConversaUrl(cliente?.telefone, {
          texto: textoFinal,
          ref: conta.id,
        });
        if (!url) {
          toast.error('Cliente sem telefone válido cadastrado — nada foi aberto.');
          return;
        }
        openExternal(url);
        toast.success('Abrindo a conversa no Zapp...');
      } finally {
        setEnviando(false);
      }
    } else if (canal === 'email') {
      const subject = encodeURIComponent(`Cobrança - ${conta.descricao}`);
      const body = encodeURIComponent(textoFinal);
      openExternal(`mailto:?subject=${subject}&body=${body}`);
      toast.success('Abrindo cliente de e-mail...');
    } else if (canal === 'sms') {
      // Etapa 202 (ACH-UI-05): o SMS é enviado pelo servidor. Até aqui o botão
      // era um placeholder desabilitado e o ramo caía em "em desenvolvimento".
      if (!conta.empresa_id) {
        toast.error('Título sem empresa vinculada — não é possível enviar SMS.');
        return;
      }
      setEnviando(true);
      try {
        const { data, error } = await supabase.functions.invoke('enviar-sms-cobranca', {
          body: {
            empresa_id: conta.empresa_id,
            contas: [{ conta_receber_id: conta.id, mensagem: mensagem || undefined }],
          },
        });

        if (error) throw error;

        const resultado = data?.resultados?.[0];
        if (resultado?.status === 'enviado') {
          toast.success('SMS enviado ao cliente.');
        } else if (resultado?.status === 'sem_telefone') {
          toast.error('Cliente sem celular válido cadastrado — nada foi enviado.');
          return;
        } else {
          toast.error(`Não foi possível enviar o SMS: ${resultado?.erro ?? 'erro desconhecido'}`);
          return;
        }
      } catch (e) {
        toast.error(
          `Falha ao enviar o SMS: ${e instanceof Error ? e.message : 'serviço indisponível'}`
        );
        return;
      } finally {
        setEnviando(false);
      }
    } else if (canal === 'ligacao') {
      // O cobrador copiava o telefone e discava do proprio celular: sem gravacao,
      // sem fila e sem nada registrado no titulo. Agora a chamada sai pela central
      // (Hello V3), que preenche o softphone e espera o clique em Ligar.
      if (!conta.cliente_id) {
        toast.error('Título sem cliente vinculado — não é possível ligar para o cliente.');
        return;
      }
      setEnviando(true);
      try {
        const { data: cliente, error } = await supabase
          .from('clientes')
          .select('telefone')
          .eq('id', conta.cliente_id)
          .maybeSingle();
        if (error) {
          toast.error('Não foi possível ler o telefone do cliente.');
          return;
        }
        const url = buildHelloChamadaUrl(cliente?.telefone, {
          ref: conta.id,
          nome: conta.cliente_nome,
        });
        if (!url) {
          toast.error('Cliente sem telefone válido cadastrado — nada foi aberto.');
          return;
        }
        openExternal(url);
        toast.success('Abrindo a chamada no Hello...');
      } finally {
        setEnviando(false);
      }
    }

    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-xl font-display">
            <div className="h-10 w-10 rounded-xl bg-primary/10 flex items-center justify-center">
              <Send className="h-5 w-5 text-primary" />
            </div>
            Enviar Cobrança
          </DialogTitle>
          <DialogDescription>
            Confira os dados do título antes de enviar a cobrança.
          </DialogDescription>
          <div className="mt-3 rounded-lg bg-muted/50 p-3">
            <p className="font-medium text-foreground">{conta.cliente_nome}</p>
            <p className="text-sm">
              {conta.descricao} • {formatCurrency(conta.valor)}
            </p>
            <p className="text-xs mt-1">Vencimento: {formatDate(conta.data_vencimento)}</p>
          </div>
        </DialogHeader>

        {/* Canal Selection */}
        <div className="space-y-3">
          <label className="text-sm font-medium">Canal de Envio</label>
          <div className="flex gap-2">
            {canais.map((c) => {
              const Icon = c.icon;
              return (
                <Button
                  key={c.id}
                  type="button"
                  variant="outline"
                  className={cn('flex-1 gap-2 transition-all', canal === c.id && c.color)}
                  onClick={() => setCanal(c.id)}
                >
                  <Icon className="h-4 w-4" />
                  {c.label}
                </Button>
              );
            })}
          </div>
        </div>

        {/* Message */}
        {canal !== 'ligacao' && (
          <div className="space-y-2">
            <label className="text-sm font-medium">Mensagem</label>
            <Textarea
              aria-label="Mensagem"
              value={mensagem}
              onChange={(e) => setMensagem(e.target.value)}
              placeholder={mensagemPadrao}
              className="min-h-[120px]"
            />
            <p className="text-xs text-muted-foreground">Deixe vazio para usar a mensagem padrão</p>
          </div>
        )}

        {/* Actions */}
        <div className="flex justify-end gap-3 pt-2">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button className="gap-2" onClick={handleEnviar} disabled={enviando}>
            <Send className="h-4 w-4" />
            {enviando
              ? canal === 'sms'
                ? 'Enviando SMS...'
                : 'Abrindo...'
              : canal === 'ligacao'
                ? 'Abrir no Hello'
                : `Enviar via ${canais.find((c) => c.id === canal)?.label}`}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
