/**
 * tarefas-api — leitura e mudança das tarefas por outro sistema (ex.: "Minhas
 * tarefas" do Zapp, anexo de tarefas §2.4), sempre por POST assinado:
 *
 *   { "acao": "listar",    "responsavel_id": uuid, "desde_seq": 0 }
 *   { "acao": "atualizar", "tarefa_id": uuid, "versao": 3, "autor_id": uuid,
 *     "patch": { "status": "doing", "prazo": "..." } }
 *
 * Quem decide conflito é a `versao` (versão velha → 409). Campo travado, campo
 * fora da lista, "concluir à mão" uma tarefa que só fecha por evento e mover
 * para coluna cheia ou além do limite por pessoa do quadro (A-05), cancelar sem
 * motivo da lista do quadro (A-04, `patch.motivo_cancelamento`) e concluir sem o
 * resultado que o quadro exige (A-06, `patch.resultado`) → 422.
 */
import type { BancoTarefas } from './banco.ts';
import { campo, erroDeValidacao, json, lerPostAssinado, type LogErro, motivoDoErro, registradorDe, UUID } from './http.ts';

const STATUS_HTTP: Record<string, number> = {
  nao_encontrada: 404,
  versao_desatualizada: 409,
  campo_nao_permitido: 422,
  campo_travado: 422,
  conclusao_por_evento: 422,
  checklist_obrigatorio: 422,
  coluna_cheia: 422,
  limite_por_pessoa: 422,
  coluna_incoerente: 422,
  motivo_cancelamento_obrigatorio: 422,
  motivo_cancelamento_invalido: 422,
  resultado_obrigatorio: 422,
};

export function criarHandlerApi(opts: {
  segredos: string[];
  banco: BancoTarefas;
  agoraMs?: () => number;
  logErro?: LogErro;
}): (req: Request) => Promise<Response> {
  return async (req) => {
    const lido = await lerPostAssinado(req, opts.segredos, opts.agoraMs?.());
    if ('resposta' in lido) return lido.resposta;
    const c = lido.corpo;
    try {
      if (c.acao === 'listar') {
        if (typeof c.responsavel_id !== 'string' || !UUID.test(c.responsavel_id)) {
          return erroDeValidacao('responsavel_id_invalido', campo('responsavel_id', 'nao e uuid', 'invalid_string'));
        }
        const desde = typeof c.desde_seq === 'number' && c.desde_seq >= 0 ? c.desde_seq : 0;
        return json({ ok: true, ...(await opts.banco.listar({ responsavel_id: c.responsavel_id, desde_seq: desde }) as object) });
      }
      if (c.acao === 'atualizar') {
        if (typeof c.tarefa_id !== 'string' || !UUID.test(c.tarefa_id)) {
          return erroDeValidacao('tarefa_id_invalido', campo('tarefa_id', 'nao e uuid', 'invalid_string'));
        }
        if (typeof c.autor_id !== 'string' || !UUID.test(c.autor_id)) {
          return erroDeValidacao('autor_id_invalido', campo('autor_id', 'nao e uuid', 'invalid_string'));
        }
        if (typeof c.versao !== 'number' || !Number.isInteger(c.versao)) {
          return erroDeValidacao('versao_invalida', campo('versao', 'esperava inteiro', 'invalid_type'));
        }
        if (!c.patch || typeof c.patch !== 'object' || Array.isArray(c.patch)) {
          return erroDeValidacao('patch_invalido', campo('patch', 'esperava objeto', 'invalid_type'));
        }
        const r = await opts.banco.atualizar({
          tarefa_id: c.tarefa_id,
          versao: c.versao,
          patch: c.patch as Record<string, unknown>,
          autor_id: c.autor_id,
        });
        if (!r.ok) {
          // Recusa de regra do quadro (A-04/A-05/A-06): sai no mesmo envelope
          // das recusas de payload, apontando o campo que o banco recusou.
          // Fallback 422, nao 400: motivo desconhecido ainda e recusa, nao sintaxe.
          const motivo = r.erro ?? 'recusa_sem_motivo';
          return erroDeValidacao(
            motivo,
            campo(r.campo ?? 'patch', motivo, 'regra_do_quadro'),
            { ...r },
            STATUS_HTTP[motivo] ?? 422,
          );
        }
        return json(r, 200);
      }
      return erroDeValidacao('acao_desconhecida', campo('acao', 'acao nao reconhecida', 'invalid_enum_value'));
    } catch (erro) {
      registradorDe(opts.logErro)('tarefas-api: falha', c.acao, motivoDoErro(erro));
      return json({ erro: 'falha_interna' }, 500);
    }
  };
}
