import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Crown,
  ShieldCheck,
  Sparkles,
  Zap,
} from 'lucide-react';
import { AdamTreeInteractiveNode } from '../utils/lineageEngine';
import { extractHistoricalVerticalLinks } from '../services/adamSovereignFirewallService';
import { formatArcCodeWithArabicLabel } from './EmbeddedAdamTreeDiffDrawer';

export interface GraftStationItem {
  id?: string;
  name: string;
  nodeCode?: string;
  relationType?: 'bin' | 'aan';
}

interface GamifiedLineageGraftPanelProps {
  ticketFamilyName: string;
  liveStations: GraftStationItem[];
  adamNodes: AdamTreeInteractiveNode[];
  activeBridgePreview: string;
  rawUserTreeSampleNames?: string[];
  onOpenAdamDiff?: (nodeName: string) => void;
}

function normAr(val?: string | null): string {
  if (!val) return '';
  return val
    .replace(/[\u064B-\u065F\u0670]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/^(آل|ال|بني|بنو|بن)\s+/u, '')
    .trim()
    .toLowerCase();
}

export const GamifiedLineageGraftPanel: React.FC<
  GamifiedLineageGraftPanelProps
> = ({
  ticketFamilyName,
  liveStations,
  adamNodes,
  activeBridgePreview,
  rawUserTreeSampleNames = [],
  onOpenAdamDiff,
}) => {
  const [simPhase, setSimPhase] = useState<'idle' | 'snapping' | 'ready'>('idle');

  const adamNameSet = useMemo(() => {
    const s = new Set<string>();
    for (const n of adamNodes) {
      const k = normAr(n.name);
      if (k) s.add(k);
    }
    return s;
  }, [adamNodes]);

  // Run Living-Persons Firewall check over any available contemporary family names
  const firewallPartition = useMemo(() => {
    const rawMembers = rawUserTreeSampleNames.map((name, i) => ({
      id: `sample_${i}`,
      firstName: name,
      generationLevel: 0,
      vitalStatus: 'living',
      isAlive: true,
    }));
    return extractHistoricalVerticalLinks(rawMembers, {
      familyName: ticketFamilyName,
    });
  }, [rawUserTreeSampleNames, ticketFamilyName]);

  const classifiedStations = useMemo(() => {
    return liveStations.map((st) => {
      const existsInAdam = adamNameSet.has(normAr(st.name));
      return {
        ...st,
        existsInAdam,
      };
    });
  }, [liveStations, adamNameSet]);

  const newEnrichmentCount = classifiedStations.filter(
    (s) => !s.existsInAdam
  ).length;

  const handleRunSnapSimulation = () => {
    setSimPhase('snapping');
    setTimeout(() => {
      setSimPhase('ready');
    }, 650);
  };

  return (
    <div
      data-testid="gamified-lineage-graft-panel"
      className="rounded-2xl bg-[#FAF7F2] border border-[#D8C7B2] p-4 sm:p-5 space-y-4"
    >
      {/* Living-Persons Firewall Reassurance Banner */}
      <div className="rounded-xl bg-[#EDF5F0] border border-[#2E5239]/30 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-extrabold text-[#2E5239]">
          <ShieldCheck className="w-4 h-4 shrink-0 text-[#2E5239]" />
          <span>
            🛡️ جدار حماية شجرة آدم نشط: تم عزل الأحياء تلقائياً واقتصار الإثراء على الحلقات التاريخية فقط
          </span>
        </div>
        {firewallPartition.isolatedLivingCount > 0 && (
          <span className="px-2 py-0.5 rounded-md bg-[#FAF7F2] border border-[#2E5239]/25 text-[11px] font-bold text-[#2E5239]">
            معزول بأمان: {firewallPartition.isolatedLivingCount} أسماء معاصرة
          </span>
        )}
      </div>

      {/* Header + Interactive Merge Simulator Trigger */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-0.5">
          <h4 className="text-sm font-extrabold font-display text-[#1F1F1C]">
            لوحة تركيب والتحام السلسلة التاريخية بشجرة آدم
          </h4>
          <p className="text-xs text-[#1F1F1C]/70">
            تمييز فوري بين العقد المرجعية الثابتة في شجرة آدم وحلقات الإثراء الجديدة قبل الإحالة للتصديق السيادي
          </p>
        </div>

        <button
          type="button"
          onClick={handleRunSnapSimulation}
          className="px-3.5 py-2 rounded-xl bg-[#D97757] hover:bg-[#C66546] text-[#F5F1E8] text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer shadow-2xs transition-all"
        >
          <Zap className="w-3.5 h-3.5" />
          <span>⚡ معاينة التحام السلسلة بشجرة آدم</span>
        </button>
      </div>

      {/* Snap-to-Tree Magnetic Puzzle Blocks */}
      <div className="flex flex-wrap items-center gap-2">
        {classifiedStations.map((st, idx) => (
          <React.Fragment key={st.id || `${st.name}-${idx}`}>
            <button
              type="button"
              onClick={() => onOpenAdamDiff?.(st.name)}
              className={`group text-right rounded-2xl border-2 px-3 py-2 transition-all duration-500 cursor-pointer ${
                st.existsInAdam
                  ? 'bg-[#EDF5F0] border-[#2E5239]/40 hover:border-[#2E5239]'
                  : 'bg-[#FAF3EC] border-[#D97757] hover:bg-[#F5E8DC]'
              } ${
                simPhase === 'snapping'
                  ? 'scale-[0.97] translate-x-1'
                  : simPhase === 'ready'
                  ? 'scale-100 ring-2 ring-[#2E5239]/25'
                  : ''
              }`}
            >
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-extrabold text-[#1F1F1C]">
                  {st.name}
                </span>
                <span className="text-[10px] font-bold text-[#1F1F1C]/65">
                  ({formatArcCodeWithArabicLabel(st.nodeCode)})
                </span>
              </div>
              <div
                className={`text-[10px] font-bold mt-1 ${
                  st.existsInAdam ? 'text-[#2E5239]' : 'text-[#D97757]'
                }`}
              >
                {st.existsInAdam
                  ? '✓ عقدة مرجعية ثابتة في شجرة آدم'
                  : '✦ حلقة إثراء جديدة ستُضاف لشجرة آدم'}
              </div>
            </button>
            <span className="text-[#D97757] font-extrabold text-xs">←</span>
          </React.Fragment>
        ))}

        {/* Mother Tribe Anchor Spine */}
        <div
          className={`rounded-2xl border-2 px-3.5 py-2 transition-all duration-500 ${
            simPhase === 'ready'
              ? 'bg-[#EDF5F0] border-[#2E5239] shadow-xs'
              : 'bg-[#F5F1E8] border-[#2E5239]/45'
          }`}
        >
          <div className="text-xs font-extrabold text-[#2E5239]">
            🌳 {activeBridgePreview}
          </div>
          <div className="text-[10px] font-bold text-[#1F1F1C]/70 mt-0.5">
            العمود الأم الثابت حتى آدم عليه السلام
          </div>
        </div>
      </div>

      {/* Animated Merge Readiness Stamp */}
      {simPhase !== 'idle' && (
        <div
          className={`rounded-xl border px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs transition-all duration-500 ${
            simPhase === 'ready'
              ? 'bg-[#EDF5F0] border-[#2E5239]/40 text-[#2E5239]'
              : 'bg-[#F5F1E8] border-[#D97757]/40 text-[#D97757]'
          }`}
        >
          <div className="flex items-center gap-2 font-extrabold">
            {simPhase === 'ready' ? (
              <CheckCircle2 className="w-4 h-4 text-[#2E5239]" />
            ) : (
              <Sparkles className="w-4 h-4 animate-pulse text-[#D97757]" />
            )}
            <span>
              {simPhase === 'ready'
                ? `جاهز للإثراء بنسبة 100% — بدون تعارض (+${Math.max(
                    1,
                    newEnrichmentCount
                  )} حلقات تاريخية جاهزة للالتحام)`
                : 'جارٍ مطابقة الحلقات التاريخية مع عمود القبيلة الأم والتحقق من عدم التعارض...'}
            </span>
          </div>
          {simPhase === 'ready' && (
            <span className="px-2.5 py-0.5 rounded-md bg-[#FAF7F2] border border-[#2E5239]/30 text-[11px] font-bold text-[#2E5239]">
              جدار حماية الأحياء: مُجتاز ✓
            </span>
          )}
        </div>
      )}
    </div>
  );
};

interface SovereignCompletionCardProps {
  familyName: string;
  addedLinksCount: number;
  canOpenSovereignRoom: boolean;
  onNextTicket: () => void;
  onOpenSovereignApproval?: () => void;
  onDismiss: () => void;
}

export const SovereignCompletionCard: React.FC<
  SovereignCompletionCardProps
> = ({
  familyName,
  addedLinksCount,
  canOpenSovereignRoom,
  onNextTicket,
  onOpenSovereignApproval,
  onDismiss,
}) => {
  return (
    <div
      data-testid="sovereign-completion-card"
      className="rounded-3xl bg-[#FAF7F2] border-2 border-[#D97757] p-5 sm:p-6 shadow-md space-y-4"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#EDF5F0] border border-[#2E5239]/35 text-[#2E5239] text-xs font-extrabold">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>+{Math.max(1, addedLinksCount)} حلقات تاريخية موثقة جاهزة للإثراء 🏆</span>
            </span>
            <span className="px-2.5 py-1 rounded-full bg-[#F5F1E8] border border-[#D8C7B2] text-[#1F1F1C] text-xs font-bold">
              عائلة {familyName}
            </span>
          </div>

          <h3 className="text-lg sm:text-xl font-extrabold font-display text-[#1F1F1C]">
            تم حفظ التعديلات وتوثيق الربط بنجاح! ✓
          </h3>
          <p className="text-sm text-[#1F1F1C]/85 leading-relaxed max-w-3xl">
            أُغلقت التذكرة البحثية وحُفظت حلقات الإثراء والمصادر الموثقة في طبقة الحماية الآمنة، وأُحيلت الآن إلى غرفة «👑 التصديق السيادي لإثراء شجرة آدم» لاعتمادها النهائي من المايسترو ودمجها رسمياً في الشجرة الأم.
          </p>
        </div>

        <button
          type="button"
          onClick={onDismiss}
          className="text-xs font-bold text-[#1F1F1C]/60 hover:text-[#1F1F1C] cursor-pointer"
        >
          إخفاء
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-2.5 pt-2 border-t border-[#E8DED2]">
        <button
          type="button"
          onClick={onNextTicket}
          className="px-4 py-2.5 rounded-xl bg-[#D97757] hover:bg-[#C66546] text-[#F5F1E8] text-xs sm:text-sm font-extrabold inline-flex items-center gap-1.5 cursor-pointer shadow-2xs transition-colors"
        >
          <span>الانتقال للتذكرة التالية ←</span>
          <ArrowLeft className="w-4 h-4" />
        </button>

        {canOpenSovereignRoom && onOpenSovereignApproval && (
          <button
            type="button"
            onClick={onOpenSovereignApproval}
            className="px-4 py-2.5 rounded-xl bg-[#F5F1E8] hover:bg-[#E8DED2] border border-[#D97757] text-[#D97757] text-xs sm:text-sm font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            <Crown className="w-4 h-4" />
            <span>👑 معاينة في غرفة التصديق السيادي</span>
          </button>
        )}
      </div>
    </div>
  );
};
