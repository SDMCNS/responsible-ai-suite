import { useState } from "react";
import { GitBranch, BarChart3, AlertCircle, CheckCircle2, Clock } from "lucide-react";
import { PMP_PHASES } from "../../data/sampleSuite";
import type { UnifiedProject, ScheduleTask } from "../../types/suite";

interface WbsGraphicalViewProps {
  project: UnifiedProject;
  tasks: ScheduleTask[];
  onSelectTaskForEdit?: (taskId: string) => void;
}

function parseDateMs(dateStr: string): number | null {
  if (!dateStr) return null;
  const ms = Date.parse(dateStr);
  return Number.isNaN(ms) ? null : ms;
}

function statusColors(status: ScheduleTask["status"]) {
  switch (status) {
    case "done":
      return {
        border: "border-emerald-400",
        bg: "bg-emerald-50/70",
        bar: "bg-emerald-600",
        badge: "bg-emerald-100 text-emerald-800",
      };
    case "active":
      return {
        border: "border-amber-400",
        bg: "bg-amber-50/70",
        bar: "bg-amber-500",
        badge: "bg-amber-100 text-amber-900",
      };
    case "blocked":
      return {
        border: "border-rose-400",
        bg: "bg-rose-50/70",
        bar: "bg-rose-600",
        badge: "bg-rose-100 text-rose-800",
      };
    default:
      return {
        border: "border-stone-300",
        bg: "bg-white",
        bar: "bg-stone-500",
        badge: "bg-stone-100 text-stone-700",
      };
  }
}

export function WbsGraphicalView({
  project,
  tasks,
  onSelectTaskForEdit,
}: WbsGraphicalViewProps) {
  const [mode, setMode] = useState<"tree" | "gantt">("tree");

  // Compute timeline bounds for Gantt view
  const allDates = tasks
    .flatMap((t) => [parseDateMs(t.start_date), parseDateMs(t.end_date)])
    .filter((d): d is number => d !== null);
  const projStart = parseDateMs(project.start_date);
  const projEnd = parseDateMs(project.target_end_date);
  if (projStart !== null) allDates.push(projStart);
  if (projEnd !== null) allDates.push(projEnd);

  const minMs = allDates.length > 0 ? Math.min(...allDates) : Date.now();
  const maxMs =
    allDates.length > 0 ? Math.max(...allDates) : minMs + 30 * 86_400_000;
  const spanMs = Math.max(86_400_000, maxMs - minMs);

  const totalCost = tasks.reduce((s, t) => s + (Number(t.estimated_cost) || 0), 0);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div className="inline-flex rounded-md border border-stone-300 bg-stone-50 p-0.5 text-xs">
          <button
            type="button"
            onClick={() => setMode("tree")}
            className={`px-2.5 py-1 rounded inline-flex items-center gap-1.5 font-medium ${
              mode === "tree"
                ? "bg-white text-stone-900 shadow-2xs"
                : "text-stone-600 hover:text-stone-900"
            }`}
          >
            <GitBranch className="w-3.5 h-3.5" /> WBS Hierarchy Tree
          </button>
          <button
            type="button"
            onClick={() => setMode("gantt")}
            className={`px-2.5 py-1 rounded inline-flex items-center gap-1.5 font-medium ${
              mode === "gantt"
                ? "bg-white text-stone-900 shadow-2xs"
                : "text-stone-600 hover:text-stone-900"
            }`}
          >
            <BarChart3 className="w-3.5 h-3.5" /> Schedule Timeline
          </button>
        </div>

        <div className="flex items-center gap-3 text-[11px] text-stone-500">
          <span className="inline-flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-xs bg-emerald-600 inline-block" /> Done
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-xs bg-amber-500 inline-block" /> Active
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-xs bg-rose-600 inline-block" /> Blocked
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-xs bg-stone-400 inline-block" /> Planned
          </span>
        </div>
      </div>

      {tasks.length === 0 ? (
        <div className="text-center py-10 text-xs text-stone-400 border border-dashed border-stone-300 rounded-lg">
          Add WBS tasks in List View to render the graphical WBS hierarchy and timeline.
        </div>
      ) : mode === "tree" ? (
        <div className="space-y-4">
          {/* WBS Root Node */}
          <div className="flex justify-center">
            <div className="px-5 py-3 rounded-lg bg-stone-900 text-white shadow-sm border border-stone-800 text-center max-w-md">
              <div className="text-[10px] uppercase tracking-wider text-amber-400 font-semibold">
                WBS Level 0 · Project Root
              </div>
              <div className="text-sm font-bold mt-0.5">{project.name}</div>
              <div className="text-[11px] text-stone-300 mt-1">
                {tasks.length} Work Packages · Total Est. Cost:{" "}
                {totalCost.toLocaleString()}
              </div>
            </div>
          </div>

          {/* Connector line */}
          <div className="flex justify-center">
            <div className="w-px h-4 bg-stone-300" />
          </div>

          {/* Level 1: PMP Phases -> Level 2: Work Packages */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 border-t-2 border-stone-300 pt-4">
            {PMP_PHASES.map((phase) => {
              const phaseTasks = tasks.filter((t) => t.phase === phase.id);
              const phaseCost = phaseTasks.reduce(
                (s, t) => s + (Number(t.estimated_cost) || 0),
                0
              );
              return (
                <div
                  key={phase.id}
                  className="rounded-lg border border-stone-200 bg-stone-50/70 p-3 space-y-2.5"
                >
                  <div className="pb-2 border-b border-stone-200 flex items-center justify-between gap-2">
                    <div>
                      <div className="text-[10px] font-semibold uppercase tracking-wider text-amber-800">
                        WBS Phase
                      </div>
                      <div className="text-xs font-bold text-stone-900">
                        {phase.label}
                      </div>
                    </div>
                    <div className="text-right text-[10px] text-stone-500">
                      <div>{phaseTasks.length} pkg(s)</div>
                      <div className="font-semibold text-stone-700">
                        {phaseCost.toLocaleString()}
                      </div>
                    </div>
                  </div>

                  {phaseTasks.length === 0 ? (
                    <div className="text-[11px] text-stone-400 italic py-2">
                      No work packages assigned
                    </div>
                  ) : (
                    <div className="space-y-2 pl-2 border-l-2 border-stone-300">
                      {phaseTasks.map((t) => {
                        const colors = statusColors(t.status);
                        return (
                          <div
                            key={t.id}
                            onClick={() => onSelectTaskForEdit?.(t.id)}
                            className={`p-2.5 rounded-md border ${colors.border} ${colors.bg} text-xs space-y-1.5 cursor-pointer hover:shadow-xs transition-shadow`}
                          >
                            <div className="flex items-start justify-between gap-1.5">
                              <div className="font-semibold text-stone-900">
                                <span className="font-mono text-amber-800 mr-1.5">
                                  {t.wbs_code}
                                </span>
                                {t.title}
                              </div>
                              <span
                                className={`px-1.5 py-0.5 rounded text-[9px] font-semibold uppercase shrink-0 ${colors.badge}`}
                              >
                                {t.status}
                              </span>
                            </div>

                            <div className="flex items-center justify-between text-[10px] text-stone-600">
                              <span>{t.duration_days}d · {t.owner_role}</span>
                              <span className="font-medium">
                                {Number(t.estimated_cost).toLocaleString()}
                              </span>
                            </div>

                            {t.dependencies && (
                              <div className="text-[10px] text-indigo-800">
                                Depends on: <span className="font-mono">{t.dependencies}</span>
                              </div>
                            )}

                            <div className="w-full h-1.5 bg-stone-200 rounded-full overflow-hidden">
                              <div
                                className={`h-full ${colors.bar}`}
                                style={{ width: `${t.progress_pct}%` }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        /* Schedule Timeline (Gantt) View */
        <div className="border border-stone-200 rounded-lg bg-white overflow-hidden">
          <div className="px-3 py-2 bg-stone-50 border-b border-stone-200 flex items-center justify-between text-[11px] text-stone-600 font-medium">
            <span>Work Package</span>
            <span>
              {new Date(minMs).toISOString().slice(0, 10)} —{" "}
              {new Date(maxMs).toISOString().slice(0, 10)}
            </span>
          </div>

          <div className="divide-y divide-stone-100">
            {tasks.map((t) => {
              const sMs = parseDateMs(t.start_date) ?? minMs;
              const eMs = parseDateMs(t.end_date) ?? sMs + t.duration_days * 86_400_000;
              const leftPct = Math.max(0, Math.min(96, ((sMs - minMs) / spanMs) * 100));
              const widthPct = Math.max(
                4,
                Math.min(100 - leftPct, ((Math.max(eMs, sMs + 86_400_000) - sMs) / spanMs) * 100)
              );
              const colors = statusColors(t.status);

              return (
                <div
                  key={t.id}
                  onClick={() => onSelectTaskForEdit?.(t.id)}
                  className="px-3 py-2.5 grid grid-cols-12 gap-3 items-center hover:bg-stone-50 cursor-pointer text-xs"
                >
                  <div className="col-span-4 min-w-0">
                    <div className="font-medium text-stone-900 truncate flex items-center gap-1.5">
                      {t.status === "done" ? (
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                      ) : t.status === "blocked" ? (
                        <AlertCircle className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                      ) : (
                        <Clock className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                      )}
                      <span className="font-mono text-[11px] text-amber-800">
                        {t.wbs_code}
                      </span>
                      <span className="truncate">{t.title}</span>
                    </div>
                    <div className="text-[10px] text-stone-500 truncate">
                      {t.start_date} → {t.end_date} ({t.duration_days}d)
                      {t.dependencies ? ` · Deps: ${t.dependencies}` : ""}
                    </div>
                  </div>

                  <div className="col-span-8 relative h-6 bg-stone-100 rounded border border-stone-200 overflow-hidden">
                    <div
                      className={`absolute top-1 bottom-1 rounded ${colors.bg} border ${colors.border} overflow-hidden`}
                      style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
                      title={`${t.wbs_code} ${t.title}: ${t.progress_pct}% (${t.start_date} → ${t.end_date})`}
                    >
                      <div
                        className={`h-full ${colors.bar} opacity-80`}
                        style={{ width: `${t.progress_pct}%` }}
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
