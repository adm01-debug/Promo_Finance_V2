// Helper do alerta do Bling (etapa 067). O nucleo vive em
// `_shared/alertas-integracao.ts` desde a etapa 077, porque bling-proxy e
// bitrix24-sync tambem precisam avisar de credencial invalidada. Este modulo
// mantem os nomes originais para os chamadores da etapa 068.
export {
  criarAlertaBling,
  resolverDestinoAlertaBling,
  type DadosAlertaBling,
  type DestinoAlerta,
} from '../_shared/alertas-integracao.ts';
