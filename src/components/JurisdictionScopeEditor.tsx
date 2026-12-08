import React, { useEffect, useMemo, useState } from 'react';
import { Globe2, Loader2, Search, ShieldCheck, TreePine } from 'lucide-react';
import { ResearcherJurisdictionScope } from '../services/firestoreService';
import {
  JURISDICTION_GEO_COUNTRIES,
  JurisdictionMmCodeOption,
  fetchJurisdictionMmCodes,
  normalizeJurisdictionScope,
} from '../services/jurisdictionService';

interface JurisdictionScopeEditorProps {
  value: ResearcherJurisdictionScope;
  onChange: (next: ResearcherJurisdictionScope) => void;
  compact?: boolean;
}

export const JurisdictionScopeEditor: React.FC<JurisdictionScopeEditorProps> = ({
  value,
  onChange,
  compact = false,
}) => {
  const scope = useMemo(() => normalizeJurisdictionScope(value), [value]);
  const [mmOptions, setMmOptions] = useState<JurisdictionMmCodeOption[]>([]);
  const [loadingMm, setLoadingMm] = useState(true);
  const [mmSearch, setMmSearch] = useState('');

  useEffect(() => {
    let active = true;
    setLoadingMm(true);
    fetchJurisdictionMmCodes()
      .then((list) => {
        if (active) setMmOptions(list);
      })
      .finally(() => {
        if (active) setLoadingMm(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const filteredMmOptions = useMemo(() => {
    const q = mmSearch.trim().toLowerCase();
    if (!q) return mmOptions;
    return mmOptions.filter(
      (opt) =>
        opt.code.toLowerCase().includes(q) ||
        opt.label_ar.toLowerCase().includes(q)
    );
  }, [mmOptions, mmSearch]);

  const toggleAllGeo = () => {
    const nextAllGeo = !scope.all_geo;
    onChange({
      ...scope,
      all_geo: nextAllGeo,
      geo_countries: nextAllGeo ? [] : scope.geo_countries,
    });
  };

  const toggleCountry = (country: string) => {
    const exists = scope.geo_countries.includes(country);
    const nextCountries = exists
      ? scope.geo_countries.filter((c) => c !== country)
      : [...scope.geo_countries, country];
    onChange({
      ...scope,
      all_geo: nextCountries.length === 0,
      geo_countries: nextCountries,
    });
  };

  const toggleAllMm = () => {
    const nextAllMm = !scope.all_mm;
    onChange({
      ...scope,
      all_mm: nextAllMm,
      mm_codes: nextAllMm ? [] : scope.mm_codes,
    });
  };

  const toggleMmCode = (code: string) => {
    const exists = scope.mm_codes.includes(code);
    const nextCodes = exists
      ? scope.mm_codes.filter((c) => c !== code)
      : [...scope.mm_codes, code];
    onChange({
      ...scope,
      all_mm: nextCodes.length === 0,
      mm_codes: nextCodes,
    });
  };

  return (
    <div
      data-testid="jurisdiction-scope-editor"
      className={`rounded-2xl border border-[#D8C7B2] bg-[#FAF7F2] ${
        compact ? 'p-3.5 space-y-3.5' : 'p-4 space-y-4'
      }`}
    >
      <div className="flex items-start justify-between gap-2 border-b border-[#E5DAC8] pb-2.5">
        <div className="space-y-0.5">
          <div className="flex items-center gap-1.5 text-xs font-display font-extrabold text-[#1F1F1C]">
            <ShieldCheck className="w-4 h-4 text-[#D97757] shrink-0" />
            <span>🎯 نطاق اختصاص مدير البحوث (التوجيه الآلي وعزل التذاكر)</span>
          </div>
          <p className="text-[11px] text-[#1F1F1C]/65">
            تُوجَّه التذاكر الجديدة والعناقيد آلياً لهذا الحساب وتُعزل مساحته وفق النطاق الجغرافي والنسبي أدناه.
          </p>
        </div>
      </div>

      {/* AXIS 1: GEOGRAPHIC SCOPE */}
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-[11.5px] font-display font-extrabold text-[#1F1F1C]">
            <Globe2 className="w-3.5 h-3.5 text-[#2D6A4F]" />
            <span>النطاق الجغرافي (Geographic Scope)</span>
          </span>
          <span className="text-[10.5px] font-bold text-[#1F1F1C]/60">
            {scope.all_geo
              ? 'شامل لكل الدول'
              : `${scope.geo_countries.length} دولة محددة`}
          </span>
        </div>

        <button
          type="button"
          onClick={toggleAllGeo}
          data-testid="scope-toggle-all-geo"
          className={`w-full px-3 py-2 rounded-xl border text-right text-xs font-display font-extrabold transition-all cursor-pointer flex items-center justify-between ${
            scope.all_geo
              ? 'bg-[#2D6A4F] text-[#FAF7F2] border-[#1F4F3A] shadow-2xs'
              : 'bg-[#F5F1E8] text-[#1F1F1C] border-[#D8C7B2] hover:border-[#2D6A4F]/60'
          }`}
        >
          <span>🌍 كل النطاقات الجغرافية</span>
          <span className="text-[10px] font-mono">
            {scope.all_geo ? 'مفعّل ✓' : 'تخصيص دول'}
          </span>
        </button>

        <div className="flex flex-wrap gap-1.5 pt-0.5">
          {JURISDICTION_GEO_COUNTRIES.map((country) => {
            const active = !scope.all_geo && scope.geo_countries.includes(country);
            return (
              <button
                key={country}
                type="button"
                onClick={() => toggleCountry(country)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-all cursor-pointer ${
                  active
                    ? 'bg-[#D97757] text-[#FAF7F2] border-[#B85E40]'
                    : 'bg-[#FFFFFF] text-[#1F1F1C]/80 border-[#DFD3C3] hover:border-[#D97757]/60'
                }`}
              >
                {country}
              </button>
            );
          })}
        </div>
      </div>

      {/* AXIS 2: GENEALOGICAL MM CODING SCOPE */}
      <div className="space-y-2 pt-2 border-t border-[#E5DAC8]">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-[11.5px] font-display font-extrabold text-[#1F1F1C]">
            <TreePine className="w-3.5 h-3.5 text-[#8A5A19]" />
            <span>النطاق النسبي والترميز (Genealogical MM Coding Scope)</span>
          </span>
          <span className="text-[10.5px] font-bold text-[#1F1F1C]/60">
            {scope.all_mm
              ? 'شامل لكافة رموز MM'
              : `${scope.mm_codes.length} ترميز محدد`}
          </span>
        </div>

        <button
          type="button"
          onClick={toggleAllMm}
          data-testid="scope-toggle-all-mm"
          className={`w-full px-3 py-2 rounded-xl border text-right text-xs font-display font-extrabold transition-all cursor-pointer flex items-center justify-between ${
            scope.all_mm
              ? 'bg-[#8A5A19] text-[#FAF7F2] border-[#6E4511] shadow-2xs'
              : 'bg-[#F5F1E8] text-[#1F1F1C] border-[#D8C7B2] hover:border-[#8A5A19]/60'
          }`}
        >
          <span>🌳 كل النطاقات النسبية (كافة رموز شجرة آدم)</span>
          <span className="text-[10px] font-mono">
            {scope.all_mm ? 'مفعّل ✓' : 'تخصيص رموز MM'}
          </span>
        </button>

        <div className="relative">
          <Search className="w-3.5 h-3.5 text-[#1F1F1C]/45 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={mmSearch}
            onChange={(e) => setMmSearch(e.target.value)}
            placeholder="بحث سريع برمز MM أو اسم القبيلة الأم..."
            className="w-full pr-8 pl-3 py-1.5 rounded-xl bg-[#FFFFFF] border border-[#D8C7B2] text-[11.5px] text-[#1F1F1C] focus:outline-none focus:border-[#D97757]"
          />
        </div>

        {loadingMm ? (
          <div className="flex items-center gap-2 py-2 text-[11px] text-[#1F1F1C]/65">
            <Loader2 className="w-3.5 h-3.5 animate-spin text-[#D97757]" />
            <span>جارٍ تحميل رموز MM المعتمدة من شجرة آدم...</span>
          </div>
        ) : (
          <div className="max-h-36 overflow-y-auto flex flex-wrap gap-1.5 p-1">
            {filteredMmOptions.map((opt) => {
              const active = !scope.all_mm && scope.mm_codes.includes(opt.code);
              return (
                <button
                  key={opt.code}
                  type="button"
                  onClick={() => toggleMmCode(opt.code)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-all cursor-pointer inline-flex items-center gap-1.5 ${
                    active
                      ? 'bg-[#6B3FA0] text-[#FAF7F2] border-[#532E80]'
                      : 'bg-[#FFFFFF] text-[#1F1F1C]/80 border-[#DFD3C3] hover:border-[#6B3FA0]/60'
                  }`}
                >
                  <span className="font-mono text-[10px] opacity-85">
                    {opt.code}
                  </span>
                  <span>{opt.label_ar}</span>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
