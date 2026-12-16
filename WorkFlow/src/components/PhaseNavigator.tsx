import { Plus, CheckCircle2, AlertTriangle, Clock, CircleDot, FileText } from "lucide-react";
import { PMP_PHASES } from "../data/pmpTemplates";
import type { PmpDeliverable, PmpPhase } from "../types/workflow";

interface PhaseNavigatorProps {
  deliverables: PmpDeliverable[];
  activeDeliverableId: string | null;
  onSelectDeliverable: (d: PmpDeliverable) => void;
  onAddDeliverable: (phase: PmpPhase) => void;
}

function statusIcon(status: PmpDeliverable["status"]) {
  switch (status) {
    case "completed":
      return <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700 shrink-0" />;
    case "at_risk":
      return <AlertTriangle className="w-3.5 h-3.5 text-rose-600 shrink-0" />;
    case "in_review":
      return <Clock className="w-3.5 h-3.5 text-amber-600 shrink-0" />;
    case "in_progress":
      return <CircleDot className="w-3.5 h-3.5 text-sky-600 shrink-0" />;
    default:
      return <FileText className="w-3.5 h-3.5 text-stone-400 shrink-0" />;
  }
}

export function PhaseNavigator({
  deliverables,
  activeDeliverableId,
  onSelectDeliverable,
  onAddDeliverable,
}: PhaseNavigatorProps) {
  return (
    <div className="h-full flex flex-col bg-stone-50 border-r border-stone-200">
      <div className="px-4 py-3 border-b border-stone-200 flex items-center justify-between">
        <div>
          <span className="text-[11px] font-semibold uppercase tracking-wider text-stone-500">
            PMP Process Groups
          </span>
          <p className="text-[10px] text-stone-400">
            {deliverables.length} deliverables across 5 phases
          </p>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-2.5 space-y-3">
        {PMP_PHASES.map((phase) => {
          const items = deliverables.filter((d) => d.phase === phase.id);
          return (
            <div key={phase.id} className="space-y-1">
              <div className="px-2 py-1 flex items-center justify-between">
                <span className="text-[11px] font-semibold text-stone-700">
                  {phase.label}
                </span>
                <button
                  type="button"
                  onClick={() => onAddDeliverable(phase.id)}
                  title={`Add deliverable to ${phase.label}`}
                  className="p-0.5 rounded hover:bg-stone-200 text-stone-500 hover:text-stone-800"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>

              {items.length === 0 ? (
                <div className="px-2.5 py-1.5 text-[11px] text-stone-400 italic">
                  No deliverables yet
                </div>
              ) : (
                <div className="space-y-1">
                  {items.map((d) => {
                    const active = d.id === activeDeliverableId;
                    return (
                      <button
                        key={d.id}
                        type="button"
                        onClick={() => onSelectDeliverable(d)}
                        className={`w-full text-left px-2.5 py-2 rounded-md border transition-colors ${
                          active
                            ? "bg-amber-50 border-amber-300 shadow-2xs"
                            : "bg-white border-stone-200 hover:bg-stone-100/80"
                        }`}
                      >
                        <div className="flex items-start gap-2">
                          <div className="mt-0.5">{statusIcon(d.status)}</div>
                          <div className="min-w-0 flex-1">
                            <div className="text-xs font-medium text-stone-900 line-clamp-2">
                              {d.title}
                            </div>
                            <div className="mt-0.5 flex items-center justify-between text-[10px] text-stone-500">
                              <span className="truncate">{d.owner || "Unassigned"}</span>
                              <span className="uppercase font-medium shrink-0 ml-1">
                                {d.status.replace(/_/g, " ")}
                              </span>
                            </div>
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
