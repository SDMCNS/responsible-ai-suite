import { AlertTriangle, ShieldAlert } from "lucide-react";
import type { RiskItem, RiskLevel } from "../types/workflow";

interface RiskGraphicalViewProps {
  risks: RiskItem[];
  onSelectRiskForEdit?: (riskId: string) => void;
}

const PROB_LEVELS: RiskLevel[] = ["high", "medium", "low"];
const IMPACT_LEVELS: RiskLevel[] = ["low", "medium", "high"];

const CATEGORY_LABELS: Record<RiskItem["category"], string> = {
  risk: "Risk",
  cost_assumption: "Cost",
  schedule_assumption: "Schedule",
  resource_assumption: "Resource",
  constraint: "Constraint",
};

function cellColor(prob: RiskLevel, impact: RiskLevel): string {
  const scoreMap: Record<RiskLevel, number> = { low: 1, medium: 2, high: 3 };
  const score = scoreMap[prob] * scoreMap[impact];
  if (score >= 6) return "bg-rose-50/90 border-rose-300";
  if (score >= 3) return "bg-amber-50/80 border-amber-300";
  return "bg-emerald-50/70 border-emerald-200";
}

export function RiskGraphicalView({
  risks,
  onSelectRiskForEdit,
}: RiskGraphicalViewProps) {
  const openRisks = risks.filter((r) => r.status !== "closed");
  const totalExposure = openRisks.reduce(
    (sum, r) => sum + (Number(r.cost_exposure) || 0),
    0
  );
  const escalatedCount = openRisks.filter((r) => r.status === "escalated").length;

  const categories: RiskItem["category"][] = [
    "risk",
    "cost_assumption",
    "schedule_assumption",
    "resource_assumption",
    "constraint",
  ];

  const maxCatExposure = Math.max(
    1,
    ...categories.map((cat) =>
      openRisks
        .filter((r) => r.category === cat)
        .reduce((s, r) => s + (Number(r.cost_exposure) || 0), 0)
    )
  );

  return (
    <div className="space-y-4">
      {/* Summary Strip */}
      <div className="grid grid-cols-3 gap-2.5 text-xs">
        <div className="p-2.5 rounded-md bg-stone-50 border border-stone-200">
          <div className="text-[10px] text-stone-500 uppercase">Open Items</div>
          <div className="text-sm font-bold text-stone-900">{openRisks.length}</div>
        </div>
        <div className="p-2.5 rounded-md bg-rose-50/70 border border-rose-200">
          <div className="text-[10px] text-rose-700 uppercase">Escalated</div>
          <div className="text-sm font-bold text-rose-900">{escalatedCount}</div>
        </div>
        <div className="p-2.5 rounded-md bg-amber-50/70 border border-amber-200">
          <div className="text-[10px] text-amber-800 uppercase">
            Open Cost Exposure
          </div>
          <div className="text-sm font-bold text-amber-950">
            {totalExposure.toLocaleString()}
          </div>
        </div>
      </div>

      {risks.length === 0 ? (
        <div className="text-center py-10 text-xs text-stone-400 border border-dashed border-stone-300 rounded-lg">
          Add risks or planning assumptions in Edit List to render the 3×3 Risk Matrix.
        </div>
      ) : (
        <>
          {/* 3x3 Probability x Impact Matrix */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-stone-800 inline-flex items-center gap-1.5">
                <ShieldAlert className="w-3.5 h-3.5 text-rose-700" />
                Probability × Impact Heatmap (Click any item to edit)
              </span>
              <span className="text-[10px] text-stone-500">
                Y: Probability · X: Impact
              </span>
            </div>

            <div className="grid grid-cols-4 gap-2 text-xs">
              <div />
              {IMPACT_LEVELS.map((imp) => (
                <div
                  key={imp}
                  className="text-center text-[10px] font-semibold uppercase tracking-wider text-stone-600 py-1 bg-stone-100 rounded"
                >
                  Impact: {imp}
                </div>
              ))}

              {PROB_LEVELS.map((prob) => (
                <div key={prob} className="contents">
                  <div className="flex items-center justify-center text-[10px] font-semibold uppercase tracking-wider text-stone-600 bg-stone-100 rounded px-2 text-center">
                    Prob: {prob}
                  </div>
                  {IMPACT_LEVELS.map((imp) => {
                    const cellItems = risks.filter(
                      (r) => r.probability === prob && r.impact === imp
                    );
                    return (
                      <div
                        key={`${prob}-${imp}`}
                        className={`min-h-[86px] p-2 rounded-md border ${cellColor(
                          prob,
                          imp
                        )} space-y-1.5`}
                      >
                        {cellItems.length === 0 ? (
                          <div className="text-[10px] text-stone-400 italic text-center pt-5">
                            —
                          </div>
                        ) : (
                          cellItems.map((item) => (
                            <button
                              key={item.id}
                              type="button"
                              onClick={() => onSelectRiskForEdit?.(item.id)}
                              className={`w-full text-left p-1.5 rounded border bg-white/95 hover:shadow-xs transition-shadow text-[11px] space-y-0.5 ${
                                item.status === "closed"
                                  ? "opacity-55 border-stone-200"
                                  : item.status === "escalated"
                                  ? "border-rose-400"
                                  : "border-stone-200"
                              }`}
                            >
                              <div className="flex items-center justify-between gap-1">
                                <span className="px-1 py-0.2 rounded bg-stone-100 text-stone-700 text-[9px] font-semibold uppercase">
                                  {CATEGORY_LABELS[item.category]}
                                </span>
                                <span className="text-[9px] font-mono text-stone-500">
                                  {Number(item.cost_exposure).toLocaleString()}
                                </span>
                              </div>
                              <div className="font-medium text-stone-900 line-clamp-2 leading-tight">
                                {item.title}
                              </div>
                            </button>
                          ))
                        )}
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>
          </div>

          {/* Exposure by Category Bar Chart */}
          <div className="p-3.5 rounded-lg border border-stone-200 bg-stone-50/70 space-y-2">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-stone-600 inline-flex items-center gap-1.5">
              <AlertTriangle className="w-3.5 h-3.5 text-amber-700" />
              Open Cost Exposure by Assumption / Risk Category
            </div>
            <div className="space-y-1.5">
              {categories.map((cat) => {
                const catItems = openRisks.filter((r) => r.category === cat);
                const catExp = catItems.reduce(
                  (s, r) => s + (Number(r.cost_exposure) || 0),
                  0
                );
                const widthPct =
                  catExp > 0 ? Math.max(4, Math.round((catExp / maxCatExposure) * 100)) : 0;
                return (
                  <div key={cat} className="grid grid-cols-12 items-center gap-2 text-xs">
                    <div className="col-span-3 text-[11px] text-stone-700 font-medium truncate">
                      {CATEGORY_LABELS[cat]} ({catItems.length})
                    </div>
                    <div className="col-span-7 h-3 bg-stone-200 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-amber-500 rounded-full transition-all"
                        style={{ width: `${widthPct}%` }}
                      />
                    </div>
                    <div className="col-span-2 text-right font-mono text-[11px] text-stone-700">
                      {catExp.toLocaleString()}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
