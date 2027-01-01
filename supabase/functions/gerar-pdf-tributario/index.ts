// Edge Function: gerar-pdf-tributario
// Gera PDF executivo com recomendação tributária e faz upload no bucket
import { createClient } from 'npm:@supabase/supabase-js@2.49.4';
import { jsPDF } from 'npm:jspdf@2.5.1';
import autoTableModulo from 'npm:jspdf-autotable@3.8.2';
import { createLogger } from '../_shared/observability.ts';
import { z } from '../_shared/zod.ts';
import { validateContract } from '../_shared/contract-validator.ts';
import { corsHeadersPara } from '../_shared/cors.ts';

import { renderNotaCreditoApuracao } from './memoria-calculo.ts';

import { getRequestId } from '../_shared/correlation.ts';
import { withEdgeObservability } from '../_shared/edge-observability.ts';
import { RequestSchema } from './schema.ts';
import { checkRateLimit, rateLimitResponse } from '../_shared/rate-limit.ts';
import { problem } from '../_shared/http-errors.ts';
import { textoAliquotas } from '../_shared/cronograma-ibs-cbs.ts';

// No Deno o default deste pacote CJS chega como objeto; a função fica em `.default`.
const autoTable = ((autoTableModulo as unknown as { default?: unknown }).default ??
  autoTableModulo) as unknown as typeof autoTableModulo;
type ReqBody = z.infer<typeof RequestSchema>;

const formatBRL = (n: number) =>
  n.toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    maximumFractionDigits: 0,
  });

const formatPct = (n: number) => `${n.toFixed(2)}%`;

Deno.serve(
  withEdgeObservability('gerar-pdf-tributario', async (req) => {
    const corsHeaders = corsHeadersPara(req);

    if (req.method === 'OPTIONS') {
      return new Response(null, { headers: corsHeaders });
    }

    const logger = createLogger('gerar-pdf-tributario', getRequestId(req));
    const t0 = Date.now();
    logger.info('fn_start');

    try {
      const authHeader = req.headers.get('Authorization');
      if (!authHeader?.startsWith('Bearer ')) {
        return problem(req, 'UNAUTHORIZED', 'Unauthorized');
      }

      const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
      const anonKey = Deno.env.get('SUPABASE_ANON_KEY')!;
      const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

      const supabaseAuth = createClient(supabaseUrl, anonKey, {
        global: { headers: { Authorization: authHeader } },
      });
      const token = authHeader.replace('Bearer ', '');
      const { data: claimsData, error: claimsErr } = await supabaseAuth.auth.getClaims(token);
      // Exigir `sub`: a anon key (pública) também é um JWT válido do projeto,
      // mas não carrega subject — sem esta checagem ela passaria o guard.
      if (claimsErr || !claimsData?.claims?.sub) {
        return problem(req, 'UNAUTHORIZED', 'Unauthorized');
      }

      // Step 36: rate limit 30 req/min — geração de PDF consome CPU e storage
      const rlClient = createClient(supabaseUrl, serviceKey);
      const ip = (req.headers.get('x-forwarded-for') ?? 'unknown').split(',')[0].trim();
      const rl = await checkRateLimit(rlClient, {
        endpoint: 'gerar-pdf-tributario',
        ip,
        limit: 30,
        windowSeconds: 60,
        userAgent: req.headers.get('user-agent'),
      });
      if (!rl.allowed) return rateLimitResponse(rl, corsHeaders);

      const rawBody = await req.json().catch(() => ({}));
      const validation = await validateContract(RequestSchema, rawBody, req);
      if (!validation.success) return validation.response;
      const body: ReqBody = validation.data;

      const supabaseAdmin = createClient(supabaseUrl, serviceKey);

      // service_role ignora RLS: valida o vínculo do usuário com a empresa
      // antes de ler dados e gravar o PDF no Storage dela.
      const userId = claimsData.claims.sub as string;
      const { data: isAdmin } = await supabaseAdmin.rpc('has_role', {
        _user_id: userId,
        _role: 'admin',
      });
      if (!isAdmin) {
        const { data: vinculo } = await supabaseAdmin
          .from('user_empresas')
          .select('id')
          .eq('user_id', userId)
          .eq('empresa_id', body.empresaId)
          .eq('ativo', true)
          .maybeSingle();
        if (!vinculo) {
          return problem(req, 'FORBIDDEN', 'Sem permissão para esta empresa');
        }
      }

      // Chama decidir-regime internamente
      const decidirRes = await fetch(`${supabaseUrl}/functions/v1/decidir-regime`, {
        method: 'POST',
        // Etapa 183: decidir-regime mudo prendia o PDF ate o limite da edge.
        signal: AbortSignal.timeout(15_000),
        headers: {
          Authorization: authHeader,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(body),
      });

      if (!decidirRes.ok) {
        const errText = await decidirRes.text();
        throw new Error(`decidir-regime falhou: ${errText}`);
      }

      const decisao = await decidirRes.json();

      // Busca empresa
      const { data: empresa } = await supabaseAdmin
        .from('empresas')
        .select('razao_social, cnpj')
        .eq('id', body.empresaId)
        .maybeSingle();

      const empresaNome = empresa?.razao_social ?? 'Empresa';
      const cnpj = empresa?.cnpj ?? '—';
      const periodo = `${String(body.mesReferencia).padStart(2, '0')}/${body.anoReferencia}`;

      // === Geração do PDF ===
      const doc = new jsPDF({ unit: 'mm', format: 'a4' });
      const pageWidth = doc.internal.pageSize.getWidth();

      // CAPA
      doc.setFillColor(30, 41, 59); // slate-800
      doc.rect(0, 0, pageWidth, 60, 'F');
      doc.setTextColor(255, 255, 255);
      doc.setFontSize(22);
      doc.text('Recomendação Tributária Executiva', 15, 30);
      doc.setFontSize(11);
      doc.text(`Período de referência: ${periodo}`, 15, 42);

      doc.setTextColor(0, 0, 0);
      doc.setFontSize(14);
      doc.text(empresaNome, 15, 80);
      doc.setFontSize(10);
      doc.setTextColor(100, 116, 139);
      doc.text(`CNPJ: ${cnpj}`, 15, 87);

      doc.setTextColor(0, 0, 0);
      doc.setFontSize(11);
      doc.text('Regime recomendado:', 15, 110);
      doc.setFontSize(20);
      doc.setTextColor(37, 99, 235); // primary
      doc.text(decisao?.recomendado?.nome ?? '—', 15, 122);
      doc.setTextColor(0, 0, 0);
      doc.setFontSize(11);
      doc.text(
        `Carga efetiva estimada: ${formatPct(decisao?.recomendado?.cargaEfetiva ?? 0)}`,
        15,
        132
      );
      doc.text(`Tributos anuais: ${formatBRL(decisao?.recomendado?.totalTributos ?? 0)}`, 15, 140);

      if (decisao?.economiaAnualVsAtual && decisao.economiaAnualVsAtual > 0) {
        doc.setFillColor(220, 252, 231);
        doc.rect(15, 155, pageWidth - 30, 25, 'F');
        doc.setTextColor(22, 101, 52);
        doc.setFontSize(11);
        doc.text('Economia potencial vs. regime atual:', 20, 165);
        doc.setFontSize(16);
        doc.text(formatBRL(decisao.economiaAnualVsAtual), 20, 175);
      }

      doc.setTextColor(100, 116, 139);
      doc.setFontSize(8);
      doc.text(`Documento gerado em ${new Date().toLocaleString('pt-BR')}`, 15, 280);

      // PÁGINA 2 — Parâmetros e Resumo Executivo
      doc.addPage();
      doc.setTextColor(0, 0, 0);
      doc.setFontSize(16);
      doc.text('Parâmetros da Simulação', 15, 20);

      const params = decisao?.params || {};
      autoTable(doc, {
        startY: 28,
        head: [['Parâmetro', 'Valor']],
        body: [
          ['Faturamento Anual Est.', formatBRL(params.faturamentoAnual || 0)],
          ['Margem de Lucro', formatPct(params.margemLucro || 0)],
          ['Percentual de Serviços', formatPct(params.percentualServicos || 0)],
          ['Folha Salarial Anual', formatBRL(params.folhaAnual || 0)],
          ['Compras com Crédito (LR)', formatBRL(params.comprasComCredito || 0)],
          ['Despesas Operacionais (LR)', formatBRL(params.despesasOperacionais || 0)],
        ],
        styles: { fontSize: 9 },
        theme: 'striped',
      });

      const resumoY = (doc as any).lastAutoTable.finalY + 15;
      doc.setFontSize(16);
      doc.text('Resumo Executivo', 15, resumoY);
      doc.setFontSize(10);
      doc.setTextColor(71, 85, 105);
      const justificativa =
        decisao?.justificativaIA ||
        decisao?.justificativa ||
        'Análise baseada nos parâmetros informados.';
      const splitJust = doc.splitTextToSize(justificativa, pageWidth - 30);
      doc.text(splitJust, 15, resumoY + 10);

      if (decisao?.alertas?.length > 0) {
        // Abaixo da justificativa: em y fixo os alertas caíam sobre a tabela.
        let y = resumoY + 10 + splitJust.length * 5 + 6;
        if (y > 270) {
          doc.addPage();
          y = 20;
        }
        doc.setFontSize(12);
        doc.setTextColor(180, 83, 9);
        doc.text('Alertas:', 15, y);
        y += 8;
        doc.setFontSize(9);
        decisao.alertas.forEach((alerta: string) => {
          const split = doc.splitTextToSize(`• ${alerta}`, pageWidth - 30);
          if (y + split.length * 5 > 285) {
            doc.addPage();
            y = 20;
          }
          doc.text(split, 15, y);
          y += split.length * 5 + 2;
        });
      }

      // PÁGINA 3 — Comparativo
      doc.addPage();
      doc.setTextColor(0, 0, 0);
      doc.setFontSize(16);
      doc.text('Comparativo dos 3 Regimes', 15, 20);

      const cenarios = decisao?.cenarios ?? [];
      autoTable(doc, {
        startY: 28,
        head: [
          ['Regime', 'Elegível', 'IRPJ+CSLL', 'PIS+COFINS', 'CPP', 'ICMS+ISS', 'Total', 'Carga'],
        ],
        body: cenarios.map((c: Record<string, number | string | boolean>) => [
          String(c.nome ?? '—'),
          c.elegivel ? 'Sim' : 'Não',
          formatBRL(Number(c.irpj ?? 0) + Number(c.csll ?? 0)),
          formatBRL(Number(c.pis ?? 0) + Number(c.cofins ?? 0)),
          formatBRL(Number(c.cpp ?? 0)),
          formatBRL(Number(c.icms ?? 0) + Number(c.iss ?? 0)),
          formatBRL(Number(c.totalTributos ?? 0)),
          formatPct(Number(c.cargaEfetiva ?? 0)),
        ]),
        styles: { fontSize: 8 },
        headStyles: { fillColor: [37, 99, 235] },
      });

      // PÁGINA 4 — Justificativa Legal
      doc.addPage();
      doc.setFontSize(16);
      doc.text('Justificativa Legal', 15, 20);
      doc.setFontSize(10);
      doc.setTextColor(71, 85, 105);
      const legal = [
        'Resolução CGSN nº 140/2018 — Regulamentação do Simples Nacional',
        'Lei Complementar nº 224/2025 — Atualização dos limites e tabelas do Simples',
        'Tema 779 do STF — Constitucionalidade do regime cumulativo PIS/COFINS',
        'EC 132/2023 — Reforma Tributária do Consumo (CBS + IBS)',
        'LC 214/2025 — Regulamentação CBS/IBS, vigência gradual 2026-2033',
        'Lei 15.270/2025 — Imposto de Renda PF Mínimo (IRPFM) sobre dividendos',
      ];
      legal.forEach((l, i) => {
        doc.text(`• ${l}`, 15, 32 + i * 8);
      });

      // PÁGINA 5 — Cronograma Reforma
      doc.addPage();
      doc.setTextColor(0, 0, 0);
      doc.setFontSize(16);
      doc.text('Cronograma Reforma Tributária 2026-2033', 15, 20);
      autoTable(doc, {
        startY: 28,
        head: [['Ano', 'Marco', 'Alíquotas']],
        body: [
          ['2026', 'Teste de transição', textoAliquotas(2026)],
          ['2027', 'CBS plena, fim PIS/COFINS', textoAliquotas(2027)],
          ['2028', 'CBS consolidada', textoAliquotas(2028)],
          ['2029', 'IBS inicia (10%)', textoAliquotas(2029)],
          ['2030', 'IBS 20%', textoAliquotas(2030)],
          ['2031', 'IBS 30%', textoAliquotas(2031)],
          ['2032', 'IBS 40%', textoAliquotas(2032)],
          ['2033', 'IBS pleno, fim ICMS/ISS', textoAliquotas(2033)],
        ],
        styles: { fontSize: 9 },
        headStyles: { fillColor: [37, 99, 235] },
      });

      // PÁGINA 6 — Memória de Cálculo IBS/CBS (etapa 94)
      const { data: apuracao } = await supabaseAdmin
        .from('apuracoes_tributarias')
        .select(
          'competencia,cbs_debitos,cbs_creditos,cbs_saldo_anterior,cbs_a_pagar,' +
            'ibs_debitos,ibs_creditos,ibs_saldo_anterior,ibs_a_pagar'
        )
        .eq('empresa_id', body.empresaId)
        // `competencia` é DATE; comparar com '2026-11' nunca casa e a página
        // inteira da memória de cálculo era omitida do PDF.
        .eq('ano', body.anoReferencia)
        .eq('mes', body.mesReferencia)
        .maybeSingle();

      if (apuracao) {
        doc.addPage();
        doc.setTextColor(0, 0, 0);
        doc.setFontSize(16);
        doc.text('Memória de Cálculo IBS/CBS', 15, 20);
        doc.setFontSize(9);
        doc.setTextColor(100, 116, 139);
        doc.text('Valores consolidados da apuração mensal.', 15, 28);
        // A regra do crédito apropriado e o texto da nota vivem em
        // memoria-calculo.ts; esta página só emite a nota da empresa do relatório.
        // A funcao devolve o Y livre: razao social longa passa de duas linhas e a
        // base legal precisa descer em vez de ficar sob o texto.
        const yBaseLegal = renderNotaCreditoApuracao(doc, empresaNome);
        doc.text('Base legal: LC 214/2025 arts. 7-11; ADCT 124-133.', 15, yBaseLegal);
        doc.setTextColor(0, 0, 0);

        autoTable(doc, {
          startY: yBaseLegal + 6,
          head: [['Tributo', 'Débitos', 'Créditos', 'Saldo Anterior', 'A Pagar / Compensar']],
          body: [
            [
              'CBS',
              formatBRL(apuracao.cbs_debitos ?? 0),
              formatBRL(apuracao.cbs_creditos ?? 0),
              formatBRL(apuracao.cbs_saldo_anterior ?? 0),
              formatBRL(apuracao.cbs_a_pagar ?? 0),
            ],
            [
              'IBS',
              formatBRL(apuracao.ibs_debitos ?? 0),
              formatBRL(apuracao.ibs_creditos ?? 0),
              formatBRL(apuracao.ibs_saldo_anterior ?? 0),
              formatBRL(apuracao.ibs_a_pagar ?? 0),
            ],
          ],
          styles: { fontSize: 9 },
          headStyles: { fillColor: [37, 99, 235] },
        });

        const afterTable = (doc as any).lastAutoTable.finalY + 10;
        doc.setFontSize(8);
        doc.setTextColor(100, 116, 139);
        doc.text(
          'Fórmula: A Pagar = Débitos - Créditos - Saldo Anterior (quando positivo).',
          15,
          afterTable
        );
        doc.text(
          'Créditos considerados: apenas documentos com origem = xml_destacado e efeito_tributario = true.',
          15,
          afterTable + 6
        );
        // Apurações gravadas antes de 6a4604988 somavam crédito vindo de
        // `operacoes_tributaveis` (compras e serviços tomados) sem filtrar
        // origem/efeito: o total guardado nelas não segue a regra acima.
        doc.text(
          'Apurações gravadas antes de 23/11/2026 podem ter somado crédito estimado por alíquota (regra anterior de apuração).',
          15,
          afterTable + 12
        );
        doc.text(
          `Competência: ${String(body.mesReferencia).padStart(2, '0')}/${body.anoReferencia}`,
          15,
          afterTable + 18
        );
      }

      // Gera PDF como Uint8Array
      const pdfBuffer = doc.output('arraybuffer');
      const pdfBytes = new Uint8Array(pdfBuffer);

      // Upload no bucket
      const timestamp = Date.now();
      const path = `${body.empresaId}/${body.anoReferencia}-${String(body.mesReferencia).padStart(2, '0')}-${timestamp}.pdf`;

      const { error: uploadError } = await supabaseAdmin.storage
        .from('relatorios-tributarios')
        .upload(path, pdfBytes, {
          contentType: 'application/pdf',
          upsert: false,
        });

      if (uploadError) {
        throw new Error(`Upload falhou: ${uploadError.message}`);
      }

      // Signed URL (10 min — FIN-11)
      const { data: signed } = await supabaseAdmin.storage
        .from('relatorios-tributarios')
        .createSignedUrl(path, 10 * 60);

      // Base64 também (para download direto)
      const base64 = btoa(String.fromCharCode(...pdfBytes));

      logger.info('fn_success', {
        duration_ms: Date.now() - t0,
        status_code: 200,
        context: { empresaId: body.empresaId, periodo },
      });
      await logger.flush();
      return new Response(
        JSON.stringify({
          success: true,
          path,
          signedUrl: signed?.signedUrl,
          base64,
          empresaNome,
          periodo,
          regimeRecomendado: decisao?.recomendado?.nome,
          economiaAnual: decisao?.economiaAnualVsAtual ?? 0,
        }),
        {
          status: 200,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Erro desconhecido';
      logger.error('fn_failure', {
        duration_ms: Date.now() - t0,
        status_code: 500,
        error_message: msg,
      });
      await logger.flush();
      return problem(req, 'INTERNAL', msg);
    }
  })
);
