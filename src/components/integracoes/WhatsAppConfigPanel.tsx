import { useState } from 'react';
import { MessageSquare, Info, ExternalLink, Send, CheckCircle2 } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { openExternal } from '@/lib/open-external';

/**
 * Sem Cloud API da Meta no projeto: `whatsapp-ia-proativo` (action `test` e
 * `enviar-mensagem`) devolve o link do Zapp Web V2 (canal de atendimento da
 * empresa) e quem envia é o usuario, pelo Zapp. Antes desta correcao o painel
 * mostrava "Integracao configurada e funcionando" so porque a edge respondeu
 * 200 — nada era enviado e os campos de credencial eram digitados e
 * descartados.
 */
const MENSAGEM_TESTE = 'Teste de integracao WhatsApp - Promo Finance';

export function WhatsAppConfigPanel() {
  const [testNumber, setTestNumber] = useState('');
  const [testing, setTesting] = useState(false);
  const [ultimoTeste, setUltimoTeste] = useState<{ telefone: string; link: string } | null>(null);

  const handleTestSend = async () => {
    const telefone = testNumber.trim();
    if (!telefone) {
      toast.error('Informe um numero para teste');
      return;
    }
    setTesting(true);
    try {
      const { data, error } = await supabase.functions.invoke('whatsapp-ia-proativo', {
        body: { action: 'test', data: { telefone, mensagem: MENSAGEM_TESTE } },
      });
      if (error) throw error;
      const link = typeof data?.whatsapp_link === 'string' ? data.whatsapp_link : null;
      if (!link) throw new Error('A funcao nao devolveu o link de envio.');
      if (!openExternal(link)) {
        throw new Error('O navegador bloqueou a abertura do Zapp Web.');
      }
      setUltimoTeste({ telefone, link });
      toast.success('Conversa aberta no Zapp Web - conclua o envio por la.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Falha ao gerar o link de teste.');
    } finally {
      setTesting(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <MessageSquare className="h-5 w-5 text-green-500" />
          WhatsApp Business
        </CardTitle>
        <CardDescription>Cobrancas e avisos enviados por WhatsApp para os clientes</CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="flex items-start gap-3 p-3 rounded-lg bg-muted/50">
          <Info className="h-5 w-5 text-muted-foreground shrink-0 mt-0.5" />
          <div className="space-y-1">
            <p className="text-sm font-medium">Envio pelo Zapp Web V2, sem Cloud API da Meta</p>
            <p className="text-sm text-muted-foreground">
              O sistema monta a mensagem com os dados da cobranca e abre a conversa no Zapp Web V2,
              o canal oficial da empresa. O disparo final e feito por voce, na propria conversa,
              e fica registrado no atendimento.
            </p>
          </div>
        </div>

        {ultimoTeste && (
          <div className="flex items-center gap-3 p-3 rounded-lg bg-success/10">
            <CheckCircle2 className="h-5 w-5 text-success" />
            <span className="text-sm font-medium text-success">
              Link de teste aberto para {ultimoTeste.telefone}
            </span>
          </div>
        )}

        <div className="space-y-2">
          <h4 className="text-sm font-semibold">Pre-requisitos</h4>
          <ul className="text-sm text-muted-foreground space-y-1 list-disc list-inside">
            <li>Numero do cliente com WhatsApp ativo</li>
            <li>Telefone cadastrado no cliente (DDI + DDD + numero)</li>
            <li>Templates de mensagem revisados pelo time comercial</li>
          </ul>
        </div>

        <Separator />

        <div className="space-y-3">
          <div>
            <Label htmlFor="whatsapp-phone-id">Phone Number ID (Meta)</Label>
            <Input
              id="whatsapp-phone-id"
              value=""
              disabled
              title="Disponivel apenas quando a Cloud API da Meta for habilitada; hoje o envio usa o link do Zapp Web V2."
              placeholder="Reservado para a Cloud API"
            />
          </div>
          <div>
            <Label htmlFor="whatsapp-access-token">Access Token</Label>
            <Input
              id="whatsapp-access-token"
              type="password"
              value=""
              disabled
              title="Credencial de servidor: nunca e digitada na tela. Configure como secret do backend quando a Cloud API for habilitada."
              placeholder="Credencial de servidor"
            />
          </div>
        </div>

        <Separator />

        <div className="space-y-3">
          <h4 className="text-sm font-semibold">Testar envio</h4>
          <div className="flex gap-2">
            <div className="flex-1">
              <Label htmlFor="whatsapp-teste" className="sr-only">
                Numero para teste
              </Label>
              <Input
                id="whatsapp-teste"
                value={testNumber}
                onChange={(e) => setTestNumber(e.target.value)}
                placeholder="5511999999999"
              />
            </div>
            <Button onClick={handleTestSend} disabled={testing} className="gap-2">
              <Send className="h-4 w-4" />
              {testing ? 'Gerando...' : 'Enviar Teste'}
            </Button>
          </div>
        </div>

        <Button variant="outline" className="gap-2" asChild>
          <a
            href="https://developers.facebook.com/docs/whatsapp/cloud-api/get-started"
            target="_blank"
            rel="noreferrer"
          >
            <ExternalLink className="h-4 w-4" />
            Documentacao da Cloud API
          </a>
        </Button>
      </CardContent>
    </Card>
  );
}
