import { useState } from "react";
import {
  ChevronDown,
  ChevronRight,
  Circle,
  CheckCircle2,
  AlertCircle,
  Sparkles,
  Target,
  Link2,
} from "lucide-react";
import type { DocumentSection, EditorialObservation, EditorialSuggestion } from "../types/editorial";

interface DocumentOutlineProps {
  sections: DocumentSection[];
  observations: EditorialObservation[];
  suggestions: EditorialSuggestion[];
  flaggedSectionIds?: Set<string>;
  activeSectionId: string | null;
  selectedScopeSectionId: string | null;
  onNavigateToSection: (section: DocumentSection) => void;
  onSelectSectionScope: (section: DocumentSection) => void;
}

export function DocumentOutline({
  sections,
  observations,
  suggestions,
  flaggedSectionIds,
  activeSectionId,
  selectedScopeSectionId,
  onNavigateToSection,
  onSelectSectionScope,
}: DocumentOutlineProps) {
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});

  const hasChildren = (idx: number) => {
    const cur = sections[idx];
    const next = sections[idx + 1];
    return next && next.heading_level > cur.heading_level;
  };

  const isHiddenByAncestor = (idx: number) => {
    const cur = sections[idx];
    let parentId = cur.parent_id;
    while (parentId) {
      if (collapsed[parentId]) return true;
      const p = sections.find((s) => s.id === parentId);
      parentId = p?.parent_id ?? null;
    }
    return false;
  };

  const renderStatusIcon = (sec: DocumentSection, openObs: number, pendingSug: number) => {
    if (pendingSug > 0) {
      return (
        <span title="Suggestions available" className="shrink-0">
          <Sparkles className="w-3.5 h-3.5 text-amber-600" />
        </span>
      );
    }
    if (openObs > 0 || sec.editorial_status === "observations_outstanding") {
      return (
        <span title="Unresolved observations" className="shrink-0">
          <AlertCircle className="w-3.5 h-3.5 text-rose-600" />
        </span>
      );
    }
    if (sec.editorial_status === "reviewed_and_resolved" || sec.editorial_status === "review_completed") {
      return (
        <span title="Reviewed" className="shrink-0">
          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
        </span>
      );
    }
    return (
      <span title="Awaiting review" className="shrink-0">
        <Circle className="w-3 h-3 text-stone-300" />
      </span>
    );
  };

  return (
    <div className="flex flex-col h-full bg-stone-50 border-r border-stone-200 select-none">
      <div className="px-3 py-2.5 border-b border-stone-200 flex items-center justify-between">
        <span className="text-xs font-semibold uppercase tracking-wider text-stone-500">
          Document Outline
        </span>
        <span className="text-[11px] text-stone-400">{sections.length} sections</span>
      </div>

      <div className="flex-1 overflow-y-auto py-2 px-1.5 space-y-0.5">
        {sections.length === 0 ? (
          <div className="px-3 py-6 text-xs text-stone-400 text-center">
            Add headings (# H1, ## H2) to build the document outline.
          </div>
        ) : (
          sections.map((sec, idx) => {
            if (isHiddenByAncestor(idx)) return null;
            const childrenExist = hasChildren(idx);
            const isCollapsed = !!collapsed[sec.id];
            const openObs = observations.filter(
              (o) => o.section_id === sec.id && o.status === "open"
            ).length;
            const pendingSug = suggestions.filter(
              (s) => s.section_id === sec.id && s.status === "pending"
            ).length;
            const isActive = activeSectionId === sec.id;
            const isScoped = selectedScopeSectionId === sec.id;
            const indent = Math.max(0, sec.heading_level - 1) * 12;

            return (
              <div
                key={sec.id}
                style={{ paddingLeft: `${indent + 6}px` }}
                className={`group flex items-center gap-1.5 pr-1.5 py-1.5 rounded-md text-xs transition-colors cursor-pointer ${
                  isScoped
                    ? "bg-amber-100/80 text-amber-950 font-medium"
                    : isActive
                    ? "bg-stone-200/70 text-stone-900"
                    : "text-stone-700 hover:bg-stone-200/50"
                }`}
                onClick={() => onNavigateToSection(sec)}
              >
                {childrenExist ? (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setCollapsed((prev) => ({ ...prev, [sec.id]: !prev[sec.id] }));
                    }}
                    className="p-0.5 rounded hover:bg-stone-300/60 text-stone-500"
                  >
                    {isCollapsed ? (
                      <ChevronRight className="w-3 h-3" />
                    ) : (
                      <ChevronDown className="w-3 h-3" />
                    )}
                  </button>
                ) : (
                  <span className="w-4 shrink-0" />
                )}

                {renderStatusIcon(sec, openObs, pendingSug)}

                <span className="truncate flex-1" title={sec.heading_text}>
                  {sec.heading_text}
                </span>

                {flaggedSectionIds?.has(sec.id) && (
                  <span title="Linked section modified — review needed" className="shrink-0">
                    <Link2 className="w-3 h-3 text-rose-600" />
                  </span>
                )}

                {(openObs > 0 || pendingSug > 0) && (
                  <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-stone-200 text-stone-700 font-medium">
                    {openObs + pendingSug}
                  </span>
                )}

                <button
                  type="button"
                  title="Lock AI editing scope to this section"
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelectSectionScope(sec);
                  }}
                  className={`p-1 rounded transition-opacity ${
                    isScoped
                      ? "opacity-100 text-amber-700 bg-amber-200/60"
                      : "opacity-0 group-hover:opacity-100 text-stone-500 hover:text-amber-700 hover:bg-amber-100"
                  }`}
                >
                  <Target className="w-3 h-3" />
                </button>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
