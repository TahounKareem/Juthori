import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  ChevronDown,
  ChevronUp,
  Compass,
  Eye,
  FileText,
  Gem,
  Loader2,
  MapPin,
  RefreshCw,
  ScrollText,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { CorroboratingAlphaEvidence } from '../types/juthori';
import {
  LAKE3_WORKBENCH_SYNC_EVENT,
  Lake3FindingRecord,
  ResearchCompassRecommendation,
  fetchLake3WorkbenchQueue,
  fetchResearchCompassRecommendations,
  getLake3FindingTypeMeta,
  getLake3StatusMeta,
} from '../services/researchCompassService';
import { parseAndNormalizeSourceCitation } from '../services/masterSourceLinksService';

export interface ResearchCompassTicketPanelProps {
  ticketId: string;
  familyName: string;
  initialTribeHint?: string;
  initialLocationHint?: string;
  ancestorsHints?: string[];
  existingTicketBookTitles?: string[];
  onOpenBookInLens: (params: {
    source: CorroboratingAlphaEvidence;
    openLake3NoteCard: boolean;
  }) => void;
}

function buildLensSourceFromRecommendation(
  rec: ResearchCompassRecommendation,
  familyName: string
): CorroboratingAlphaEvidence {
  return {
    alpha_id: `compass_${rec.resource_id}`,
    record_name: familyName || rec.title,
    source_book: rec.title,
    resource_id: rec.resource_id,
    volume:
      rec.suggested_volume !== null && rec.suggested_volume !== undefined
        ? String(rec.suggested_volume)
        : '1',
    page:
      rec.suggested_page !== null && rec.suggested_page !== undefined
        ? String(rec.suggested_page)
        : '1',
    priority_tier: 'PRIORITY_1_COUNTRY_BOOK',
    source_lake: rec.is_unindexed_gem
      ? 'بوصلة الاستقصاء العميق · كنز مرقمن غير مفرغ'
      : 'بوصلة الاستقصاء العميق',
    data_lake_badge: rec.author
      ? `المؤلف: ${rec.author}`
      : 'مرشح بوصلة الاستقصاء',
    raw_text:
      rec.reasons.length > 0
        ? `أسباب الترشيح الموزون (${rec.total_score}%): ${rec.reasons.join(' · ')}`
        : undefined,
  };
}

function buildLensSourceFromLake3Finding(
  finding: Lake3FindingRecord
): CorroboratingAlphaEvidence {
  return {
    alpha_id: `lake3_finding_${finding.finding_id}`,
    record_name: finding.family_name || finding.book_title,
    source_book: finding.book_title,
    resource_id: finding.resource_id ?? undefined,
    volume:
      finding.volume !== null && finding.volume !== undefined
        ? String(finding.volume)
        : '1',
    page:
      finding.pdf_page !== null && finding.pdf_page !== undefined
        ? String(finding.pdf_page)
        : finding.printed_page !== null && finding.printed_page !== undefined
        ? String(finding.printed_page)
        : '1',
    locations: finding.locations || undefined,
    lineage_ancestors:
      finding.lineage_chain.length > 0
        ? finding.lineage_chain.join(' ← ')
        : undefined,
    priority_tier: 'PRIORITY_1_COUNTRY_BOOK',
    source_lake: finding.project_name || 'بحيرة المشاريع (Lake 3)',
    data_lake_badge: `تقييد بحثي · ${finding.researcher_name}`,
    raw_text: finding.verbatim_quote || undefined,
  };
}

export const ResearchCompassTicketPanel: React.FC<
  ResearchCompassTicketPanelProps
> = ({
  ticketId,
  familyName,
  initialTribeHint = '',
  initialLocationHint = '',
  ancestorsHints = [],
  existingTicketBookTitles = [],
  onOpenBookInLens,
}) => {
  const [isExpanded, setIsExpanded] = useState(false);
  const [tribeHintInput, setTribeHintInput] = useState(initialTribeHint);
  const [locationHintInput, setLocationHintInput] = useState(initialLocationHint);

  const [recommendations, setRecommendations] = useState<
    ResearchCompassRecommendation[]
  >([]);
  const [isLoadingCompass, setIsLoadingCompass] = useState(false);
  const [compassError, setCompassError] = useState<string | null>(null);
  const [hasLoadedOnce, setHasLoadedOnce] = useState(false);

  const [savedFindings, setSavedFindings] = useState<Lake3FindingRecord[]>([]);
  const [isLoadingFindings, setIsLoadingFindings] = useState(false);

  const compassAbortRef = useRef<AbortController | null>(null);

  const normalizedExcludeTitles = useMemo(() => {
    const set = new Set<string>();
    for (const raw of existingTicketBookTitles) {
      const parsed = parseAndNormalizeSourceCitation(raw);
      const clean = (parsed.cleanBookTitle || raw || '').trim();
      if (clean.length >= 2) set.add(clean);
    }
    return Array.from(set);
  }, [existingTicketBookTitles]);

  const cleanAncestorsHints = useMemo(() => {
    const seen = new Set<string>();
    const out: string[] = [];
    for (const a of ancestorsHints) {
      const t = (a || '').trim();
      if (t.length >= 2 && !seen.has(t)) {
        seen.add(t);
        out.push(t);
      }
    }
    return out.slice(0, 12);
  }, [ancestorsHints]);

  const ancestorsSyncKey = cleanAncestorsHints.join('|');

  // Reset hints cleanly whenever researcher switches tickets or chooses a candidate track
  useEffect(() => {
    setTribeHintInput(initialTribeHint || '');
    setLocationHintInput(initialLocationHint || '');
    setRecommendations([]);
    setCompassError(null);
    setHasLoadedOnce(false);
  }, [ticketId, initialTribeHint, initialLocationHint, ancestorsSyncKey]);

  const loadSavedFindings = useCallback(async () => {
    if (!ticketId) {
      setSavedFindings([]);
      return;
    }
    setIsLoadingFindings(true);
    try {
      const res = await fetchLake3WorkbenchQueue({
        ticket_id: ticketId,
        status: 'all',
      });
      if (res.ok) {
        const merged = new Map<string, Lake3FindingRecord>();
        for (const item of [...res.lake3_findings, ...res.sovereign_queue]) {
          if (!item.ticket_id || item.ticket_id === ticketId) {
            merged.set(item.finding_id || item.id, item);
          }
        }
        setSavedFindings(Array.from(merged.values()));
      }
    } finally {
      setIsLoadingFindings(false);
    }
  }, [ticketId]);

  useEffect(() => {
    void loadSavedFindings();
    const onSync = () => {
      void loadSavedFindings();
    };
    window.addEventListener(LAKE3_WORKBENCH_SYNC_EVENT, onSync);
    return () => window.removeEventListener(LAKE3_WORKBENCH_SYNC_EVENT, onSync);
  }, [loadSavedFindings]);

  const runCompassRecommendation = useCallback(
    async (opts?: { tribe?: string; location?: string }) => {
      if (!familyName.trim()) return;
      if (compassAbortRef.current) {
        compassAbortRef.current.abort();
      }
      const controller = new AbortController();
      compassAbortRef.current = controller;

      setIsLoadingCompass(true);
      setCompassError(null);
      try {
        const res = await fetchResearchCompassRecommendations(
          {
            family_name: familyName.trim(),
            tribe_hint: (opts?.tribe ?? tribeHintInput).trim(),
            location_hint: (opts?.location ?? locationHintInput).trim(),
            ancestors_hints: cleanAncestorsHints,
            exclude_titles: normalizedExcludeTitles,
            limit: 8,
          },
          controller.signal
        );
        if (controller.signal.aborted) return;
        if (!res.ok) {
          setCompassError(res.error || 'تعذر تشغيل بوصلة الاستقصاء العميق.');
        } else {
          setRecommendations(res.recommendations);
        }
        setHasLoadedOnce(true);
      } finally {
        if (!controller.signal.aborted) {
          setIsLoadingCompass(false);
        }
      }
    },
    [
      familyName,
      tribeHintInput,
      locationHintInput,
      cleanAncestorsHints,
      normalizedExcludeTitles,
    ]
  );

  // Auto-load recommendations once the researcher expands the compass panel
  useEffect(() => {
    if (isExpanded && !hasLoadedOnce && !isLoadingCompass && familyName.trim()) {
      void runCompassRecommendation();
    }
  }, [isExpanded, hasLoadedOnce, isLoadingCompass, familyName, runCompassRecommendation]);

  useEffect(() => {
    return () => {
      if (compassAbortRef.current) {
        compassAbortRef.current.abort();
      }
    };
  }, []);

  const handleRerouteSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void runCompassRecommendation({
      tribe: tribeHintInput,
      location: locationHintInput,
    });
  };

  return (
    <section
      data-testid="research-compass-ticket-panel"
      dir="rtl"
      className="rounded-2xl bg-[#FAF7F2] border border-[#D8C7B2] overflow-hidden transition-colors"
    >
      {/* Calm Collapsible Header */}
      <button
        type="button"
        onClick={() => setIsExpanded((prev) => !prev)}
        aria-expanded={isExpanded}
        className="w-full px-4 sm:px-5 py-3.5 bg-gradient-to-l from-[#FAF5E8] via-[#FAF7F2] to-[#F5F1E8] hover:from-[#F6EEDC] hover:to-[#F2EBE0] flex flex-wrap items-center justify-between gap-3 text-right cursor-pointer transition-colors"
      >
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-[#F5EFE2] border border-[#C8A66B]/60 text-[#9A6B2F] flex items-center justify-center shrink-0">
            <Compass className="w-4.5 h-4.5" />
          </div>
          <div className="min-w-0 space-y-0.5">
            <h4 className="text-sm font-display font-extrabold text-[#1F1F1C] leading-snug">
              🧭 بوصلة الاستقصاء العميق (ترشيح مصادر للتذاكر المركبة)
            </h4>
            <div className="flex flex-wrap items-center gap-1.5 text-[11.5px] text-[#1F1F1C]/65">
              <span>ترشيح موزون من الكتالوج المرقمن لعائلة «{familyName}»</span>
              {normalizedExcludeTitles.length > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">
                    استبعاد {normalizedExcludeTitles.length} مصدر معروض بالفعل
                  </span>
                </>
              )}
              {savedFindings.length > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-bold text-[#2E5239] tabular-nums">
                    {savedFindings.length} تقييد محفوظ ببحيرة المشاريع
                  </span>
                </>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 text-xs font-display font-bold text-[#9A6B2F] shrink-0">
          <span>{isExpanded ? 'طيّ البوصلة' : 'فتح البوصلة والترشيحات'}</span>
          {isExpanded ? (
            <ChevronUp className="w-4 h-4" />
          ) : (
            <ChevronDown className="w-4 h-4" />
          )}
        </div>
      </button>

      {/* Expanded Body */}
      {isExpanded && (
        <div className="px-4 sm:px-5 py-4 sm:py-5 border-t border-[#D8C7B2] space-y-5 bg-[#FAF7F2]">
          {/* Interactive Steering Form */}
          <form
            onSubmit={handleRerouteSubmit}
            className="rounded-xl bg-[#F5F1E8] border border-[#D8C7B2]/80 p-3.5 sm:p-4 space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-display font-bold text-[#1F1F1C]">
                توجيه إحداثيات الاستقصاء لـ «{familyName}»
              </span>
              {cleanAncestorsHints.length > 0 && (
                <span className="text-[11px] text-[#1F1F1C]/60 truncate max-w-md">
                  أجداد مساعدون: {cleanAncestorsHints.slice(0, 4).join(' · ')}
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end">
              <div className="sm:col-span-4 space-y-1">
                <label
                  htmlFor={`compass-tribe-${ticketId}`}
                  className="text-[11px] font-bold text-[#1F1F1C]/75 flex items-center gap-1"
                >
                  <Users className="w-3 h-3 text-[#9A6B2F]" />
                  <span>القبيلة المحتملة أو الحلف</span>
                </label>
                <input
                  id={`compass-tribe-${ticketId}`}
                  type="text"
                  value={tribeHintInput}
                  onChange={(e) => setTribeHintInput(e.target.value)}
                  placeholder="مثال: تميم، قحطان، الأشراف..."
                  className="w-full rounded-xl bg-[#FAF7F2] border border-[#D8C7B2] px-3 py-2 text-xs text-[#1F1F1C] focus:outline-none focus:border-[#9A6B2F]"
                />
              </div>

              <div className="sm:col-span-5 space-y-1">
                <label
                  htmlFor={`compass-loc-${ticketId}`}
                  className="text-[11px] font-bold text-[#1F1F1C]/75 flex items-center gap-1"
                >
                  <MapPin className="w-3 h-3 text-[#9A6B2F]" />
                  <span>الموطن أو الإقليم الجغرافي</span>
                </label>
                <input
                  id={`compass-loc-${ticketId}`}
                  type="text"
                  value={locationHintInput}
                  onChange={(e) => setLocationHintInput(e.target.value)}
                  placeholder="مثال: نجد، حضرموت، الصعيد، الشام..."
                  className="w-full rounded-xl bg-[#FAF7F2] border border-[#D8C7B2] px-3 py-2 text-xs text-[#1F1F1C] focus:outline-none focus:border-[#9A6B2F]"
                />
              </div>

              <div className="sm:col-span-3">
                <button
                  type="submit"
                  disabled={isLoadingCompass}
                  className="w-full px-4 py-2 rounded-xl bg-[#9A6B2F] hover:bg-[#825824] disabled:opacity-55 text-[#FAF7F2] text-xs font-display font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
                >
                  {isLoadingCompass ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <RefreshCw className="w-3.5 h-3.5" />
                  )}
                  <span>تحديث ترشيحات البوصلة</span>
                </button>
              </div>
            </div>
          </form>

          {/* Compass Error State */}
          {compassError && (
            <div className="rounded-xl bg-[#FDF1EE] border border-[#D97757]/40 px-4 py-3 flex items-center justify-between gap-3 text-xs text-[#A84327]">
              <span className="inline-flex items-center gap-2 font-bold">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{compassError}</span>
              </span>
              <button
                type="button"
                onClick={() => void runCompassRecommendation()}
                className="text-[11px] font-extrabold underline cursor-pointer shrink-0"
              >
                إعادة المحاولة
              </button>
            </div>
          )}

          {/* Compass Recommendations List */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h5 className="text-xs font-display font-extrabold text-[#1F1F1C]">
                المصادر المرشحة للاستقصاء العميق
                {recommendations.length > 0 && (
                  <span className="text-[#9A6B2F] font-mono tabular-nums mr-1.5">
                    ({recommendations.length})
                  </span>
                )}
              </h5>
              <span className="text-[11px] text-[#1F1F1C]/60">
                مرتبة حسب التطابق الجغرافي والقبلي والتلازم والبحث النصي المعمق
              </span>
            </div>

            {isLoadingCompass ? (
              <div className="rounded-xl bg-[#F5F1E8] border border-[#D8C7B2]/70 p-6 flex items-center justify-center gap-2.5 text-xs text-[#1F1F1C]/70">
                <Loader2 className="w-4 h-4 text-[#9A6B2F] animate-spin" />
                <span>جارٍ مسح الكتالوج المرقمن وترشيح أقرب المصادر التراثية...</span>
              </div>
            ) : recommendations.length === 0 ? (
              <div className="rounded-xl bg-[#F5F1E8]/70 border border-[#D8C7B2]/70 p-6 text-center space-y-1.5">
                <p className="text-xs font-bold text-[#1F1F1C]/80">
                  لم تُرصد ترشيحات إضافية بالإحداثيات الحالية.
                </p>
                <p className="text-[11.5px] text-[#1F1F1C]/60">
                  جرّب تعديل كلمة القبيلة أو توسيع الإقليم الجغرافي أعلاه لإعادة توجيه البوصلة.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-[#D8C7B2]/70 rounded-xl border border-[#D8C7B2] bg-[#FDFBF7] overflow-hidden">
                {recommendations.map((rec) => {
                  const hasBreakdown =
                    rec.score_breakdown.geo > 0 ||
                    rec.score_breakdown.tribe > 0 ||
                    rec.score_breakdown.cooccurrence > 0 ||
                    rec.score_breakdown.text_probe > 0;
                  return (
                    <article
                      key={`${rec.resource_id}-${rec.short_id}`}
                      className="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:bg-[#FAF6EE]/65 transition-colors"
                    >
                      <div className="space-y-2 min-w-0 flex-1">
                        {/* Title + Weighted Score */}
                        <div className="flex flex-wrap items-baseline justify-between gap-2">
                          <h6 className="text-[14px] font-display font-extrabold text-[#1F1F1C] leading-snug">
                            {rec.title}
                          </h6>
                          <div className="flex items-center gap-2 shrink-0">
                            <span className="text-xs font-mono tabular-nums font-extrabold text-[#9A6B2F]">
                              توافق {rec.total_score}%
                            </span>
                            <div className="w-16 h-1.5 rounded-full bg-[#E8DED2] overflow-hidden">
                              <div
                                className="h-full rounded-full bg-[#9A6B2F]"
                                style={{ width: `${rec.total_score}%` }}
                              />
                            </div>
                          </div>
                        </div>

                        {/* Unboxed Bibliographic Metadata */}
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11.5px] text-[#1F1F1C]/65">
                          {rec.author && <span>{rec.author}</span>}
                          {rec.author && (rec.edition || rec.publishers || rec.pub_year) && (
                            <span aria-hidden="true">·</span>
                          )}
                          {rec.edition && <span>{rec.edition}</span>}
                          {rec.publishers && (
                            <>
                              {rec.edition && <span aria-hidden="true">·</span>}
                              <span>{rec.publishers}</span>
                            </>
                          )}
                          {rec.pub_year && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono tabular-nums">
                                {rec.pub_year}
                              </span>
                            </>
                          )}
                          {rec.volumes_count > 0 && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono tabular-nums">
                                {rec.volumes_count} مجلد
                                {rec.total_pages_sum > 0
                                  ? ` (${rec.total_pages_sum.toLocaleString('en-US')} ص)`
                                  : ''}
                              </span>
                            </>
                          )}
                          {(rec.suggested_volume || rec.suggested_page) && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono tabular-nums font-bold text-[#D97757]">
                                {[
                                  rec.suggested_volume
                                    ? `ج ${rec.suggested_volume}`
                                    : null,
                                  rec.suggested_page
                                    ? `ص ${rec.suggested_page}`
                                    : null,
                                ]
                                  .filter(Boolean)
                                  .join(' ')}
                              </span>
                            </>
                          )}
                        </div>

                        {/* Gem Callout + Reasons */}
                        <div className="space-y-1">
                          {rec.is_unindexed_gem && (
                            <p className="text-[11.5px] font-display font-extrabold text-[#9A6B2F] inline-flex items-center gap-1">
                              <Gem className="w-3.5 h-3.5 shrink-0" />
                              <span>💎 كنز مرقمن غير مفرغ بعد</span>
                            </p>
                          )}

                          {rec.reasons.length > 0 && (
                            <p className="text-xs text-[#1F1F1C]/80 leading-relaxed">
                              {rec.reasons.join(' · ')}
                            </p>
                          )}

                          {hasBreakdown && (
                            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] font-mono tabular-nums text-[#1F1F1C]/55">
                              <span>جغرافي {rec.score_breakdown.geo}</span>
                              <span aria-hidden="true">·</span>
                              <span>قبلي {rec.score_breakdown.tribe}</span>
                              <span aria-hidden="true">·</span>
                              <span>تلازم {rec.score_breakdown.cooccurrence}</span>
                              <span aria-hidden="true">·</span>
                              <span>رصد نصي {rec.score_breakdown.text_probe}</span>
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Primary Action */}
                      <div className="shrink-0 flex items-center">
                        <button
                          type="button"
                          onClick={() =>
                            onOpenBookInLens({
                              source: buildLensSourceFromRecommendation(
                                rec,
                                familyName
                              ),
                              openLake3NoteCard: true,
                            })
                          }
                          className="w-full lg:w-auto px-4 py-2 rounded-xl bg-[#D97757] hover:bg-[#C46546] text-[#FAF7F2] text-xs font-display font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
                        >
                          <BookOpen className="w-3.5 h-3.5 shrink-0" />
                          <span>📖 فتح بالعدسة والتقييد</span>
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>

          {/* Saved Lake 3 Findings for this Ticket */}
          <div className="pt-2 border-t border-[#D8C7B2]/80 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ScrollText className="w-4 h-4 text-[#2E5239]" />
                <h5 className="text-xs font-display font-extrabold text-[#1F1F1C]">
                  التقييدات البحثية المحفوظة لهذه التذكرة في بحيرة المشاريع (Lake 3)
                  <span className="text-[#2E5239] font-mono tabular-nums mr-1.5">
                    ({savedFindings.length})
                  </span>
                </h5>
              </div>
              <span className="text-[11px] text-[#1F1F1C]/60 inline-flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5 text-[#2E5239]" />
                <span>معزولة عن شجرة آدم حتى التصديق السيادي</span>
              </span>
            </div>

            {isLoadingFindings ? (
              <div className="text-xs text-[#1F1F1C]/60 py-2 flex items-center gap-2">
                <Loader2 className="w-3.5 h-3.5 animate-spin text-[#9A6B2F]" />
                <span>جارٍ تحديث سجل تقييدات بحيرة المشاريع...</span>
              </div>
            ) : savedFindings.length === 0 ? (
              <p className="text-xs text-[#1F1F1C]/60">
                لا توجد تقييدات محفوظة بعد لهذه التذكرة — افتح أي مصدر بالعدسة وسجّل مخرجاتك في بطاقة التقييد البحثي.
              </p>
            ) : (
              <div className="divide-y divide-[#D8C7B2]/70 rounded-xl border border-[#D8C7B2] bg-[#FDFBF7] overflow-hidden">
                {savedFindings.map((finding) => {
                  const typeMeta = getLake3FindingTypeMeta(finding.finding_type);
                  const statusMeta = getLake3StatusMeta(finding.status);
                  return (
                    <div
                      key={finding.id}
                      className="p-3.5 flex flex-col sm:flex-row sm:items-start justify-between gap-3"
                    >
                      <div className="space-y-1.5 min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11.5px] font-display font-bold">
                          <span className={typeMeta.accentClass}>
                            {typeMeta.shortLabelAr}
                          </span>
                          <span aria-hidden="true" className="text-[#D8C7B2]">
                            ·
                          </span>
                          <span className={statusMeta.textClass}>
                            {statusMeta.labelAr}
                          </span>
                          <span aria-hidden="true" className="text-[#D8C7B2]">
                            ·
                          </span>
                          <span className="text-[#1F1F1C]/65 font-normal">
                            الباحث: {finding.researcher_name}
                          </span>
                        </div>

                        {finding.lineage_chain.length > 0 && (
                          <p className="text-xs font-display font-extrabold text-[#1F1F1C] leading-relaxed">
                            {finding.lineage_chain.join(' ← ')}
                          </p>
                        )}

                        {finding.verbatim_quote && (
                          <p className="text-xs text-[#1F1F1C]/75 leading-relaxed line-clamp-3">
                            «{finding.verbatim_quote}»
                          </p>
                        )}

                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-[#1F1F1C]/60">
                          <span className="inline-flex items-center gap-1 font-bold text-[#1F1F1C]/80">
                            <FileText className="w-3 h-3 text-[#9A6B2F]" />
                            <span>{finding.book_title}</span>
                          </span>
                          {finding.volume && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono tabular-nums">
                                ج {finding.volume}
                              </span>
                            </>
                          )}
                          {finding.printed_page && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono tabular-nums">
                                ص مطبوعة {finding.printed_page}
                              </span>
                            </>
                          )}
                          {finding.pdf_page && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono tabular-nums">
                                PDF ص {finding.pdf_page}
                              </span>
                            </>
                          )}
                          {finding.target_adam_node_name && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="text-[#2E5239] font-bold">
                                العقدة المستهدفة: {finding.target_adam_node_name}
                              </span>
                            </>
                          )}
                        </div>

                        {finding.sovereign_note && (
                          <p className="text-[11.5px] font-bold text-[#A84327]">
                            ملاحظة التصديق السيادي: {finding.sovereign_note}
                          </p>
                        )}
                      </div>

                      {finding.resource_id && (
                        <button
                          type="button"
                          onClick={() =>
                            onOpenBookInLens({
                              source: buildLensSourceFromLake3Finding(finding),
                              openLake3NoteCard: false,
                            })
                          }
                          className="px-3 py-1.5 rounded-lg bg-[#F5F1E8] hover:bg-[#E8DED2] border border-[#D8C7B2] text-xs font-bold text-[#1F1F1C] inline-flex items-center gap-1.5 cursor-pointer shrink-0 whitespace-nowrap"
                        >
                          <Eye className="w-3.5 h-3.5 text-[#9A6B2F]" />
                          <span>فتح الصفحة بالعدسة</span>
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
};
