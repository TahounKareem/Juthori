import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  ChevronDown,
  ChevronUp,
  Code2,
  Copy,
  Loader2,
  Plug,
  RefreshCw,
  Server,
  X,
} from 'lucide-react';
import { GERMAN_ENGINE_BASE_URL } from '../utils/lineageEngine';
import {
  JUTHORI_API_TIMEOUT_MS,
  JUTHORI_BACKEND_HTTPS_URL,
  fetchJuthoriWithTimeout,
  isJuthoriEnvUrlConfigured,
  safeParseJsonResponse,
} from '../config/juthoriApiConfig';

interface DiagnosticEndpointInfo {
  id: string;
  method: string;
  proxyPath: string;
  upstreamUrl: string;
  purposeAr: string;
}

interface LiveProbeResult {
  ok: boolean;
  httpStatus: number | null;
  latencyMs: number;
  rawPayload: unknown;
  errorMessage: string | null;
}

interface LiveBackendEndpointInspectorModalProps {
  isOpen: boolean;
  onClose: () => void;
}

function buildEndpointsInventory(base: string): DiagnosticEndpointInfo[] {
  return [
    {
      id: 'adam_tree_stats',
      method: 'GET',
      proxyPath: '/api/v1/juthori/adam-tree/stats',
      upstreamUrl: `${base}/api/v1/juthori/adam-tree/stats`,
      purposeAr: 'إحصائيات شجرة آدم الحية وفحص جاهزية السيرفر',
    },
    {
      id: 'lineage_search',
      method: 'POST',
      proxyPath: '/api/v1/juthori/lineage-search',
      upstreamUrl: `${base}/api/v1/juthori/lineage-search`,
      purposeAr: 'محرك البحث الرئيسي في سلاسل الأنساب واسترجاع مصادر ألفا',
    },
    {
      id: 'sources_registry_search',
      method: 'GET',
      proxyPath: '/api/v1/juthori/sources-registry/search',
      upstreamUrl: `${base}/api/v1/juthori/sources-registry/search`,
      purposeAr: 'فهرس المصادر الموحّد (آدم برايم ومكتبة جذوري)',
    },
    {
      id: 'sources_resolve_pdf',
      method: 'POST',
      proxyPath: '/api/v1/juthori/sources-registry/resolve-pdf',
      upstreamUrl: `${base}/api/v1/juthori/sources-registry/resolve-pdf`,
      purposeAr: 'جلب بيانات الطبعة والمجلدات الفريدة وفارق الترقيم المحفوظ',
    },
    {
      id: 'sources_page_image',
      method: 'GET',
      proxyPath: '/api/v1/juthori/sources-registry/page-image',
      upstreamUrl: `${base}/api/v1/juthori/sources-registry/page-image`,
      purposeAr: 'تصيير صور صفحات المخطوطات مع إحداثيات التظليل التلقائي',
    },
    {
      id: 'adam_tree_search',
      method: 'POST',
      proxyPath: '/api/v1/juthori/adam-tree/search',
      upstreamUrl: `${base}/api/v1/juthori/adam-tree/search`,
      purposeAr: 'البحث الحي في عقد شجرة آدم',
    },
    {
      id: 'adam_tree_update',
      method: 'POST',
      proxyPath: '/api/v1/juthori/adam-tree/update-node',
      upstreamUrl: `${base}/api/v1/juthori/adam-tree/update-node`,
      purposeAr: 'تحديث وتوثيق بيانات عقدة في شجرة آدم',
    },
    {
      id: 'lake4_dispatched',
      method: 'GET',
      proxyPath: '/api/v1/juthori/lake4/sovereign-dispatched-sources',
      upstreamUrl: `${base}/api/v1/juthori/lake4/sovereign-dispatched-sources`,
      purposeAr: 'تتبع المصادر الموجهة إلى منجم التفريغ الآلي (Data Lake 4)',
    },
    {
      id: 'auto_generate_p3',
      method: 'GET',
      proxyPath: '/api/v1/juthori/tickets/auto-generate-p3',
      upstreamUrl: `${base}/api/v1/juthori/tickets/auto-generate-p3`,
      purposeAr: 'توليد دفعات مهام الإثراء الاستباقي لشجرة آدم',
    },
  ];
}

export const LiveBackendEndpointInspectorModal: React.FC<
  LiveBackendEndpointInspectorModalProps
> = ({ isOpen, onClose }) => {
  const baseUrl = JUTHORI_BACKEND_HTTPS_URL || GERMAN_ENGINE_BASE_URL;
  const envConfigured = isJuthoriEnvUrlConfigured();
  const endpoints = buildEndpointsInventory(baseUrl);

  const [statsProbe, setStatsProbe] = useState<LiveProbeResult | null>(null);
  const [registryProbe, setRegistryProbe] = useState<LiveProbeResult | null>(
    null
  );
  const [isProbing, setIsProbing] = useState(false);
  const [showRawJson, setShowRawJson] = useState(false);
  const [showEndpointsTable, setShowEndpointsTable] = useState(true);
  const [copyNotice, setCopyNotice] = useState<string | null>(null);

  const runLiveProbe = useCallback(async () => {
    setIsProbing(true);
    const probeEndpoint = async (path: string): Promise<LiveProbeResult> => {
      const started = performance.now();
      try {
        const res = await fetchJuthoriWithTimeout(`${baseUrl}${path}`, {
          method: 'GET',
          timeoutMs: Math.min(JUTHORI_API_TIMEOUT_MS, 12000),
        });
        const latencyMs = Math.round(performance.now() - started);
        const parsed = await safeParseJsonResponse(res);
        return {
          ok: parsed.ok,
          httpStatus: parsed.status,
          latencyMs,
          rawPayload: parsed.data,
          errorMessage: parsed.ok ? null : parsed.error || `HTTP ${res.status}`,
        };
      } catch (err) {
        return {
          ok: false,
          httpStatus: null,
          latencyMs: Math.round(performance.now() - started),
          rawPayload: null,
          errorMessage:
            err instanceof Error ? err.message : 'تعذر الاتصال بالسيرفر',
        };
      }
    };

    try {
      const [statsRes, regRes] = await Promise.all([
        probeEndpoint('/api/v1/juthori/adam-tree/stats'),
        probeEndpoint('/api/v1/juthori/sources-registry/search?limit=5'),
      ]);
      setStatsProbe(statsRes);
      setRegistryProbe(regRes);
    } finally {
      setIsProbing(false);
    }
  }, [baseUrl]);

  useEffect(() => {
    if (isOpen) {
      void runLiveProbe();
    }
  }, [isOpen, runLiveProbe]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleCopyJson = async () => {
    try {
      await navigator.clipboard.writeText(
        JSON.stringify(
          {
            stats: statsProbe?.rawPayload ?? null,
            sourcesRegistry: registryProbe?.rawPayload ?? null,
          },
          null,
          2
        )
      );
      setCopyNotice('تم نسخ الاستجابة الخام ✓');
      window.setTimeout(() => setCopyNotice(null), 2500);
    } catch {
      setCopyNotice('تعذر النسخ إلى الحافظة');
    }
  };

  return (
    <div
      data-testid="live-backend-endpoint-inspector-modal"
      role="dialog"
      aria-modal="true"
      aria-label="فحص اتصال السيرفر وتشخيص نقاط النهاية"
      onClick={onClose}
      className="fixed inset-0 z-[95] bg-[#1F1F1C]/50 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
    >
      <div
        dir="rtl"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-3xl rounded-3xl bg-[#FAF7F2] border border-[#D8C7B2] shadow-2xl overflow-hidden max-h-[90vh] flex flex-col text-right"
      >
        {/* Header */}
        <div className="px-5 py-4 bg-[#F5F1E8] border-b border-[#D8C7B2] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#E8DED2] border border-[#D8C7B2] text-[#D97757] flex items-center justify-center shrink-0">
              <Plug className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-display font-extrabold text-[#1F1F1C] truncate">
                فحص اتصال السيرفر وتشخيص نقاط النهاية
              </h3>
              <p className="text-[11px] text-[#1F1F1C]/65 truncate">
                Live Backend Endpoint Inspector · حصرياً للمايسترو والمدير العام
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => void runLiveProbe()}
              disabled={isProbing}
              className="px-3 py-1.5 rounded-xl bg-[#D97757] hover:bg-[#C66546] text-[#FAF7F2] text-xs font-display font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60 transition-colors"
            >
              {isProbing ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <RefreshCw className="w-3.5 h-3.5" />
              )}
              <span>إعادة الفحص</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="إغلاق نافذة فحص السيرفر"
              className="w-8 h-8 rounded-xl bg-[#FAF7F2] hover:bg-[#E8DED2] border border-[#D8C7B2] text-[#1F1F1C] flex items-center justify-center cursor-pointer transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto space-y-4">
          {/* Base URL + Live Status */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="rounded-2xl bg-[#F5F1E8] border border-[#D8C7B2] p-3.5 space-y-2">
              <div className="flex items-center justify-between gap-2 text-[11px] font-bold text-[#1F1F1C]/70">
                <span className="inline-flex items-center gap-1.5">
                  <Server className="w-3.5 h-3.5 text-[#D97757]" />
                  <span>رابط السيرفر الألماني النشط</span>
                </span>
                <span className="text-[10.5px] font-semibold text-[#1F1F1C]/60">
                  {envConfigured ? 'متغير بيئة' : 'الرابط المعتمد'}
                </span>
              </div>
              <div
                dir="ltr"
                className="font-mono text-xs font-bold text-[#1F1F1C] bg-[#FAF7F2] border border-[#E8DED2] rounded-xl px-3 py-2 break-all text-left"
              >
                {baseUrl}
              </div>
            </div>

            <div className="rounded-2xl bg-[#F5F1E8] border border-[#D8C7B2] p-3.5 space-y-2">
              <div className="text-[11px] font-bold text-[#1F1F1C]/70">
                نتائج الفحص الحي لنقاط النهاية الأساسية
              </div>
              <div className="space-y-1.5 text-xs">
                <div className="flex items-center justify-between gap-2 bg-[#FAF7F2] border border-[#E8DED2] rounded-xl px-3 py-1.5">
                  <span className="font-bold text-[#1F1F1C]">
                    محرك شجرة آدم (/stats)
                  </span>
                  {isProbing && !statsProbe ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-[#D97757]" />
                  ) : statsProbe ? (
                    <span
                      className={`font-mono tabular-nums text-[11px] font-extrabold ${
                        statsProbe.ok ? 'text-[#2E5239]' : 'text-[#A84327]'
                      }`}
                    >
                      {statsProbe.ok
                        ? `متصل ✓ · HTTP ${statsProbe.httpStatus} · ${statsProbe.latencyMs}ms`
                        : `تعذر الاتصال (${statsProbe.errorMessage || 'خطأ'})`}
                    </span>
                  ) : (
                    <span className="text-[#1F1F1C]/50">—</span>
                  )}
                </div>

                <div className="flex items-center justify-between gap-2 bg-[#FAF7F2] border border-[#E8DED2] rounded-xl px-3 py-1.5">
                  <span className="font-bold text-[#1F1F1C]">
                    سجل المصادر (/sources-registry)
                  </span>
                  {isProbing && !registryProbe ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-[#D97757]" />
                  ) : registryProbe ? (
                    <span
                      className={`font-mono tabular-nums text-[11px] font-extrabold ${
                        registryProbe.ok ? 'text-[#2E5239]' : 'text-[#A84327]'
                      }`}
                    >
                      {registryProbe.ok
                        ? `متصل ✓ · HTTP ${registryProbe.httpStatus} · ${registryProbe.latencyMs}ms`
                        : `تعذر الاتصال (${registryProbe.errorMessage || 'خطأ'})`}
                    </span>
                  ) : (
                    <span className="text-[#1F1F1C]/50">—</span>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Raw JSON Toggle */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setShowRawJson((p) => !p)}
              className="text-xs font-display font-bold text-[#D97757] hover:underline inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Code2 className="w-3.5 h-3.5" />
              <span>
                {showRawJson
                  ? 'إخفاء الاستجابة الخام (JSON)'
                  : 'عرض الاستجابة الخام (JSON)'}
              </span>
            </button>
            {showRawJson && (
              <div className="flex items-center gap-2">
                {copyNotice && (
                  <span className="text-[11px] font-bold text-[#2E5239]">
                    {copyNotice}
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => void handleCopyJson()}
                  className="px-2.5 py-1 rounded-lg bg-[#F5F1E8] hover:bg-[#E8DED2] border border-[#D8C7B2] text-[11px] font-bold text-[#1F1F1C] inline-flex items-center gap-1 cursor-pointer"
                >
                  <Copy className="w-3 h-3 text-[#D97757]" />
                  <span>نسخ JSON</span>
                </button>
              </div>
            )}
          </div>

          {showRawJson && (
            <pre
              dir="ltr"
              className="max-h-56 overflow-auto rounded-2xl bg-[#F5F1E8] border border-[#D8C7B2] p-3 text-[11px] font-mono text-[#1F1F1C] text-left leading-relaxed"
            >
              {JSON.stringify(
                {
                  stats: statsProbe?.rawPayload ?? null,
                  sourcesRegistry: registryProbe?.rawPayload ?? null,
                },
                null,
                2
              )}
            </pre>
          )}

          {/* Endpoints Table */}
          <div className="rounded-2xl bg-[#F5F1E8] border border-[#D8C7B2] overflow-hidden">
            <button
              type="button"
              onClick={() => setShowEndpointsTable((p) => !p)}
              className="w-full px-4 py-2.5 bg-[#E8DED2]/60 flex items-center justify-between text-xs font-display font-extrabold text-[#1F1F1C] cursor-pointer"
            >
              <span className="inline-flex items-center gap-2">
                <Activity className="w-3.5 h-3.5 text-[#D97757]" />
                <span>نقاط النهاية المربوطة بالسيرفر ({endpoints.length})</span>
              </span>
              {showEndpointsTable ? (
                <ChevronUp className="w-4 h-4" />
              ) : (
                <ChevronDown className="w-4 h-4" />
              )}
            </button>

            {showEndpointsTable && (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[600px] text-right text-xs border-collapse">
                  <thead>
                    <tr className="bg-[#FAF7F2] border-b border-[#D8C7B2] text-[11px] text-[#1F1F1C]/70">
                      <th className="px-3 py-2 font-bold">الطريقة</th>
                      <th className="px-3 py-2 font-bold">المسار</th>
                      <th className="px-3 py-2 font-bold">الوظيفة</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E8DED2]">
                    {endpoints.map((ep) => (
                      <tr key={ep.id} className="hover:bg-[#FAF7F2]/70">
                        <td className="px-3 py-2">
                          <span className="px-2 py-0.5 rounded bg-[#E8DED2] text-[#1F1F1C] font-mono text-[10px] font-extrabold">
                            {ep.method}
                          </span>
                        </td>
                        <td
                          dir="ltr"
                          className="px-3 py-2 font-mono text-[11px] text-[#D97757] text-left break-all"
                        >
                          {ep.proxyPath}
                        </td>
                        <td className="px-3 py-2 text-[#1F1F1C]/85">
                          {ep.purposeAr}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
