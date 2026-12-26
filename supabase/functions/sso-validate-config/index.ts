import { corsHeadersPara } from '../_shared/cors.ts';
import { withEdgeObservability } from '../_shared/edge-observability.ts';
import { problem } from '../_shared/http-errors.ts';
import { RequestSchema } from './schema.ts';

interface ValidationResult {
  valid: boolean;
  message: string;
  discovered?: Record<string, unknown>;
  errors?: string[];
}

/** 422 canônico; `valid: false` fica porque a tela de SSO lê esse campo. */
function configInvalida(req: Request, message: string, campos: string[]): Response {
  return problem(
    req,
    'VALIDATION_ERROR',
    message,
    campos.map((path) => ({ path, message, code: 'custom' })),
    { valid: false }
  );
}

Deno.serve(
  withEdgeObservability('sso-validate-config', async (req) => {
    const corsHeaders = corsHeadersPara(req);
    if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });

    try {
      const raw = await req.json().catch(() => ({}));
      const { validatePayload } = await import('../_shared/validation.ts');
      const parsed = validatePayload(RequestSchema, raw, 'sso-validate-config');
      if (!parsed.success)
        return problem(req, 'VALIDATION_ERROR', 'Payload inválido', parsed.details);
      const { tipo, discovery_url, metadata_xml, metadata_url, sso_url, x509_cert } = parsed.data;

      const result: ValidationResult = { valid: false, message: '' };

      if (tipo === 'oidc') {
        if (!discovery_url) {
          return configInvalida(req, 'discovery_url é obrigatório', ['discovery_url']);
        }
        const res = await fetch(discovery_url, { signal: AbortSignal.timeout(10_000) });
        if (!res.ok) {
          return json(
            { valid: false, message: `Falha ao buscar discovery: HTTP ${res.status}` },
            200,
            corsHeaders
          );
        }
        const config = await res.json();
        const required = ['issuer', 'authorization_endpoint', 'token_endpoint', 'jwks_uri'];
        const missing = required.filter((k) => !config[k]);
        if (missing.length) {
          return json(
            { valid: false, message: `Campos ausentes no discovery: ${missing.join(', ')}` },
            200,
            corsHeaders
          );
        }
        result.valid = true;
        result.message = 'Discovery OIDC válido';
        result.discovered = {
          authorization_endpoint: config.authorization_endpoint,
          token_endpoint: config.token_endpoint,
          userinfo_endpoint: config.userinfo_endpoint,
          jwks_uri: config.jwks_uri,
          issuer: config.issuer,
          scopes_supported: config.scopes_supported,
        };
        return json(result, 200, corsHeaders);
      }

      if (tipo === 'saml') {
        let xml = metadata_xml;
        if (!xml && metadata_url) {
          const res = await fetch(metadata_url, { signal: AbortSignal.timeout(10_000) });
          if (!res.ok)
            return json(
              { valid: false, message: `Falha metadata HTTP ${res.status}` },
              200,
              corsHeaders
            );
          xml = await res.text();
        }
        if (xml) {
          const ssoMatch = xml.match(/<[^>]*SingleSignOnService[^>]*Location="([^"]+)"/i);
          const certMatch = xml.match(
            /<[^>]*X509Certificate[^>]*>([\s\S]*?)<\/[^>]*X509Certificate>/i
          );
          const entityMatch = xml.match(/entityID="([^"]+)"/i);
          if (!ssoMatch || !certMatch) {
            return json(
              { valid: false, message: 'Metadata SAML inválida (faltam SSO URL ou certificado)' },
              200,
              corsHeaders
            );
          }
          result.valid = true;
          result.message = 'Metadata SAML válida';
          result.discovered = {
            sso_url: ssoMatch[1],
            x509_cert: certMatch[1].replace(/\s+/g, ''),
            entity_id_idp: entityMatch?.[1],
          };
          return json(result, 200, corsHeaders);
        }
        // Validação manual
        if (!sso_url || !x509_cert) {
          return configInvalida(req, 'sso_url e x509_cert obrigatórios', [
            ...(sso_url ? [] : ['sso_url']),
            ...(x509_cert ? [] : ['x509_cert']),
          ]);
        }
        try {
          new URL(sso_url);
        } catch {
          return json({ valid: false, message: 'sso_url inválido' }, 200, corsHeaders);
        }
        if (x509_cert.replace(/[\s\-]/g, '').length < 100) {
          return json({ valid: false, message: 'Certificado X.509 muito curto' }, 200, corsHeaders);
        }
        result.valid = true;
        result.message = 'Configuração SAML manual válida';
        return json(result, 200, corsHeaders);
      }

      return configInvalida(req, "tipo deve ser 'oidc' ou 'saml'", ['tipo']);
    } catch (e) {
      return json(
        { valid: false, message: e instanceof Error ? e.message : 'Erro desconhecido' },
        500,
        corsHeaders
      );
    }
  })
);

function json(data: unknown, status: number, headers: Record<string, string>) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...headers, 'Content-Type': 'application/json' },
  });
}
