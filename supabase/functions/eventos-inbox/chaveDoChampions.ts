// A chave só do Champions (PROMO_EVENTOS_DE_CHAMPIONS), à parte da lista comum
// (PROMO_EVENTOS_WEBHOOK_SECRETS), que os outros sistemas já usam.
//
// Ela só abre a porta para aviso do próprio Champions: assinada com ela, uma
// compra "do Supply" continua recusada. Sem a variável, nada muda.
//
// Sai quando o Finance receber o kit 0.23.3 ou mais novo, que lê este mesmo nome.
import { criarHandlerRecebedor } from '../_shared/promo-tarefas/eventos.ts';

type OpcoesDoRecebedor = Omit<Parameters<typeof criarHandlerRecebedor>[0], 'segredos'>;

const ORIGENS_DO_CHAMPIONS = ['promo_champions', 'champions'];

function origemDo(corpo: string): unknown {
  try {
    return (JSON.parse(corpo) as { origem?: unknown } | null)?.origem;
  } catch {
    return undefined;
  }
}

export function criarRecebedorComChaveDoChampions(
  opts: OpcoesDoRecebedor,
  listaComum: string[],
  doChampions: string[],
): (req: Request) => Promise<Response> {
  const comum = criarHandlerRecebedor({ ...opts, segredos: listaComum });
  if (doChampions.length === 0) return comum;
  const soChampions = criarHandlerRecebedor({ ...opts, segredos: doChampions });
  return async (req) => {
    const copia = req.clone();
    const resposta = await comum(req);
    if (resposta.status !== 401) return resposta;
    const corpo = await copia.clone().text();
    return ORIGENS_DO_CHAMPIONS.includes(String(origemDo(corpo))) ? await soChampions(copia) : resposta;
  };
}
