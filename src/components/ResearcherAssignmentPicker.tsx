import React, { useMemo, useState } from 'react';
import { AlertTriangle, Check, Lightbulb, UserCheck } from 'lucide-react';
import { TeamMemberRecord } from '../services/firestoreService';
import {
  evaluateJurisdictionRoutingLocal,
  evaluateMemberMatchesTicketScope,
  formatJurisdictionBrief,
  getActiveResearchManagers,
} from '../services/jurisdictionService';

interface ResearcherAssignmentPickerProps {
  staffList: TeamMemberRecord[];
  selectedResearcherId?: string;
  geoCountry?: string | null;
  mmCode?: string | null;
  contextText?: string | null;
  onAssign?: (member: TeamMemberRecord, isSovereignOverride: boolean) => void | Promise<void>;
  onSelectResearcher?: (
    member: TeamMemberRecord,
    meta: { overrideConfirmed: boolean }
  ) => void | Promise<void>;
  disabled?: boolean;
  label?: string;
  compact?: boolean;
  /** If true, calling onAssign happens immediately on change (when in-scope) or after confirmation (when out-of-scope). */
  confirmOutOfScopeBeforeAssign?: boolean;
}

export const ResearcherAssignmentPicker: React.FC<
  ResearcherAssignmentPickerProps
> = ({
  staffList,
  selectedResearcherId,
  geoCountry,
  mmCode,
  contextText,
  onAssign,
  onSelectResearcher,
  disabled = false,
  label,
  compact = false,
  confirmOutOfScopeBeforeAssign = true,
}) => {
  const dispatchSelection = (
    member: TeamMemberRecord,
    isSovereignOverride: boolean
  ) => {
    void onAssign?.(member, isSovereignOverride);
    void onSelectResearcher?.(member, {
      overrideConfirmed: isSovereignOverride,
    });
  };
  const managers = useMemo(
    () => getActiveResearchManagers(staffList),
    [staffList]
  );

  const routing = useMemo(
    () =>
      evaluateJurisdictionRoutingLocal(staffList, {
        geoCountry,
        mmCode,
        contextText,
      }),
    [staffList, geoCountry, mmCode, contextText]
  );

  const [pendingOverrideId, setPendingOverrideId] = useState<string | null>(null);

  const effectiveSelectedId =
    pendingOverrideId ||
    selectedResearcherId ||
    routing.recommendedManager?.id ||
    managers[0]?.id ||
    '';

  const selectedMember = useMemo(
    () => managers.find((m) => m.id === effectiveSelectedId) || null,
    [managers, effectiveSelectedId]
  );

  const selectedEval = useMemo(() => {
    if (!selectedMember) return null;
    return evaluateMemberMatchesTicketScope(selectedMember, {
      geoCountry: routing.resolvedGeoBucket,
      mmCode: routing.resolvedMmCode,
      contextText,
    });
  }, [selectedMember, routing.resolvedGeoBucket, routing.resolvedMmCode, contextText]);

  const isOutOfScope = Boolean(selectedMember && selectedEval && !selectedEval.isFullyInScope);
  const recommendedManager = routing.recommendedManager;
  const hasDifferentRecommended = Boolean(
    recommendedManager && selectedMember && recommendedManager.id !== selectedMember.id
  );

  if (managers.length === 0) {
    return (
      <div className="text-[11px] font-semibold text-[#8A5A19] bg-[#FDF6E7] border border-[#E5CF9E] rounded-xl px-3 py-1.5">
        لا يوجد حساب «مدير بحوث» نشط حالياً — يرجى إضافته من «إدارة المستخدمين والصلاحيات».
      </div>
    );
  }

  const handleSelectChange = (nextId: string) => {
    const nextMember = managers.find((m) => m.id === nextId);
    if (!nextMember) return;
    const evalNext = evaluateMemberMatchesTicketScope(nextMember, {
      geoCountry: routing.resolvedGeoBucket,
      mmCode: routing.resolvedMmCode,
      contextText,
    });
    if (!evalNext.isFullyInScope && confirmOutOfScopeBeforeAssign) {
      setPendingOverrideId(nextMember.id);
      return;
    }
    setPendingOverrideId(null);
    dispatchSelection(nextMember, !evalNext.isFullyInScope);
  };

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        {label && (
          <span className="inline-flex items-center gap-1 text-[11px] font-display font-bold text-[#1F1F1C]/75 shrink-0">
            <UserCheck className="w-3.5 h-3.5 text-[#D97757]" />
            <span>{label}</span>
          </span>
        )}
        <select
          data-testid="researcher-assignment-select"
          disabled={disabled}
          value={effectiveSelectedId}
          onChange={(e) => handleSelectChange(e.target.value)}
          className={`${
            compact ? 'px-2.5 py-1 text-[11px]' : 'px-3 py-1.5 text-xs'
          } rounded-xl bg-[#FAF7F2] border border-[#D8C7B2] focus:border-[#D97757] focus:outline-none font-bold text-[#1F1F1C] cursor-pointer max-w-full`}
        >
          {managers.map((mgr) => {
            const evalMgr = evaluateMemberMatchesTicketScope(mgr, {
              geoCountry: routing.resolvedGeoBucket,
              mmCode: routing.resolvedMmCode,
              contextText,
            });
            const brief = formatJurisdictionBrief(mgr.jurisdictionScope);
            return (
              <option key={mgr.id} value={mgr.id}>
                {mgr.name} — {brief}
                {evalMgr.isFullyInScope ? ' ✓' : ' (خارج النطاق)'}
              </option>
            );
          })}
        </select>
      </div>

      {isOutOfScope && selectedMember && (
        <div
          data-testid="out-of-scope-assignment-warning"
          className="rounded-xl bg-[#FEF6E6] border border-[#D89B3C] p-3 space-y-2 text-right shadow-2xs"
        >
          <div className="flex items-start gap-2 text-xs font-display font-extrabold text-[#8A510F] leading-relaxed">
            <AlertTriangle className="w-4 h-4 text-[#C67C19] shrink-0 mt-0.5" />
            <span>
              ⚠️ تنبيه تجاوز النطاق: هذه التذكرة تقع خارج النطاق المخصص لـ{' '}
              <strong className="underline">{selectedMember.name}</strong>
              {routing.resolvedGeoBucket || routing.resolvedMmCode
                ? ` (${[routing.resolvedGeoBucket, routing.resolvedMmCode]
                    .filter(Boolean)
                    .join(' · ')})`
                : ''}
              .
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-0.5">
            {hasDifferentRecommended && recommendedManager && (
              <button
                type="button"
                data-testid="assign-recommended-in-scope-btn"
                onClick={() => {
                  setPendingOverrideId(null);
                  dispatchSelection(recommendedManager, false);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#2D6A4F] hover:bg-[#23543E] text-[#FAF7F2] text-[11px] font-display font-extrabold cursor-pointer transition-colors"
              >
                <Lightbulb className="w-3.5 h-3.5 shrink-0" />
                <span>
                  💡 الباحث المرشح داخل النطاق الصحيح: {recommendedManager.name} — تعيينه بضغطة واحدة
                </span>
              </button>
            )}

            <button
              type="button"
              data-testid="confirm-sovereign-override-assign-btn"
              onClick={() => {
                setPendingOverrideId(null);
                dispatchSelection(selectedMember, true);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#FAF7F2] hover:bg-[#F2E5CE] text-[#8A510F] border border-[#C67C19]/70 text-[11px] font-display font-extrabold cursor-pointer transition-colors"
            >
              <Check className="w-3.5 h-3.5 shrink-0" />
              <span>تأكيد الإسناد الاستثنائي رغماً عن ذلك</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
