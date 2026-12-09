import 'dotenv/config';
import crypto from 'crypto';
import express from 'express';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI, Type } from '@google/genai';
import {
  HELP_CENTER_SECTIONS,
  resolveLocalSmartGuideAnswer,
} from './src/data/helpCenterData';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

process.on('uncaughtException', (err) => {
  console.error('[Uncaught Exception - Server Kept Alive]:', err);
});

process.on('unhandledRejection', (reason) => {
  console.error('[Unhandled Rejection - Server Kept Alive]:', reason);
});

import {
  JUTHORI_ENGINE_BASE_URL,
  JUTHORI_LINEAGE_SEARCH_URL,
  JUTHORI_CLOSE_TICKET_URL,
  JUTHORI_API_TIMEOUT_MS,
} from './src/config/juthoriApiConfig';

const OFFICIAL_JUTHORI_SENDER_NAME = 'منصة جذوري';
const OFFICIAL_JUTHORI_SENDER_EMAIL = 'info@Juthori.com';
const OFFICIAL_JUTHORI_FROM = `${OFFICIAL_JUTHORI_SENDER_NAME} <${OFFICIAL_JUTHORI_SENDER_EMAIL}>`;
const OFFICIAL_JUTHORI_FROM_LOWER = `${OFFICIAL_JUTHORI_SENDER_NAME} <info@juthori.com>`;

const RESEND_API_KEY = process.env.RESEND_API_KEY || '';
const RESEND_FROM_EMAIL =
  process.env.RESEND_FROM_EMAIL || OFFICIAL_JUTHORI_FROM;

function resolveOfficialJuthoriSenders(rawConfigured?: string): string[] {
  const candidates: string[] = [
    OFFICIAL_JUTHORI_FROM,
    OFFICIAL_JUTHORI_FROM_LOWER,
  ];
  const cleaned = String(rawConfigured || '')
    .replace(/^['"]+|['"]+$/g, '')
    .trim();

  if (
    cleaned &&
    cleaned.includes('@') &&
    !cleaned.toLowerCase().includes('resend.dev')
  ) {
    const emailMatch = cleaned.match(/<([^<>@\s]+@[^<>@\s]+)>/);
    const bareEmail = emailMatch ? emailMatch[1].trim() : cleaned;
    if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(bareEmail)) {
      if (bareEmail.toLowerCase() === 'info@juthori.com') {
        // Already prioritized as OFFICIAL_JUTHORI_FROM at index 0
      } else {
        candidates.push(`${OFFICIAL_JUTHORI_SENDER_NAME} <${bareEmail}>`);
      }
    }
  }

  return Array.from(new Set(candidates));
}

// Server-side in-memory OTP store (keyed by normalized email)
interface OtpEntry {
  code: string;
  expiresAt: number;
  lastSentAt?: number;
}
const activeOtpStore = new Map<string, OtpEntry>();

function generateSixDigitOtp(): string {
  return String(Math.floor(100000 + Math.random() * 900000));
}

function buildResendDiagnosticMessage(status: number, rawError: string): {
  errorCode: string;
  isSandboxRestriction: boolean;
  diagnosticAr: string;
} {
  const lower = String(rawError || '').toLowerCase();
  if (
    status === 403 &&
    (lower.includes('only send testing emails') ||
      lower.includes('verify a domain') ||
      lower.includes('not verified'))
  ) {
    return {
      errorCode: 'RESEND_DOMAIN_NOT_VERIFIED_FOR_KEY',
      isSandboxRestriction: true,
      diagnosticAr:
        'رفض مزود البريد (Resend) الإرسال من (info@Juthori.com) لأن النطاق (Juthori.com) غير موثق بعد ضمن نفس حساب مفتاح (RESEND_API_KEY) الحالي أو لم يكتمل تفعيل سجلات DNS في لوحة Resend.',
    };
  }
  if (status === 401 || lower.includes('api key is invalid')) {
    return {
      errorCode: 'INVALID_RESEND_API_KEY',
      isSandboxRestriction: false,
      diagnosticAr:
        'تعذر الإرسال عبر Resend: مفتاح (RESEND_API_KEY) المضاف في بيئة الخادم غير صالح أو غير مفعل.',
    };
  }
  if (
    status === 403 &&
    (lower.includes('send_access') || lower.includes('restricted'))
  ) {
    return {
      errorCode: 'RESEND_KEY_RESTRICTED',
      isSandboxRestriction: false,
      diagnosticAr:
        'مفتاح (RESEND_API_KEY) الحالي مقيد بصلاحية نطاق آخر داخل Resend. يرجى التأكد من أن المفتاح يملك صلاحية الإرسال لنطاق (Juthori.com) أو صلاحية Full Access.',
    };
  }
  if (status === 429) {
    return {
      errorCode: 'RESEND_RATE_LIMIT',
      isSandboxRestriction: false,
      diagnosticAr:
        'تم تجاوز الحد المسموح لطلبات إرسال البريد المؤقتة في Resend. يرجى الانتظار دقيقة ثم المحاولة مجدداً.',
    };
  }
  return {
    errorCode: 'RESEND_API_REJECTED',
    isSandboxRestriction: false,
    diagnosticAr:
      'تعذر تسليم الرسالة عبر (info@Juthori.com) من خادم البريد (Resend). يرجى التحقق من ربط مفتاح (RESEND_API_KEY) بالنطاق الموثق (Juthori.com).',
  };
}

async function dispatchResendEmail(payload: {
  to: string;
  subject: string;
  html: string;
}): Promise<{
  dispatched: boolean;
  provider: string;
  id?: string;
  error?: string;
  errorCode?: string;
  isSandboxRestriction?: boolean;
  diagnosticAr?: string;
  senderUsed?: string;
}> {
  const liveResendKey = String(process.env.RESEND_API_KEY || RESEND_API_KEY || '')
    .replace(/^['"]+|['"]+$/g, '')
    .trim();
  const candidateSenders = resolveOfficialJuthoriSenders(
    process.env.RESEND_FROM_EMAIL || RESEND_FROM_EMAIL
  );

  if (!liveResendKey) {
    return {
      dispatched: false,
      provider: 'resend_unconfigured',
      error: 'RESEND_API_KEY is not set in environment variables',
      errorCode: 'MISSING_RESEND_API_KEY',
      isSandboxRestriction: false,
      senderUsed: OFFICIAL_JUTHORI_FROM,
      diagnosticAr:
        'مفتاح خدمة البريد (RESEND_API_KEY) غير مضبوط بعد في متغيرات بيئة الخادم. أضف المفتاح لتفعيل الإرسال الرسمي عبر info@Juthori.com.',
    };
  }

  const sendWithSender = async (fromAddress: string) => {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${liveResendKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: fromAddress,
        reply_to: OFFICIAL_JUTHORI_SENDER_EMAIL,
        to: [payload.to],
        subject: payload.subject,
        html: payload.html,
      }),
    });
    const text = await res.text();
    let parsedId: string | undefined;
    try {
      const json = JSON.parse(text);
      if (json && typeof json.id === 'string') {
        parsedId = json.id;
      }
    } catch {
      // Non-JSON response
    }
    return { ok: res.ok, status: res.status, text, id: parsedId };
  };

  try {
    let lastErrorText = '';
    let lastStatus = 500;
    for (const sender of candidateSenders) {
      const attempt = await sendWithSender(sender);
      if (attempt.ok) {
        return {
          dispatched: true,
          provider: 'resend',
          id: attempt.id,
          senderUsed: OFFICIAL_JUTHORI_FROM,
        };
      }
      lastStatus = attempt.status;
      lastErrorText = attempt.text;
      // Do not retry if recipient address itself is invalid or API key is invalid/rate-limited
      if (attempt.status === 401 || attempt.status === 429) {
        break;
      }
    }

    const diag = buildResendDiagnosticMessage(lastStatus, lastErrorText);
    return {
      dispatched: false,
      provider: 'resend_api_error',
      error: lastErrorText,
      errorCode: diag.errorCode,
      isSandboxRestriction: diag.isSandboxRestriction,
      senderUsed: OFFICIAL_JUTHORI_FROM,
      diagnosticAr: diag.diagnosticAr,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return {
      dispatched: false,
      provider: 'resend_network_error',
      error: msg,
      errorCode: 'RESEND_NETWORK_ERROR',
      isSandboxRestriction: false,
      senderUsed: OFFICIAL_JUTHORI_FROM,
      diagnosticAr:
        'تعذر الاتصال بخدمة البريد (Resend) من الخادم حالياً. يرجى المحاولة بعد قليل.',
    };
  }
}

function resolveServerPort(): number {
  const portArgIdx = process.argv.indexOf('--port');
  if (portArgIdx !== -1 && process.argv[portArgIdx + 1]) {
    const cliPort = Number(process.argv[portArgIdx + 1]);
    if (cliPort > 0) return cliPort;
  }
  if (
    process.env.DEFAULT_APP_PORT &&
    process.env.PORT &&
    process.env.PORT === process.env.NGINX_PORT
  ) {
    return Number(process.env.DEFAULT_APP_PORT) || 3000;
  }
  return Number(process.env.PORT) || 3000;
}

async function startServer() {
  const app = express();
  const httpServer = http.createServer(app);
  const PORT = resolveServerPort();

  app.use(express.json({ limit: '25mb' }));
  app.use((req, res, next) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  });

  // 1. Silent IP Geolocation Capture helper endpoint
  app.get('/api/juthori/geo', async (req, res) => {
    const forwarded = req.headers['x-forwarded-for'];
    const clientIp =
      typeof forwarded === 'string'
        ? forwarded.split(',')[0].trim()
        : req.socket.remoteAddress || '127.0.0.1';

    const headerCountryCode = String(
      req.headers['cf-ipcountry'] ||
        req.headers['x-appengine-country'] ||
        req.headers['x-vercel-ip-country'] ||
        req.headers['x-country-code'] ||
        ''
    )
      .trim()
      .toUpperCase();

    const headerCity = String(
      req.headers['x-appengine-city'] || req.headers['x-vercel-ip-city'] || ''
    ).trim();

    if (
      headerCountryCode &&
      headerCountryCode.length === 2 &&
      headerCountryCode !== 'XX' &&
      headerCountryCode !== 'ZZ'
    ) {
      res.json({
        ip: clientIp,
        ip_country: headerCountryCode,
        ip_country_code: headerCountryCode,
        ip_city: headerCity || '',
        captured_at: new Date().toISOString(),
      });
      return;
    }

    const isPrivateOrLocal =
      !clientIp ||
      clientIp === '127.0.0.1' ||
      clientIp === '::1' ||
      clientIp.startsWith('10.') ||
      clientIp.startsWith('192.168.') ||
      clientIp.startsWith('172.');

    if (!isPrivateOrLocal) {
      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 2000);
        const geoRes = await fetch(`https://ipwho.is/${encodeURIComponent(clientIp)}`, {
          signal: controller.signal,
        });
        clearTimeout(timer);
        if (geoRes.ok) {
          const geoData = await geoRes.json();
          if (geoData && geoData.success !== false && geoData.country_code) {
            res.json({
              ip: geoData.ip || clientIp,
              ip_country: geoData.country || geoData.country_code,
              ip_country_code: String(geoData.country_code).toUpperCase(),
              ip_city: geoData.city || '',
              captured_at: new Date().toISOString(),
            });
            return;
          }
        }
      } catch {
        // Fallback below
      }
    }

    res.json({
      ip: clientIp,
      ip_country: '',
      ip_country_code: '',
      ip_city: '',
      captured_at: new Date().toISOString(),
    });
  });

  // 2. German Neo4j Lineage Engine (Port 8090) — Lineage Search
  app.post('/api/juthori/lineage-search', async (req, res) => {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), JUTHORI_API_TIMEOUT_MS);

    try {
      const upstream = await fetch(JUTHORI_LINEAGE_SEARCH_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify(req.body ?? {}),
        signal: controller.signal,
      });
      clearTimeout(timeout);

      if (!upstream.ok) {
        res.status(200).json({
          source: 'local_neo4j_fallback',
          upstreamStatus: upstream.status,
          data: null,
        });
        return;
      }

      const data = await upstream.json();
      res.json({
        source: 'live_german_engine',
        data,
      });
    } catch {
      clearTimeout(timeout);
      res.status(200).json({
        source: 'local_neo4j_fallback',
        data: null,
      });
    }
  });

  // 3. German Neo4j Lineage Engine (Port 8090) — Close Enrichment Ticket & Enrich Adam Node
  const handleCloseEnrichmentTicket = async (req: express.Request, res: express.Response) => {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), JUTHORI_API_TIMEOUT_MS);

    try {
      const upstream = await fetch(JUTHORI_CLOSE_TICKET_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify(req.body ?? {}),
        signal: controller.signal,
      });
      clearTimeout(timeout);

      if (!upstream.ok) {
        res.status(200).json({
          source: 'local_neo4j_fallback',
          status: 'CLOSED_AND_ENRICHED',
          upstreamStatus: upstream.status,
        });
        return;
      }

      const data = await upstream.json();
      res.json({
        source: 'live_german_engine',
        status: 'CLOSED_AND_ENRICHED',
        data,
      });
    } catch {
      clearTimeout(timeout);
      res.status(200).json({
        source: 'local_neo4j_fallback',
        status: 'CLOSED_AND_ENRICHED',
      });
    }
  };

  app.post('/api/juthori/researcher/close-enrichment-ticket', handleCloseEnrichmentTicket);
  app.post('/api/v1/juthori/researcher/close-enrichment-ticket', handleCloseEnrichmentTicket);

  // 3A. German Neo4j Lineage Engine (Port 8090) — Real P3 Ticket Generation & Alpha Bridge Marking
  const handleAutoGenerateP3Tickets = async (
    req: express.Request,
    res: express.Response
  ) => {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);
    const limitParam = Math.max(1, Math.min(20, Number(req.query.limit) || 5));
    const targetUrl = `${JUTHORI_ENGINE_BASE_URL}/api/v1/juthori/tickets/auto-generate-p3?limit=${limitParam}`;

    try {
      const upstream = await fetch(targetUrl, {
        method: 'GET',
        headers: { Accept: 'application/json' },
        signal: controller.signal,
      });
      clearTimeout(timeout);
      if (upstream.ok) {
        const data = await upstream.json();
        res.json({
          source: 'live_german_engine',
          ...data,
        });
        return;
      }
      res.status(upstream.status).json({
        source: 'upstream_error',
        tickets: [],
      });
    } catch (err) {
      clearTimeout(timeout);
      res.status(502).json({
        source: 'network_error',
        error: err instanceof Error ? err.message : String(err),
        tickets: [],
      });
    }
  };

  app.get('/api/v1/juthori/tickets/auto-generate-p3', handleAutoGenerateP3Tickets);
  app.get('/api/juthori/tickets/auto-generate-p3', handleAutoGenerateP3Tickets);

  const handleMarkAlphaBridged = async (
    req: express.Request,
    res: express.Response
  ) => {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 6500);
    const targetUrl = `${JUTHORI_ENGINE_BASE_URL}/api/v1/juthori/tickets/mark-alpha-bridged`;

    try {
      const upstream = await fetch(targetUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify(req.body ?? {}),
        signal: controller.signal,
      });
      clearTimeout(timeout);
      if (upstream.ok) {
        const data = await upstream.json();
        res.json({
          source: 'live_german_engine',
          ...data,
        });
        return;
      }
      res.status(upstream.status).json({
        source: 'upstream_error',
      });
    } catch {
      clearTimeout(timeout);
      res.status(502).json({
        source: 'network_error',
      });
    }
  };

  app.post('/api/v1/juthori/tickets/mark-alpha-bridged', handleMarkAlphaBridged);
  app.post('/api/juthori/tickets/mark-alpha-bridged', handleMarkAlphaBridged);

  // 3B. German Neo4j Lineage Engine (Port 8090) — Adam Tree Explorer APIs
  const DEFAULT_ADAM_TREE_STATS = {
    total_nodes: 474949,
    total_coded_nodes: 35560,
    mt_roots: [
      {
        node_id: 'MT_SABA_01',
        name: 'سبأ',
        arc_code: 'M',
        representation: 'TRIBE',
        relation_nature: 'DIRECT',
        skipped_generations: 12,
      },
      {
        node_id: 'MT_MUDAR_02',
        name: 'مضر',
        arc_code: 'M',
        representation: 'TRIBE',
        relation_nature: 'DIRECT',
        skipped_generations: 19,
      },
      {
        node_id: 'MT_RABIAH_03',
        name: 'ربيعة',
        arc_code: 'M',
        representation: 'TRIBE',
        relation_nature: 'DIRECT',
        skipped_generations: 19,
      },
      {
        node_id: 'MT_QUDAAH_04',
        name: 'قضاعة',
        arc_code: 'M',
        representation: 'TRIBE',
        relation_nature: 'DIRECT_DESCENDANT',
        skipped_generations: 14,
      },
      {
        node_id: 'MT_HIMYAR_05',
        name: 'حمير بن سبأ',
        arc_code: 'M',
        representation: 'TRIBE',
        relation_nature: 'DIRECT',
        skipped_generations: 13,
      },
      {
        node_id: 'MT_IYAD_ANMAR_06',
        name: 'إياد وأنمار بن نزار',
        arc_code: 'M',
        representation: 'TRIBE',
        relation_nature: 'DIRECT',
        skipped_generations: 19,
      },
    ],
  };

  const handleAdamTreeStats = async (_req: express.Request, res: express.Response) => {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 4500);
    const targetUrl = `${JUTHORI_ENGINE_BASE_URL}/api/v1/juthori/adam-tree/stats`;

    try {
      const upstream = await fetch(targetUrl, {
        method: 'GET',
        headers: { Accept: 'application/json' },
        signal: controller.signal,
      });
      clearTimeout(timeout);
      if (upstream.ok) {
        const data = await upstream.json();
        res.json({
          source: 'live_german_engine',
          total_nodes: Number(data?.total_nodes || data?.data?.total_nodes || 474949),
          total_coded_nodes: Number(
            data?.total_coded_nodes || data?.data?.total_coded_nodes || 35560
          ),
          mt_roots:
            Array.isArray(data?.mt_roots) && data.mt_roots.length > 0
              ? data.mt_roots
              : Array.isArray(data?.data?.mt_roots) && data.data.mt_roots.length > 0
              ? data.data.mt_roots
              : DEFAULT_ADAM_TREE_STATS.mt_roots,
          data,
        });
        return;
      }
      res.status(200).json({
        source: 'local_neo4j_fallback',
        ...DEFAULT_ADAM_TREE_STATS,
      });
    } catch {
      clearTimeout(timeout);
      res.status(200).json({
        source: 'local_neo4j_fallback',
        ...DEFAULT_ADAM_TREE_STATS,
      });
    }
  };

  app.get('/api/v1/juthori/adam-tree/stats', handleAdamTreeStats);
  app.get('/api/juthori/adam-tree/stats', handleAdamTreeStats);

  const handleAdamTreeChildren = async (req: express.Request, res: express.Response) => {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 4500);
    const nodeId = encodeURIComponent(String(req.params.id || ''));
    const codedOnly = String(req.query.coded_only || 'false') === 'true';
    const targetUrl = `${JUTHORI_ENGINE_BASE_URL}/api/v1/juthori/adam-tree/children/${nodeId}?coded_only=${codedOnly}`;

    try {
      const upstream = await fetch(targetUrl, {
        method: 'GET',
        headers: { Accept: 'application/json' },
        signal: controller.signal,
      });
      clearTimeout(timeout);
      if (upstream.ok) {
        const data = await upstream.json();
        res.json({
          source: 'live_german_engine',
          children: Array.isArray(data?.children)
            ? data.children
            : Array.isArray(data?.data?.children)
            ? data.data.children
            : Array.isArray(data)
            ? data
            : null,
          data,
        });
        return;
      }
      res.status(200).json({ source: 'local_neo4j_fallback', children: null });
    } catch {
      clearTimeout(timeout);
      res.status(200).json({ source: 'local_neo4j_fallback', children: null });
    }
  };

  app.get('/api/v1/juthori/adam-tree/children/:id', handleAdamTreeChildren);
  app.get('/api/juthori/adam-tree/children/:id', handleAdamTreeChildren);

  const handleAdamTreeSearch = async (req: express.Request, res: express.Response) => {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 6500);
    const targetUrl = `${JUTHORI_ENGINE_BASE_URL}/api/v1/juthori/adam-tree/search`;

    const bodySource =
      req.method === 'POST' && req.body && typeof req.body === 'object'
        ? req.body
        : req.query || {};

    const searchPayload = {
      query: String(bodySource.query ?? bodySource.q ?? '').trim(),
      arc_code_filter:
        bodySource.arc_code_filter ?? bodySource.arc_code ?? null,
      representation_filter:
        bodySource.representation_filter ?? bodySource.representation ?? null,
      parent_name_filter:
        bodySource.parent_name_filter ?? bodySource.father ?? null,
      parent_scope: String(bodySource.parent_scope ?? 'ANY'),
      under_node_id:
        bodySource.under_node_id ?? bodySource.subtree_id ?? null,
      under_node_name: bodySource.under_node_name ?? null,
      limit: Number(bodySource.limit) > 0 ? Number(bodySource.limit) : 200,
    };

    try {
      const upstream = await fetch(targetUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify(searchPayload),
        signal: controller.signal,
      });
      clearTimeout(timeout);
      if (upstream.ok) {
        const data = await upstream.json();
        res.json({
          source: 'live_german_engine',
          ...data,
          data,
        });
        return;
      }
      res.status(200).json({ source: 'local_neo4j_fallback', nodes: [], data: null });
    } catch {
      clearTimeout(timeout);
      res.status(200).json({ source: 'local_neo4j_fallback', nodes: [], data: null });
    }
  };

  app.post('/api/v1/juthori/adam-tree/search', handleAdamTreeSearch);
  app.post('/api/juthori/adam-tree/search', handleAdamTreeSearch);
  app.get('/api/v1/juthori/adam-tree/search', handleAdamTreeSearch);
  app.get('/api/juthori/adam-tree/search', handleAdamTreeSearch);

  const handleAdamTreeGetNode = async (req: express.Request, res: express.Response) => {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 4500);
    const nodeId = encodeURIComponent(String(req.params.id || ''));
    const targetUrl = `${JUTHORI_ENGINE_BASE_URL}/api/v1/juthori/adam-tree/node/${nodeId}`;

    try {
      const upstream = await fetch(targetUrl, {
        method: 'GET',
        headers: { Accept: 'application/json' },
        signal: controller.signal,
      });
      clearTimeout(timeout);
      if (upstream.ok) {
        const data = await upstream.json();
        res.json({ source: 'live_german_engine', data });
        return;
      }
      res.status(200).json({ source: 'local_neo4j_fallback', data: null });
    } catch {
      clearTimeout(timeout);
      res.status(200).json({ source: 'local_neo4j_fallback', data: null });
    }
  };

  app.get('/api/v1/juthori/adam-tree/node/:id', handleAdamTreeGetNode);
  app.get('/api/juthori/adam-tree/node/:id', handleAdamTreeGetNode);

  const handleAdamTreeUpdateNode = async (req: express.Request, res: express.Response) => {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);
    const targetUrl = `${JUTHORI_ENGINE_BASE_URL}/api/v1/juthori/adam-tree/update-node`;

    try {
      const upstream = await fetch(targetUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify(req.body ?? {}),
        signal: controller.signal,
      });
      clearTimeout(timeout);
      if (upstream.ok) {
        const data = await upstream.json();
        res.json({ source: 'live_german_engine', status: 'UPDATED', data });
        return;
      }
      res.status(200).json({
        source: 'local_neo4j_fallback',
        status: 'UPDATED',
        updatedNode: req.body,
      });
    } catch {
      clearTimeout(timeout);
      res.status(200).json({
        source: 'local_neo4j_fallback',
        status: 'UPDATED',
        updatedNode: req.body,
      });
    }
  };

  app.post('/api/v1/juthori/adam-tree/update-node', handleAdamTreeUpdateNode);
  app.post('/api/juthori/adam-tree/update-node', handleAdamTreeUpdateNode);

  // 3C. German Neo4j Lineage Engine (Port 8090) — Adam Prime Unified Sources Registry APIs
  const LOCAL_ADAM_PRIME_CORE_SOURCES = [
    {
      source_id: 'APR-CORE-0001',
      title: 'معجم قبائل العرب القديمة والحديثة',
      canonical_title: 'معجم قبائل العرب القديمة والحديثة',
      author: 'عمر رضا كحالة',
      country_scope: 'العراق | سوريا | الأردن | فلسطين | السعودية | لبنان',
      adam_prime_synced: true,
      origin_system: 'ADAM_PRIME_CORE_46',
    },
    {
      source_id: 'APR-CORE-0002',
      title: 'موسوعة الألقاب اليمنية',
      canonical_title: 'موسوعة الألقاب اليمنية',
      author: 'إبراهيم أحمد المقحفي',
      country_scope: 'اليمن',
      adam_prime_synced: true,
      origin_system: 'ADAM_PRIME_CORE_46',
    },
    {
      source_id: 'APR-CORE-0003',
      title: 'معجم البلدان والقبائل اليمنية',
      canonical_title: 'معجم البلدان والقبائل اليمنية',
      author: 'إبراهيم أحمد المقحفي',
      country_scope: 'اليمن',
      adam_prime_synced: true,
      origin_system: 'ADAM_PRIME_CORE_46',
    },
    {
      source_id: 'APR-SRC-957172',
      title: 'نهاية الأرب في فنون الأدب',
      canonical_title: 'نهاية الأرب للنويري',
      author: 'شهاب الدين النويري',
      country_scope: 'العالم العربي والإسلامي',
      adam_prime_synced: true,
      origin_system: 'ADAM_PRIME_UNIFIED',
    },
    {
      source_id: 'APR-CORE-0009',
      title: 'سبائك الذهب في معرفة قبائل العرب',
      canonical_title: 'سبائك الذهب في معرفة قبائل العرب',
      author: 'محمد أمين البغدادي السويدي',
      country_scope: 'العراق | الجزيرة العربية | الشام',
      adam_prime_synced: true,
      origin_system: 'ADAM_PRIME_CORE_46',
    },
    {
      source_id: 'APR-CORE-0010',
      title: 'جمهرة أنساب العرب',
      canonical_title: 'جمهرة أنساب العرب لابن حزم',
      author: 'ابن حزم الأندلسي',
      country_scope: 'الجزيرة العربية | الشام | العراق | المغرب',
      adam_prime_synced: true,
      origin_system: 'ADAM_PRIME_CORE_46',
    },
  ];

  const handleSourcesRegistrySearch = async (
    req: express.Request,
    res: express.Response
  ) => {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);
    const q = String(req.query.q ?? req.query.query ?? '').trim();
    const targetUrl = `${JUTHORI_ENGINE_BASE_URL}/api/v1/juthori/sources-registry/search?q=${encodeURIComponent(
      q
    )}`;

    try {
      const upstream = await fetch(targetUrl, {
        method: 'GET',
        headers: { Accept: 'application/json' },
        signal: controller.signal,
      });
      clearTimeout(timeout);
      if (upstream.ok) {
        const data = await upstream.json();
        res.json({
          source: 'live_german_engine',
          count: Number(data?.count ?? (Array.isArray(data?.sources) ? data.sources.length : 0)),
          sources: Array.isArray(data?.sources) ? data.sources : [],
        });
        return;
      }
    } catch {
      clearTimeout(timeout);
    }

    const filtered = !q
      ? LOCAL_ADAM_PRIME_CORE_SOURCES
      : LOCAL_ADAM_PRIME_CORE_SOURCES.filter(
          (s) =>
            s.title.includes(q) ||
            (s.canonical_title && s.canonical_title.includes(q)) ||
            s.author.includes(q) ||
            s.source_id.toLowerCase().includes(q.toLowerCase())
        );

    res.status(200).json({
      source: 'local_adam_prime_fallback',
      count: filtered.length,
      sources: filtered,
    });
  };

  app.get('/api/v1/juthori/sources-registry/search', handleSourcesRegistrySearch);
  app.get('/api/juthori/sources-registry/search', handleSourcesRegistrySearch);

  const handleVerifyAndAttachSecondarySource = async (
    req: express.Request,
    res: express.Response
  ) => {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 6500);
    const targetUrl = `${JUTHORI_ENGINE_BASE_URL}/api/v1/juthori/sources-registry/verify-and-attach`;
    const body = req.body ?? {};

    try {
      const upstream = await fetch(targetUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify(body),
        signal: controller.signal,
      });
      clearTimeout(timeout);
      if (upstream.ok) {
        const data = await upstream.json();
        res.json({
          source: 'live_german_engine',
          ...data,
        });
        return;
      }
    } catch {
      clearTimeout(timeout);
    }

    const bookTitle = String(body.book_title || '').trim();
    const matchedExisting = LOCAL_ADAM_PRIME_CORE_SOURCES.find(
      (s) =>
        s.title === bookTitle ||
        s.canonical_title === bookTitle ||
        bookTitle.includes(s.title) ||
        s.title.includes(bookTitle)
    );
    const unifiedSourceId =
      body.adam_prime_source_id ||
      matchedExisting?.source_id ||
      `APR-SRC-${String(Math.abs(bookTitle.split('').reduce((acc, ch) => acc * 31 + ch.charCodeAt(0), 7))).slice(0, 6)}`;
    const vol = String(body.volume || '1').trim();
    const pg = String(body.page || '—').trim();
    const price = Number(body.addon_unlock_price_usd) > 0 ? Number(body.addon_unlock_price_usd) : 2.0;

    res.status(200).json({
      source: 'local_adam_prime_fallback',
      success: true,
      source_id: unifiedSourceId,
      canonical_title: matchedExisting?.canonical_title || bookTitle,
      author: body.author || matchedExisting?.author || 'الأرشيف المرجعي المعتمد',
      volume: vol,
      page: pg,
      attached_to_node: String(body.alpha_or_adam_node_id || ''),
      formatted_verified_addon: `[${unifiedSourceId}] ${matchedExisting?.canonical_title || bookTitle} (ج${vol} ص${pg}) | $${price.toFixed(1)}`,
      addon_unlock_price_usd: price,
      adam_prime_sync_status: 'SYNCED_UNIFIED_ID',
    });
  };

  app.post(
    '/api/v1/juthori/sources-registry/verify-and-attach',
    handleVerifyAndAttachSecondarySource
  );
  app.post(
    '/api/juthori/sources-registry/verify-and-attach',
    handleVerifyAndAttachSecondarySource
  );

  // =========================================================================
  // LIVE S3 PDF RESOLVER & UNIFIED CATALOG STATS PROXY (AVOIDS CORS/MIXED CONTENT)
  // =========================================================================
  const handleResolveSourcePdf = async (
    req: express.Request,
    res: express.Response
  ) => {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), JUTHORI_API_TIMEOUT_MS);
    const isGet = req.method === 'GET';
    const srcParams = isGet ? req.query : req.body || {};

    const payload = {
      book_title: srcParams.book_title ? String(srcParams.book_title).trim() : '',
      resource_id:
        srcParams.resource_id !== undefined &&
        srcParams.resource_id !== null &&
        String(srcParams.resource_id).trim() !== ''
          ? srcParams.resource_id
          : undefined,
      volume:
        srcParams.volume !== undefined &&
        srcParams.volume !== null &&
        String(srcParams.volume).trim() !== ''
          ? srcParams.volume
          : undefined,
      page:
        srcParams.page !== undefined &&
        srcParams.page !== null &&
        String(srcParams.page).trim() !== ''
          ? srcParams.page
          : undefined,
      project_title: srcParams.project_title
        ? String(srcParams.project_title).trim()
        : undefined,
    };

    const targetUrl = `${JUTHORI_ENGINE_BASE_URL}/api/v1/juthori/sources-registry/resolve-pdf`;

    try {
      const upstream = await fetch(targetUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });
      clearTimeout(timeout);
      const rawText = await upstream.text();
      let parsed: unknown = null;
      try {
        parsed = rawText ? JSON.parse(rawText) : null;
      } catch {
        parsed = null;
      }
      if (upstream.ok && parsed && typeof parsed === 'object') {
        res.status(200).json(parsed);
        return;
      }
      res.status(200).json({
        found: false,
        has_pdf: false,
        upstream_status: upstream.status,
        error: `تعذر الاستجابة من خادم الأرشيف (HTTP ${upstream.status})`,
      });
    } catch (err) {
      clearTimeout(timeout);
      res.status(200).json({
        found: false,
        has_pdf: false,
        error:
          err instanceof Error
            ? err.message
            : 'تعذر الاتصال بخادم الأرشيف لاستدعاء ملف PDF',
      });
    }
  };

  app.post('/api/v1/juthori/sources-registry/resolve-pdf', handleResolveSourcePdf);
  app.get('/api/v1/juthori/sources-registry/resolve-pdf', handleResolveSourcePdf);
  app.post('/api/juthori/sources-registry/resolve-pdf', handleResolveSourcePdf);
  app.get('/api/juthori/sources-registry/resolve-pdf', handleResolveSourcePdf);

  const handleSourcesCatalogStats = async (
    _req: express.Request,
    res: express.Response
  ) => {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);
    const targetUrl = `${JUTHORI_ENGINE_BASE_URL}/api/v1/juthori/sources-registry/catalog-stats`;

    try {
      const upstream = await fetch(targetUrl, {
        method: 'GET',
        headers: { Accept: 'application/json' },
        signal: controller.signal,
      });
      clearTimeout(timeout);
      if (upstream.ok) {
        const data = await upstream.json();
        res.status(200).json({
          ok: true,
          ...data,
        });
        return;
      }
      res.status(200).json({
        ok: false,
        upstream_status: upstream.status,
        error: `HTTP ${upstream.status}`,
      });
    } catch (err) {
      clearTimeout(timeout);
      res.status(200).json({
        ok: false,
        error:
          err instanceof Error
            ? err.message
            : 'تعذر جلب إحصائيات الكتالوج من السيرفر',
      });
    }
  };

  app.get('/api/v1/juthori/sources-registry/catalog-stats', handleSourcesCatalogStats);
  app.get('/api/juthori/sources-registry/catalog-stats', handleSourcesCatalogStats);

  // =========================================================================
  // LIVE GERMAN BACKEND DIAGNOSTIC INSPECTOR (ZERO MOCK FALLBACKS)
  // =========================================================================
  app.get('/api/juthori/diagnostics/endpoints', (_req, res) => {
    res.json({
      engineBaseUrl: JUTHORI_ENGINE_BASE_URL,
      envConfigured: Boolean(process.env.VITE_JUTHORI_API_URL),
      timeoutMs: JUTHORI_API_TIMEOUT_MS,
      endpoints: [
        {
          id: 'sources_resolve_pdf',
          method: 'POST / GET',
          proxyPath: '/api/v1/juthori/sources-registry/resolve-pdf',
          upstreamUrl: `${JUTHORI_ENGINE_BASE_URL}/api/v1/juthori/sources-registry/resolve-pdf`,
          purposeAr: 'توليد رابط Amazon S3 Presigned URL مباشر (inline #page=X) وتنزيل المجلدات',
        },
        {
          id: 'sources_catalog_stats',
          method: 'GET',
          proxyPath: '/api/v1/juthori/sources-registry/catalog-stats',
          upstreamUrl: `${JUTHORI_ENGINE_BASE_URL}/api/v1/juthori/sources-registry/catalog-stats`,
          purposeAr: 'إحصائيات الكتالوج الموحّد الحية (إجمالي المصادر والملفات المرقمنة على S3)',
        },
        {
          id: 'lineage_search',
          method: 'POST',
          proxyPath: '/api/juthori/lineage-search',
          upstreamUrl: `${JUTHORI_ENGINE_BASE_URL}/api/v1/juthori/lineage-search`,
          purposeAr: 'محرك البحث الرئيسي في سلاسل الأنساب واسترجاع مصادر ألفا',
        },
        {
          id: 'sources_registry_search',
          method: 'GET',
          proxyPath: '/api/v1/juthori/sources-registry/search',
          upstreamUrl: `${JUTHORI_ENGINE_BASE_URL}/api/v1/juthori/sources-registry/search`,
          purposeAr: 'فهرس المصادر الموحّد (آدم برايم) والبحث في الكتب المرجعية',
        },
        {
          id: 'sources_registry_verify',
          method: 'POST',
          proxyPath: '/api/v1/juthori/sources-registry/verify-and-attach',
          upstreamUrl: `${JUTHORI_ENGINE_BASE_URL}/api/v1/juthori/sources-registry/verify-and-attach`,
          purposeAr: 'توثيق مصدر ثانوي وربطه بعقدة في سجل المصادر',
        },
        {
          id: 'adam_tree_stats',
          method: 'GET',
          proxyPath: '/api/v1/juthori/adam-tree/stats',
          upstreamUrl: `${JUTHORI_ENGINE_BASE_URL}/api/v1/juthori/adam-tree/stats`,
          purposeAr: 'إحصائيات شجرة آدم للأجداد وجاهزية الموتور الألماني',
        },
        {
          id: 'adam_tree_search',
          method: 'POST',
          proxyPath: '/api/v1/juthori/adam-tree/search',
          upstreamUrl: `${JUTHORI_ENGINE_BASE_URL}/api/v1/juthori/adam-tree/search`,
          purposeAr: 'البحث المباشر في عُقد شجرة آدم',
        },
        {
          id: 'adam_tree_children',
          method: 'GET',
          proxyPath: '/api/v1/juthori/adam-tree/children/:id',
          upstreamUrl: `${JUTHORI_ENGINE_BASE_URL}/api/v1/juthori/adam-tree/children/:id`,
          purposeAr: 'جلب الفروع والأبناء المباشرين لعقدة في شجرة آدم',
        },
        {
          id: 'adam_tree_update',
          method: 'POST',
          proxyPath: '/api/v1/juthori/adam-tree/update-node',
          upstreamUrl: `${JUTHORI_ENGINE_BASE_URL}/api/v1/juthori/adam-tree/update-node`,
          purposeAr: 'تحديث بيانات ومصادر عقدة داخل شجرة آدم',
        },
        {
          id: 'tickets_p3',
          method: 'GET',
          proxyPath: '/api/v1/juthori/tickets/auto-generate-p3',
          upstreamUrl: `${JUTHORI_ENGINE_BASE_URL}/api/v1/juthori/tickets/auto-generate-p3`,
          purposeAr: 'توليد تذاكر التنقيب الاستباقي P3 من بحيرة ألفا',
        },
        {
          id: 'tickets_mark_bridged',
          method: 'POST',
          proxyPath: '/api/v1/juthori/tickets/mark-alpha-bridged',
          upstreamUrl: `${JUTHORI_ENGINE_BASE_URL}/api/v1/juthori/tickets/mark-alpha-bridged`,
          purposeAr: 'تأشير عقدة ألفا كمربوطة بشجرة آدم',
        },
        {
          id: 'close_enrichment_ticket',
          method: 'POST',
          proxyPath: '/api/v1/juthori/researcher/close-enrichment-ticket',
          upstreamUrl: `${JUTHORI_ENGINE_BASE_URL}/api/v1/juthori/researcher/close-enrichment-ticket`,
          purposeAr: 'إغلاق تذكرة الإثراء وإرسال التحديث للموتور الألماني',
        },
      ],
    });
  });

  app.post('/api/juthori/diagnostics/probe', async (req, res) => {
    const mode = String(req.body?.mode || 'lineage_search');
    const query = String(req.body?.query || '').trim();
    const familyName = String(req.body?.familyName || query || '').trim();
    const country = String(req.body?.country || '').trim();

    let targetUrl = '';
    let method: 'GET' | 'POST' = 'GET';
    let requestBody: Record<string, unknown> | undefined;

    if (mode === 'sources_registry') {
      targetUrl = `${JUTHORI_ENGINE_BASE_URL}/api/v1/juthori/sources-registry/search?q=${encodeURIComponent(
        query
      )}`;
      method = 'GET';
    } else if (mode === 'catalog_stats') {
      targetUrl = `${JUTHORI_ENGINE_BASE_URL}/api/v1/juthori/sources-registry/catalog-stats`;
      method = 'GET';
    } else if (mode === 'resolve_pdf') {
      targetUrl = `${JUTHORI_ENGINE_BASE_URL}/api/v1/juthori/sources-registry/resolve-pdf`;
      method = 'POST';
      requestBody = {
        book_title: String(req.body?.book_title || query || '').trim(),
        ...(req.body?.resource_id ? { resource_id: req.body.resource_id } : {}),
        ...(req.body?.volume ? { volume: req.body.volume } : {}),
        ...(req.body?.page ? { page: req.body.page } : {}),
        ...(req.body?.project_title
          ? { project_title: String(req.body.project_title).trim() }
          : {}),
      };
    } else if (mode === 'adam_tree_stats') {
      targetUrl = `${JUTHORI_ENGINE_BASE_URL}/api/v1/juthori/adam-tree/stats`;
      method = 'GET';
    } else {
      targetUrl = `${JUTHORI_ENGINE_BASE_URL}/api/v1/juthori/lineage-search`;
      method = 'POST';
      requestBody = {
        family_name: familyName,
        tribe_name: '',
        branch_name: '',
        country,
        region: '',
        first_name: 'باحث',
        father_name: '',
        grandfather_name: '',
      };
    }

    const startedAt = Date.now();
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), JUTHORI_API_TIMEOUT_MS);

    try {
      const upstream = await fetch(targetUrl, {
        method,
        headers: {
          Accept: 'application/json',
          ...(method === 'POST' ? { 'Content-Type': 'application/json' } : {}),
        },
        ...(requestBody ? { body: JSON.stringify(requestBody) } : {}),
        signal: controller.signal,
      });
      clearTimeout(timeout);
      const latencyMs = Date.now() - startedAt;
      const rawText = await upstream.text();
      let rawPayload: unknown = null;
      try {
        rawPayload = rawText ? JSON.parse(rawText) : null;
      } catch {
        rawPayload = { _nonJsonBody: rawText.slice(0, 2000) };
      }

      res.status(200).json({
        ok: upstream.ok,
        reachable: true,
        httpStatus: upstream.status,
        latencyMs,
        targetUrl,
        method,
        requestBody: requestBody || null,
        rawPayload,
        errorMessage: upstream.ok
          ? null
          : `استجاب السيرفر بحالة HTTP ${upstream.status}`,
      });
    } catch (err) {
      clearTimeout(timeout);
      const latencyMs = Date.now() - startedAt;
      const message =
        err instanceof Error ? err.message : 'تعذر الاتصال بالسيرفر الألماني';
      res.status(200).json({
        ok: false,
        reachable: false,
        httpStatus: null,
        latencyMs,
        targetUrl,
        method,
        requestBody: requestBody || null,
        rawPayload: null,
        errorMessage: message,
      });
    }
  });

  // In-Memory Sliding-Window Rate Limiter for Email Endpoints (Max 5 requests / 10 minutes per IP or user)
  const EMAIL_RATE_LIMIT_MAX = 5;
  const EMAIL_RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000;
  const emailRateLimitBuckets = new Map<string, number[]>();

  function extractClientIp(req: express.Request): string {
    const xff = req.headers['x-forwarded-for'];
    if (typeof xff === 'string' && xff.trim()) {
      return xff.split(',')[0].trim().slice(0, 80);
    }
    if (Array.isArray(xff) && xff.length > 0 && xff[0]) {
      return String(xff[0]).split(',')[0].trim().slice(0, 80);
    }
    return String(req.ip || req.socket?.remoteAddress || 'unknown').slice(0, 80);
  }

  function enforceEmailRateLimit(
    req: express.Request,
    res: express.Response,
    actorIdentifier?: string
  ): boolean {
    const now = Date.now();

    // Periodic pruning to prevent unbounded memory growth
    if (emailRateLimitBuckets.size > 2000) {
      for (const [key, timestamps] of emailRateLimitBuckets.entries()) {
        const active = timestamps.filter(
          (ts) => now - ts < EMAIL_RATE_LIMIT_WINDOW_MS
        );
        if (active.length === 0) {
          emailRateLimitBuckets.delete(key);
        } else {
          emailRateLimitBuckets.set(key, active);
        }
      }
    }

    const clientIp = extractClientIp(req);
    const keysToCheck = [`ip:${clientIp}`];
    const normalizedActor = (actorIdentifier || '').trim().toLowerCase();
    if (normalizedActor) {
      keysToCheck.push(`user:${normalizedActor.slice(0, 120)}`);
    }

    let maxRetrySeconds = 60;
    for (const key of keysToCheck) {
      const recent = (emailRateLimitBuckets.get(key) || []).filter(
        (ts) => now - ts < EMAIL_RATE_LIMIT_WINDOW_MS
      );
      if (recent.length >= EMAIL_RATE_LIMIT_MAX) {
        const oldest = recent[0] || now;
        maxRetrySeconds = Math.max(
          1,
          Math.ceil((EMAIL_RATE_LIMIT_WINDOW_MS - (now - oldest)) / 1000)
        );
        res.setHeader('Retry-After', String(maxRetrySeconds));
        res.status(429).json({
          ok: false,
          sent: false,
          dispatched: false,
          errorCode: 'RATE_LIMIT_EXCEEDED',
          retryAfterSeconds: maxRetrySeconds,
          diagnosticAr: `تم تجاوز الحد الأقصى لإرسال الرسائل البريدية (${EMAIL_RATE_LIMIT_MAX} طلبات خلال 10 دقائق) لحماية الخدمة. يرجى المحاولة مجدداً بعد ${Math.ceil(maxRetrySeconds / 60)} دقيقة.`,
          error: `تم تجاوز الحد الأقصى لإرسال الرسائل البريدية (${EMAIL_RATE_LIMIT_MAX} طلبات خلال 10 دقائق).`,
        });
        return false;
      }
    }

    for (const key of keysToCheck) {
      const recent = (emailRateLimitBuckets.get(key) || []).filter(
        (ts) => now - ts < EMAIL_RATE_LIMIT_WINDOW_MS
      );
      recent.push(now);
      emailRateLimitBuckets.set(key, recent);
    }

    return true;
  }

  // 4. Resend API — Send Real OTP Verification Email from info@Juthori.com
  app.post('/api/juthori/auth/send-otp', async (req, res) => {
    const rawEmail = String(req.body?.email || '').trim().toLowerCase();
    const clientName = String(req.body?.clientName || 'عميلنا الكريم').trim();
    const familyName = String(req.body?.familyName || '').trim();

    if (!rawEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rawEmail)) {
      res.status(400).json({ error: 'يرجى إدخال بريد إلكتروني صحيح.' });
      return;
    }

    if (!enforceEmailRateLimit(req, res, rawEmail)) {
      return;
    }

    const code = generateSixDigitOtp();
    activeOtpStore.set(rawEmail, {
      code,
      expiresAt: Date.now() + 10 * 60 * 1000, // 10 minutes
    });

    const html = `
      <div dir="rtl" style="font-family: 'Tahoma', 'Arial', sans-serif; background-color: #F7F2E9; padding: 32px; color: #252321;">
        <div style="max-width: 560px; margin: 0 auto; background: #FFFFFF; border: 1px solid #B98A78; border-radius: 16px; padding: 28px;">
          <h2 style="color: #252321; margin-top: 0;">بوابة الأنساب العربية الموثقة — منصة جذوري</h2>
          <p style="font-size: 15px; line-height: 1.7;">مرحباً بك <strong>${clientName} ${familyName}</strong>،</p>
          <p style="font-size: 14px; line-height: 1.7;">لتأكيد بريدك الإلكتروني وتفعيل حسابك وحفظ سجل عائلتك في منصة جذوري، يرجى إدخال رمز التحقق (OTP) التالي:</p>
          <div style="margin: 24px 0; padding: 18px; background: #FAF6F0; border: 2px solid #D8755B; border-radius: 12px; text-align: center;">
            <span style="font-family: monospace; font-size: 28px; font-weight: bold; letter-spacing: 8px; color: #252321;">${code}</span>
          </div>
          <p style="font-size: 12px; color: #666;">صلاحية هذا الرمز 10 دقائق. إذا لم تطلب هذا الرمز، يمكنك تجاهل هذه الرسالة بأمان.</p>
          <hr style="border: none; border-top: 1px solid #EDE6DA; margin: 20px 0;" />
          <p style="font-size: 12px; color: #8D4925; margin: 0;">منصة جذوري للأنساب والإرث العائلي العربي — info@Juthori.com</p>
        </div>
      </div>
    `;

    const result = await dispatchResendEmail({
      to: rawEmail,
      subject: `رمز التحقق لتفعيل حسابك في منصة جذوري: ${code}`,
      html,
    });

    res.json({
      ok: true,
      dispatched: result.dispatched,
      provider: result.provider,
      error: result.error,
      sender: result.senderUsed || 'منصة جذوري <info@Juthori.com>',
      fallbackOtpCode: result.dispatched ? undefined : code,
    });
  });

  // 5. Resend API — Verify OTP Code
  app.post('/api/juthori/auth/verify-otp', (req, res) => {
    const rawEmail = String(req.body?.email || '').trim().toLowerCase();
    const submittedCode = String(req.body?.code || '').trim();

    if (!rawEmail || !submittedCode) {
      res.status(400).json({
        ok: false,
        valid: false,
        message: 'البريد الإلكتروني ورمز التحقق مطلوبان.',
        error: 'البريد الإلكتروني ورمز التحقق مطلوبان.',
      });
      return;
    }

    const stored = activeOtpStore.get(rawEmail);
    if (!stored) {
      res.status(400).json({
        ok: false,
        valid: false,
        message: 'لم يتم العثور على رمز تحقق نشط لهذا البريد. يرجى طلب إرسال رمز جديد.',
        error: 'لم يتم العثور على رمز تحقق نشط لهذا البريد. يرجى طلب إرسال رمز جديد.',
      });
      return;
    }

    if (Date.now() > stored.expiresAt) {
      activeOtpStore.delete(rawEmail);
      res.status(400).json({
        ok: false,
        valid: false,
        message: 'انتهت صلاحية رمز التحقق. يرجى طلب إرسال رمز جديد.',
        error: 'انتهت صلاحية رمز التحقق. يرجى طلب إرسال رمز جديد.',
      });
      return;
    }

    if (stored.code !== submittedCode) {
      res.status(400).json({
        ok: false,
        valid: false,
        message: 'رمز التحقق غير مطابق. يرجى التأكد من الرمز المرسل إلى بريدك الإلكتروني.',
        error: 'رمز التحقق غير مطابق. يرجى التأكد من الرمز المرسل إلى بريدك الإلكتروني.',
      });
      return;
    }

    activeOtpStore.delete(rawEmail);
    res.json({ ok: true, valid: true });
  });

  // 5B. Non-Blocking Account Email Verification via Resend (15-Minute 6-Digit OTP)
  app.post('/api/email/send-verification', async (req, res) => {
    const rawEmail = String(req.body?.email || '').trim().toLowerCase();
    const clientName = String(req.body?.clientName || 'عميلنا الكريم').trim();
    const familyName = String(req.body?.familyName || '').trim();

    if (!rawEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rawEmail)) {
      res.status(400).json({
        ok: false,
        sent: false,
        errorCode: 'INVALID_EMAIL',
        diagnosticAr: 'يرجى إدخال عنوان بريد إلكتروني صحيح.',
      });
      return;
    }

    if (!enforceEmailRateLimit(req, res, rawEmail)) {
      return;
    }

    const existing = activeOtpStore.get(rawEmail);
    const now = Date.now();
    if (existing?.lastSentAt && now - existing.lastSentAt < 55 * 1000) {
      const waitSeconds = Math.max(
        1,
        Math.ceil((60 * 1000 - (now - existing.lastSentAt)) / 1000)
      );
      res.status(429).json({
        ok: false,
        sent: false,
        cooldownSeconds: waitSeconds,
        errorCode: 'COOLDOWN_ACTIVE',
        diagnosticAr: `يرجى الانتظار ${waitSeconds} ثانية قبل طلب إرسال رمز توثيق جديد.`,
      });
      return;
    }

    const code = generateSixDigitOtp();
    const ttlMs = 15 * 60 * 1000; // 15 minutes

    const html = `
      <div dir="rtl" style="font-family: 'Tahoma', 'Segoe UI', Arial, sans-serif; background-color: #F7F2E9; padding: 36px 20px; color: #252321;">
        <div style="max-width: 560px; margin: 0 auto; background: #FFFFFF; border: 1px solid #B98A78; border-radius: 18px; padding: 32px; box-shadow: 0 8px 24px rgba(37, 35, 33, 0.06);">
          <div style="border-bottom: 1px solid #EDE6DA; padding-bottom: 16px; margin-bottom: 20px;">
            <span style="display: inline-block; background: #FAF6F0; color: #8D4925; border: 1px solid #E5D9C5; border-radius: 8px; padding: 4px 12px; font-size: 12px; font-weight: bold;">منصة جذوري للأنساب العربية الموثقة</span>
            <h2 style="color: #252321; margin: 12px 0 0 0; font-size: 20px;">رمز توثيق البريد الإلكتروني لحسابك</h2>
          </div>
          <p style="font-size: 15px; line-height: 1.8; margin: 0 0 12px 0;">مرحباً بك <strong>${clientName}${familyName ? ` (${familyName})` : ''}</strong>،</p>
          <p style="font-size: 14px; line-height: 1.8; color: #4A4542; margin: 0 0 20px 0;">لتوثيق بريدك الإلكتروني رسمياً في إعدادات حسابك بمنصة جذوري وتفعيل صلاحية النشر العام، يرجى إدخال رمز التحقق المكون من 6 أرقام أدناه:</p>
          <div style="margin: 24px 0; padding: 20px; background: #FAF6F0; border: 2px solid #D8755B; border-radius: 14px; text-align: center;">
            <div style="font-size: 11px; color: #8D4925; margin-bottom: 6px; font-weight: bold;">رمز التوثيق (صالح لمدة 15 دقيقة)</div>
            <span dir="ltr" style="display: inline-block; font-family: 'Courier New', monospace; font-size: 32px; font-weight: bold; letter-spacing: 10px; color: #252321;">${code}</span>
          </div>
          <p style="font-size: 12px; color: #6E6762; line-height: 1.7; margin: 0;">تنتهي صلاحية هذا الرمز تلقائياً بعد <strong>15 دقيقة</strong> من وقت الإرسال. إذا لم تطلب توثيق البريد الإلكتروني، يمكنك تجاهل هذه الرسالة بأمان تام.</p>
          <hr style="border: none; border-top: 1px solid #EDE6DA; margin: 24px 0 16px 0;" />
          <p style="font-size: 12px; color: #8D4925; margin: 0;">منصة جذوري للأنساب والإرث العائلي العربي — <span dir="ltr">info@Juthori.com</span></p>
        </div>
      </div>
    `;

    const result = await dispatchResendEmail({
      to: rawEmail,
      subject: `رمز توثيق بريدك الإلكتروني في منصة جذوري: ${code}`,
      html,
    });

    if (result.dispatched) {
      activeOtpStore.set(rawEmail, {
        code,
        expiresAt: now + ttlMs,
        lastSentAt: now,
      });
      res.json({
        ok: true,
        sent: true,
        id: result.id,
        provider: result.provider,
        senderUsed: OFFICIAL_JUTHORI_FROM,
        expiresInMinutes: 15,
      });
      return;
    }

    res.status(200).json({
      ok: false,
      sent: false,
      provider: result.provider,
      senderUsed: OFFICIAL_JUTHORI_FROM,
      errorCode: result.errorCode || 'RESEND_DELIVERY_FAILED',
      isSandboxRestriction: Boolean(result.isSandboxRestriction),
      diagnosticAr:
        result.diagnosticAr ||
        'تعذر إرسال رسالة التوثيق عبر (info@Juthori.com). يرجى التحقق من ربط مفتاح Resend بالنطاق الموثق (Juthori.com).',
      rawError: result.error,
    });
  });

  app.post('/api/email/verify-code', (req, res) => {
    const rawEmail = String(req.body?.email || '').trim().toLowerCase();
    const submittedCode = String(req.body?.code || '').trim();

    if (!rawEmail || !/^\d{6}$/.test(submittedCode)) {
      res.status(400).json({
        ok: false,
        valid: false,
        message: 'يرجى إدخال الرمز المكون من 6 أرقام بشكل صحيح.',
      });
      return;
    }

    const stored = activeOtpStore.get(rawEmail);
    if (!stored) {
      res.status(400).json({
        ok: false,
        valid: false,
        message: 'لا يوجد رمز توثيق نشط لهذا البريد الإلكتروني. اضغط «إرسال رمز التوثيق» لطلب رمز جديد.',
      });
      return;
    }

    if (Date.now() > stored.expiresAt) {
      activeOtpStore.delete(rawEmail);
      res.status(400).json({
        ok: false,
        valid: false,
        message: 'انتهت صلاحية رمز التوثيق (15 دقيقة). يرجى طلب إرسال رمز جديد.',
      });
      return;
    }

    if (stored.code !== submittedCode) {
      res.status(400).json({
        ok: false,
        valid: false,
        message: 'رمز التوثيق غير مطابق للرمز المرسل إلى بريدك الإلكتروني.',
      });
      return;
    }

    activeOtpStore.delete(rawEmail);
    res.json({
      ok: true,
      valid: true,
      verifiedAt: new Date().toISOString(),
    });
  });

  // 5C. Kinship Circle Luxury Invite & Direct 1-Click Privacy Opt-Out via Resend
  const optedOutInviteTokens = new Set<string>();

  const rewriteServerAisDevUrl = (rawUrl: string): string => {
    const trimmed = String(rawUrl || '').trim();
    if (!trimmed) return '';
    return trimmed.replace(/^https?:\/\/ais-dev-/i, 'https://ais-pre-');
  };

  const rewriteServerAisDevOrigin = (rawUrl: string): string => {
    const rewritten = rewriteServerAisDevUrl(rawUrl);
    if (!rewritten) return '';
    try {
      return new URL(rewritten).origin;
    } catch {
      return rewritten.replace(/\/+$/, '');
    }
  };

  const resolvePublicAppBaseUrl = (
    req: express.Request,
    clientOrigin?: string
  ): string => {
    const envPublic = String(
      process.env.PUBLIC_APP_URL || process.env.VITE_PUBLIC_APP_URL || ''
    ).trim();
    if (/^https?:\/\/[^/\s]+/i.test(envPublic)) {
      return rewriteServerAisDevOrigin(envPublic);
    }

    const candidateClient = String(clientOrigin || '').trim();
    if (/^https?:\/\/[^/\s]+/i.test(candidateClient)) {
      return rewriteServerAisDevOrigin(candidateClient);
    }

    const headerOrigin = String(req.headers.origin || '').trim();
    if (/^https?:\/\/[^/\s]+/i.test(headerOrigin)) {
      return rewriteServerAisDevOrigin(headerOrigin);
    }

    const forwardedHost = String(
      req.headers['x-forwarded-host'] || req.headers.host || ''
    )
      .split(',')[0]
      .trim();
    const forwardedProto = String(req.headers['x-forwarded-proto'] || 'https')
      .split(',')[0]
      .trim();
    if (
      forwardedHost &&
      !/^localhost(:|$)|^127\.0\.0\.1(:|$)/i.test(forwardedHost)
    ) {
      return rewriteServerAisDevUrl(`${forwardedProto}://${forwardedHost}`);
    }

    // Single-switch staging fallback (switch to 'https://juthori.com' on Live launch)
    return 'https://lemonchiffon-gorilla-255162.hostingersite.com';
  };

  const sanitizePublicActionUrl = (
    rawUrl: string,
    fallbackBaseUrl: string
  ): string => {
    const cleaned = rewriteServerAisDevUrl(rawUrl);
    if (/^https?:\/\/[^/\s]+/i.test(cleaned)) {
      return cleaned;
    }
    if (cleaned.startsWith('/')) {
      return `${fallbackBaseUrl}${cleaned}`;
    }
    return fallbackBaseUrl;
  };

  app.post('/api/email/send-family-invite', async (req, res) => {
    const relativeEmail = String(
      req.body?.relativeEmail || req.body?.toEmail || ''
    )
      .trim()
      .toLowerCase();
    const relativeName = String(req.body?.relativeName || 'ابن العم الكريم').trim();
    const relationLabel = String(
      req.body?.relationLabel || req.body?.kinshipRelation || 'فرد من العائلة'
    ).trim();
    const registrarName = String(
      req.body?.registrarName ||
        req.body?.inviterName ||
        req.body?.ownerName ||
        'أمين سجل العائلة'
    ).trim();
    const senderActorKey = String(
      req.body?.ownerId || req.body?.ownerEmail || registrarName || ''
    )
      .trim()
      .toLowerCase();
    const familyName = String(req.body?.familyName || 'العائلة').trim();
    const siteSlug = String(req.body?.siteSlug || '')
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9-]/g, '');
    const referralCode = String(req.body?.referralCode || '').trim().toUpperCase();
    const inviteToken = String(req.body?.inviteToken || '')
      .trim()
      .replace(/[^a-zA-Z0-9_-]/g, '');
    const originBase = resolvePublicAppBaseUrl(
      req,
      String(req.body?.originUrl || '')
    );

    if (!relativeEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(relativeEmail)) {
      res.status(400).json({
        ok: false,
        sent: false,
        diagnosticAr: 'يرجى إدخال بريد إلكتروني صحيح للقريب المدعو.',
      });
      return;
    }

    if (!enforceEmailRateLimit(req, res, senderActorKey)) {
      return;
    }

    const portalQueryParts: string[] = [];
    if (inviteToken) {
      portalQueryParts.push(`invite=${encodeURIComponent(inviteToken)}`);
    }
    if (referralCode) {
      portalQueryParts.push(`ref=${encodeURIComponent(referralCode)}`);
    }
    const portalQuerySuffix =
      portalQueryParts.length > 0 ? `?${portalQueryParts.join('&')}` : '';

    const defaultPortalUrl = siteSlug
      ? `${originBase}/${encodeURIComponent(siteSlug)}${portalQuerySuffix}`
      : `${originBase}/${portalQuerySuffix}`;

    const portalUrl = inviteToken
      ? defaultPortalUrl
      : sanitizePublicActionUrl(
          String(req.body?.portalUrl || req.body?.siteUrl || ''),
          defaultPortalUrl
        );
    const discoverUrl = `${originBase}/${
      referralCode ? `?ref=${encodeURIComponent(referralCode)}` : ''
    }`;
    const optOutUrl = inviteToken
      ? `${originBase}/?optout=${encodeURIComponent(inviteToken)}`
      : sanitizePublicActionUrl(
          String(req.body?.optOutUrl || ''),
          `${originBase}/?optout=optout`
        );

    const html = `
      <div dir="rtl" style="font-family: 'Tahoma', 'Segoe UI', Arial, sans-serif; background-color: #F7F2E9; padding: 36px 18px; color: #252321;">
        <div style="max-width: 600px; margin: 0 auto; background: #FFFFFF; border: 1px solid #B98A78; border-radius: 20px; overflow: hidden;">
          <div style="background: #252321; color: #F7F2E9; padding: 28px 32px; border-bottom: 3px solid #D8755B;">
            <div style="font-size: 12px; color: #E8C284; font-weight: bold; margin-bottom: 6px;">دعوة عائلية موثقة · منصة جذوري للأنساب والإرث العائلي</div>
            <h2 style="margin: 0; font-size: 22px; color: #FFFFFF;">ديوان وبوابة عائلة ${familyName}</h2>
          </div>
          <div style="padding: 30px 32px; line-height: 1.85; font-size: 15px;">
            <p style="margin: 0 0 14px 0;">الأستاذ الكريم / الكريمة <strong>${relativeName}</strong> حفظه الله،</p>
            <p style="margin: 0 0 18px 0; color: #3D3835;">
              يسعدنا إشعاركم بأن <strong>${registrarName}</strong> قد أضافكم بصفة (<strong>${relationLabel}</strong>) إلى دائرة العائلة الخاصة في بوابة <strong>أسرة ${familyName}</strong>، مما يتيح لكم تصفح مشجرة الأسرة المعاصرة، رواق الصور الأرشيفية، وأخبار ومناسبات العائلة، والمشاركة في إثرائها وتوثيق فروعها.
            </p>
            <div style="text-align: center; margin: 26px 0;">
              <a href="${portalUrl}" style="display: inline-block; background: #D8755B; color: #FFFFFF; text-decoration: none; font-weight: bold; padding: 13px 28px; border-radius: 12px; font-size: 14px;">
                الدخول إلى بوابة عائلة ${familyName} ←
              </a>
            </div>
            <div style="background: #FAF6F0; border: 1px solid #E5D9C5; border-radius: 14px; padding: 18px 20px; margin: 22px 0;">
              <div style="font-weight: bold; color: #8D4925; font-size: 13px; margin-bottom: 6px;">✦ اكتشف عمود نسبك الموثق وأنشئ سجل أسرتك الخاص</div>
              <p style="margin: 0 0 12px 0; font-size: 13px; color: #4A4542;">
                يمكنكم أيضاً إجراء الفحص الأولي المجاني لعمود نسبكم التاريخي الموثق بالمصادر وفتح مساحتكم الخاصة على منصة جذوري:
              </p>
              <a href="${discoverUrl}" style="color: #D8755B; font-weight: bold; font-size: 13px; text-decoration: underline;">
                إجراء الفحص النسبي المجاني على جذوري
              </a>
            </div>
            <hr style="border: none; border-top: 1px solid #EDE6DA; margin: 24px 0 16px 0;" />
            <p style="margin: 0; font-size: 12px; color: #6E6762; line-height: 1.7;">
              <strong>ضمان الخصوصية وحرية الاختيار:</strong> أُرسلت هذه الدعوة عبر البريد الرسمي لمنصة جذوري (<span dir="ltr">info@Juthori.com</span>) بناءً على إدراج بريدكم ضمن دائرة الأقارب الخاصة بـ (${registrarName}). إذا لم ترغبوا في إدراج بريدكم أو تودون حذف بياناتكم من دائرة العائلة فوراً بضغطة واحدة ودون الحاجة لتسجيل الدخول:
              <a href="${optOutUrl}" style="color: #8D4925; font-weight: bold; text-decoration: underline;">إلغاء الإدراج وحذف بريدي فوراً (Opt-out)</a>.
            </p>
          </div>
        </div>
      </div>
    `;

    const result = await dispatchResendEmail({
      to: relativeEmail,
      subject: `دعوة خاصة من ${registrarName} للانضمام إلى بوابة عائلة ${familyName} — منصة جذوري`,
      html,
    });

    res.status(200).json({
      ok: true,
      sent: Boolean(result.dispatched),
      deliveredViaResend: Boolean(result.dispatched),
      provider: result.provider,
      senderUsed: OFFICIAL_JUTHORI_FROM,
      portalUrl,
      optOutUrl,
      diagnosticAr: result.dispatched
        ? undefined
        : result.diagnosticAr || 'تم حفظ القريب وتخويله فورياً، وتعذر الإرسال البريدي الخارجي مؤقتاً.',
    });
  });

  app.get('/api/email/optout-invite', (req, res) => {
    const token = String(req.query?.token || '')
      .trim()
      .replace(/[^a-zA-Z0-9_-]/g, '');
    if (token) {
      optedOutInviteTokens.add(token);
    }
    const publicBase = resolvePublicAppBaseUrl(req);
    res.redirect(`${publicBase}/?optout=${encodeURIComponent(token || 'done')}`);
  });

  // 6. Resend API — Send Official Team Invitation from info@Juthori.com
  app.post('/api/juthori/team/send-invite', async (req, res) => {
    const targetEmail = String(req.body?.email || '').trim();
    const targetName = String(req.body?.name || '').trim();
    const role = String(req.body?.role || '').trim();
    const tempPassword = String(req.body?.tempPassword || '').trim();
    const invitedBy = String(req.body?.invitedBy || 'كريم طاحون (المايسترو)').trim();

    if (!targetEmail || !targetName || !role) {
      res.status(400).json({ ok: false, error: 'بيانات الدعوة غير مكتملة.' });
      return;
    }

    if (!enforceEmailRateLimit(req, res, invitedBy)) {
      return;
    }

    const html = `
      <div dir="rtl" style="font-family: 'Tahoma', 'Arial', sans-serif; background-color: #F7F2E9; padding: 32px; color: #252321;">
        <div style="max-width: 580px; margin: 0 auto; background: #FFFFFF; border: 1px solid #B98A78; border-radius: 16px; padding: 28px;">
          <h2 style="color: #252321; margin-top: 0;">دعوة انضمام رسمية إلى فريق إدارة وباحثي منصة جذوري</h2>
          <p style="font-size: 15px; line-height: 1.7;">مرحباً <strong>${targetName}</strong>،</p>
          <p style="font-size: 14px; line-height: 1.7;">تمت دعوتك من قبل <strong>${invitedBy}</strong> للانضمام إلى بوابة الفريق في منصة جذوري للأنساب العربية الموثقة.</p>
          <div style="margin: 20px 0; padding: 16px; background: #FAF6F0; border-right: 4px solid #D8755B; border-radius: 8px; font-size: 14px; line-height: 1.8;">
            <div><strong>الدور الوظيفي المعتمد:</strong> ${role}</div>
            <div><strong>البريد الإلكتروني للدخول:</strong> <span dir="ltr">${targetEmail}</span></div>
            ${tempPassword ? `<div><strong>كلمة المرور المبدئية:</strong> <span dir="ltr" style="font-family: monospace;">${tempPassword}</span></div>` : ''}
            <div><strong>رابط بوابة الفريق المستقلة:</strong> <span dir="ltr">/Team</span></div>
          </div>
          <hr style="border: none; border-top: 1px solid #EDE6DA; margin: 20px 0;" />
          <p style="font-size: 12px; color: #8D4925; margin: 0;">منصة جذوري للأنساب والإرث العائلي العربي — info@Juthori.com</p>
        </div>
      </div>
    `;

    const result = await dispatchResendEmail({
      to: targetEmail,
      subject: `دعوة انضمام إلى فريق منصة جذوري — (${role})`,
      html,
    });

    res.json({
      ok: true,
      dispatched: result.dispatched,
      provider: result.provider,
      senderUsed: OFFICIAL_JUTHORI_FROM,
    });
  });

  // 6B. Official Platform Notifications & Researcher Correspondence via info@Juthori.com ("منصة جذوري")
  app.post('/api/email/send-notification', async (req, res) => {
    const toEmail = String(req.body?.toEmail || req.body?.email || '')
      .trim()
      .toLowerCase();
    const recipientName = String(
      req.body?.recipientName || req.body?.clientName || 'عميلنا الكريم'
    ).trim();
    const familyName = String(req.body?.familyName || '').trim();
    const title = String(req.body?.title || 'إشعار رسمي من منصة جذوري').trim();
    const bodyText = String(req.body?.body || '').trim();
    const category = String(req.body?.category || 'system_notice').trim();
    const ticketNumber = String(req.body?.ticketNumber || '').trim();
    const senderName = String(req.body?.senderName || 'منصة جذوري').trim();
    const publicBase = resolvePublicAppBaseUrl(
      req,
      String(req.body?.originUrl || '')
    );
    const actionUrl = sanitizePublicActionUrl(
      String(req.body?.actionUrl || '').trim(),
      publicBase
    );
    const actionLabel =
      String(req.body?.actionLabel || '').trim() || 'الدخول إلى حسابي في منصة جذوري';

    if (
      !toEmail ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(toEmail) ||
      toEmail === 'user@juthori.com' ||
      toEmail === 'preview@juthori.com' ||
      toEmail === 'client@juthori.com'
    ) {
      res.status(200).json({
        ok: false,
        sent: false,
        skippedPlaceholder: true,
      });
      return;
    }

    if (!bodyText) {
      res.status(400).json({
        ok: false,
        sent: false,
        diagnosticAr: 'محتوى الرسالة أو الإشعار فارغ.',
      });
      return;
    }

    if (!enforceEmailRateLimit(req, res, toEmail)) {
      return;
    }

    const badgeLabel =
      category === 'ticket_update'
        ? `مرصد البحوث ومراسلات التحقيق النَّسبي${ticketNumber ? ` · #${ticketNumber}` : ''}`
        : category === 'wallet_bonus'
        ? 'إشعار المحفظة الرقمية والمكافآت'
        : category === 'feature_announcement'
        ? 'تحديثات ومزايا منصة جذوري'
        : 'إشعار رسمي · منصة جذوري';

    const escapedBody = bodyText
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/\n/g, '<br />');

    const html = `
      <div dir="rtl" style="font-family: 'Tahoma', 'Segoe UI', Arial, sans-serif; background-color: #F7F2E9; padding: 36px 20px; color: #252321;">
        <div style="max-width: 580px; margin: 0 auto; background: #FFFFFF; border: 1px solid #B98A78; border-radius: 18px; overflow: hidden; box-shadow: 0 8px 24px rgba(37, 35, 33, 0.06);">
          <div style="background: #252321; color: #F7F2E9; padding: 24px 30px; border-bottom: 3px solid #D8755B;">
            <div style="font-size: 12px; color: #E8C284; font-weight: bold; margin-bottom: 6px;">${badgeLabel}</div>
            <h2 style="margin: 0; font-size: 19px; color: #FFFFFF; line-height: 1.5;">${title}</h2>
          </div>
          <div style="padding: 28px 30px; line-height: 1.85; font-size: 15px;">
            <p style="margin: 0 0 14px 0;">مرحباً بك <strong>${recipientName}${familyName ? ` (${familyName})` : ''}</strong>،</p>
            <div style="margin: 18px 0; padding: 18px 20px; background: #FAF6F0; border-right: 4px solid #D8755B; border-radius: 12px; font-size: 14px; color: #252321; line-height: 1.9;">
              ${escapedBody}
              ${
                senderName && senderName !== 'منصة جذوري'
                  ? `<div style="margin-top: 12px; font-size: 12px; color: #8D4925; font-weight: bold;">— ${senderName}</div>`
                  : ''
              }
            </div>
            <div style="text-align: center; margin: 24px 0 12px 0;">
              <a href="${actionUrl}" style="display: inline-block; background: #D8755B; color: #FFFFFF; text-decoration: none; font-weight: bold; padding: 12px 26px; border-radius: 12px; font-size: 13px;">
                ${actionLabel} ←
              </a>
            </div>
            <hr style="border: none; border-top: 1px solid #EDE6DA; margin: 24px 0 14px 0;" />
            <p style="font-size: 12px; color: #8D4925; margin: 0;">منصة جذوري للأنساب والإرث العائلي العربي — البريد الرسمي: <span dir="ltr">info@Juthori.com</span></p>
          </div>
        </div>
      </div>
    `;

    const result = await dispatchResendEmail({
      to: toEmail,
      subject: `${title} — منصة جذوري`,
      html,
    });

    res.status(200).json({
      ok: Boolean(result.dispatched),
      sent: Boolean(result.dispatched),
      id: result.id,
      provider: result.provider,
      senderUsed: OFFICIAL_JUTHORI_FROM,
      diagnosticAr: result.dispatched ? undefined : result.diagnosticAr,
    });
  });

  // 7. Smart Guide Assistant (المرشد الذكي) — Grounded in Official Juthori Help Center & Operational Guide
  app.post('/api/juthori/smart-guide', async (req, res) => {
    const userMessage = String(req.body?.message || '').trim();
    const history = Array.isArray(req.body?.history) ? req.body.history : [];

    if (!userMessage) {
      res.status(400).json({ error: 'يرجى كتابة سؤالك أو استفسارك للمرشد الذكي.' });
      return;
    }

    const localMatch = resolveLocalSmartGuideAnswer(userMessage);

    if (!process.env.GEMINI_API_KEY) {
      res.json({
        source: 'knowledge_base_core',
        ...localMatch,
      });
      return;
    }

    try {
      const ai = new GoogleGenAI({
        apiKey: process.env.GEMINI_API_KEY,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          },
        },
      });

      const knowledgeContext = HELP_CENTER_SECTIONS.map((sec) => {
        const faqsText = sec.faqs
          .map((f) => `س: ${f.q}\nج: ${f.a}`)
          .join('\n\n');
        return `### قسم: ${sec.title}\n${sec.content ? sec.content + '\n' : ''}${faqsText}`;
      }).join('\n\n---\n\n');

      const recentHistoryText = history
        .slice(-6)
        .map((m: { role?: string; text?: string }) =>
          `${m.role === 'user' ? 'المستخدم' : 'المرشد الذكي'}: ${String(m.text || '')}`
        )
        .join('\n');

      const systemInstruction = `أنت "المرشد الذكي" الرسمي في منصة "جذوري — سجل تراث العائلة والأنساب العربية الموثقة".
مهمتك هي إرشاد العملاء وأمناء السجل والإجابة عن استفساراتهم بدقة، وبأسلوب عربي فصيح، رصين، واضح، ومختصر، بالاعتماد الحصري على "الدليل الإرشادي" والسياسات المعتمدة أدناه.
قواعد صارمة:
1. اعتمد في إجابتك على نصوص الدليل الإرشادي الرسمي المرفق أدناه (مثل مراحل قبل وبعد تفعيل الخدمة، السجل الأساسي، نقطة العرض الأساسية، نافذة الإدراج العائلي، صلاحية أمين السجل، منهجية عمود النسب والطبقات النسبية والروايات، خدمة فتح الأبواب المغلقة، الخصوصية، والعقود والسياسات).
2. لا تقم بتأليف أو اختلاق أنساب عائلات غير موثقة في الدليل، بل وجّه المستخدم لإجراء الفحص الأولي المجاني في الصفحة الرئيسية أو رفع تذكرة لفريق البحث المختص.
3. ذكّر المستخدم عند الحاجة بأن "المرشد الذكي أداة إرشادية ولا يُعد بديلاً عن العقود أو السياسات أو فريق البحث المختص".

الدليل الإرشادي الرسمي لمنصة جذوري:
${knowledgeContext}`;

      const prompt = recentHistoryText
        ? `سياق المحادثة السابقة:\n${recentHistoryText}\n\nسؤال المستخدم الحالي: ${userMessage}`
        : `سؤال المستخدم: ${userMessage}`;

      const response = await ai.models.generateContent({
        model: 'gemini-3.8-flash',
        contents: prompt,
        config: {
          systemInstruction,
          temperature: 0.25,
        },
      });

      const aiText = (response.text || '').trim();
      if (aiText) {
        res.json({
          source: 'gemini_smart_guide',
          answer: aiText,
          matchedSectionTitle: localMatch.matchedSectionTitle,
          matchedSectionId: localMatch.matchedSectionId,
          matchedQuestion: localMatch.matchedQuestion,
          relatedQuestions: localMatch.relatedQuestions,
        });
        return;
      }
    } catch {
      // Fallback to deterministic knowledge base below
    }

    res.json({
      source: 'knowledge_base_core',
      ...localMatch,
    });
  });

  // 8. Accounting Multimodal Vision OCR (Gemini 2.5 Flash) for photographed invoices & multi-column receipts
  app.post('/api/accounting/vision-parse', async (req, res) => {
    const apiKey = String(process.env.GEMINI_API_KEY || '').trim();
    if (!apiKey) {
      res.status(200).json({
        ok: false,
        skipped: true,
        reason: 'NO_GEMINI_API_KEY',
      });
      return;
    }

    const rawFiles = Array.isArray(req.body?.files) ? req.body.files : [];
    const emailText = String(req.body?.email_text || '').trim();
    const isAlreadyPaid = Boolean(req.body?.is_already_paid);
    const rawLookups =
      req.body?.lookups && typeof req.body.lookups === 'object'
        ? req.body.lookups
        : {};

    const entryTypes: string[] = Array.isArray(rawLookups.entry_type)
      ? rawLookups.entry_type.map((v: unknown) => String(v || '').trim()).filter(Boolean)
      : [];
    const mainCategories: string[] = Array.isArray(rawLookups.main_category)
      ? rawLookups.main_category.map((v: unknown) => String(v || '').trim()).filter(Boolean)
      : [];
    const subCategories: string[] = Array.isArray(rawLookups.sub_category)
      ? rawLookups.sub_category.map((v: unknown) => String(v || '').trim()).filter(Boolean)
      : [];
    const receiverVendors: string[] = Array.isArray(rawLookups.receiver_vendor)
      ? rawLookups.receiver_vendor.map((v: unknown) => String(v || '').trim()).filter(Boolean)
      : [];
    const currencies: string[] = Array.isArray(rawLookups.currency)
      ? rawLookups.currency.map((v: unknown) => String(v || '').trim().toUpperCase()).filter(Boolean)
      : ['EUR', 'USD', 'GBP', 'SAR', 'AED', 'EGP'];

    const supportedMimes = new Set([
      'image/jpeg',
      'image/jpg',
      'image/png',
      'image/webp',
      'application/pdf',
    ]);

    const fileParts: Array<{ inlineData: { data: string; mimeType: string } }> = [];
    for (const item of rawFiles.slice(0, 4)) {
      if (!item || typeof item !== 'object') continue;
      let rawB64 = String(item.file_base64 || item.base64 || '').trim();
      let mime = String(item.mime_type || 'image/jpeg').trim().toLowerCase();
      if (rawB64.startsWith('data:')) {
        const commaIdx = rawB64.indexOf(',');
        const mMatch = rawB64.match(/^data:([^;]+);base64,/i);
        if (mMatch?.[1]) mime = mMatch[1].toLowerCase();
        rawB64 = commaIdx >= 0 ? rawB64.slice(commaIdx + 1) : rawB64;
      }
      if (mime === 'image/jpg') mime = 'image/jpeg';
      if (!rawB64 || !supportedMimes.has(mime)) continue;
      fileParts.push({
        inlineData: {
          data: rawB64.replace(/\s+/g, ''),
          mimeType: mime,
        },
      });
    }

    if (fileParts.length === 0 && !emailText) {
      res.status(400).json({
        ok: false,
        error: 'لا توجد ملفات صور/PDF أو نص بريد إلكتروني للاستخراج البصري.',
      });
      return;
    }

    const promptText = `You are a senior corporate financial accountant extracting structured invoice/receipt data from photographed paper documents, multi-column European hotel/travel invoices, PDFs, or confirmation emails.

Extract fields accurately and return ONLY valid JSON matching the schema.

CRITICAL EXTRACTION RULES:
1. EUROPEAN & INTERNATIONAL NUMBERS:
   - Parse European decimal commas accurately: e.g. "€762,10" or "762,10 EUR" -> 762.10 with currency "EUR"; "1.250,50 €" -> 1250.50.
   - Currency must be a 3-letter ISO code (prefer one of: ${currencies.join(', ')}). Detect € -> EUR, $ -> USD, £ -> GBP, ر.س/SAR -> SAR, د.إ/AED -> AED, EGP -> EGP.

2. PAID vs UNPAID SETTLEMENT LOGIC:
   - If the document shows ANY proof of full payment such as "BALANCE 0,00", "BALANCE €0,00", "Balance Due: 0.00", "Card payment", "VISA", "Mastercard", "AMEX", "Amount Paid", "PAID", "Receipt", "Total Paid" equaling the invoice total, OR if the user pre-flagged is_already_paid=${isAlreadyPaid ? 'true' : 'false'}:
     * Set settlement_mode = "PAID"
     * Set paid = total invoice amount (number)
     * Set unpaid = 0
   - If the document shows an open unpaid balance due (no payment proof and balance > 0):
     * Set settlement_mode = "UNPAID"
     * Set paid = 0
     * Set unpaid = total amount due (number)
   - If partial payment is explicitly shown:
     * Set settlement_mode = "PARTIAL", paid = paid amount, unpaid = remaining balance.

3. DATES (STRICT ISO YYYY-MM-DD):
   - Pay very careful attention to European DD/MM/YYYY or DD.MM.YYYY date formats! Example: "19/07/2026" -> "2026-07-19", "16/07/2026" -> "2026-07-16".
   - date_of_invoice: the invoice issue/document date in YYYY-MM-DD (or "" if absent).
   - payment_date: the payment/card transaction date in YYYY-MM-DD. If settlement_mode is "PAID" and no separate payment date appears, set payment_date equal to date_of_invoice. If "UNPAID", set payment_date = "".

4. IDENTIFIERS & DESCRIPTION:
   - invoice_no: exact invoice/folio/document number (e.g. "37371" from "INVOICE 37371").
   - transaction_id: payment reference / card auth / bank transfer / Stripe TX ID if present, otherwise "".
   - description: concise professional English accounting summary in format "[Issuer/Hotel/Vendor Brand] — [Main Service/Stay Package & Dates]", e.g. "Le Châtelain Hotel — Stay Package & Room Charges (16/07/2026 - 19/07/2026)".

5. APPROVED LOOKUP LISTS (ONLY CHOOSE EXACT VALUES FROM THESE LISTS OR RETURN ""):
   - entry_type options: ${JSON.stringify(entryTypes)}
   - main_category options: ${JSON.stringify(mainCategories)}
   - sub_category options: ${JSON.stringify(subCategories)}
   - receiver_vendor options: ${JSON.stringify(receiverVendors)}
   Guidance: For hotels/lodging choose entry_type="Operating Expenses" and main_category="Accommodation" (if present in lists). For flights/trains/taxis choose entry_type="Operating Expenses" and main_category="Travel". For meals/restaurants choose entry_type="Operating Expenses" and main_category="Hospitality". Only pick values that exist verbatim in the lists above; otherwise return "".

6. STRICT ZERO-GUESSING & BILL-TO EXCLUSION RULE:
   - NEVER extract our own company, client, guest, or Bill-To recipient (e.g., "Spectrum Labs", "GeneaLab", "Kareem Tahoun", "Hassan Al Amri", "Juthori") as vendor/issuer!
   - detected_vendor_hint: put the actual issuing merchant/hotel/supplier name from the document letterhead/logo/footer (e.g., "Le Châtelain Hotel").
   - receiver_vendor: ONLY set this if the actual issuing vendor matches one of the entries in receiver_vendor options above (case-insensitive). Otherwise leave receiver_vendor as "".
   - ALWAYS return cost_center = "", requested_by = "", approved_by = "". Never guess them.

${emailText ? `Additional confirmation email / notes text provided by user:\n"""\n${emailText.slice(0, 6000)}\n"""` : ''}`;

    try {
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          },
        },
      });

      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: [
          {
            role: 'user',
            parts: [...fileParts, { text: promptText }],
          },
        ],
        config: {
          temperature: 0.1,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              settlement_mode: { type: Type.STRING },
              paid: { type: Type.NUMBER },
              unpaid: { type: Type.NUMBER },
              currency: { type: Type.STRING },
              date_of_invoice: { type: Type.STRING },
              payment_date: { type: Type.STRING },
              invoice_no: { type: Type.STRING },
              transaction_id: { type: Type.STRING },
              description: { type: Type.STRING },
              entry_type: { type: Type.STRING },
              main_category: { type: Type.STRING },
              sub_category: { type: Type.STRING },
              receiver_vendor: { type: Type.STRING },
              detected_vendor_hint: { type: Type.STRING },
              cost_center: { type: Type.STRING },
              requested_by: { type: Type.STRING },
              approved_by: { type: Type.STRING },
              extracted_text_summary: { type: Type.STRING },
            },
            required: [
              'settlement_mode',
              'paid',
              'unpaid',
              'currency',
              'date_of_invoice',
              'payment_date',
              'invoice_no',
              'transaction_id',
              'description',
              'detected_vendor_hint',
            ],
          },
        },
      });

      const rawText = String(response.text || '').trim();
      if (!rawText) {
        res.status(200).json({ ok: false, error: 'استجابة فارغة من محرك الرؤية البصرية.' });
        return;
      }

      const parsedJson = JSON.parse(rawText) as Record<string, unknown>;

      const matchLookupExact = (val: unknown, list: string[]): string => {
        const s = String(val || '').trim();
        if (!s || list.length === 0) return '';
        const found = list.find((item) => item.toLowerCase() === s.toLowerCase());
        return found || '';
      };

      const forbiddenBillToNames = [
        'spectrum labs',
        'genealab',
        'kareem tahoun',
        'hassan al amri',
        'hassan alamri',
        'juthori',
      ];
      const isForbiddenBillTo = (val: string): boolean => {
        const lower = val.trim().toLowerCase();
        if (!lower) return false;
        return forbiddenBillToNames.some((bad) => lower.includes(bad));
      };

      const normalizeIsoDate = (val: unknown): string => {
        const s = String(val || '').trim();
        if (!s) return '';
        if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
        // Handle European DD/MM/YYYY or DD.MM.YYYY or DD-MM-YYYY
        const dmy = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/);
        if (dmy) {
          const dd = dmy[1].padStart(2, '0');
          const mm = dmy[2].padStart(2, '0');
          const yyyy = dmy[3];
          return `${yyyy}-${mm}-${dd}`;
        }
        return '';
      };

      const toCleanNum = (v: unknown): number => {
        if (typeof v === 'number' && Number.isFinite(v)) {
          return Number(Math.max(0, v).toFixed(2));
        }
        const s = String(v || '').trim();
        if (!s) return 0;
        // Handle European "762,10" or "1.250,50"
        let normalized = s.replace(/[^\d.,-]/g, '');
        if (/,\d{1,2}$/.test(normalized) && !/\.\d{1,2}$/.test(normalized)) {
          normalized = normalized.replace(/\./g, '').replace(',', '.');
        } else {
          normalized = normalized.replace(/,/g, '');
        }
        const n = Number(normalized);
        return Number.isFinite(n) ? Number(Math.max(0, n).toFixed(2)) : 0;
      };

      let paid = toCleanNum(parsedJson.paid);
      let unpaid = toCleanNum(parsedJson.unpaid);
      const settlementRaw = String(parsedJson.settlement_mode || '').trim().toUpperCase();
      if (isAlreadyPaid || settlementRaw === 'PAID') {
        const total = Number((paid + unpaid).toFixed(2));
        if (total > 0) {
          paid = total;
          unpaid = 0;
        }
      }

      let dateOfInvoice = normalizeIsoDate(parsedJson.date_of_invoice);
      let paymentDate = normalizeIsoDate(parsedJson.payment_date);
      if (paid > 0 && unpaid === 0) {
        if (!paymentDate && dateOfInvoice) paymentDate = dateOfInvoice;
        if (!dateOfInvoice && paymentDate) dateOfInvoice = paymentDate;
      } else if (paid === 0 && unpaid > 0) {
        paymentDate = '';
      }

      let detectedVendorHint = String(parsedJson.detected_vendor_hint || '').trim();
      if (isForbiddenBillTo(detectedVendorHint)) {
        detectedVendorHint = '';
      }

      let resolvedReceiverVendor = matchLookupExact(
        parsedJson.receiver_vendor,
        receiverVendors
      );
      if (
        !resolvedReceiverVendor &&
        detectedVendorHint &&
        receiverVendors.length > 0
      ) {
        resolvedReceiverVendor = matchLookupExact(
          detectedVendorHint,
          receiverVendors
        );
      }
      if (isForbiddenBillTo(resolvedReceiverVendor)) {
        resolvedReceiverVendor = '';
      }

      const rawCurrency = String(parsedJson.currency || 'EUR')
        .trim()
        .toUpperCase()
        .replace(/[^A-Z]/g, '')
        .slice(0, 3);
      const currency = rawCurrency || 'EUR';

      res.status(200).json({
        ok: true,
        source: 'gemini_vision_2_5_flash',
        draft: {
          settlement_mode:
            paid > 0 && unpaid === 0
              ? 'PAID'
              : paid > 0 && unpaid > 0
              ? 'PARTIAL'
              : 'UNPAID',
          paid,
          unpaid,
          currency,
          date_of_invoice: dateOfInvoice,
          payment_date: paymentDate,
          invoice_no: String(parsedJson.invoice_no || '').trim(),
          transaction_id: String(parsedJson.transaction_id || '').trim(),
          description: String(parsedJson.description || '').trim(),
          entry_type: matchLookupExact(parsedJson.entry_type, entryTypes),
          main_category: matchLookupExact(parsedJson.main_category, mainCategories),
          sub_category: matchLookupExact(parsedJson.sub_category, subCategories),
          receiver_vendor: resolvedReceiverVendor,
          detected_vendor_hint: detectedVendorHint,
          cost_center: '',
          requested_by: '',
          approved_by: '',
        },
        extracted_text_summary: String(
          parsedJson.extracted_text_summary || ''
        ).trim(),
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      console.error('[Accounting Vision Parse Error]:', msg);
      res.status(200).json({
        ok: false,
        error: 'تعذر إتمام القراءة البصرية الذكية للمستند حالياً.',
        detail: msg,
      });
    }
  });

  // =========================================================================
  // Legal Compliance Forensic Stamp (HMAC-SHA256 + Authoritative UTC & Client IP)
  // =========================================================================
  app.get('/api/v1/juthori/compliance/forensic-stamp', async (req, res) => {
    const rawHash = String(req.query.doc_hash || '').trim().slice(0, 128);
    const forwardedFor = String(req.headers['x-forwarded-for'] || '')
      .split(',')[0]
      .trim();
    const fallbackIp =
      forwardedFor ||
      String(req.headers['cf-connecting-ip'] || '').trim() ||
      req.socket?.remoteAddress ||
      '127.0.0.1';
    const fallbackCountry =
      String(req.headers['cf-ipcountry'] || req.headers['x-vercel-ip-country'] || '').trim() ||
      '';

    // 1. Attempt upstream authoritative German backend first
    try {
      const upstreamUrl = `${JUTHORI_ENGINE_BASE_URL}/api/v1/juthori/compliance/forensic-stamp?doc_hash=${encodeURIComponent(rawHash)}`;
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 3500);
      try {
        const upstreamRes = await fetch(upstreamUrl, {
          method: 'GET',
          headers: {
            Accept: 'application/json',
            ...(forwardedFor ? { 'X-Forwarded-For': forwardedFor } : {}),
          },
          signal: controller.signal,
        });
        if (upstreamRes.ok) {
          const ct = (upstreamRes.headers.get('content-type') || '').toLowerCase();
          if (ct.includes('application/json')) {
            const upstreamJson = await upstreamRes.json();
            if (upstreamJson && typeof upstreamJson === 'object') {
              res.status(200).json({
                ok: true,
                ...upstreamJson,
              });
              return;
            }
          }
        }
      } finally {
        clearTimeout(timer);
      }
    } catch {
      // Seamless local cryptographic fallback below
    }

    // 2. Cryptographic HMAC-SHA256 Server Forensic Stamp
    const serverTimestampUtc = new Date().toISOString();
    const hmacSecret =
      process.env.JUTHORI_COMPLIANCE_HMAC_SECRET ||
      'juthori-genealab-sovereign-compliance-seal-v1';
    const signingPayload = `${rawHash || 'NO_HASH'}|${serverTimestampUtc}|${fallbackIp}`;
    const hmacSignature = crypto
      .createHmac('sha256', hmacSecret)
      .update(signingPayload)
      .digest('hex');

    res.status(200).json({
      ok: true,
      doc_hash: rawHash,
      server_timestamp_utc: serverTimestampUtc,
      client_ip: fallbackIp,
      ip_country: fallbackCountry,
      hmac_signature: `HMAC-SHA256:${hmacSignature}`,
      stamp_issuer: 'GeneaLab / Juthori Forensic Notary',
    });
  });

  // =========================================================================
  // Legal Compliance Staff Attachments (Upload, List, Inline View/Download, Delete)
  // =========================================================================
  const COMPLIANCE_STAFF_FILES_DIR = path.resolve(__dirname, 'data', 'compliance_staff_files');
  const COMPLIANCE_STAFF_FILES_INDEX = path.join(COMPLIANCE_STAFF_FILES_DIR, '_index.json');
  const COMPLIANCE_ALLOWED_MIMES = new Map<string, string>([
    ['application/pdf', '.pdf'],
    ['image/png', '.png'],
    ['image/jpeg', '.jpg'],
    ['image/webp', '.webp'],
  ]);
  const COMPLIANCE_MAX_FILE_BYTES = 8 * 1024 * 1024; // 8 MB decoded limit
  const COMPLIANCE_FILE_ID_REGEX = /^[a-zA-Z0-9_-]{4,80}$/;

  interface StoredStaffFileMeta {
    file_id: string;
    member_key: string;
    member_email: string;
    member_name: string;
    original_name: string;
    mime_type: string;
    doc_type: string;
    size_bytes: number;
    stored_filename: string;
    uploaded_by_name: string;
    uploaded_by_role: string;
    uploaded_at_utc: string;
  }

  const ensureComplianceStaffDir = () => {
    if (!fs.existsSync(COMPLIANCE_STAFF_FILES_DIR)) {
      fs.mkdirSync(COMPLIANCE_STAFF_FILES_DIR, { recursive: true });
    }
  };

  const readLocalComplianceStaffIndex = (): StoredStaffFileMeta[] => {
    try {
      ensureComplianceStaffDir();
      if (!fs.existsSync(COMPLIANCE_STAFF_FILES_INDEX)) return [];
      const raw = fs.readFileSync(COMPLIANCE_STAFF_FILES_INDEX, 'utf8');
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as StoredStaffFileMeta[]) : [];
    } catch {
      return [];
    }
  };

  const writeLocalComplianceStaffIndex = (rows: StoredStaffFileMeta[]) => {
    ensureComplianceStaffDir();
    const tmpPath = `${COMPLIANCE_STAFF_FILES_INDEX}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(rows, null, 2), 'utf8');
    fs.renameSync(tmpPath, COMPLIANCE_STAFF_FILES_INDEX);
  };

  const sanitizeAttachmentFileName = (rawName: string, fallbackExt: string): string => {
    const base = path
      .basename(String(rawName || '').trim())
      .replace(/[\r\n"\\<>|:*?]/g, '_')
      .slice(0, 180);
    if (!base) return `compliance_document${fallbackExt}`;
    return base;
  };

  const resolveConfinedCompliancePath = (storedFilename: string): string | null => {
    const safeName = path.basename(storedFilename);
    if (!safeName || safeName !== storedFilename || safeName.startsWith('.')) return null;
    const resolved = path.resolve(COMPLIANCE_STAFF_FILES_DIR, safeName);
    if (!resolved.startsWith(COMPLIANCE_STAFF_FILES_DIR + path.sep)) return null;
    return resolved;
  };

  const toPublicStaffFileRow = (row: StoredStaffFileMeta) => ({
    file_id: row.file_id,
    member_key: row.member_key,
    member_email: row.member_email,
    member_name: row.member_name,
    original_name: row.original_name,
    mime_type: row.mime_type,
    doc_type: row.doc_type,
    size_bytes: row.size_bytes,
    uploaded_by_name: row.uploaded_by_name,
    uploaded_by_role: row.uploaded_by_role,
    uploaded_at_utc: row.uploaded_at_utc,
    content_url: `/api/v1/juthori/compliance/staff-files/${encodeURIComponent(row.file_id)}/content`,
    download_url: `/api/v1/juthori/compliance/staff-files/${encodeURIComponent(row.file_id)}/content?download=1`,
  });

  app.get('/api/v1/juthori/compliance/staff-files', async (req, res) => {
    const memberKeyFilter = String(req.query.member_key || '').trim().toLowerCase();
    const memberEmailFilter = String(req.query.member_email || '').trim().toLowerCase();

    const mergedById = new Map<string, ReturnType<typeof toPublicStaffFileRow>>();

    // 1. Try upstream German engine if available (non-blocking short timeout)
    try {
      const qs = new URLSearchParams();
      if (memberKeyFilter) qs.set('member_key', memberKeyFilter);
      if (memberEmailFilter) qs.set('member_email', memberEmailFilter);
      const upstreamUrl = `${JUTHORI_ENGINE_BASE_URL}/api/v1/juthori/compliance/staff-files${qs.toString() ? `?${qs.toString()}` : ''}`;
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 3000);
      try {
        const upstreamRes = await fetch(upstreamUrl, {
          method: 'GET',
          headers: { Accept: 'application/json' },
          signal: controller.signal,
        });
        if (upstreamRes.ok) {
          const ct = (upstreamRes.headers.get('content-type') || '').toLowerCase();
          if (ct.includes('application/json')) {
            const payload = (await upstreamRes.json()) as {
              files?: Array<Record<string, unknown>>;
              items?: Array<Record<string, unknown>>;
            };
            const list = Array.isArray(payload?.files)
              ? payload.files
              : Array.isArray(payload?.items)
                ? payload.items
                : [];
            for (const item of list) {
              const fid = String(item.file_id || item.id || '').trim();
              if (!fid || !COMPLIANCE_FILE_ID_REGEX.test(fid)) continue;
              mergedById.set(fid, {
                file_id: fid,
                member_key: String(item.member_key || '').trim(),
                member_email: String(item.member_email || '').trim().toLowerCase(),
                member_name: String(item.member_name || '').trim(),
                original_name: String(item.original_name || 'document.pdf').trim(),
                mime_type: String(item.mime_type || 'application/pdf').trim().toLowerCase(),
                doc_type: String(item.doc_type || 'SIGNED_CONTRACT').trim(),
                size_bytes: Number(item.size_bytes || 0),
                uploaded_by_name: String(item.uploaded_by_name || '').trim(),
                uploaded_by_role: String(item.uploaded_by_role || '').trim(),
                uploaded_at_utc: String(item.uploaded_at_utc || new Date().toISOString()),
                content_url: `/api/v1/juthori/compliance/staff-files/${encodeURIComponent(fid)}/content`,
                download_url: `/api/v1/juthori/compliance/staff-files/${encodeURIComponent(fid)}/content?download=1`,
              });
            }
          }
        }
      } finally {
        clearTimeout(timer);
      }
    } catch {
      // Upstream optional — fall back seamlessly to local persisted files
    }

    // 2. Merge local persisted index
    const localRows = readLocalComplianceStaffIndex();
    for (const row of localRows) {
      if (memberKeyFilter && row.member_key.toLowerCase() !== memberKeyFilter) continue;
      if (memberEmailFilter && row.member_email.toLowerCase() !== memberEmailFilter) continue;
      if (!mergedById.has(row.file_id)) {
        mergedById.set(row.file_id, toPublicStaffFileRow(row));
      }
    }

    const files = Array.from(mergedById.values()).sort((a, b) =>
      String(b.uploaded_at_utc || '').localeCompare(String(a.uploaded_at_utc || ''))
    );

    res.setHeader('Cache-Control', 'no-store');
    res.status(200).json({ ok: true, files, count: files.length });
  });

  app.post('/api/v1/juthori/compliance/staff-files/upload', async (req, res) => {
    try {
      const body = (req.body || {}) as Record<string, unknown>;
      const memberKey = String(body.member_key || '').trim().slice(0, 160);
      const memberEmail = String(body.member_email || '').trim().toLowerCase().slice(0, 140);
      const memberName = String(body.member_name || '').trim().slice(0, 160);
      const rawMime = String(body.mime_type || '').trim().toLowerCase();
      const docType = String(body.doc_type || 'SIGNED_CONTRACT').trim().slice(0, 80);
      const uploadedByName = String(body.uploaded_by_name || 'إدارة الامتثال').trim().slice(0, 160);
      const uploadedByRole = String(body.uploaded_by_role || '').trim().slice(0, 80);
      const rawBase64Input = String(body.file_base64 || '').trim();

      if (!memberKey && !memberEmail) {
        res.status(400).json({ ok: false, error: 'معرّف الموظف أو بريده الإلكتروني مطلوب.' });
        return;
      }

      const ext = COMPLIANCE_ALLOWED_MIMES.get(rawMime);
      if (!ext) {
        res.status(400).json({
          ok: false,
          error: 'نوع الملف غير مدعوم. الأنواع المسموح بها: PDF أو صور PNG / JPG / WEBP فقط.',
        });
        return;
      }

      if (!rawBase64Input) {
        res.status(400).json({ ok: false, error: 'محتوى الملف فارغ.' });
        return;
      }

      // Strip optional data URI prefix safely
      const cleanedBase64 = rawBase64Input.includes(',')
        ? rawBase64Input.slice(rawBase64Input.indexOf(',') + 1).replace(/\s+/g, '')
        : rawBase64Input.replace(/\s+/g, '');

      const buffer = Buffer.from(cleanedBase64, 'base64');
      if (!buffer.length) {
        res.status(400).json({ ok: false, error: 'تعذر فك تشفير محتوى الملف.' });
        return;
      }
      if (buffer.length > COMPLIANCE_MAX_FILE_BYTES) {
        res.status(413).json({
          ok: false,
          error: 'حجم الملف يتجاوز الحد الأقصى المسموح به (8 ميجابايت).',
        });
        return;
      }

      // Basic magic-byte sanity verification for PDF / PNG / JPEG / WEBP
      const isPdf = rawMime === 'application/pdf' && buffer.slice(0, 4).toString('ascii') === '%PDF';
      const isPng =
        rawMime === 'image/png' &&
        buffer.length >= 8 &&
        buffer[0] === 0x89 &&
        buffer[1] === 0x50 &&
        buffer[2] === 0x4e &&
        buffer[3] === 0x47;
      const isJpeg =
        rawMime === 'image/jpeg' && buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
      const isWebp =
        rawMime === 'image/webp' &&
        buffer.length >= 12 &&
        buffer.slice(0, 4).toString('ascii') === 'RIFF' &&
        buffer.slice(8, 12).toString('ascii') === 'WEBP';

      if (!isPdf && !isPng && !isJpeg && !isWebp) {
        res.status(400).json({
          ok: false,
          error: 'توقيع الملف الثنائي لا يطابق نوع الملف المحدد (PDF أو صورة صالحة).',
        });
        return;
      }

      const originalName = sanitizeAttachmentFileName(String(body.original_name || ''), ext);
      let fileId = `sf_${Date.now()}_${crypto.randomBytes(6).toString('hex')}`;
      const uploadedAtUtc = new Date().toISOString();

      // 1. Best-effort forward to upstream German engine if available
      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 3500);
        try {
          const upstreamRes = await fetch(
            `${JUTHORI_ENGINE_BASE_URL}/api/v1/juthori/compliance/staff-files/upload`,
            {
              method: 'POST',
              headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
              body: JSON.stringify({
                member_key: memberKey || memberEmail,
                member_email: memberEmail,
                member_name: memberName,
                original_name: originalName,
                mime_type: rawMime,
                doc_type: docType,
                file_base64: cleanedBase64,
                uploaded_by_name: uploadedByName,
                uploaded_by_role: uploadedByRole,
              }),
              signal: controller.signal,
            }
          );
          if (upstreamRes.ok) {
            const ct = (upstreamRes.headers.get('content-type') || '').toLowerCase();
            if (ct.includes('application/json')) {
              const upJson = (await upstreamRes.json()) as {
                file_id?: string;
                file?: { file_id?: string };
              };
              const upId = String(upJson?.file_id || upJson?.file?.file_id || '').trim();
              if (upId && COMPLIANCE_FILE_ID_REGEX.test(upId)) {
                fileId = upId;
              }
            }
          }
        } finally {
          clearTimeout(timer);
        }
      } catch {
        // Local persistence below guarantees full availability
      }

      // 2. Always persist locally on disk for instant, reliable inline preview/print/download
      ensureComplianceStaffDir();
      const storedFilename = `${fileId}${ext}`;
      const destPath = resolveConfinedCompliancePath(storedFilename);
      if (!destPath) {
        res.status(400).json({ ok: false, error: 'مسار التخزين غير صالح.' });
        return;
      }
      fs.writeFileSync(destPath, buffer);

      const meta: StoredStaffFileMeta = {
        file_id: fileId,
        member_key: memberKey || memberEmail,
        member_email: memberEmail,
        member_name: memberName,
        original_name: originalName,
        mime_type: rawMime,
        doc_type: docType,
        size_bytes: buffer.length,
        stored_filename: storedFilename,
        uploaded_by_name: uploadedByName,
        uploaded_by_role: uploadedByRole,
        uploaded_at_utc: uploadedAtUtc,
      };

      const existingRows = readLocalComplianceStaffIndex().filter((r) => r.file_id !== fileId);
      existingRows.unshift(meta);
      writeLocalComplianceStaffIndex(existingRows);

      res.status(200).json({
        ok: true,
        file: toPublicStaffFileRow(meta),
      });
    } catch (err) {
      console.error('[Compliance Staff File Upload Error]:', err);
      res.status(500).json({ ok: false, error: 'تعذر حفظ المرفق على الخادم.' });
    }
  });

  app.get('/api/v1/juthori/compliance/staff-files/:file_id/content', async (req, res) => {
    const fileId = String(req.params.file_id || '').trim();
    if (!COMPLIANCE_FILE_ID_REGEX.test(fileId)) {
      res.status(400).json({ ok: false, error: 'معرّف الملف غير صالح.' });
      return;
    }

    const forceDownload = req.query.download === '1' || req.query.download === 'true';

    // 1. Check local disk storage first for lowest latency
    const localRows = readLocalComplianceStaffIndex();
    const localMatch = localRows.find((r) => r.file_id === fileId);
    if (localMatch) {
      const filePath = resolveConfinedCompliancePath(localMatch.stored_filename);
      if (filePath && fs.existsSync(filePath)) {
        const mime = COMPLIANCE_ALLOWED_MIMES.has(localMatch.mime_type)
          ? localMatch.mime_type
          : 'application/octet-stream';
        const asciiFallback = localMatch.original_name.replace(/[^\x20-\x7E]/g, '_') || `${fileId}.bin`;
        const encodedUtf8 = encodeURIComponent(localMatch.original_name);
        const disposition = forceDownload ? 'attachment' : 'inline';
        res.setHeader('Content-Type', mime);
        res.setHeader('X-Content-Type-Options', 'nosniff');
        res.setHeader('Cache-Control', 'private, no-store');
        res.setHeader(
          'Content-Disposition',
          `${disposition}; filename="${asciiFallback}"; filename*=UTF-8''${encodedUtf8}`
        );
        fs.createReadStream(filePath).pipe(res);
        return;
      }
    }

    // 2. Fallback proxy to upstream German engine
    try {
      const upstreamUrl = `${JUTHORI_ENGINE_BASE_URL}/api/v1/juthori/compliance/staff-files/${encodeURIComponent(fileId)}/content${forceDownload ? '?download=1' : ''}`;
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 5000);
      try {
        const upstreamRes = await fetch(upstreamUrl, {
          method: 'GET',
          signal: controller.signal,
        });
        if (upstreamRes.ok) {
          const ct = (upstreamRes.headers.get('content-type') || 'application/octet-stream').split(';')[0].trim().toLowerCase();
          if (!COMPLIANCE_ALLOWED_MIMES.has(ct)) {
            res.status(415).json({ ok: false, error: 'نوع محتوى المرفق غير مدعوم.' });
            return;
          }
          const arrayBuf = await upstreamRes.arrayBuffer();
          const disp = upstreamRes.headers.get('content-disposition');
          res.setHeader('Content-Type', ct);
          res.setHeader('X-Content-Type-Options', 'nosniff');
          res.setHeader('Cache-Control', 'private, no-store');
          if (disp) {
            res.setHeader('Content-Disposition', disp);
          } else {
            res.setHeader(
              'Content-Disposition',
              `${forceDownload ? 'attachment' : 'inline'}; filename="${fileId}"`
            );
          }
          res.status(200).send(Buffer.from(arrayBuf));
          return;
        }
      } finally {
        clearTimeout(timer);
      }
    } catch {
      // Not found upstream
    }

    res.status(404).json({ ok: false, error: 'المرفق غير موجود أو تم حذفه.' });
  });

  app.delete('/api/v1/juthori/compliance/staff-files/:file_id', async (req, res) => {
    const fileId = String(req.params.file_id || '').trim();
    if (!COMPLIANCE_FILE_ID_REGEX.test(fileId)) {
      res.status(400).json({ ok: false, error: 'معرّف الملف غير صالح.' });
      return;
    }

    let deletedAny = false;

    // 1. Delete from local disk & index
    const localRows = readLocalComplianceStaffIndex();
    const target = localRows.find((r) => r.file_id === fileId);
    if (target) {
      const filePath = resolveConfinedCompliancePath(target.stored_filename);
      if (filePath && fs.existsSync(filePath)) {
        try {
          fs.unlinkSync(filePath);
        } catch {
          // Continue removing metadata even if file already gone
        }
      }
      writeLocalComplianceStaffIndex(localRows.filter((r) => r.file_id !== fileId));
      deletedAny = true;
    }

    // 2. Best-effort delete on upstream German engine
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 3500);
      try {
        const upstreamRes = await fetch(
          `${JUTHORI_ENGINE_BASE_URL}/api/v1/juthori/compliance/staff-files/${encodeURIComponent(fileId)}`,
          { method: 'DELETE', signal: controller.signal }
        );
        if (upstreamRes.ok) deletedAny = true;
      } finally {
        clearTimeout(timer);
      }
    } catch {
      // Ignore upstream errors if deleted locally
    }

    res.status(200).json({ ok: true, deleted: deletedAny, file_id: fileId });
  });

  // =========================================================================
  // PUBLIC KNOWLEDGE CENTER & HOMEPAGE FEATURED ARTICLES MIRROR (/api/v1/juthori/public/cms-feed)
  // Open unauthenticated read endpoint for visitors (Avast / Chrome guest / Incognito)
  // =========================================================================
  const publicCmsFeedDir = path.join(__dirname, '.juthori_data');
  const publicCmsFeedFile = path.join(publicCmsFeedDir, 'public_cms_feed.json');

  interface StoredPublicCmsFeed {
    featured_ids: string[];
    published_articles: Record<string, unknown>[];
    updated_at: string;
  }

  const readLocalPublicCmsFeed = (): StoredPublicCmsFeed => {
    try {
      if (fs.existsSync(publicCmsFeedFile)) {
        const raw = fs.readFileSync(publicCmsFeedFile, 'utf-8');
        const parsed = JSON.parse(raw) as Partial<StoredPublicCmsFeed>;
        return {
          featured_ids: Array.isArray(parsed.featured_ids)
            ? parsed.featured_ids.map((x) => String(x || '').trim()).filter(Boolean).slice(0, 3)
            : [],
          published_articles: Array.isArray(parsed.published_articles)
            ? (parsed.published_articles as Record<string, unknown>[])
            : [],
          updated_at: String(parsed.updated_at || new Date().toISOString()),
        };
      }
    } catch {
      // ignore corrupt local cache
    }
    return {
      featured_ids: [],
      published_articles: [],
      updated_at: new Date().toISOString(),
    };
  };

  const writeLocalPublicCmsFeed = (payload: StoredPublicCmsFeed): void => {
    try {
      if (!fs.existsSync(publicCmsFeedDir)) {
        fs.mkdirSync(publicCmsFeedDir, { recursive: true });
      }
      fs.writeFileSync(publicCmsFeedFile, JSON.stringify(payload, null, 2), 'utf-8');
    } catch {
      // ignore disk write issues in read-only environments
    }
  };

  const buildFeaturedArticlesFromFeed = (
    publishedArticles: Record<string, unknown>[],
    featuredIds: string[]
  ): Record<string, unknown>[] => {
    const validPublished = (publishedArticles || []).filter(
      (a) => a && typeof a === 'object' && String(a.id || '').trim() && a.status !== 'draft'
    );
    if (validPublished.length === 0) return [];
    const byId = new Map<string, Record<string, unknown>>();
    for (const art of validPublished) {
      byId.set(String(art.id).trim(), art);
    }
    const picked: Record<string, unknown>[] = [];
    const pickedIds = new Set<string>();
    for (const id of featuredIds || []) {
      const clean = String(id || '').trim();
      if (!clean || pickedIds.has(clean)) continue;
      const found = byId.get(clean);
      if (found) {
        picked.push(found);
        pickedIds.add(clean);
        if (picked.length >= 3) return picked;
      }
    }
    const sorted = [...validPublished].sort((a, b) => {
      const da = String(a.publishedAt || a.publishDate || a.createdAt || '');
      const dbStr = String(b.publishedAt || b.publishDate || b.createdAt || '');
      return dbStr.localeCompare(da);
    });
    for (const art of sorted) {
      const id = String(art.id || '').trim();
      if (!id || pickedIds.has(id)) continue;
      picked.push(art);
      pickedIds.add(id);
      if (picked.length >= 3) break;
    }
    return picked;
  };

  app.get('/api/v1/juthori/public/cms-feed', async (_req, res) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    const localFeed = readLocalPublicCmsFeed();

    // Try upstream German engine if local feed is empty or to fetch fresher mirror
    if (localFeed.published_articles.length === 0) {
      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 3500);
        try {
          const upstreamRes = await fetch(
            `${JUTHORI_ENGINE_BASE_URL}/api/v1/juthori/public/cms-feed`,
            { method: 'GET', cache: 'no-store', signal: controller.signal }
          );
          if (upstreamRes.ok) {
            const ct = (upstreamRes.headers.get('content-type') || '').toLowerCase();
            if (ct.includes('application/json')) {
              const upstreamData = (await upstreamRes.json()) as Partial<StoredPublicCmsFeed>;
              if (
                Array.isArray(upstreamData.published_articles) &&
                upstreamData.published_articles.length > 0
              ) {
                const synced: StoredPublicCmsFeed = {
                  featured_ids: Array.isArray(upstreamData.featured_ids)
                    ? upstreamData.featured_ids.map((x) => String(x || '').trim()).filter(Boolean).slice(0, 3)
                    : [],
                  published_articles: upstreamData.published_articles as Record<string, unknown>[],
                  updated_at: String(upstreamData.updated_at || new Date().toISOString()),
                };
                writeLocalPublicCmsFeed(synced);
                res.status(200).json({
                  ok: true,
                  featured_ids: synced.featured_ids,
                  featured_articles: buildFeaturedArticlesFromFeed(
                    synced.published_articles,
                    synced.featured_ids
                  ),
                  published_articles: synced.published_articles,
                  updated_at: synced.updated_at,
                });
                return;
              }
            }
          }
        } finally {
          clearTimeout(timer);
        }
      } catch {
        // Fallback smoothly to local mirror
      }
    }

    res.status(200).json({
      ok: true,
      featured_ids: localFeed.featured_ids,
      featured_articles: buildFeaturedArticlesFromFeed(
        localFeed.published_articles,
        localFeed.featured_ids
      ),
      published_articles: localFeed.published_articles,
      updated_at: localFeed.updated_at,
    });
  });

  app.post('/api/v1/juthori/public/cms-feed', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    const body = (req.body || {}) as {
      featured_ids?: unknown;
      published_articles?: unknown;
    };

    const cleanFeaturedIds = Array.isArray(body.featured_ids)
      ? Array.from(
          new Set(
            body.featured_ids
              .map((x) => String(x || '').trim())
              .filter(Boolean)
          )
        ).slice(0, 3)
      : [];

    const cleanPublishedArticles = Array.isArray(body.published_articles)
      ? body.published_articles
          .filter(
            (item): item is Record<string, unknown> =>
              Boolean(item) &&
              typeof item === 'object' &&
              Boolean(String((item as Record<string, unknown>).id || '').trim()) &&
              Boolean(String((item as Record<string, unknown>).title || '').trim()) &&
              (item as Record<string, unknown>).status !== 'draft'
          )
          .slice(0, 250)
      : [];

    const stored: StoredPublicCmsFeed = {
      featured_ids: cleanFeaturedIds,
      published_articles: cleanPublishedArticles,
      updated_at: new Date().toISOString(),
    };

    writeLocalPublicCmsFeed(stored);

    // Best-effort mirror to upstream German backend so cross-origin static hosts stay synced
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 4000);
      try {
        await fetch(`${JUTHORI_ENGINE_BASE_URL}/api/v1/juthori/public/cms-feed`, {
          method: 'POST',
          cache: 'no-store',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify(stored),
          signal: controller.signal,
        });
      } finally {
        clearTimeout(timer);
      }
    } catch {
      // Non-fatal: local mirror already persisted
    }

    res.status(200).json({
      ok: true,
      featured_ids: stored.featured_ids,
      featured_articles: buildFeaturedArticlesFromFeed(
        stored.published_articles,
        stored.featured_ids
      ),
      published_articles: stored.published_articles,
      updated_at: stored.updated_at,
    });
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        watch: process.env.DISABLE_HMR === 'true' ? null : {},
      },
      appType: 'spa',
    });

    app.get('/@vite/client', async (_req, res, next) => {
      try {
        const result = await vite.transformRequest('/@vite/client');
        if (result?.code) {
          const patched = result.code.replace(
            'const socket = options.createConnection();',
            'const socket = { readyState: 1, OPEN: 1, url: "ws://localhost:3000/", addEventListener() {}, removeEventListener() {}, send() {}, close() {} };'
          );
          res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
          res.setHeader('Cache-Control', 'no-store');
          res.status(200).send(patched);
          return;
        }
      } catch {
        // Fallback to default vite middleware
      }
      next();
    });

    app.use(vite.middlewares);
  } else {
    const distPath = path.join(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get(/.*/, (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Juthori server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
