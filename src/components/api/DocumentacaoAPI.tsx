import { Book, Key, Copy, CheckCircle } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { ENDPOINTS_API } from './endpoints-api';

// Rota real, implementada neste repositorio: a edge `mcp-query` recebe SQL em
// `sql` (zod estrito, `supabase/functions/mcp-query/schema.ts`). A rota antiga,
// `api.promobrindes.com/api/contas-receber`, nao existe e recusaria toda copia.
const exemploRequest = `curl -X POST "https://bwwbeyolnnzppeuhgkcd.supabase.co/functions/v1/mcp-query" \\
  -H "Authorization: Bearer <token>" \\
  -H "Content-Type: application/json" \\
  -d '{"sql":"select id, valor, data_vencimento, status from contas_receber limit 50","limit":50}'`;

const exemploResponse = `{
  "data": [
    {
      "id": "uuid",
      "cliente_nome": "Cliente Exemplo",
      "valor": 1500.00,
      "data_vencimento": "2024-02-15",
      "status": "pendente"
    }
  ],
  "meta": { "total": 42, "page": 1 }
}`;

export function DocumentacaoAPI() {
  const [copied, setCopied] = useState<string | null>(null);

  const copyToClipboard = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopied(id);
    toast.success('Copiado!');
    setTimeout(() => setCopied(null), 2000);
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Book className="h-5 w-5" />
          Documentação da API
        </CardTitle>
        <CardDescription>API RESTful para integração com sistemas externos</CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="p-4 rounded-lg bg-muted/50 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Key className="h-4 w-4" />
            <span className="text-sm text-muted-foreground">
              As chaves são geradas, copiadas e revogadas na administração de chaves de API.
            </span>
          </div>
          <Button variant="outline" size="sm" asChild>
            <Link to="/admin/api">Gerenciar Chaves</Link>
          </Button>
        </div>

        <Tabs defaultValue="endpoints">
          <TabsList>
            <TabsTrigger value="endpoints">Endpoints</TabsTrigger>
            <TabsTrigger value="exemplo">Exemplo</TabsTrigger>
          </TabsList>

          <TabsContent value="endpoints" className="space-y-2 mt-4">
            {ENDPOINTS_API.map((ep, idx) => (
              <div key={idx} className="flex items-center justify-between p-3 rounded border">
                <div className="flex items-center gap-3">
                  <Badge variant={ep.method === 'GET' ? 'secondary' : 'default'}>{ep.method}</Badge>
                  <code className="text-sm font-mono">{ep.path}</code>
                </div>
                <span className="text-sm text-muted-foreground">{ep.desc}</span>
              </div>
            ))}
          </TabsContent>

          <TabsContent value="exemplo" className="space-y-4 mt-4">
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm font-medium">Request</span>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => copyToClipboard(exemploRequest, 'req')}
                >
                  {copied === 'req' ? (
                    <CheckCircle className="h-4 w-4" />
                  ) : (
                    <Copy className="h-4 w-4" />
                  )}
                </Button>
              </div>
              <pre className="p-3 rounded bg-muted text-xs overflow-x-auto">{exemploRequest}</pre>
            </div>
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm font-medium">Response</span>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => copyToClipboard(exemploResponse, 'res')}
                >
                  {copied === 'res' ? (
                    <CheckCircle className="h-4 w-4" />
                  ) : (
                    <Copy className="h-4 w-4" />
                  )}
                </Button>
              </div>
              <pre className="p-3 rounded bg-muted text-xs overflow-x-auto">{exemploResponse}</pre>
            </div>
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  );
}
