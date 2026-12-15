/**
 * Regras puras de dispositivos de login (tabela `user_devices`).
 * Sem acesso a banco/DOM: o hook `useDeviceDetection` injeta os dados do navegador.
 */

export interface DadosNavegador {
  userAgent: string;
  resolucao: string;
  timezone: string;
  idioma: string;
  plataforma: string;
}

export interface InfoDispositivo {
  fingerprint: string;
  browser: string;
  os: string;
  deviceType: 'Desktop' | 'Mobile' | 'Tablet';
  deviceName: string;
  userAgent: string;
}

export function detectarBrowser(userAgent: string): string {
  if (userAgent.includes('Firefox')) return 'Firefox';
  if (userAgent.includes('Edg')) return 'Edge';
  if (userAgent.includes('OPR') || userAgent.includes('Opera')) return 'Opera';
  if (userAgent.includes('Chrome')) return 'Chrome';
  if (userAgent.includes('Safari')) return 'Safari';
  return 'Desconhecido';
}

export function detectarSistema(userAgent: string): string {
  // Android e iOS antes de Linux/macOS: o UA deles cita "Linux" e "Mac OS X".
  if (userAgent.includes('Android')) return 'Android';
  if (/iPhone|iPad|iPod|iOS/.test(userAgent)) return 'iOS';
  if (userAgent.includes('Windows')) return 'Windows';
  if (userAgent.includes('Mac')) return 'macOS';
  if (userAgent.includes('Linux')) return 'Linux';
  return 'Desconhecido';
}

export function detectarTipoDispositivo(userAgent: string): InfoDispositivo['deviceType'] {
  if (/iPad|Tablet/i.test(userAgent)) return 'Tablet';
  if (/Mobile|Android|iPhone|iPod/i.test(userAgent)) return 'Mobile';
  return 'Desktop';
}

/** Hash curto e estável dos sinais do navegador (identifica o aparelho, não a pessoa). */
export function gerarFingerprint(dados: DadosNavegador): string {
  const base = `${dados.userAgent}|${dados.resolucao}|${dados.timezone}|${dados.idioma}|${dados.plataforma}`;
  let hash = 0;
  for (let i = 0; i < base.length; i++) {
    hash = (hash << 5) - hash + base.charCodeAt(i);
    hash = hash & hash;
  }
  return Math.abs(hash).toString(36);
}

export function montarInfoDispositivo(dados: DadosNavegador): InfoDispositivo {
  const browser = detectarBrowser(dados.userAgent);
  const os = detectarSistema(dados.userAgent);
  const deviceType = detectarTipoDispositivo(dados.userAgent);
  return {
    fingerprint: gerarFingerprint(dados),
    browser,
    os,
    deviceType,
    deviceName: `${browser} em ${os}`,
    userAgent: dados.userAgent,
  };
}

const IPV4 = /^(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|1?\d?\d)$/;
const IPV6 = /^[0-9a-fA-F:]+$/;

/**
 * A coluna `ip_address` é `inet`: texto inválido derruba o INSERT inteiro e o
 * dispositivo deixaria de ser registrado. Devolve `null` quando não for IP.
 */
export function ipParaInet(ip: string | null | undefined): string | null {
  const valor = ip?.trim();
  if (!valor) return null;
  if (IPV4.test(valor)) return valor;
  if (valor.includes(':') && IPV6.test(valor)) return valor;
  return null;
}

/** Texto do alerta mostrado no toast de novo dispositivo. */
export function descricaoAlertaNovoDispositivo(
  info: Pick<InfoDispositivo, 'browser' | 'os'>,
  pais?: string | null
): string {
  const onde = pais ? ` (${pais})` : '';
  return `Login de ${info.browser} no ${info.os}${onde}. Se não foi você, altere sua senha imediatamente.`;
}
