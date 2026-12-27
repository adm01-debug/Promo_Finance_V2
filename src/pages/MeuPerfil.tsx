import { useState, useEffect, useCallback } from 'react';
import { motion } from 'framer-motion';
import { User, Mail, Save, Loader2, Shield, Key, Phone, Image } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Avatar } from '@/components/ui/avatar';
import { Separator } from '@/components/ui/separator';
import { Badge } from '@/components/ui/badge';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { WebAuthnManager } from '@/components/auth/WebAuthnManager';
import { SsoProfileSyncBanner } from '@/components/profile/SsoProfileSyncBanner';
import { VerificacaoEmailCard } from '@/components/profile/VerificacaoEmailCard';
import { logger } from '@/lib/logger';
import { erroSenhaForte } from '@/lib/senha-regras';
import { invokeEdge } from '@/lib/edge-function-error';

export default function MeuPerfil() {
  const { user, role } = useAuth();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [telefone, setTelefone] = useState('');
  const [avatarUrl, setAvatarUrl] = useState('');
  const [saving, setSaving] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [changingPassword, setChangingPassword] = useState(false);

  const loadProfile = useCallback(async () => {
    if (!user) return;
    const { data, error: erroLeitura } = await supabase
      .from('profiles')
      .select('full_name, telefone, avatar_url')
      .eq('id', user.id)
      .single();
    if (erroLeitura) logger.warn('[MeuPerfil.tsx] leitura falhou', erroLeitura);
    if (data) {
      setFullName(data.full_name || '');
      setTelefone(data.telefone || '');
      setAvatarUrl(data.avatar_url || '');
    }
  }, [user]);

  useEffect(() => {
    if (user) {
      setEmail(user.email || '');
      loadProfile();
    }
  }, [user, loadProfile]);

  const handleSave = async () => {
    if (!user) return;
    setSaving(true);
    try {
      const { error } = await supabase
        .from('profiles')
        .update({
          full_name: fullName,
          telefone: telefone.trim() || null,
          avatar_url: avatarUrl.trim() || null,
        })
        .eq('id', user.id);
      if (error) throw error;
      toast.success('Perfil atualizado!');
      // Telefone e avatar são os campos que o CRM espelha. A integração tem
      // kill-switch e pode estar desligada: a falha dela não invalida o save.
      try {
        await invokeEdge(
          'sync-profile-to-bitrix',
          { telefone: telefone.trim() || null, avatar_url: avatarUrl.trim() || null },
          { silent: true, signOutOn401: false }
        );
      } catch (erroSync) {
        logger.warn('[MeuPerfil.tsx] sync com o CRM não concluiu', erroSync);
      }
    } catch {
      toast.error('Erro ao salvar perfil');
    } finally {
      setSaving(false);
    }
  };

  const handleChangePassword = async () => {
    const erroSenha = erroSenhaForte(newPassword);
    if (erroSenha) {
      toast.error(erroSenha);
      return;
    }
    setChangingPassword(true);
    try {
      const { error } = await supabase.auth.updateUser({ password: newPassword });
      if (error) throw error;
      toast.success('Senha alterada com sucesso!');
      setNewPassword('');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Erro ao alterar senha');
    } finally {
      setChangingPassword(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="space-y-6 max-w-2xl"
    >
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Meu Perfil</h1>
        <p className="text-muted-foreground">Gerencie suas informações pessoais e segurança</p>
      </div>

      <SsoProfileSyncBanner userId={user?.id} />

      {/* Dados Pessoais */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <User className="h-5 w-5 text-primary" /> Dados Pessoais
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center gap-4">
            <Avatar name={fullName || email} size="xl" />
            <div>
              <p className="font-semibold">{fullName || email}</p>
              <Badge variant="outline" className="capitalize">
                {role || 'Não definido'}
              </Badge>
            </div>
          </div>
          <Separator />
          <div className="space-y-3">
            <div>
              <Label>Nome Completo</Label>
              <Input
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Seu nome"
              />
            </div>
            <div>
              <Label htmlFor="perfil-telefone">Telefone</Label>
              <div className="flex items-center gap-2">
                <Input
                  id="perfil-telefone"
                  value={telefone}
                  onChange={(e) => setTelefone(e.target.value)}
                  placeholder="+55 11 99999-0000"
                />
                <Phone className="h-4 w-4 text-muted-foreground" />
              </div>
            </div>
            <div>
              <Label htmlFor="perfil-avatar">URL da foto</Label>
              <div className="flex items-center gap-2">
                <Input
                  id="perfil-avatar"
                  value={avatarUrl}
                  onChange={(e) => setAvatarUrl(e.target.value)}
                  placeholder="https://..."
                />
                <Image className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
              </div>
            </div>
            <div>
              <Label>Email</Label>
              <div className="flex items-center gap-2">
                <Input value={email} disabled className="bg-muted" />
                <Mail className="h-4 w-4 text-muted-foreground" />
              </div>
            </div>
          </div>
          <Button onClick={handleSave} disabled={saving} className="gap-2">
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            Salvar Alterações
          </Button>
        </CardContent>
      </Card>

      <VerificacaoEmailCard />

      {/* Alterar Senha */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Key className="h-5 w-5 text-primary" /> Alterar Senha
          </CardTitle>
          <CardDescription>Defina uma nova senha para sua conta</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div>
            <Label>Nova Senha</Label>
            <Input
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="8 caracteres, com maiúscula, número e símbolo"
            />
          </div>
          <Button
            onClick={handleChangePassword}
            disabled={changingPassword || !newPassword}
            variant="outline"
            className="gap-2"
          >
            {changingPassword ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Shield className="h-4 w-4" />
            )}
            Alterar Senha
          </Button>
        </CardContent>
      </Card>

      {/* WebAuthn / Passkeys */}
      <WebAuthnManager />
    </motion.div>
  );
}
