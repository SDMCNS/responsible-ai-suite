import { useEffect, useRef, useState } from "react";
import { marked } from "marked";
import {
  Plus,
  Trash2,
  CheckCircle2,
  Link2,
  AlertTriangle,
  FileText,
  X,
  BookOpen,
} from "lucide-react";
import { v4 as uuidv4 } from "uuid";
import type {
  DecisionOption,
  DecisionRecord,
  DecisionStatus,
  EditorDocumentExcerpt,
  EditorWorkspaceContextBundle,
  EditorWorkspaceSummary,
} from "../types/governance";
import type { DecisionSectionKey } from "./GovernanceChallenger";
import { RichMarkdownEditor } from "./RichMarkdownEditor";

interface DecisionCanvasProps {
  decision: DecisionRecord;
  editorWorkspaces: EditorWorkspaceSummary[];
  linkedContext: EditorWorkspaceContextBundle | null;
  jumpTarget?: { section: DecisionSectionKey; nonce: number } | null;
  onChange: (updated: DecisionRecord) => void;
  onLinkEditorWorkspace: (wsId: string | null) => Promise<void>;
}

export function DecisionCanvas({
  decision,
  editorWorkspaces,
  linkedContext,
  jumpTarget,
  onChange,
  onLinkEditorWorkspace,
}: DecisionCanvasProps) {
  const [showLinkedDocs, setShowLinkedDocs] = useState(false);
  const [readingDoc, setReadingDoc] = useState<EditorDocumentExcerpt | null>(null);
  const [rawView, setRawView] = useState(false);
  const [highlightedSection, setHighlightedSection] = useState<DecisionSectionKey | null>(
    null
  );

  const summaryRef = useRef<HTMLElement | null>(null);
  const contextRef = useRef<HTMLElement | null>(null);
  const optionsRef = useRef<HTMLElement | null>(null);
  const dissentRef = useRef<HTMLElement | null>(null);
  const finalDecisionRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!jumpTarget) return;
    const refMap: Record<DecisionSectionKey, React.RefObject<HTMLElement | null>> = {
      summary: summaryRef,
      context: contextRef,
      options: optionsRef,
      dissent: dissentRef,
      final_decision: finalDecisionRef,
    };
    const el = refMap[jumpTarget.section]?.current;
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "center" });
    }
    setHighlightedSection(jumpTarget.section);
    const timer = window.setTimeout(() => {
      setHighlightedSection((prev) => (prev === jumpTarget.section ? null : prev));
    }, 1800);
    return () => window.clearTimeout(timer);
  }, [jumpTarget]);

  let options: DecisionOption[] = [];
  try {
    options = JSON.parse(decision.options_json || "[]") as DecisionOption[];
  } catch {
    options = [];
  }

  const updateOptions = (next: DecisionOption[]) => {
    onChange({ ...decision, options_json: JSON.stringify(next) });
  };

  return (
    <div className="flex-1 overflow-y-auto px-8 py-6 bg-stone-100/40">
      <div className="max-w-3xl mx-auto bg-white border border-stone-200 shadow-xs rounded-lg p-8 space-y-6">
        {/* Title & Governance Metadata */}
        <div className="space-y-3 border-b border-stone-200 pb-5">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-900 text-[11px] font-semibold uppercase">
              {decision.template_type.replace(/_/g, " ")}
            </span>
            <select
              value={decision.status}
              onChange={(e) =>
                onChange({ ...decision, status: e.target.value as DecisionStatus })
              }
              className="rounded border border-stone-300 bg-stone-50 px-2.5 py-1 text-xs font-medium text-stone-800"
            >
              <option value="draft">Draft</option>
              <option value="deliberation">In Deliberation</option>
              <option value="challenged">Challenged</option>
              <option value="approved">Approved</option>
              <option value="deferred">Deferred</option>
              <option value="superseded">Superseded</option>
            </select>
          </div>

          <input
            type="text"
            value={decision.title}
            onChange={(e) => onChange({ ...decision, title: e.target.value })}
            placeholder="Decision title…"
            className="w-full text-xl font-bold text-stone-900 bg-transparent border-b border-transparent focus:border-amber-500 focus:outline-none py-1"
          />

          <div className="grid grid-cols-3 gap-3 text-xs">
            <label className="block space-y-1">
              <span className="text-stone-500 font-medium">Owner / Driver</span>
              <input
                type="text"
                value={decision.owner}
                onChange={(e) => onChange({ ...decision, owner: e.target.value })}
                placeholder="e.g., Chief Engineer"
                className="w-full rounded border border-stone-300 px-2.5 py-1.5"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-stone-500 font-medium">Approver / Body</span>
              <input
                type="text"
                value={decision.approver}
                onChange={(e) => onChange({ ...decision, approver: e.target.value })}
                placeholder="e.g., Finance Committee"
                className="w-full rounded border border-stone-300 px-2.5 py-1.5"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-stone-500 font-medium">Decision Date</span>
              <input
                type="date"
                value={decision.decision_date}
                onChange={(e) => onChange({ ...decision, decision_date: e.target.value })}
                className="w-full rounded border border-stone-300 px-2.5 py-1.5"
              />
            </label>
          </div>

          {/* Editor SQLite Project Link */}
          <div className="p-3 rounded-lg bg-stone-50 border border-stone-200 space-y-2 text-xs">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-1.5 font-semibold text-stone-800">
                <Link2 className="w-3.5 h-3.5 text-amber-700" />
                Linked Responsible.ai Editor Project (Context)
              </div>
              <select
                value={decision.linked_editor_workspace_id ?? ""}
                onChange={(e) =>
                  onLinkEditorWorkspace(e.target.value ? e.target.value : null)
                }
                className="rounded border border-stone-300 bg-white px-2.5 py-1 text-xs"
              >
                <option value="">-- No Editor Project Linked --</option>
                {editorWorkspaces.map((ws) => (
                  <option key={ws.id} value={ws.id}>
                    📁 {ws.name} ({ws.document_count} docs)
                  </option>
                ))}
              </select>
            </div>

            {linkedContext && (
              <div className="space-y-1.5 pt-1">
                <div className="flex items-center justify-between text-[11px] text-stone-600">
                  <span>
                    Loaded <strong>{linkedContext.documents.length}</strong> document(s) from{" "}
                    <strong>{linkedContext.workspace_name}</strong> for governance scrutiny.
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowLinkedDocs((v) => !v)}
                    className="text-amber-800 hover:underline font-medium"
                  >
                    {showLinkedDocs ? "Hide Documents" : "Inspect Documents"}
                  </button>
                </div>

                {linkedContext.flagged_links_count > 0 && (
                  <div className="flex items-center gap-1.5 text-[11px] text-rose-800 bg-rose-50 border border-rose-200 rounded px-2 py-1">
                    <AlertTriangle className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                    <span>
                      {linkedContext.flagged_links_count} linked section(s) in the Editor project are currently flagged for review.
                    </span>
                  </div>
                )}

                {showLinkedDocs && (
                  <div className="space-y-1.5 pt-1 max-h-48 overflow-y-auto">
                    {linkedContext.documents.map((doc) => (
                      <div
                        key={doc.id}
                        className="p-2 rounded bg-white border border-stone-200 text-[11px] flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0 flex-1">
                          <button
                            type="button"
                            onClick={() => {
                              setRawView(false);
                              setReadingDoc(doc);
                            }}
                            className="font-semibold text-amber-900 hover:underline flex items-center gap-1 text-left"
                          >
                            <FileText className="w-3 h-3 text-amber-700 shrink-0" />
                            <span className="truncate">{doc.title}</span>
                            <span className="text-stone-400 font-normal shrink-0">
                              ({doc.word_count} words)
                            </span>
                          </button>
                          {doc.editorial_objective && (
                            <div className="text-stone-600 truncate">
                              Objective: {doc.editorial_objective}
                            </div>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setRawView(false);
                            setReadingDoc(doc);
                          }}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded border border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100 text-[11px] font-medium shrink-0"
                        >
                          <BookOpen className="w-3 h-3" /> Read
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Decision Summary */}
        <section
          ref={summaryRef}
          className={`space-y-1.5 rounded-lg transition-all duration-700 ${
            highlightedSection === "summary"
              ? "ring-2 ring-amber-400 bg-amber-50/70 p-2.5 -m-2.5"
              : ""
          }`}
        >
          <label className="text-xs font-semibold uppercase tracking-wider text-stone-600">
            Decision Summary
          </label>
          <textarea
            rows={2}
            value={decision.summary}
            onChange={(e) => onChange({ ...decision, summary: e.target.value })}
            className="w-full rounded-md border border-stone-300 p-2.5 text-sm text-stone-800 focus:outline-none focus:ring-2 focus:ring-amber-500"
          />
        </section>

        {/* Context & Drivers */}
        <section
          ref={contextRef}
          className={`space-y-1.5 rounded-lg transition-all duration-700 ${
            highlightedSection === "context"
              ? "ring-2 ring-amber-400 bg-amber-50/70 p-2.5 -m-2.5"
              : ""
          }`}
        >
          <label className="text-xs font-semibold uppercase tracking-wider text-stone-600">
            Context, Constraints & Evidence
          </label>
          <RichMarkdownEditor
            recordKey={decision.id}
            markdown={decision.context_markdown}
            onChange={(newMd) => onChange({ ...decision, context_markdown: newMd })}
          />
        </section>

        {/* Considered Options */}
        <section
          ref={optionsRef}
          className={`space-y-2.5 rounded-lg transition-all duration-700 ${
            highlightedSection === "options"
              ? "ring-2 ring-amber-400 bg-amber-50/70 p-2.5 -m-2.5"
              : ""
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-stone-600">
              Options Considered (Human Selection Only)
            </span>
            <button
              type="button"
              onClick={() =>
                updateOptions([
                  ...options,
                  {
                    id: uuidv4(),
                    name: "New Option",
                    pros: "",
                    cons: "",
                    cost_risk: "",
                    selected: false,
                  },
                ])
              }
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-stone-300 text-xs hover:bg-stone-100"
            >
              <Plus className="w-3.5 h-3.5" /> Add Option
            </button>
          </div>

          <div className="space-y-2.5">
            {options.map((opt) => (
              <div
                key={opt.id}
                className={`p-3.5 rounded-lg border text-xs space-y-2 ${opt.selected
                    ? "border-emerald-400 bg-emerald-50/40"
                    : "border-stone-200 bg-stone-50/70"
                  }`}
              >
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      updateOptions(
                        options.map((o) => ({ ...o, selected: o.id === opt.id }))
                      )
                    }
                    className={`inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-medium border ${opt.selected
                        ? "bg-emerald-700 text-white border-emerald-700"
                        : "bg-white text-stone-600 border-stone-300 hover:bg-stone-100"
                      }`}
                  >
                    <CheckCircle2 className="w-3 h-3" />
                    {opt.selected ? "Selected" : "Select"}
                  </button>
                  <input
                    type="text"
                    value={opt.name}
                    onChange={(e) =>
                      updateOptions(
                        options.map((o) =>
                          o.id === opt.id ? { ...o, name: e.target.value } : o
                        )
                      )
                    }
                    className="flex-1 rounded border border-stone-300 bg-white px-2.5 py-1 font-semibold text-stone-900"
                  />
                  <button
                    type="button"
                    onClick={() => updateOptions(options.filter((o) => o.id !== opt.id))}
                    className="p-1 text-stone-400 hover:text-rose-600"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <input
                    type="text"
                    placeholder="Pros…"
                    value={opt.pros}
                    onChange={(e) =>
                      updateOptions(
                        options.map((o) =>
                          o.id === opt.id ? { ...o, pros: e.target.value } : o
                        )
                      )
                    }
                    className="rounded border border-stone-300 bg-white px-2 py-1"
                  />
                  <input
                    type="text"
                    placeholder="Cons / Risks…"
                    value={opt.cons}
                    onChange={(e) =>
                      updateOptions(
                        options.map((o) =>
                          o.id === opt.id ? { ...o, cons: e.target.value } : o
                        )
                      )
                    }
                    className="rounded border border-stone-300 bg-white px-2 py-1"
                  />
                  <input
                    type="text"
                    placeholder="Cost / Risk Profile…"
                    value={opt.cost_risk}
                    onChange={(e) =>
                      updateOptions(
                        options.map((o) =>
                          o.id === opt.id ? { ...o, cost_risk: e.target.value } : o
                        )
                      )
                    }
                    className="rounded border border-stone-300 bg-white px-2 py-1"
                  />
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Dissent & Minority Views */}
        <section
          ref={dissentRef}
          className={`space-y-1.5 rounded-lg transition-all duration-700 ${
            highlightedSection === "dissent"
              ? "ring-2 ring-amber-400 bg-amber-50/70 p-2.5 -m-2.5"
              : ""
          }`}
        >
          <label className="text-xs font-semibold uppercase tracking-wider text-rose-800">
            Dissent & Minority Views (Protected Record)
          </label>
          <textarea
            rows={4}
            value={decision.dissent_markdown}
            onChange={(e) => onChange({ ...decision, dissent_markdown: e.target.value })}
            placeholder="Record counter-arguments, abstentions, and unresolved objections…"
            className="w-full rounded-md border border-rose-200 bg-rose-50/30 p-3 text-xs text-stone-800 leading-relaxed focus:outline-none focus:ring-2 focus:ring-amber-500"
          />
        </section>

        {/* Final Human Decision & Rationale */}
        <section
          ref={finalDecisionRef}
          className={`space-y-1.5 rounded-lg transition-all duration-700 ${
            highlightedSection === "final_decision"
              ? "ring-2 ring-amber-400 bg-amber-50/70 p-2.5 -m-2.5"
              : ""
          }`}
        >
          <label className="text-xs font-semibold uppercase tracking-wider text-emerald-800">
            Final Human Decision, Conditions & Rationale
          </label>
          <textarea
            rows={4}
            value={decision.final_decision_markdown}
            onChange={(e) =>
              onChange({ ...decision, final_decision_markdown: e.target.value })
            }
            placeholder="Authored exclusively by the human decision-maker / committee…"
            className="w-full rounded-md border border-emerald-200 bg-emerald-50/30 p-3 text-xs text-stone-800 leading-relaxed focus:outline-none focus:ring-2 focus:ring-emerald-600"
          />
        </section>
      </div>

      {/* Linked Editor Document Reader Modal */}
      {readingDoc && (
        <div className="fixed inset-0 z-50 bg-stone-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-2xl border border-stone-200 w-full max-w-4xl h-[85vh] flex flex-col">
            <div className="px-5 py-3.5 border-b border-stone-200 flex items-center justify-between gap-4">
              <div className="min-w-0">
                <h3 className="text-sm font-semibold text-stone-900 truncate">
                  {readingDoc.title}
                </h3>
                <p className="text-xs text-stone-500">
                  Read-only reference from Responsible.ai Editor ({readingDoc.word_count} words)
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setRawView((v) => !v)}
                  className="px-2.5 py-1 rounded border border-stone-300 text-xs text-stone-700 hover:bg-stone-100"
                >
                  {rawView ? "Rendered View" : "Raw Markdown"}
                </button>
                <button
                  type="button"
                  onClick={() => setReadingDoc(null)}
                  className="p-1 rounded hover:bg-stone-100"
                >
                  <X className="w-4 h-4 text-stone-500" />
                </button>
              </div>
            </div>

            {(readingDoc.editorial_objective ||
              readingDoc.target_audience ||
              readingDoc.sensitivities) && (
                <div className="px-5 py-2.5 bg-amber-50/60 border-b border-amber-200 text-xs space-y-0.5 text-stone-700">
                  {readingDoc.editorial_objective && (
                    <div>
                      <strong>Objective:</strong> {readingDoc.editorial_objective}
                    </div>
                  )}
                  {readingDoc.target_audience && (
                    <div>
                      <strong>Audience:</strong> {readingDoc.target_audience}
                    </div>
                  )}
                  {readingDoc.sensitivities && (
                    <div>
                      <strong>Sensitivities:</strong> {readingDoc.sensitivities}
                    </div>
                  )}
                </div>
              )}

            <div className="flex-1 overflow-y-auto px-8 py-6">
              {rawView ? (
                <pre className="whitespace-pre-wrap font-mono text-xs text-stone-800 leading-relaxed">
                  {readingDoc.content_markdown}
                </pre>
              ) : (
                <div
                  className="max-w-3xl mx-auto text-sm leading-relaxed text-stone-800 space-y-3 [&_h1]:text-xl [&_h1]:font-bold [&_h1]:mt-4 [&_h2]:text-lg [&_h2]:font-semibold [&_h2]:mt-4 [&_h3]:text-base [&_h3]:font-semibold [&_h3]:mt-3 [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5 [&_table]:w-full [&_table]:border-collapse [&_th]:border [&_th]:border-stone-300 [&_th]:bg-stone-100 [&_th]:p-2 [&_th]:text-left [&_td]:border [&_td]:border-stone-300 [&_td]:p-2 [&_blockquote]:border-l-4 [&_blockquote]:border-amber-500 [&_blockquote]:pl-3 [&_blockquote]:italic"
                  dangerouslySetInnerHTML={{
                    __html: marked.parse(readingDoc.content_markdown || "", {
                      gfm: true,
                    }) as string,
                  }}
                />
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
