import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { TrilhaTable, type ColunaDef } from './TrilhaTable';
import { DecisoesRegimeTrilha } from './DecisoesRegimeTrilha';

const colunas: ColunaDef[] = [
  {
    key: 'criado_em',
    header: 'Data/Hora',
    render: (r) => new Date(r.criado_em as string).toLocaleString('pt-BR'),
  },
  {
    key: 'acao',
    header: 'Ação',
    render: (r) => <Badge variant="outline">{r.acao as string}</Badge>,
  },
  { key: 'entidade_tipo', header: 'Entidade' },
  { key: 'user_email', header: 'Usuário' },
  {
    key: 'entidade_id',
    header: 'ID',
    render: (r) => (
      <span className="font-mono text-xs">{(r.entidade_id as string)?.slice(0, 8) ?? '—'}</span>
    ),
  },
];

export function TrilhaTributariaTab() {
  return (
    <Tabs defaultValue="alteracoes" className="space-y-3">
      <TabsList>
        <TabsTrigger value="alteracoes">Alterações</TabsTrigger>
        <TabsTrigger value="decisoes">Decisões de regime (IA)</TabsTrigger>
      </TabsList>
      <TabsContent value="alteracoes">
        <TrilhaTable
          tipo="tributaria"
          colunas={colunas}
          acoes={[
            { value: 'insert', label: 'Inserção' },
            { value: 'update', label: 'Atualização' },
            { value: 'delete', label: 'Exclusão' },
          ]}
          filename="trilha-tributaria"
        />
      </TabsContent>
      <TabsContent value="decisoes">
        <DecisoesRegimeTrilha />
      </TabsContent>
    </Tabs>
  );
}
