import { Scale, Link2, CheckCircle2, Clock, AlertTriangle } from "lucide-react";
import type { DecisionRecord } from "../types/governance";

interface DecisionRegisterProps {
  decisions: DecisionRecord[];
  activeDecisionId: string | null;
  onSelectDecision: (d: DecisionRecord) => void;
}

export function DecisionRegister({
  decisions,
  activeDecisionId,
  onSelectDecision,
}: DecisionRegisterProps) {
  const statusIcon = (status: string) => {
    if (status === "approved") return <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />;
    if (status === "challenged") return <AlertTriangle className="w-3.5 h-3.5 text-rose-600 shrink-0" />;
    return <Clock className="w-3.5 h-3.5 text-amber-600 shrink-0" />;
  };

  return (
    <div className="flex flex-col h-full bg-stone-50 border-r border-stone-200 select-none">
      <div className="px-3 py-2.5 border-b border-stone-200 flex items-center justify-between">
        <span className="text-xs font-semibold uppercase tracking-wider text-stone-500 flex items-center gap-1.5">
          <Scale className="w-3.5 h-3.5 text-amber-700" /> Decision Register
        </span>
        <span className="text-[11px] text-stone-400">{decisions.length}</span>
      </div>

      <div className="flex-1 overflow-y-auto p-2 space-y-1">
        {decisions.length === 0 ? (
          <div className="px-3 py-8 text-xs text-stone-400 text-center">
            No decisions yet. Click <strong>New from Template</strong> to create a governance record.
          </div>
        ) : (
          decisions.map((d) => {
            const active = d.id === activeDecisionId;
            return (
              <button
                key={d.id}
                type="button"
                onClick={() => onSelectDecision(d)}
                className={`w-full text-left p-2.5 rounded-lg border text-xs space-y-1 transition-colors ${
                  active
                    ? "bg-amber-50/90 border-amber-300 text-amber-950"
                    : "bg-white border-stone-200 text-stone-800 hover:bg-stone-100/70"
                }`}
              >
                <div className="flex items-start gap-1.5">
                  {statusIcon(d.status)}
                  <span className="font-semibold leading-snug line-clamp-2 flex-1">
                    {d.title}
                  </span>
                </div>
                <div className="flex items-center justify-between text-[10px] text-stone-500 pt-0.5">
                  <span className="uppercase px-1.5 py-0.5 rounded bg-stone-100">
                    {d.template_type.replace(/_/g, " ")}
                  </span>
                  <span className="capitalize">{d.status}</span>
                </div>
                {d.linked_editor_workspace_name && (
                  <div className="text-[10px] text-amber-800 flex items-center gap-1 truncate pt-0.5">
                    <Link2 className="w-3 h-3 shrink-0" />
                    <span className="truncate">{d.linked_editor_workspace_name}</span>
                  </div>
                )}
              </button>
            );
          })
        )}
      </div>
    </div>
  );
}
