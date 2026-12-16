import { useEffect, useState } from "react";
import { diffWords } from "diff";
import {
  Plus,
  Trash2,
  Link2,
  Play,
  Loader2,
  AlertTriangle,
  MessageSquare,
  Send,
  Check,
  X,
  ShieldCheck,
  FileText,
} from "lucide-react";
import { v4 as uuidv4 } from "uuid";
import { api } from "../../services/api";
import { RichMarkdownEditor } from "../shared/RichMarkdownEditor";
import type {
  EditorMessage,
  EditorOperationType,
  EditorReviewItem,
  SuiteDocument,
  SuiteSectionLink,
  UnifiedProject,
} from "../../types/suite";

interface EditorModeProps {
  project: UnifiedProject;
  documents: SuiteDocument[];
  sectionLinks: SuiteSectionLink[];
  initialDocumentId?: string | null;
  onDocumentsChange: (docs: SuiteDocument[]) => void;
  onSectionLinksChange: (links: SuiteSectionLink[]) => void;
  onSaveStateChange: (s: "saved" | "saving") => void;
}

const REVIEW_MODES: Array<{ value: EditorOperationType; label: string }> = [
  { value: "critical", label: "Critical Editorial Review" },
  { value: "alternative_wording", label: "Alternative Wording (Word Diff)" },
  { value: "alignment", label: "Cross-Document & Governance Alignment" },
  { value: "tone_audience", label: "Tone & Audience Fit" },
  { value: "assertions", label: "Unsubstantiated Assertions Check" },
];

export function EditorMode({
  project,
  documents,
  sectionLinks,
  initialDocumentId,
  onDocumentsChange,
  onSectionLinksChange,
  onSaveStateChange,
}: EditorModeProps) {
  const [activeDocId, setActiveDocId] = useState<string | null>(
    initialDocumentId ?? documents[0]?.id ?? null
  );
  const [reviewItems, setReviewItems] = useState<EditorReviewItem[]>([]);
  const [messages, setMessages] = useState<EditorMessage[]>([]);
  const [mode, setMode] = useState<EditorOperationType>("alignment");
  const [tab, setTab] = useState<"reviews" | "chat">("reviews");
  const [busy, setBusy] = useState(false);
  const [chatBusy, setChatBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [draftMsg, setDraftMsg] = useState("");
  const [showContext, setShowContext] = useState(true);

  useEffect(() => {
    if (initialDocumentId && documents.some((d) => d.id === initialDocumentId)) {
      setActiveDocId(initialDocumentId);
    } else if (!activeDocId && documents.length > 0) {
      setActiveDocId(documents[0].id);
    }
  }, [initialDocumentId, documents, activeDocId]);

  const activeDoc = documents.find((d) => d.id === activeDocId) ?? null;

  useEffect(() => {
    if (!activeDoc) {
      setReviewItems([]);
      setMessages([]);
      return;
    }
    Promise.all([
      api.listEditorReviewItems(activeDoc.id),
      api.listEditorMessages(activeDoc.id),
    ])
      .then(([items, msgs]) => {
        setReviewItems(items);
        setMessages(msgs);
      })
      .catch(() => {});
  }, [activeDoc?.id]);

  const updateActiveDoc = (updated: SuiteDocument) => {
    onDocumentsChange(documents.map((d) => (d.id === updated.id ? updated : d)));
    onSaveStateChange("saving");
    window.setTimeout(async () => {
      try {
        await api.saveDocument(updated);
      } finally {
        onSaveStateChange("saved");
      }
    }, 350);
  };

  const handleApplyDiff = (item: EditorReviewItem) => {
    if (!activeDoc || !item.original_text || !item.suggested_text) return;
    if (!activeDoc.content_markdown.includes(item.original_text)) {
      setError(
        "Original passage was modified since review—automatic replacement blocked for safety."
      );
      return;
    }
    const nextMd = activeDoc.content_markdown.replace(
      item.original_text,
      item.suggested_text
    );
    updateActiveDoc({ ...activeDoc, content_markdown: nextMd });
    api.updateEditorReviewStatus(item.id, "resolved").then(() => {
      setReviewItems((prev) =>
        prev.map((x) => (x.id === item.id ? { ...x, status: "resolved" } : x))
      );
    });
  };

  const docLinks = activeDoc
    ? sectionLinks.filter(
        (l) => l.source_doc_id === activeDoc.id || l.target_doc_id === activeDoc.id
      )
    : [];

  return (
    <div className="flex-1 flex min-w-0 min-h-0">
      {/* Left: Project Documents & Linked Sections */}
      <aside className="w-64 shrink-0 bg-stone-50 border-r border-stone-200 flex flex-col min-h-0">
        <div className="px-4 py-3 border-b border-stone-200 flex items-center justify-between">
          <div>
            <span className="text-[11px] font-semibold uppercase tracking-wider text-stone-500">
              Project Documents
            </span>
            <p className="text-[10px] text-stone-400">{documents.length} document(s)</p>
          </div>
          <button
            type="button"
            onClick={async () => {
              const created = await api.saveDocument({
                id: uuidv4(),
                project_id: project.id,
                title: `Untitled Document (${documents.length + 1})`,
                content_markdown: "# Overview\n",
                objective: "",
                audience: "",
                alignment_notes: "",
                word_count: 2,
                updated_at: new Date().toISOString(),
              });
              onDocumentsChange([...documents, created]);
              setActiveDocId(created.id);
            }}
            className="p-1 rounded hover:bg-stone-200 text-stone-600"
            title="New Document"
          >
            <Plus className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-2.5 space-y-1.5">
          {documents.map((d) => {
            const active = d.id === activeDoc?.id;
            const flagged = sectionLinks.some(
              (l) =>
                l.needs_review &&
                (l.source_doc_id === d.id || l.target_doc_id === d.id)
            );
            return (
              <button
                key={d.id}
                type="button"
                onClick={() => setActiveDocId(d.id)}
                className={`w-full text-left px-2.5 py-2 rounded-md border transition-colors ${
                  active
                    ? "bg-amber-50 border-amber-300 shadow-2xs"
                    : "bg-white border-stone-200 hover:bg-stone-100"
                }`}
              >
                <div className="flex items-start gap-2">
                  <FileText className="w-3.5 h-3.5 text-sky-700 mt-0.5 shrink-0" />
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-medium text-stone-900 line-clamp-2">
                      {d.title}
                    </div>
                    <div className="mt-0.5 flex items-center justify-between text-[10px] text-stone-500">
                      <span>{d.word_count} words</span>
                      {flagged && (
                        <span className="text-amber-700 font-semibold">Linked Flag</span>
                      )}
                    </div>
                  </div>
                </div>
              </button>
            );
          })}

          {docLinks.length > 0 && (
            <div className="pt-3 mt-2 border-t border-stone-200 space-y-1.5">
              <div className="px-1 text-[10px] font-semibold uppercase tracking-wider text-stone-500 flex items-center gap-1">
                <Link2 className="w-3 h-3" /> Linked Sections ({docLinks.length})
              </div>
              {docLinks.map((l) => (
                <div
                  key={l.id}
                  className="p-2 rounded bg-amber-50/60 border border-amber-200 text-[11px] space-y-0.5"
                >
                  <div className="font-medium text-stone-800">
                    {l.source_heading} ↔ {l.target_heading}
                  </div>
                  <div className="text-[10px] text-stone-600">{l.reason}</div>
                  {l.needs_review && (
                    <button
                      type="button"
                      onClick={async () => {
                        const updated = await api.saveSectionLink({
                          ...l,
                          needs_review: false,
                        });
                        onSectionLinksChange(
                          sectionLinks.map((x) => (x.id === updated.id ? updated : x))
                        );
                      }}
                      className="text-[10px] text-emerald-700 hover:underline font-medium"
                    >
                      Mark Link Reviewed
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </aside>

      {/* Center: Rich Markdown Document Editor */}
      <main className="flex-1 overflow-y-auto px-8 py-6 bg-stone-100/40 min-w-0">
        {activeDoc ? (
          <div className="max-w-3xl mx-auto bg-white border border-stone-200 rounded-lg shadow-xs p-7 space-y-5">
            <div className="flex items-start justify-between gap-3 border-b border-stone-200 pb-4">
              <div className="flex-1 min-w-0">
                <span className="px-2 py-0.5 rounded bg-sky-100 text-sky-900 text-[10px] font-semibold uppercase">
                  Editorial Document
                </span>
                <input
                  type="text"
                  value={activeDoc.title}
                  onChange={(e) =>
                    updateActiveDoc({ ...activeDoc, title: e.target.value })
                  }
                  className="w-full mt-1 text-xl font-bold text-stone-900 bg-transparent focus:outline-none border-b border-transparent focus:border-amber-400"
                />
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setShowContext((v) => !v)}
                  className="px-2.5 py-1 rounded border border-stone-300 text-xs hover:bg-stone-100"
                >
                  {showContext ? "Hide Context" : "Show Context"}
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    await api.deleteDocument(activeDoc.id);
                    const next = documents.filter((d) => d.id !== activeDoc.id);
                    onDocumentsChange(next);
                    setActiveDocId(next[0]?.id ?? null);
                  }}
                  className="p-1.5 rounded border border-stone-200 text-stone-400 hover:text-rose-600 hover:bg-rose-50"
                  title="Delete Document"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {showContext && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3 rounded-lg bg-stone-50 border border-stone-200 text-xs">
                <label className="space-y-1">
                  <span className="text-[10px] font-semibold uppercase text-stone-500">
                    Editorial Objective
                  </span>
                  <input
                    type="text"
                    value={activeDoc.objective}
                    onChange={(e) =>
                      updateActiveDoc({ ...activeDoc, objective: e.target.value })
                    }
                    className="w-full rounded border border-stone-300 bg-white px-2 py-1"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[10px] font-semibold uppercase text-stone-500">
                    Target Audience
                  </span>
                  <input
                    type="text"
                    value={activeDoc.audience}
                    onChange={(e) =>
                      updateActiveDoc({ ...activeDoc, audience: e.target.value })
                    }
                    className="w-full rounded border border-stone-300 bg-white px-2 py-1"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[10px] font-semibold uppercase text-stone-500">
                    Alignment & Sensitivities
                  </span>
                  <input
                    type="text"
                    value={activeDoc.alignment_notes}
                    onChange={(e) =>
                      updateActiveDoc({ ...activeDoc, alignment_notes: e.target.value })
                    }
                    className="w-full rounded border border-stone-300 bg-white px-2 py-1"
                  />
                </label>
              </div>
            )}

            <RichMarkdownEditor
              recordKey={activeDoc.id}
              markdown={activeDoc.content_markdown}
              onChange={(md) =>
                updateActiveDoc({ ...activeDoc, content_markdown: md })
              }
            />
          </div>
        ) : (
          <div className="h-full flex items-center justify-center text-xs text-stone-400">
            Create or select a document in this project.
          </div>
        )}
      </main>

      {/* Right: AI Editorial Assistant */}
      {activeDoc && (
        <aside className="w-96 shrink-0 bg-stone-50 border-l border-stone-200 flex flex-col min-h-0">
          <div className="px-4 py-3 border-b border-stone-200 bg-white space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-stone-600">
                AI Editorial Assistant
              </span>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-[10px] font-medium">
                <ShieldCheck className="w-3 h-3" /> Author Approves Diffs
              </span>
            </div>

            <select
              value={mode}
              onChange={(e) => setMode(e.target.value as EditorOperationType)}
              className="w-full rounded-md border border-stone-300 bg-white px-2.5 py-1.5 text-xs"
            >
              {REVIEW_MODES.map((m) => (
                <option key={m.value} value={m.value}>
                  {m.label}
                </option>
              ))}
            </select>

            <button
              type="button"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                setError(null);
                try {
                  await api.runEditorReview(project, activeDoc, mode);
                  setReviewItems(await api.listEditorReviewItems(activeDoc.id));
                } catch (err) {
                  setError(String(err));
                } finally {
                  setBusy(false);
                }
              }}
              className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-md bg-stone-900 text-white text-xs font-medium hover:bg-stone-800 disabled:opacity-50"
            >
              {busy ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Play className="w-3.5 h-3.5" />
              )}
              {busy ? "Reviewing…" : "Run Editorial Review"}
            </button>

            {error && (
              <div className="p-2 rounded bg-rose-50 border border-rose-200 text-[11px] text-rose-800 break-words">
                {error}
              </div>
            )}
          </div>

          <div className="flex border-b border-stone-200 bg-white text-xs">
            <button
              type="button"
              onClick={() => setTab("reviews")}
              className={`flex-1 py-2 font-medium inline-flex items-center justify-center gap-1.5 border-b-2 ${
                tab === "reviews"
                  ? "border-amber-600 text-stone-900"
                  : "border-transparent text-stone-500"
              }`}
            >
              <AlertTriangle className="w-3.5 h-3.5" />
              Observations ({reviewItems.filter((i) => i.status === "open" || i.status === "saved").length})
            </button>
            <button
              type="button"
              onClick={() => setTab("chat")}
              className={`flex-1 py-2 font-medium inline-flex items-center justify-center gap-1.5 border-b-2 ${
                tab === "chat"
                  ? "border-amber-600 text-stone-900"
                  : "border-transparent text-stone-500"
              }`}
            >
              <MessageSquare className="w-3.5 h-3.5" />
              Sounding Board ({messages.length})
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
            {tab === "reviews" ? (
              reviewItems.length === 0 ? (
                <div className="text-center py-8 text-xs text-stone-400">
                  Run an Alignment, Critical, or Alternative Wording review grounded in all
                  project documents and DecisionRoom records.
                </div>
              ) : (
                reviewItems.map((item) => (
                  <div
                    key={item.id}
                    className={`p-3 rounded-lg border text-xs space-y-1.5 ${
                      item.status === "resolved" || item.status === "dismissed"
                        ? "bg-stone-100/70 border-stone-200 opacity-70"
                        : "bg-white border-stone-200"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-stone-900">{item.title}</span>
                      <span
                        className={`px-1.5 py-0.5 rounded text-[10px] font-medium uppercase shrink-0 ${
                          item.severity === "major"
                            ? "bg-rose-100 text-rose-800"
                            : item.severity === "moderate"
                            ? "bg-amber-100 text-amber-800"
                            : "bg-stone-100 text-stone-700"
                        }`}
                      >
                        {item.severity}
                      </span>
                    </div>

                    {item.section_heading && (
                      <div className="text-[10px] text-amber-800 font-medium">
                        Section: {item.section_heading}
                      </div>
                    )}

                    <p className="text-stone-700 leading-relaxed">{item.explanation}</p>

                    {item.original_text && item.suggested_text && (
                      <div className="p-2 rounded bg-stone-50 border border-stone-200 space-y-1.5 text-[11px]">
                        <div className="leading-relaxed">
                          {diffWords(item.original_text, item.suggested_text).map(
                            (part, idx) => (
                              <span
                                key={idx}
                                className={
                                  part.added
                                    ? "bg-emerald-100 text-emerald-900 font-medium"
                                    : part.removed
                                    ? "bg-rose-100 text-rose-800 line-through"
                                    : ""
                                }
                              >
                                {part.value}
                              </span>
                            )
                          )}
                        </div>
                        {(item.status === "open" || item.status === "saved") && (
                          <button
                            type="button"
                            onClick={() => handleApplyDiff(item)}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded bg-emerald-700 text-white text-[10px] font-medium hover:bg-emerald-800"
                          >
                            <Check className="w-3 h-3" /> Accept Replacement
                          </button>
                        )}
                      </div>
                    )}

                    <div className="flex items-center justify-end gap-2 pt-1 border-t border-stone-100 text-[11px]">
                      {(item.status === "open" || item.status === "saved") ? (
                        <>
                          <button
                            type="button"
                            onClick={async () => {
                              await api.updateEditorReviewStatus(item.id, "resolved");
                              setReviewItems((prev) =>
                                prev.map((x) =>
                                  x.id === item.id ? { ...x, status: "resolved" } : x
                                )
                              );
                            }}
                            className="text-emerald-700 hover:underline font-medium"
                          >
                            Resolve
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              await api.updateEditorReviewStatus(item.id, "dismissed");
                              setReviewItems((prev) =>
                                prev.map((x) =>
                                  x.id === item.id ? { ...x, status: "dismissed" } : x
                                )
                              );
                            }}
                            className="text-stone-500 hover:underline inline-flex items-center gap-0.5"
                          >
                            <X className="w-3 h-3" /> Dismiss
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          onClick={async () => {
                            await api.updateEditorReviewStatus(item.id, "open");
                            setReviewItems((prev) =>
                              prev.map((x) =>
                                x.id === item.id ? { ...x, status: "open" } : x
                              )
                            );
                          }}
                          className="text-stone-600 hover:underline"
                        >
                          Reopen
                        </button>
                      )}
                    </div>
                  </div>
                ))
              )
            ) : (
              <div className="space-y-2">
                {messages.map((m) => (
                  <div
                    key={m.id}
                    className={`p-2.5 rounded-lg text-xs ${
                      m.role === "user"
                        ? "bg-stone-800 text-white ml-6"
                        : "bg-white border border-stone-200 text-stone-800 mr-4"
                    }`}
                  >
                    <div className="whitespace-pre-wrap">{m.content}</div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {tab === "chat" && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const q = draftMsg.trim();
                if (!q || chatBusy) return;
                setDraftMsg("");
                setChatBusy(true);
                try {
                  await api.sendEditorMessage(project, activeDoc, q);
                  setMessages(await api.listEditorMessages(activeDoc.id));
                } catch (err) {
                  setError(String(err));
                } finally {
                  setChatBusy(false);
                }
              }}
              className="p-2.5 border-t border-stone-200 bg-white flex gap-2"
            >
              <input
                type="text"
                value={draftMsg}
                onChange={(e) => setDraftMsg(e.target.value)}
                placeholder="Ask editorial sounding board…"
                className="flex-1 rounded-md border border-stone-300 px-2.5 py-1.5 text-xs"
              />
              <button
                type="submit"
                disabled={chatBusy || !draftMsg.trim()}
                className="px-2.5 py-1.5 rounded-md bg-stone-900 text-white text-xs disabled:opacity-50"
              >
                {chatBusy ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Send className="w-3.5 h-3.5" />
                )}
              </button>
            </form>
          )}
        </aside>
      )}
    </div>
  );
}
