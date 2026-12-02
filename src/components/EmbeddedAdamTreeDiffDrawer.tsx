import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  GitBranch,
  Search,
  Sparkles,
  Trees,
  X,
} from 'lucide-react';
import { AdamTreeInteractiveNode } from '../utils/lineageEngine';

interface EmbeddedAdamTreeDiffDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  queriedName: string;
  allAdamNodes: AdamTreeInteractiveNode[];
  initialMatchedNode?: AdamTreeInteractiveNode | null;
  proposedChainNames: string[];
  ticketFamilyName: string;
  ticketLocationLabel?: string;
  currentBridgePreview?: string;
  onSelectJunctionNode: (
    node: AdamTreeInteractiveNode,
    chainPreview: string
  ) => void;
}

const ARABIC_ARC_LABELS: Record<string, string> = {
  FE0: 'بيت / عائلة',
  B9: 'فخذ قريب',
  B8: 'فخذ فرعي',
  B7: 'فخذ وسيط',
  B6: 'عشيرة / بطن فرعي',
  B5: 'عشيرة',
  B4: 'بطن',
  B3: 'عمارة',
  B2: 'فخذ / فرع',
  B1: 'بطن قبلي',
  B0: 'الجد الجامع للفرع',
  MT: 'قبيلة أم',
  MF: 'حلف قبلي',
  M: 'جذم تاريخي',
  UNASSIGNED: 'جد وسيط',
};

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

export function formatArcCodeWithArabicLabel(code?: string | null): string {
  const clean = (code || 'UNASSIGNED').trim().toUpperCase();
  const label = ARABIC_ARC_LABELS[clean] || 'حلقة تاريخية';
  if (clean === 'UNASSIGNED') return label;
  return `${label} · ${clean}`;
}

export const EmbeddedAdamTreeDiffDrawer: React.FC<
  EmbeddedAdamTreeDiffDrawerProps
> = ({
  isOpen,
  onClose,
  queriedName,
  allAdamNodes,
  initialMatchedNode,
  proposedChainNames,
  ticketFamilyName,
  ticketLocationLabel,
  onSelectJunctionNode,
}) => {
  const [searchQuery, setSearchQuery] = useState(queriedName || '');
  const [focusedNodeId, setFocusedNodeId] = useState<string>(
    initialMatchedNode?.node_id || ''
  );

  const nodesById = useMemo(() => {
    const map = new Map<string, AdamTreeInteractiveNode>();
    for (const n of allAdamNodes) {
      map.set(n.node_id, n);
    }
    return map;
  }, [allAdamNodes]);

  const adamNormalizedNameSet = useMemo(() => {
    const set = new Set<string>();
    for (const n of allAdamNodes) {
      const k = normAr(n.name);
      if (k) set.add(k);
    }
    return set;
  }, [allAdamNodes]);

  useEffect(() => {
    if (!isOpen) return;
    setSearchQuery(queriedName || '');
    if (initialMatchedNode?.node_id) {
      setFocusedNodeId(initialMatchedNode.node_id);
      return;
    }
    const qNorm = normAr(queriedName);
    if (qNorm) {
      const found =
        allAdamNodes.find((n) => normAr(n.name) === qNorm) ||
        allAdamNodes.find((n) => normAr(n.name).includes(qNorm));
      if (found) {
        setFocusedNodeId(found.node_id);
        return;
      }
    }
    if (allAdamNodes.length > 0 && !focusedNodeId) {
      setFocusedNodeId(allAdamNodes[0].node_id);
    }
  }, [isOpen, queriedName, initialMatchedNode?.node_id, allAdamNodes]);

  const searchResults = useMemo(() => {
    const q = normAr(searchQuery);
    if (!q) return allAdamNodes.slice(0, 12);
    const exact: AdamTreeInteractiveNode[] = [];
    const partial: AdamTreeInteractiveNode[] = [];
    for (const n of allAdamNodes) {
      const nn = normAr(n.name);
      if (nn === q) exact.push(n);
      else if (nn.includes(q) || q.includes(nn)) partial.push(n);
      if (exact.length + partial.length >= 24) break;
    }
    return [...exact, ...partial].slice(0, 18);
  }, [searchQuery, allAdamNodes]);

  const focusedNode = useMemo(() => {
    if (focusedNodeId && nodesById.has(focusedNodeId)) {
      return nodesById.get(focusedNodeId) || null;
    }
    return searchResults[0] || allAdamNodes[0] || null;
  }, [focusedNodeId, nodesById, searchResults, allAdamNodes]);

  const ancestorsUpward = useMemo(() => {
    if (!focusedNode) return [] as AdamTreeInteractiveNode[];
    const list: AdamTreeInteractiveNode[] = [];
    const visited = new Set<string>([focusedNode.node_id]);
    let curr: AdamTreeInteractiveNode | undefined = focusedNode;
    let guard = 0;
    while (curr?.parent_id && guard < 18) {
      guard += 1;
      if (visited.has(curr.parent_id)) break;
      const parent = nodesById.get(curr.parent_id);
      if (!parent) break;
      visited.add(parent.node_id);
      list.push(parent);
      curr = parent;
    }
    return list;
  }, [focusedNode, nodesById]);

  const directChildren = useMemo(() => {
    if (!focusedNode) return [] as AdamTreeInteractiveNode[];
    return allAdamNodes
      .filter((n) => n.parent_id === focusedNode.node_id)
      .slice(0, 30);
  }, [focusedNode, allAdamNodes]);

  if (!isOpen) return null;

  const buildChainPreviewForNode = (node: AdamTreeInteractiveNode): string => {
    const up: string[] = [node.name];
    const visited = new Set<string>([node.node_id]);
    let curr: AdamTreeInteractiveNode | undefined = node;
    let guard = 0;
    while (curr?.parent_id && guard < 12) {
      guard += 1;
      if (visited.has(curr.parent_id)) break;
      const parent = nodesById.get(curr.parent_id);
      if (!parent) break;
      visited.add(parent.node_id);
      up.push(parent.name);
      curr = parent;
    }
    if (
      up.length > 0 &&
      !up[up.length - 1].includes('آدم')
    ) {
      up.push('آدم عليه السلام');
    }
    return up.join(' ← ');
  };

  return (
    <div
      dir="rtl"
      className="fixed inset-0 z-50 flex justify-end bg-[#1F1F1C]/30 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <aside
        data-testid="embedded-adam-tree-diff-drawer"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-4xl h-full bg-[#FAF7F2] border-r border-[#D8C7B2] shadow-2xl flex flex-col overflow-hidden"
      >
        {/* Header */}
        <header className="px-4 sm:px-5 py-3.5 sm:py-4 bg-[#F5F1E8] border-b border-[#D8C7B2] flex items-start justify-between gap-3 shrink-0">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-[#E8DED2] border border-[#D8C7B2] text-[#D97757] text-[11px] font-bold">
                <Trees className="w-3.5 h-3.5" />
                <span>الرادار المدمج لشجرة آدم والمقارنة البصرية</span>
              </span>
              <span className="px-2 py-0.5 rounded-md bg-[#FAF7F2] border border-[#D8C7B2] text-[#1F1F1C]/80 text-[11px] font-bold">
                عائلة: {ticketFamilyName}
                {ticketLocationLabel ? ` · ${ticketLocationLabel}` : ''}
              </span>
            </div>
            <h3 className="text-base sm:text-lg font-extrabold font-display text-[#1F1F1C]">
              فحص موقع الالتقاء ومقارنة المسار المقترح بفروع شجرة آدم دون مغادرة التذكرة
            </h3>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق رادار شجرة آدم"
            className="p-2 rounded-xl bg-[#FAF7F2] hover:bg-[#E8DED2] border border-[#D8C7B2] text-[#1F1F1C] cursor-pointer transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </header>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* Quick Live Search Inside Adam Tree */}
          <div className="rounded-2xl bg-[#F5F1E8] border border-[#D8C7B2] p-4 space-y-3">
            <div className="relative">
              <Search className="w-4 h-4 text-[#D97757] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="ابحث عن أي جد أو فخذ أو قبيلة داخل شجرة آدم للمقارنة والالتحام..."
                className="w-full rounded-xl bg-[#FAF7F2] border border-[#D8C7B2] pr-9 pl-3 py-2.5 text-xs font-bold text-[#1F1F1C] focus:outline-none focus:border-[#D97757]"
              />
            </div>

            <div className="flex flex-wrap gap-1.5">
              {searchResults.length === 0 ? (
                <span className="text-xs text-[#1F1F1C]/70">
                  لم يُعثر على عقدة مطابقة بالاسم «{searchQuery}» في شجرة آدم — يمكنك اختيار الجد الأعلى الأقرب لربط هذا الفرع به.
                </span>
              ) : (
                searchResults.map((node) => {
                  const isFocused = focusedNode?.node_id === node.node_id;
                  return (
                    <button
                      key={node.node_id}
                      type="button"
                      onClick={() => setFocusedNodeId(node.node_id)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-bold border transition-all cursor-pointer ${
                        isFocused
                          ? 'bg-[#D97757] text-[#F5F1E8] border-[#D97757]'
                          : 'bg-[#FAF7F2] hover:bg-[#E8DED2] text-[#1F1F1C] border-[#D8C7B2]'
                      }`}
                    >
                      {node.name}{' '}
                      <span
                        className={`text-[10px] ${
                          isFocused ? 'text-[#F5F1E8]/85' : 'text-[#D97757]'
                        }`}
                      >
                        ({formatArcCodeWithArabicLabel(node.arc_code)})
                      </span>
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {/* Side-by-Side Visual Diff */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Column 1: Ticket Proposed Lineage Path */}
            <div className="rounded-2xl bg-[#F5F1E8] border border-[#D8C7B2] p-4 space-y-3">
              <div className="flex items-center justify-between gap-2 border-b border-[#D8C7B2] pb-2">
                <span className="text-xs font-extrabold font-display text-[#1F1F1C] flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-[#D97757]" />
                  <span>مسار التذكرة المقترح ({ticketFamilyName})</span>
                </span>
                <span className="text-[10px] font-bold text-[#1F1F1C]/70">
                  {proposedChainNames.length} محطات
                </span>
              </div>

              <div className="space-y-2">
                {proposedChainNames.map((stationName, idx) => {
                  const existsInAdam = adamNormalizedNameSet.has(normAr(stationName));
                  return (
                    <div
                      key={`${stationName}-${idx}`}
                      className={`rounded-xl border p-2.5 flex items-center justify-between gap-2 text-xs ${
                        existsInAdam
                          ? 'bg-[#EDF5F0] border-[#2E5239]/35 text-[#1F1F1C]'
                          : 'bg-[#FAF3EC] border-[#D97757]/60 text-[#1F1F1C]'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className={`w-5 h-5 rounded-full text-[10px] font-bold flex items-center justify-center shrink-0 ${
                            existsInAdam
                              ? 'bg-[#2E5239] text-[#F5F1E8]'
                              : 'bg-[#D97757] text-[#F5F1E8]'
                          }`}
                        >
                          {idx + 1}
                        </span>
                        <span className="font-extrabold truncate">{stationName}</span>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded-md text-[10px] font-bold shrink-0 ${
                          existsInAdam
                            ? 'bg-[#FAF7F2] text-[#2E5239] border border-[#2E5239]/30'
                            : 'bg-[#FAF7F2] text-[#D97757] border border-[#D97757]/40'
                        }`}
                      >
                        {existsInAdam
                          ? '✓ موجود في شجرة آدم'
                          : '✦ حلقة إثراء جديدة'}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Column 2: Focused Adam Tree Node Context (Ancestors + Existing Branches) */}
            <div className="rounded-2xl bg-[#F5F1E8] border border-[#D8C7B2] p-4 space-y-3.5">
              {focusedNode ? (
                <>
                  <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[#D8C7B2] pb-2.5">
                    <div>
                      <span className="text-[11px] font-bold text-[#2E5239] block">
                        العقدة المحددة في شجرة آدم
                      </span>
                      <h4 className="text-base font-extrabold font-display text-[#1F1F1C]">
                        {focusedNode.name}
                      </h4>
                      <span className="text-[11px] text-[#1F1F1C]/70">
                        {formatArcCodeWithArabicLabel(focusedNode.arc_code)} · معرّف{' '}
                        <span className="font-mono">{focusedNode.node_id}</span>
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        onSelectJunctionNode(
                          focusedNode,
                          buildChainPreviewForNode(focusedNode)
                        );
                        onClose();
                      }}
                      className="px-3.5 py-2 rounded-xl bg-[#D97757] hover:bg-[#C66546] text-[#F5F1E8] text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer shadow-2xs"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>اعتماد كنقطة التقاء</span>
                    </button>
                  </div>

                  {/* Upward Ancestors Spine */}
                  <div className="space-y-1.5">
                    <span className="text-[11px] font-bold text-[#1F1F1C]/70 block">
                      الأجداد الأعلون حتى شجرة آدم ({ancestorsUpward.length}):
                    </span>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="px-2.5 py-1 rounded-lg bg-[#EDF5F0] border border-[#2E5239]/40 text-[#2E5239] text-xs font-extrabold">
                        {focusedNode.name}
                      </span>
                      {ancestorsUpward.map((anc) => (
                        <React.Fragment key={anc.node_id}>
                          <span className="text-[#D97757] text-xs font-bold">←</span>
                          <button
                            type="button"
                            onClick={() => setFocusedNodeId(anc.node_id)}
                            className="px-2.5 py-1 rounded-lg bg-[#FAF7F2] hover:bg-[#E8DED2] border border-[#D8C7B2] text-[#1F1F1C] text-xs font-bold cursor-pointer"
                          >
                            {anc.name}
                          </button>
                        </React.Fragment>
                      ))}
                    </div>
                  </div>

                  {/* Existing Child Branches in Adam Tree */}
                  <div className="space-y-1.5">
                    <span className="text-[11px] font-bold text-[#1F1F1C]/70 flex items-center gap-1">
                      <GitBranch className="w-3.5 h-3.5 text-[#D97757]" />
                      <span>
                        الفروع الأبناء الحالية أسفل «{focusedNode.name}» ({directChildren.length}):
                      </span>
                    </span>
                    {directChildren.length === 0 ? (
                      <div className="rounded-xl bg-[#FAF7F2] border border-[#E8DED2] p-3 text-xs text-[#1F1F1C]/70">
                        لا توجد فروع فرعية مسجلة أسفل هذه العقدة حالياً — جاهزة لاستقبال فرع عائلة «{ticketFamilyName}» دون تعارض.
                      </div>
                    ) : (
                      <div className="flex flex-wrap gap-1.5 max-h-48 overflow-y-auto">
                        {directChildren.map((child) => (
                          <button
                            key={child.node_id}
                            type="button"
                            onClick={() => setFocusedNodeId(child.node_id)}
                            className="px-2.5 py-1 rounded-lg bg-[#FAF7F2] hover:bg-[#E8DED2] border border-[#D8C7B2] text-xs font-bold text-[#1F1F1C] cursor-pointer transition-colors"
                          >
                            {child.name}{' '}
                            <span className="text-[10px] text-[#D97757]">
                              ({formatArcCodeWithArabicLabel(child.arc_code)})
                            </span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </>
              ) : (
                <div className="text-xs text-[#1F1F1C]/70 p-4 text-center">
                  اختر عقدة من نتائج البحث أعلاه لاستعراض أجدادها وفروعها الحالية.
                </div>
              )}
            </div>
          </div>
        </div>
      </aside>
    </div>
  );
};
