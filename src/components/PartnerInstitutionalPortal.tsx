import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  Database,
  Download,
  FileJson,
  GitBranch,
  KeyRound,
  Lock,
  LogOut,
  Search,
  ShieldCheck,
} from 'lucide-react';
import {
  PartnerDatasetScope,
  PartnerPortalSession,
  exportPartnerResultsCsv,
  exportPartnerResultsJson,
  partnerPortalLogin,
  partnerPortalQuery,
} from '../services/enterpriseExpansionService';

/**
 * Isolated Institutional Partner Portal (`/partner-portal`)
 * - Completely decoupled from customer UI and `/team` staff portal.
 * - Holds the partner Bearer session strictly in React memory (never localStorage/sessionStorage).
 * - Renders ONLY dataset tabs authorized by `session.entitlements`.
 */
export const PartnerInstitutionalPortal: React.FC = () => {
  // In-memory session ONLY (never persisted to localStorage or sessionStorage)
  const [session, setSession] = useState<PartnerPortalSession | null>(null);

  // Login Form State
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);

  // Query Workspace State
  const [activeScope, setActiveScope] = useState<PartnerDatasetScope>('TRANSCRIPTIONS');
  const [queryText, setQueryText] = useState('');
  const [limit, setLimit] = useState('25');
  const [isQuerying, setIsQuerying] = useState(false);
  const [queryError, setQueryError] = useState<string | null>(null);
  const [results, setResults] = useState<Array<Record<string, unknown>>>([]);
  const [lastExecutedQuery, setLastExecutedQuery] = useState('');

  const allowedScopes = useMemo(() => {
    if (!session) return [] as Array<{ id: PartnerDatasetScope; label: string; sub: string; icon: React.ComponentType<{ className?: string }> }>;
    const list: Array<{
      id: PartnerDatasetScope;
      label: string;
      sub: string;
      icon: React.ComponentType<{ className?: string }>;
    }> = [];
    if (session.entitlements.allow_lake4_transcriptions) {
      list.push({
        id: 'TRANSCRIPTIONS',
        label: 'تفريغات المصادر التاريخية',
        sub: 'Lake 4 Transcriptions',
        icon: Database,
      });
    }
    if (session.entitlements.allow_adam_branches) {
      list.push({
        id: 'ADAM_BRANCHES',
        label: 'فروع شجرة آدم للأجداد',
        sub: 'Adam Ancestral Branches',
        icon: GitBranch,
      });
    }
    if (session.entitlements.allow_catalog) {
      list.push({
        id: 'CATALOG',
        label: 'كتالوج المصادر المركزية',
        sub: 'Central Sources Catalog',
        icon: BookOpen,
      });
    }
    return list;
  }, [session]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    setIsLoggingIn(true);
    try {
      const res = await partnerPortalLogin(username, password);
      if (!res.ok || !res.session) {
        setLoginError(res.error || 'تعذر تسجيل الدخول إلى بوابة الشركاء.');
        return;
      }
      setSession(res.session);
      setPassword('');
      setResults([]);
      setQueryError(null);
      if (res.session.entitlements.allow_lake4_transcriptions) {
        setActiveScope('TRANSCRIPTIONS');
      } else if (res.session.entitlements.allow_adam_branches) {
        setActiveScope('ADAM_BRANCHES');
      } else if (res.session.entitlements.allow_catalog) {
        setActiveScope('CATALOG');
      }
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleLogout = () => {
    setSession(null);
    setResults([]);
    setQueryText('');
    setQueryError(null);
    setLoginError(null);
  };

  const handleRunQuery = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!session) return;
    if (!queryText.trim()) {
      setQueryError('يرجى إدخال عبارة البحث (اسم أسرة، قبيلة، إقليم، أو عنوان مصدر).');
      return;
    }
    setQueryError(null);
    setIsQuerying(true);
    try {
      const res = await partnerPortalQuery({
        accessToken: session.access_token,
        scope: activeScope,
        query: queryText,
        limit: Number(limit) || 25,
      });
      if (!res.ok) {
        setQueryError(res.error || 'تعذر تنفيذ الاستعلام.');
        return;
      }
      setResults(res.records);
      setLastExecutedQuery(queryText.trim());
      if (res.quota_used !== undefined || res.annual_quota_limit !== undefined) {
        setSession((prev) =>
          prev
            ? {
                ...prev,
                quota_used:
                  res.quota_used !== undefined ? res.quota_used : prev.quota_used,
                annual_quota_limit:
                  res.annual_quota_limit !== undefined
                    ? res.annual_quota_limit
                    : prev.annual_quota_limit,
                canary_watermark_id:
                  res.canary_watermark_id || prev.canary_watermark_id,
              }
            : null
        );
      }
    } finally {
      setIsQuerying(false);
    }
  };

  // ===========================================================================
  // UNAUTHENTICATED VIEW — LUXURY INSTITUTIONAL LOGIN
  // ===========================================================================
  if (!session) {
    return (
      <div
        dir="rtl"
        data-testid="partner-portal-login-screen"
        className="min-h-screen bg-[#FAF6EE] text-[#2C221E] flex flex-col justify-between px-4 py-10"
      >
        <div className="max-w-md w-full mx-auto my-auto space-y-6">
          <div className="text-center space-y-3">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-[#2C221E] text-[#FAF6EE] flex items-center justify-center shadow-md border border-[#C26D4A]/40">
              <ShieldCheck className="w-7 h-7 text-[#C26D4A]" />
            </div>
            <div>
              <div className="text-[11px] font-mono uppercase tracking-[0.18em] text-[#C26D4A] font-bold">
                Juthori Institutional Data & Research Portal
              </div>
              <h1 className="text-xl sm:text-2xl font-extrabold font-display text-[#2C221E] mt-1">
                بوابة الشركاء المؤسسيين المرخّصين
              </h1>
              <p className="text-xs text-[#6B5744] mt-1.5 leading-relaxed">
                بوابة معزولة ومحمية بختم مائي رقمي (Canary Watermark) للجامعات والمراكز البحثية والمنصات المرتبطة بعقود ترخيص بيانات سنوية مع منصة جذوري.
              </p>
            </div>
          </div>

          <form
            onSubmit={handleLogin}
            className="rounded-3xl bg-white border border-[#E4D6C5] shadow-[0_14px_40px_-16px_rgba(44,34,30,0.12)] p-6 sm:p-7 space-y-4"
          >
            {loginError && (
              <div className="rounded-xl bg-[#FBF3F1] border border-[#8E352B]/35 px-3.5 py-2.5 text-xs font-bold text-[#8E352B]">
                {loginError}
              </div>
            )}

            <div>
              <label className="block text-xs font-bold text-[#3E2B1C] mb-1.5">
                اسم المستخدم المؤسسي (Portal Username)
              </label>
              <input
                type="text"
                dir="ltr"
                autoComplete="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="partner_institution_id"
                required
                className="w-full px-4 py-2.5 rounded-xl bg-[#FAF6EE] border border-[#DFD2C0] text-xs font-mono text-[#2C221E] focus:outline-none focus:border-[#C26D4A]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#3E2B1C] mb-1.5">
                كلمة المرور (Portal Password)
              </label>
              <input
                type="password"
                dir="ltr"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••••••"
                required
                className="w-full px-4 py-2.5 rounded-xl bg-[#FAF6EE] border border-[#DFD2C0] text-xs font-mono text-[#2C221E] focus:outline-none focus:border-[#C26D4A]"
              />
            </div>

            <button
              type="submit"
              disabled={isLoggingIn}
              className="w-full py-3 px-4 rounded-xl bg-[#C26D4A] hover:bg-[#AB5C3B] text-[#FAF6EE] text-xs font-extrabold transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
            >
              <KeyRound className="w-4 h-4" />
              <span>{isLoggingIn ? 'جارٍ التحقق من الترخيص...' : 'الدخول إلى البوابة المؤسسية'}</span>
            </button>

            <div className="pt-2 border-t border-[#EFE7DA] flex items-center justify-between text-[11px] text-[#7A6653]">
              <span className="flex items-center gap-1">
                <Lock className="w-3.5 h-3.5 text-[#C26D4A]" />
                <span>جلسة ذاكرة معزولة</span>
              </span>
              <span>جميع الاستعلامات موثّقة وموسومة رقمياً</span>
            </div>
          </form>
        </div>

        <footer className="text-center text-[11px] text-[#7A6653] pt-6">
          Juthori Institutional Licensing Gateway · GeneaLab LLC · All queries audited &amp; watermarked
        </footer>
      </div>
    );
  }

  // ===========================================================================
  // AUTHENTICATED PARTNER WORKSPACE (STRICTLY ENTITLEMENT-GATED)
  // ===========================================================================
  const quotaPct =
    session.annual_quota_limit > 0
      ? Math.min(100, Math.round((session.quota_used / session.annual_quota_limit) * 100))
      : 0;

  const resultColumns = useMemo(() => {
    const set = new Set<string>();
    for (const r of results.slice(0, 10)) {
      for (const k of Object.keys(r)) {
        if (set.size < 6) set.add(k);
      }
    }
    return Array.from(set);
  }, [results]);

  return (
    <div
      dir="rtl"
      data-testid="partner-portal-workspace"
      className="min-h-screen bg-[#FAF6EE] text-[#2C221E] flex flex-col"
    >
      {/* Top Institutional Header */}
      <header className="bg-[#2C221E] text-[#FAF6EE] border-b border-[#C26D4A]/40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[#C26D4A]/20 border border-[#C26D4A]/50 text-[#C26D4A] flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="text-[10.5px] font-mono uppercase tracking-wider text-[#E6B89C]">
                Juthori Institutional Data & Research Portal
              </div>
              <h1 className="text-sm sm:text-base font-extrabold font-display truncate">
                {session.organization_name}
              </h1>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs">
            <div className="px-3 py-1.5 rounded-xl bg-white/10 border border-white/10">
              <span className="text-[#FAF6EE]/70 ml-1.5">الختم الرقمي:</span>
              <span dir="ltr" className="font-mono font-bold text-[#E6B89C]">
                {session.canary_watermark_id}
              </span>
            </div>
            <div className="px-3 py-1.5 rounded-xl bg-white/10 border border-white/10 tabular-nums">
              <span className="text-[#FAF6EE]/70 ml-1.5">صلاحية العقد:</span>
              <span className="font-bold">{session.expires_at}</span>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              className="px-3.5 py-1.5 rounded-xl bg-[#C26D4A] hover:bg-[#AB5C3B] text-[#FAF6EE] font-extrabold flex items-center gap-1.5 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>تسجيل الخروج</span>
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6 flex-1">
        {/* Annual Quota Bar & Entitlements Summary */}
        <div className="rounded-3xl bg-white border border-[#E4D6C5] p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-2xs">
          <div className="space-y-1.5 flex-1">
            <div className="flex items-center justify-between text-xs">
              <span className="font-extrabold text-[#2C221E]">
                استهلاك الحصة السنوية المرخّصة (Annual Quota)
              </span>
              <span className="font-mono font-bold text-[#C26D4A] tabular-nums">
                {session.quota_used.toLocaleString('en-US')} /{' '}
                {session.annual_quota_limit.toLocaleString('en-US')} ({quotaPct}%)
              </span>
            </div>
            <div className="w-full h-2.5 rounded-full bg-[#F3ECE1] overflow-hidden">
              <div
                className="h-full bg-[#C26D4A] rounded-full transition-all duration-300"
                style={{ width: `${quotaPct}%` }}
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#6B5744]">
            {session.entitlements.mask_living_persons && (
              <span className="px-2.5 py-1 rounded-lg bg-[#FAF6EE] border border-[#E4D6C5] font-bold">
                حجب الأحياء مفعّل تلقائياً
              </span>
            )}
            {session.entitlements.restricted_tribes_or_regions && (
              <span className="px-2.5 py-1 rounded-lg bg-[#FAF6EE] border border-[#E4D6C5] font-bold">
                النطاق: {session.entitlements.restricted_tribes_or_regions}
              </span>
            )}
          </div>
        </div>

        {/* Strictly Entitlement-Gated Dataset Tabs */}
        {allowedScopes.length === 0 ? (
          <div className="rounded-3xl bg-white border border-[#E4D6C5] p-8 text-center text-sm font-bold text-[#6B5744]">
            لا توجد نطاقات بيانات مفعّلة لهذا الحساب حالياً. يرجى التواصل مع إدارة الشراكات في جذوري.
          </div>
        ) : (
          <div className="space-y-5">
            <div className="inline-flex flex-wrap items-center p-1.5 rounded-2xl bg-[#F3ECE1] border border-[#E4D6C5] gap-1.5">
              {allowedScopes.map((tab) => {
                const Icon = tab.icon;
                const active = activeScope === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      setActiveScope(tab.id);
                      setResults([]);
                      setQueryError(null);
                    }}
                    className={`px-4 py-2.5 rounded-xl text-xs font-extrabold flex items-center gap-2 transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#C26D4A] text-[#FAF6EE] shadow-2xs'
                        : 'text-[#5C4736] hover:text-[#2C221E]'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Query Search Form */}
            <form
              onSubmit={handleRunQuery}
              className="rounded-3xl bg-[#FCF9F4] border border-[#E4D6C5] p-5 flex flex-col sm:flex-row items-stretch sm:items-end gap-3"
            >
              <div className="flex-1">
                <label className="block text-xs font-bold text-[#3E2B1C] mb-1.5">
                  استعلام بحثي مباشر ضمن النطاق المرخّص ({activeScope})
                </label>
                <div className="relative">
                  <Search className="w-4 h-4 text-[#7A6653] absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={queryText}
                    onChange={(e) => setQueryText(e.target.value)}
                    placeholder="ابحث باسم عائلة، قبيلة، منطقة، أو مصدر..."
                    className="w-full pr-10 pl-4 py-2.5 rounded-xl bg-white border border-[#DFD2C0] text-xs text-[#2C221E] focus:outline-none focus:border-[#C26D4A]"
                  />
                </div>
              </div>

              <div className="w-full sm:w-28">
                <label className="block text-xs font-bold text-[#3E2B1C] mb-1.5">
                  عدد النتائج
                </label>
                <select
                  value={limit}
                  onChange={(e) => setLimit(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl bg-white border border-[#DFD2C0] text-xs tabular-nums text-[#2C221E]"
                >
                  <option value="10">10</option>
                  <option value="25">25</option>
                  <option value="50">50</option>
                  <option value="100">100</option>
                </select>
              </div>

              <button
                type="submit"
                disabled={isQuerying}
                className="px-5 py-2.5 rounded-xl bg-[#C26D4A] hover:bg-[#AB5C3B] text-[#FAF6EE] text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60 whitespace-nowrap"
              >
                <Search className="w-4 h-4" />
                <span>{isQuerying ? 'جارٍ الاستعلام...' : 'تنفيذ الاستعلام'}</span>
              </button>
            </form>

            {queryError && (
              <div className="rounded-2xl bg-[#FBF3F1] border border-[#8E352B]/35 px-4 py-3 text-xs font-bold text-[#8E352B]">
                {queryError}
              </div>
            )}

            {/* Results Table & Watermarked Export */}
            <div className="rounded-3xl bg-white border border-[#E4D6C5] overflow-hidden shadow-2xs">
              <div className="px-5 py-4 border-b border-[#EFE7DA] flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-extrabold font-display text-[#2C221E]">
                    نتائج الاستعلام الموسومة رقمياً ({results.length})
                  </h3>
                  {lastExecutedQuery && (
                    <p className="text-[11px] text-[#7A6653]">
                      آخر استعلام: «{lastExecutedQuery}» · الختم: {session.canary_watermark_id}
                    </p>
                  )}
                </div>

                {results.length > 0 && (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        exportPartnerResultsJson({
                          organizationName: session.organization_name,
                          canaryWatermarkId: session.canary_watermark_id,
                          scope: activeScope,
                          query: lastExecutedQuery,
                          records: results,
                        })
                      }
                      className="px-3.5 py-2 rounded-xl bg-[#FAF6EE] hover:bg-[#F3E9D8] border border-[#E4D6C5] text-xs font-extrabold text-[#2C221E] flex items-center gap-1.5 cursor-pointer"
                    >
                      <FileJson className="w-3.5 h-3.5 text-[#C26D4A]" />
                      <span>تصدير JSON</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        exportPartnerResultsCsv({
                          organizationName: session.organization_name,
                          canaryWatermarkId: session.canary_watermark_id,
                          scope: activeScope,
                          records: results,
                        })
                      }
                      className="px-3.5 py-2 rounded-xl bg-[#C26D4A] hover:bg-[#AB5C3B] text-[#FAF6EE] text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>تصدير CSV</span>
                    </button>
                  </div>
                )}
              </div>

              <div className="overflow-x-auto">
                {results.length === 0 ? (
                  <div className="py-12 px-6 text-center text-xs text-[#7A6653]">
                    أدخل عبارة البحث أعلاه للاستعلام ضمن البيانات المرخّصة لجهتكم.
                  </div>
                ) : (
                  <table className="w-full text-right text-xs">
                    <thead className="bg-[#FAF6EE] text-[#6B5744] border-b border-[#EAE0D2]">
                      <tr>
                        {resultColumns.map((col) => (
                          <th key={col} className="py-3 px-4 font-bold font-mono text-[11px]">
                            {col}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F0E8DC]">
                      {results.map((row, idx) => (
                        <tr key={idx} className="hover:bg-[#FCF9F4]/80">
                          {resultColumns.map((col) => {
                            const v = row[col];
                            const display =
                              v === null || v === undefined
                                ? '—'
                                : typeof v === 'object'
                                ? JSON.stringify(v)
                                : String(v);
                            return (
                              <td
                                key={col}
                                className="py-3 px-4 text-[#2C221E] max-w-xs truncate"
                                title={display}
                              >
                                {display}
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
};
