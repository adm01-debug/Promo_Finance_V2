import { useState } from 'react';
import { Fingerprint, Loader2, Pencil, Plus, ShieldCheck, Shield, Trash2 } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Alert, AlertDescription } from '@/components/ui/alert';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { usePasskeys } from '@/hooks/usePasskeys';
import { useConfirm } from '@/hooks/useConfirm';
import { toast } from 'sonner';
import { formatDate, formatDateTime } from '@/lib/formatters';
import {
  NOME_PASSKEY_MAX,
  type Passkey,
  limiteDePasskeys,
  mensagemErroPasskey,
  nomeDaPasskey,
  rotuloTipoPasskey,
  validarNomePasskey,
  webauthnSuportado,
} from '@/lib/passkeys/regras';

/** Passkeys (WebAuthn) da conta: cadastrar, listar, renomear, testar e remover. */
export function WebAuthnManager() {
  const { lista, cadastrar, renomear, remover, testar } = usePasskeys();
  const { confirmar, confirmDialog } = useConfirm();
  const [cadastroAberto, setCadastroAberto] = useState(false);
  const [nomeNovo, setNomeNovo] = useState('');
  const [editando, setEditando] = useState<Passkey | null>(null);
  const [nomeEdicao, setNomeEdicao] = useState('');

  const passkeys = lista.data ?? [];
  const suportado = webauthnSuportado();
  const limite = limiteDePasskeys(passkeys.length);
  const erroNovo = nomeNovo.length > 0 ? validarNomePasskey(nomeNovo) : null;
  const erroEdicao = editando ? validarNomePasskey(nomeEdicao) : null;

  const handleCadastrar = async () => {
    if (validarNomePasskey(nomeNovo)) return;
    try {
      await cadastrar.mutateAsync(nomeNovo);
      toast.success(`Passkey "${nomeNovo.trim()}" cadastrada com sucesso`);
      setCadastroAberto(false);
      setNomeNovo('');
    } catch (erro: unknown) {
      toast.error(mensagemErroPasskey(erro));
    }
  };

  const handleRenomear = async () => {
    if (!editando || validarNomePasskey(nomeEdicao)) return;
    try {
      await renomear.mutateAsync({ id: editando.id, nome: nomeEdicao });
      toast.success('Passkey renomeada');
      setEditando(null);
    } catch (erro: unknown) {
      toast.error(mensagemErroPasskey(erro));
    }
  };

  const handleRemover = async (passkey: Passkey) => {
    try {
      await remover.mutateAsync(passkey.id);
      toast.success(`Passkey "${nomeDaPasskey(passkey)}" removida`);
    } catch (erro: unknown) {
      toast.error(mensagemErroPasskey(erro));
    }
  };

  const handleTestar = async () => {
    try {
      await testar.mutateAsync();
      toast.success('Passkey confirmada pelo servidor');
    } catch (erro: unknown) {
      toast.error(mensagemErroPasskey(erro));
    }
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Fingerprint className="h-5 w-5 text-primary" />
            <div>
              <CardTitle className="text-base">Passkeys / WebAuthn</CardTitle>
              <CardDescription>
                Dispositivos biométricos e chaves de segurança cadastrados na sua conta
              </CardDescription>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              variant="outline"
              onClick={handleTestar}
              disabled={!suportado || passkeys.length === 0 || testar.isPending}
              className="gap-2"
            >
              {testar.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <ShieldCheck className="h-4 w-4" />
              )}
              Testar
            </Button>
            <Button
              size="sm"
              onClick={() => setCadastroAberto(true)}
              disabled={!suportado || limite}
              className="gap-2"
            >
              <Plus className="h-4 w-4" /> Adicionar Dispositivo
            </Button>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        {!suportado && (
          <Alert variant="warning">
            <AlertDescription>
              Este navegador não suporta passkeys. Use um navegador atualizado, em HTTPS.
            </AlertDescription>
          </Alert>
        )}
        {limite && (
          <Alert variant="warning">
            <AlertDescription>
              Limite de passkeys atingido. Remova uma para cadastrar outra.
            </AlertDescription>
          </Alert>
        )}

        {lista.isLoading ? (
          <div className="flex items-center justify-center py-8">
            <Loader2 className="h-6 w-6 animate-spin text-primary" />
          </div>
        ) : lista.isError ? (
          <Alert variant="error">
            <AlertDescription className="flex items-center justify-between gap-2">
              Não foi possível carregar suas passkeys.
              <Button size="sm" variant="outline" onClick={() => void lista.refetch()}>
                Tentar novamente
              </Button>
            </AlertDescription>
          </Alert>
        ) : passkeys.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground">
            <Shield className="h-8 w-8 mx-auto mb-3 opacity-50" />
            <p>Nenhuma passkey cadastrada.</p>
            <p className="text-sm">Adicione um dispositivo para entrar com biometria.</p>
          </div>
        ) : (
          <div className="space-y-3">
            {passkeys.map((passkey) => {
              const nome = nomeDaPasskey(passkey);
              return (
                <div
                  key={passkey.id}
                  className="flex items-center justify-between p-3 rounded-lg border border-border/50 hover:border-primary/30 transition-colors"
                >
                  <div className="flex items-center gap-3">
                    <Fingerprint className="h-5 w-5 text-primary" />
                    <div>
                      <p className="font-medium text-sm">{nome}</p>
                      <p className="text-xs text-muted-foreground">
                        {rotuloTipoPasskey(passkey)} · cadastrada em{' '}
                        {formatDate(passkey.created_at)}
                        {' · '}
                        {passkey.last_used_at
                          ? `último uso em ${formatDateTime(passkey.last_used_at)}`
                          : 'nunca usada'}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center">
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`Renomear passkey ${nome}`}
                      onClick={() => {
                        setEditando(passkey);
                        setNomeEdicao(passkey.friendly_name ?? '');
                      }}
                    >
                      <Pencil className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`Remover passkey ${nome}`}
                      onClick={() =>
                        confirmar(
                          {
                            title: `Remover a passkey "${nome}"?`,
                            description:
                              'Este dispositivo deixa de entrar na sua conta por biometria. Para usá-lo de novo será preciso cadastrá-lo outra vez.',
                            confirmText: 'Remover',
                          },
                          () => handleRemover(passkey)
                        )
                      }
                    >
                      <Trash2 className="h-4 w-4 text-destructive" />
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </CardContent>

      <Dialog open={cadastroAberto} onOpenChange={setCadastroAberto}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Fingerprint className="h-5 w-5 text-primary" />
              Cadastrar nova passkey
            </DialogTitle>
            <DialogDescription>
              Dê um nome para identificar este dispositivo. Em seguida o navegador pedirá sua
              biometria ou a chave de segurança.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <Input
              placeholder="Ex: iPhone 15, Notebook Dell, Touch ID"
              value={nomeNovo}
              maxLength={NOME_PASSKEY_MAX + 20}
              aria-label="Nome da passkey"
              onChange={(e) => setNomeNovo(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && void handleCadastrar()}
            />
            {erroNovo && <p className="text-sm text-destructive">{erroNovo}</p>}
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setCadastroAberto(false)}>
                Cancelar
              </Button>
              <Button
                onClick={() => void handleCadastrar()}
                disabled={cadastrar.isPending || validarNomePasskey(nomeNovo) !== null}
                className="gap-2"
              >
                {cadastrar.isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Fingerprint className="h-4 w-4" />
                )}
                Cadastrar
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={editando !== null} onOpenChange={(aberto) => !aberto && setEditando(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Renomear passkey</DialogTitle>
            <DialogDescription>
              Escolha um nome que ajude a reconhecer o dispositivo.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <Input
              value={nomeEdicao}
              maxLength={NOME_PASSKEY_MAX + 20}
              aria-label="Novo nome da passkey"
              onChange={(e) => setNomeEdicao(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && void handleRenomear()}
            />
            {erroEdicao && <p className="text-sm text-destructive">{erroEdicao}</p>}
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setEditando(null)}>
                Cancelar
              </Button>
              <Button
                onClick={() => void handleRenomear()}
                disabled={renomear.isPending || erroEdicao !== null}
              >
                {renomear.isPending && <Loader2 className="h-4 w-4 animate-spin mr-2" />}
                Salvar
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
      {confirmDialog}
    </Card>
  );
}
