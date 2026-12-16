import { X, ListChecks } from "lucide-react";
import type { DashboardSummary, DocumentSection } from "../types/editorial";

interface EditorialDashboardModalProps {
  summary: DashboardSummary;
  onNavigateToSection: (section: DocumentSection) => void;
  onOpenReviewsModal: () => void;
  onClose: () => void;
}

export function EditorialDashboardModal({
  summary,
  onNavigateToSection,
  onOpenReviewsModal,
  onClose,
}: EditorialDashboardModalProps) {
  const { totals, sections } = summary;

  return (
    <div className="fixed inset-0 z-50 bg-stone-900/50 flex items-center justify-center p-4">
      <div className="bg-white rounded-xl shadow-xl border border-stone-200 w-full max-w-4xl max-h-[85vh] flex flex-col">
        <div className="px-5 py-3.5 border-b border-stone-200 flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold text-stone-900">
              Document-Level Editorial Dashboard
            </h2>
            <p className="text-xs text-stone-500">
              Progress tracker across sections. Rejecting AI suggestions is a valid editorial decision.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenReviewsModal();
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-stone-900 text-white text-xs font-medium hover:bg-stone-800"
            >
              <ListChecks className="w-3.5 h-3.5" /> View Reviews & Outstanding Items
            </button>
            <button type="button" onClick={onClose} className="p-1 rounded hover:bg-stone-100">
              <X className="w-4 h-4 text-stone-500" />
            </button>
          </div>
        </div>

        <div className="p-5 overflow-y-auto space-y-5">
          <div className="grid grid-cols-4 sm:grid-cols-7 gap-2.5 text-center">
            {[
              { label: "Open Obs.", value: totals.open_observations, color: "text-rose-700" },
              { label: "Pending Sug.", value: totals.pending_suggestions, color: "text-amber-700" },
              { label: "Accepted", value: totals.accepted_suggestions, color: "text-emerald-700" },
              { label: "Rejected", value: totals.rejected_suggestions, color: "text-stone-600" },
              { label: "Assertions", value: totals.unresolved_assertions, color: "text-indigo-700" },
              { label: "Awaiting Rev.", value: totals.sections_awaiting_review, color: "text-stone-700" },
              { label: "Coherence", value: totals.coherence_issues, color: "text-amber-800" },
            ].map((stat) => (
              <div key={stat.label} className="p-2.5 rounded-lg border border-stone-200 bg-stone-50">
                <div className={`text-lg font-bold ${stat.color}`}>{stat.value}</div>
                <div className="text-[11px] text-stone-500">{stat.label}</div>
              </div>
            ))}
          </div>

          <div className="border border-stone-200 rounded-lg overflow-hidden">
            <table className="w-full text-xs text-left">
              <thead className="bg-stone-100 text-stone-600 font-semibold">
                <tr>
                  <th className="px-3 py-2">Section</th>
                  <th className="px-3 py-2">Status</th>
                  <th className="px-3 py-2 text-right">Obs.</th>
                  <th className="px-3 py-2 text-right">Pending</th>
                  <th className="px-3 py-2 text-right">Accepted</th>
                  <th className="px-3 py-2 text-right">Rejected</th>
                  <th className="px-3 py-2 text-right">Assertions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-200">
                {sections.map((row) => (
                  <tr
                    key={row.section.id}
                    onClick={() => {
                      onNavigateToSection(row.section);
                      onClose();
                    }}
                    className="hover:bg-amber-50/50 cursor-pointer"
                  >
                    <td className="px-3 py-2 font-medium text-stone-800">
                      <span style={{ paddingLeft: `${Math.max(0, row.section.heading_level - 1) * 12}px` }}>
                        {row.section.heading_text}
                      </span>
                    </td>
                    <td className="px-3 py-2">
                      <span className="px-2 py-0.5 rounded-full bg-stone-100 text-stone-700 text-[11px]">
                        {row.section.editorial_status.replace(/_/g, " ")}
                      </span>
                    </td>
                    <td className="px-3 py-2 text-right">{row.open_observations}</td>
                    <td className="px-3 py-2 text-right">{row.pending_suggestions}</td>
                    <td className="px-3 py-2 text-right text-emerald-700">{row.accepted_suggestions}</td>
                    <td className="px-3 py-2 text-right text-stone-500">{row.rejected_suggestions}</td>
                    <td className="px-3 py-2 text-right text-indigo-700">{row.unresolved_assertions}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
