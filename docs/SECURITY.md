# Segurança

## Autenticação

- JWT tokens
- MFA disponível
- Session timeout: 24h

## Autorização

- Row Level Security (RLS)
- Permissões granulares
- Audit logs completo

## Proteção de Dados

- LGPD compliance
- Encryption at rest (AES-256)
- HTTPS obrigatório
- Backups diários automáticos (via Supabase)

## Backup e Recuperação

**Provedor:** Supabase Cloud (projeto `bwwbeyolnnzppeuhgkcd`)

**Política padrão:**
- Backups diários automáticos gerenciados pelo Supabase
- Retenção: a confirmar no painel — Supabase Free: 7 dias; Supabase Pro: 30 dias (com PITR opcional)
- PITR (Point-in-Time Recovery): **habilitado** — verificado em 2026-12-13

**PITR — medido em produção em 2026-12-13**

Consultado por SQL no projeto de produção (`pg_settings`, `pg_ls_waldir()`):

| Item | Valor medido |
| --- | --- |
| `archive_mode` | `on` |
| `archive_command` | `/usr/bin/admin-mgr wal-push %p >> /var/log/wal-g/wal-push.log 2>&1` |
| `wal_level` | `logical` |
| Arquivos WAL presentes | 9, entre 2026-12-13 08:54 e 2026-12-13 20:10 |
| Versão | PostgreSQL 17.6 (aarch64) |

O `archive_command` usa o `wal-g`, que empurra cada segmento de WAL para o storage do
Supabase. WAL chegando continuamente prova que o arquivamento está ativo — ou seja, o
pré-requisito de PITR está satisfeito no lado do banco. **O que ainda depende do painel**
é o plano contratado e a janela de retenção, que não são expostos por SQL.

**Status atual:**
- Restore testado: **NÃO** — pendente execução e documentação formal
- Procedimento de restore documentado: **NÃO** — pendente

**Ação pendente para o admin:**
1. Acessar [Settings > Backups](https://supabase.com/dashboard/project/bwwbeyolnnzppeuhgkcd/settings/backups) no painel Supabase
2. Confirmar o plano contratado e a janela de retenção oferecida (o PITR já está ativo no banco)
3. Executar restore de teste em projeto de staging e documentar o procedimento aqui
4. Atualizar este arquivo com: retenção confirmada, data do último teste e responsável

> **Nota:** Sem restore testado, o backup não é garantia de recuperação. O teste deve ser realizado ao menos uma vez por trimestre.

**Regras completas de segurança:** ver [`SECURITY_RULES.md`](../SECURITY_RULES.md)

## Vulnerabilidades

Reportar: security@promo-finance.com
PGP Key: [link]

> Para regras detalhadas de RLS, Auth, API Keys, Edge Functions e checklist de merge, consulte [`SECURITY_RULES.md`](../SECURITY_RULES.md).

## Boas Práticas

- Use senhas fortes
- Ative MFA
- Não compartilhe credenciais
- Revise acessos regularmente
