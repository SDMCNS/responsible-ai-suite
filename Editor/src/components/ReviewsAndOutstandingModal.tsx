import { useMemo, useState } from "react";
import {
  X,
  CheckCircle2,
  AlertCircle,
  Sparkles,
  Link2,
  Clock,
  ArrowUpRight,
  Check,
} from "lucide-react";
import type {
  DocumentSection,
  EditorialObservation,
  EditorialSuggestion,
  ReviewSessionRecord,
  SectionLinkRecord,
} from "../types/editorial";

interface ReviewsAndOutstandingModalProps {
  sections: DocumentSection[];
  sessions: ReviewSessionRecord[];
  observations: EditorialObservation[];
  suggestions: EditorialSuggestion[];
  flaggedLinks: SectionLinkRecord[];
  onUpdateObservationStatus: (
    id: string,
    status: string,
    assertionResolution?: string | null
  ) => Promise<void>;
  onAcceptSuggestion: (id: string) => Promise<void>;
  onRejectSuggestion: (id: string) => Promise<void>;
  onClearLinkFlag: (id: string) => Promise<void>;
  onNavigateToSection: (section: DocumentSection) => void;
  onClose: () => void;
}

export function ReviewsAndOutstandingModal({
  sections,
  sessions,
  observations,
  suggestions,
  flaggedLinks,
  onUpdateObservationStatus,
  onAcceptSuggestion,
  onRejectSuggestion,
  onClearLinkFlag,
  onNavigateToSection,
  onClose,
}: ReviewsAndOutstandingModalProps) {
  const [tab, setTab] = useState<"outstanding" | "sessions" | "all">("outstanding");
  const [sectionFilter, setSectionFilter] = useState<string>("all");

  const sectionName = (sectionId: string | null) => {
    if (!sectionId) return "Whole Document";
    return sections.find((s) => s.id === sectionId)?.heading_text ?? "Section";
  };

  const openObservations = useMemo(
    () =>
      observations.filter(
        (o) =>
          (o.status === "open" || o.status === "saved") &&
          (sectionFilter === "all" || o.section_id === sectionFilter)
      ),
    [observations, sectionFilter]
  );

  const pendingSuggestions = useMemo(
    () =>
      suggestions.filter(
        (s) =>
          s.status === "pending" &&
          (sectionFilter === "all" || s.section_id === sectionFilter)
      ),
    [suggestions, sectionFilter]
  );

  const outstandingCount =
    observations.filter((o) => o.status === "open" || o.status === "saved").length +
    suggestions.filter((s) => s.status === "pending").length +
    flaggedLinks.length;

  return (
    <div className="fixed inset-0 z-50 bg-stone-900/50 flex items-center justify-center p-4">
      <div className="bg-white rounded-xl shadow-xl border border-stone-200 w-full max-w-5xl h-[86vh] flex flex-col">
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-stone-200 flex items-center justify-between gap-4">
          <div className="flex items-center gap-4 flex-wrap">
            <div>
              <h2 className="text-sm font-semibold text-stone-900">
                Reviews & Outstanding Items
              </h2>
              <p className="text-xs text-stone-500">
                Inspect past review sessions and resolve open observations, pending diffs, and flagged links.
              </p>
            </div>

            <div className="flex gap-1 bg-stone-100 p-0.5 rounded-md text-xs">
              <button
                type="button"
                onClick={() => setTab("outstanding")}
                className={`px-2.5 py-1 rounded ${
                  tab === "outstanding"
                    ? "bg-white shadow-2xs font-medium text-stone-900"
                    : "text-stone-600"
                }`}
              >
                Outstanding ({outstandingCount})
              </button>
              <button
                type="button"
                onClick={() => setTab("sessions")}
                className={`px-2.5 py-1 rounded ${
                  tab === "sessions"
                    ? "bg-white shadow-2xs font-medium text-stone-900"
                    : "text-stone-600"
                }`}
              >
                Review History ({sessions.length})
              </button>
              <button
                type="button"
                onClick={() => setTab("all")}
                className={`px-2.5 py-1 rounded ${
                  tab === "all"
                    ? "bg-white shadow-2xs font-medium text-stone-900"
                    : "text-stone-600"
                }`}
              >
                All Items ({observations.length + suggestions.length})
              </button>
            </div>
          </div>

          <button type="button" onClick={onClose} className="p-1 rounded hover:bg-stone-100">
            <X className="w-4 h-4 text-stone-500" />
          </button>
        </div>

        {/* Section Filter Bar */}
        {tab !== "sessions" && (
          <div className="px-5 py-2 border-b border-stone-200 bg-stone-50 flex items-center justify-between text-xs">
            <span className="text-stone-500">Filter by section:</span>
            <select
              value={sectionFilter}
              onChange={(e) => setSectionFilter(e.target.value)}
              className="rounded border border-stone-300 bg-white px-2.5 py-1 text-xs"
            >
              <option value="all">All Sections</option>
              {sections.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.heading_text}
                </option>
              ))}
            </select>
          </div>
        )}

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5 text-xs">
          {tab === "outstanding" && (
            <>
              {outstandingCount === 0 ? (
                <div className="py-12 text-center text-stone-400 space-y-2">
                  <CheckCircle2 className="w-8 h-8 mx-auto text-emerald-500" />
                  <div>No outstanding observations, pending suggestions, or flagged links.</div>
                </div>
              ) : (
                <>
                  {flaggedLinks.length > 0 && (
                    <section className="space-y-2">
                      <h3 className="font-semibold text-rose-800 flex items-center gap-1.5">
                        <Link2 className="w-4 h-4" /> Flagged Linked Sections ({flaggedLinks.length})
                      </h3>
                      <div className="space-y-2">
                        {flaggedLinks.map((l) => (
                          <div
                            key={l.id}
                            className="p-3 rounded-lg border border-rose-200 bg-rose-50/50 flex items-center justify-between gap-3"
                          >
                            <div className="space-y-0.5">
                              <div className="font-medium text-stone-900">
                                {l.source_document_title} › {l.source_heading_text} ↔{" "}
                                {l.target_document_title} › {l.target_heading_text}
                              </div>
                              <div className="text-rose-800">{l.flagged_reason}</div>
                            </div>
                            <button
                              type="button"
                              onClick={() => onClearLinkFlag(l.id)}
                              className="px-2.5 py-1 rounded bg-emerald-700 text-white text-[11px] shrink-0"
                            >
                              Mark Reviewed
                            </button>
                          </div>
                        ))}
                      </div>
                    </section>
                  )}

                  {openObservations.length > 0 && (
                    <section className="space-y-2">
                      <h3 className="font-semibold text-stone-900 flex items-center gap-1.5">
                        <AlertCircle className="w-4 h-4 text-amber-700" /> Open Observations (
                        {openObservations.length})
                      </h3>
                      <div className="space-y-2">
                        {openObservations.map((obs) => {
                          const sec = sections.find((s) => s.id === obs.section_id);
                          return (
                            <div
                              key={obs.id}
                              className="p-3 rounded-lg border border-stone-200 bg-white space-y-1.5"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <div className="flex items-center gap-2">
                                  <span className="font-semibold text-stone-900">{obs.title}</span>
                                  <span className="px-1.5 py-0.5 rounded bg-stone-100 text-stone-600 text-[10px] uppercase">
                                    {obs.dimension}
                                  </span>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => {
                                    if (sec) {
                                      onNavigateToSection(sec);
                                      onClose();
                                    }
                                  }}
                                  className="inline-flex items-center gap-1 text-[11px] text-amber-800 hover:underline"
                                >
                                  {sectionName(obs.section_id)}
                                  {sec && <ArrowUpRight className="w-3 h-3" />}
                                </button>
                              </div>
                              <p className="text-stone-700">{obs.explanation}</p>
                              <div className="flex items-center justify-end gap-3 pt-1">
                                {obs.status === "open" && (
                                  <button
                                    type="button"
                                    onClick={() => onUpdateObservationStatus(obs.id, "saved")}
                                    className="text-amber-800 hover:underline font-medium"
                                  >
                                    Save
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => onUpdateObservationStatus(obs.id, "resolved")}
                                  className="text-emerald-700 hover:underline font-medium"
                                >
                                  Mark Resolved
                                </button>
                                <button
                                  type="button"
                                  onClick={() => onUpdateObservationStatus(obs.id, "dismissed")}
                                  className="text-stone-500 hover:underline"
                                >
                                  Dismiss
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </section>
                  )}

                  {pendingSuggestions.length > 0 && (
                    <section className="space-y-2">
                      <h3 className="font-semibold text-stone-900 flex items-center gap-1.5">
                        <Sparkles className="w-4 h-4 text-amber-600" /> Pending Suggestions (
                        {pendingSuggestions.length})
                      </h3>
                      <div className="space-y-2">
                        {pendingSuggestions.map((sug) => {
                          const sec = sections.find((s) => s.id === sug.section_id);
                          return (
                            <div
                              key={sug.id}
                              className="p-3 rounded-lg border border-stone-200 bg-white space-y-2"
                            >
                              <div className="flex items-center justify-between">
                                <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 font-medium capitalize text-[11px]">
                                  {sug.change_category} • {sug.model_id}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => {
                                    if (sec) {
                                      onNavigateToSection(sec);
                                      onClose();
                                    }
                                  }}
                                  className="inline-flex items-center gap-1 text-[11px] text-amber-800 hover:underline"
                                >
                                  {sectionName(sug.section_id)}
                                  {sec && <ArrowUpRight className="w-3 h-3" />}
                                </button>
                              </div>
                              <div className="grid grid-cols-2 gap-2 text-[11px]">
                                <div className="p-2 rounded bg-rose-50 border border-rose-200 text-rose-950">
                                  <strong>Original:</strong> {sug.original_text}
                                </div>
                                <div className="p-2 rounded bg-emerald-50 border border-emerald-200 text-emerald-950">
                                  <strong>Proposed:</strong> {sug.proposed_text}
                                </div>
                              </div>
                              <p className="text-stone-600">{sug.rationale}</p>
                              <div className="flex justify-end gap-2">
                                <button
                                  type="button"
                                  onClick={() => onRejectSuggestion(sug.id)}
                                  className="px-2.5 py-1 rounded border border-stone-300 text-stone-700 hover:bg-stone-100"
                                >
                                  Reject
                                </button>
                                <button
                                  type="button"
                                  onClick={() => onAcceptSuggestion(sug.id)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-emerald-700 text-white hover:bg-emerald-800"
                                >
                                  <Check className="w-3 h-3" /> Accept
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </section>
                  )}
                </>
              )}
            </>
          )}

          {tab === "sessions" && (
            <div className="space-y-2.5">
              {sessions.length === 0 ? (
                <div className="py-12 text-center text-stone-400">
                  No editorial review sessions recorded for this document yet.
                </div>
              ) : (
                sessions.map((sess) => (
                  <div
                    key={sess.id}
                    className="p-3.5 rounded-lg border border-stone-200 bg-white space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-2">
                        <Clock className="w-3.5 h-3.5 text-stone-400" />
                        <span className="font-semibold text-stone-900 capitalize">
                          {sess.operation_type.replace(/_/g, " ")}
                        </span>
                        <span className="px-1.5 py-0.5 rounded bg-stone-100 text-stone-700 text-[10px]">
                          {sess.scope_type} • {sectionName(sess.section_id)}
                        </span>
                        {sess.no_change_recommended && (
                          <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[10px] font-medium">
                            No change recommended
                          </span>
                        )}
                      </div>
                      <span className="text-[11px] text-stone-400">
                        {sess.model_id}
                        {sess.total_tokens != null ? ` • ${sess.total_tokens} tokens` : ""} •{" "}
                        {new Date(sess.created_at).toLocaleString()}
                      </span>
                    </div>
                    <p className="text-stone-700 leading-relaxed">{sess.summary}</p>
                    <div className="text-[10px] text-stone-400">{sess.transmitted_summary}</div>
                  </div>
                ))
              )}
            </div>
          )}

          {tab === "all" && (
            <div className="space-y-3">
              {observations
                .filter((o) => sectionFilter === "all" || o.section_id === sectionFilter)
                .map((obs) => (
                  <div
                    key={obs.id}
                    className="p-3 rounded-lg border border-stone-200 bg-stone-50/60 flex items-start justify-between gap-3"
                  >
                    <div className="space-y-1">
                      <div className="font-semibold text-stone-900">
                        {obs.title}{" "}
                        <span className="font-normal text-stone-500">
                          ({sectionName(obs.section_id)})
                        </span>
                      </div>
                      <p className="text-stone-600">{obs.explanation}</p>
                    </div>
                    <span className="px-2 py-0.5 rounded-full bg-stone-200 text-stone-700 text-[10px] uppercase shrink-0">
                      {obs.status}
                    </span>
                  </div>
                ))}

              {suggestions
                .filter((s) => sectionFilter === "all" || s.section_id === sectionFilter)
                .map((sug) => (
                  <div
                    key={sug.id}
                    className="p-3 rounded-lg border border-stone-200 bg-stone-50/60 flex items-start justify-between gap-3"
                  >
                    <div className="space-y-1">
                      <div className="font-semibold text-stone-900 capitalize">
                        Suggestion ({sug.change_category}) • {sectionName(sug.section_id)}
                      </div>
                      <div className="text-stone-600">
                        "{sug.original_text}" → "{sug.proposed_text}"
                      </div>
                    </div>
                    <span className="px-2 py-0.5 rounded-full bg-stone-200 text-stone-700 text-[10px] uppercase shrink-0">
                      {sug.status}
                    </span>
                  </div>
                ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
