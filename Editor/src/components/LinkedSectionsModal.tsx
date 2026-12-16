import { useEffect, useState } from "react";
import {
  X,
  Link2,
  Sparkles,
  Loader2,
  Plus,
  Trash2,
  CheckCircle2,
  AlertTriangle,
  ArrowRight,
  Columns2,
} from "lucide-react";
import { api } from "../services/api";
import type {
  DocumentRecord,
  DocumentSection,
  SectionLinkRecord,
  SuggestedSectionLink,
} from "../types/editorial";

interface LinkedSectionsModalProps {
  workspaceId: string | null;
  documents: DocumentRecord[];
  links: SectionLinkRecord[];
  onLinksChanged: () => Promise<void>;
  onNavigateToSection: (documentId: string, headingText: string) => Promise<void>;
  onClose: () => void;
}

export function LinkedSectionsModal({
  workspaceId,
  documents,
  links,
  onLinksChanged,
  onNavigateToSection,
  onClose,
}: LinkedSectionsModalProps) {
  const [sectionsByDoc, setSectionsByDoc] = useState<Record<string, DocumentSection[]>>({});
  const [docA, setDocA] = useState(documents[0]?.id ?? "");
  const [secA, setSecA] = useState("");
  const [docB, setDocB] = useState(documents[1]?.id ?? documents[0]?.id ?? "");
  const [secB, setSecB] = useState("");
  const [note, setNote] = useState("");

  const [suggested, setSuggested] = useState<SuggestedSectionLink[]>([]);
  const [suggestSearched, setSuggestSearched] = useState(false);
  const [suggestBusy, setSuggestBusy] = useState(false);
  const [comparing, setComparing] = useState<SuggestedSectionLink | null>(null);
  const [compareNote, setCompareNote] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function loadAllSections() {
      const map: Record<string, DocumentSection[]> = {};
      await Promise.all(
        documents.map(async (d) => {
          map[d.id] = await api.listSections(d.id);
        })
      );
      setSectionsByDoc(map);
      if (documents[0] && map[documents[0].id]?.[0]) {
        setSecA(map[documents[0].id][0].id);
      }
      const secondDoc = documents[1] ?? documents[0];
      if (secondDoc && map[secondDoc.id]?.[0]) {
        setSecB(map[secondDoc.id][0].id);
      }
    }
    loadAllSections();
  }, [documents]);

  const handleFindSuggested = async () => {
    setSuggestBusy(true);
    setSuggestSearched(false);
    setError(null);
    try {
      const hits = await api.suggestSectionLinks(workspaceId, 0.45);
      setSuggested(hits);
      setSuggestSearched(true);
    } catch (err) {
      setError(String(err));
    } finally {
      setSuggestBusy(false);
    }
  };

  const handleCreateManual = async () => {
    if (!secA || !secB || secA === secB) return;
    setError(null);
    try {
      await api.createSectionLink({
        workspaceId,
        sourceSectionId: secA,
        targetSectionId: secB,
        linkNote: note.trim() || "Manual cross-document link",
      });
      setNote("");
      await onLinksChanged();
    } catch (err) {
      setError(String(err));
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-stone-900/50 flex items-center justify-center p-4">
      <div className="bg-white rounded-xl shadow-xl border border-stone-200 w-full max-w-4xl max-h-[88vh] flex flex-col">
        <div className="px-5 py-3.5 border-b border-stone-200 flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold text-stone-900">
              Linked Sections Across Documents
            </h2>
            <p className="text-xs text-stone-500">
              Link related sections across documents. Modifying one automatically flags its linked partner(s) for review.
            </p>
          </div>
          <button type="button" onClick={onClose} className="p-1 rounded hover:bg-stone-100">
            <X className="w-4 h-4 text-stone-500" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-5 text-xs flex-1">
          {error && (
            <div className="p-2.5 rounded bg-rose-50 border border-rose-200 text-rose-800">
              {error}
            </div>
          )}

          {/* Embedding-Based Suggested Links */}
          <section className="p-3.5 rounded-lg border border-amber-200 bg-amber-50/40 space-y-3">
            <div className="flex items-center justify-between">
              <div className="font-semibold text-stone-900 flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-amber-600" />
                Suggested Links via Section Embeddings
              </div>
              <button
                type="button"
                disabled={suggestBusy || documents.length < 2}
                onClick={handleFindSuggested}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-stone-900 text-white font-medium hover:bg-stone-800 disabled:opacity-40"
              >
                {suggestBusy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                Find Likely Links
              </button>
            </div>

            {suggestSearched && suggested.length === 0 && !suggestBusy && (
              <div className="text-[11px] text-stone-500">
                No unlinked cross-document section pairs exceeded the 45% similarity threshold.
              </div>
            )}

            {suggested.length > 0 && (
              <div className="space-y-1.5 max-h-48 overflow-y-auto">
                {suggested.map((s) => (
                  <div
                    key={`${s.source_section_id}-${s.target_section_id}`}
                    className="p-2.5 rounded border border-amber-200 bg-white flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="font-medium text-stone-900 flex items-center gap-1.5 flex-wrap">
                        <span>
                          {s.source_document_title} › <strong>{s.source_heading_text}</strong>
                        </span>
                        <ArrowRight className="w-3 h-3 text-stone-400" />
                        <span>
                          {s.target_document_title} › <strong>{s.target_heading_text}</strong>
                        </span>
                      </div>
                      <div className="text-[11px] text-amber-800">
                        Semantic similarity: {(s.similarity * 100).toFixed(1)}%
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setComparing(s);
                        setCompareNote(
                          `Embedding match (${(s.similarity * 100).toFixed(0)}%)`
                        );
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-stone-900 text-white hover:bg-stone-800 shrink-0"
                    >
                      <Columns2 className="w-3 h-3" /> Compare
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Manual Section Linking */}
          <section className="p-3.5 rounded-lg border border-stone-200 bg-stone-50 space-y-3">
            <div className="font-semibold text-stone-900">Manual Section Link</div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <span className="font-medium text-stone-700">Source Document & Section</span>
                <select
                  value={docA}
                  onChange={(e) => {
                    const id = e.target.value;
                    setDocA(id);
                    setSecA(sectionsByDoc[id]?.[0]?.id ?? "");
                  }}
                  className="w-full rounded border border-stone-300 bg-white px-2 py-1.5"
                >
                  {documents.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.title}
                    </option>
                  ))}
                </select>
                <select
                  value={secA}
                  onChange={(e) => setSecA(e.target.value)}
                  className="w-full rounded border border-stone-300 bg-white px-2 py-1.5"
                >
                  {(sectionsByDoc[docA] ?? []).map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.heading_text}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <span className="font-medium text-stone-700">Target Document & Section</span>
                <select
                  value={docB}
                  onChange={(e) => {
                    const id = e.target.value;
                    setDocB(id);
                    setSecB(sectionsByDoc[id]?.[0]?.id ?? "");
                  }}
                  className="w-full rounded border border-stone-300 bg-white px-2 py-1.5"
                >
                  {documents.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.title}
                    </option>
                  ))}
                </select>
                <select
                  value={secB}
                  onChange={(e) => setSecB(e.target.value)}
                  className="w-full rounded border border-stone-300 bg-white px-2 py-1.5"
                >
                  {(sectionsByDoc[docB] ?? []).map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.heading_text}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex gap-2">
              <input
                type="text"
                placeholder="Link note (e.g., Must match £14.5M capital ceiling)…"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                className="flex-1 rounded border border-stone-300 bg-white px-2.5 py-1.5"
              />
              <button
                type="button"
                disabled={!secA || !secB || secA === secB}
                onClick={handleCreateManual}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded bg-stone-900 text-white font-medium disabled:opacity-40"
              >
                <Link2 className="w-3.5 h-3.5" /> Link Sections
              </button>
            </div>
          </section>

          {/* Active Links & Review Flags */}
          <section className="space-y-2">
            <h3 className="font-semibold text-stone-900">
              Active Linked Sections ({links.length})
            </h3>
            {links.length === 0 ? (
              <div className="text-center py-6 text-stone-400">
                No linked sections in this workspace yet.
              </div>
            ) : (
              <div className="space-y-2">
                {links.map((l) => (
                  <div
                    key={l.id}
                    className={`p-3 rounded-lg border space-y-1.5 ${
                      l.needs_review
                        ? "border-rose-300 bg-rose-50/50"
                        : "border-stone-200 bg-white"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="font-medium text-stone-900 flex items-center gap-1.5 flex-wrap">
                        <button
                          type="button"
                          onClick={async () => {
                            await onNavigateToSection(l.source_document_id, l.source_heading_text);
                            onClose();
                          }}
                          className="hover:underline text-left"
                        >
                          {l.source_document_title} › <strong>{l.source_heading_text}</strong>
                        </button>
                        <span className="text-stone-400">↔</span>
                        <button
                          type="button"
                          onClick={async () => {
                            await onNavigateToSection(l.target_document_id, l.target_heading_text);
                            onClose();
                          }}
                          className="hover:underline text-left"
                        >
                          {l.target_document_title} › <strong>{l.target_heading_text}</strong>
                        </button>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {l.needs_review && (
                          <button
                            type="button"
                            onClick={async () => {
                              await api.clearSectionLinkFlag(l.id);
                              await onLinksChanged();
                            }}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded bg-emerald-700 text-white text-[11px]"
                          >
                            <CheckCircle2 className="w-3 h-3" /> Mark Reviewed
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={async () => {
                            await api.deleteSectionLink(l.id);
                            await onLinksChanged();
                          }}
                          className="p-1 text-stone-400 hover:text-rose-600"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {l.link_note && <div className="text-stone-600">{l.link_note}</div>}

                    {l.needs_review && (
                      <div className="flex items-center gap-1.5 text-rose-800 font-medium text-[11px]">
                        <AlertTriangle className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                        {l.flagged_reason || "Linked section changed — review recommended."}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* Side-by-Side Compare Popup */}
        {comparing && (
          <div className="fixed inset-0 z-60 bg-stone-900/60 flex items-center justify-center p-4">
            <div className="bg-white rounded-xl shadow-2xl border border-stone-200 w-full max-w-4xl max-h-[82vh] flex flex-col">
              <div className="px-5 py-3 border-b border-stone-200 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Columns2 className="w-4 h-4 text-amber-700" />
                  <h3 className="text-sm font-semibold text-stone-900">
                    Verify Section Link ({(comparing.similarity * 100).toFixed(1)}% match)
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setComparing(null)}
                  className="p-1 rounded hover:bg-stone-100"
                >
                  <X className="w-4 h-4 text-stone-500" />
                </button>
              </div>

              <div className="p-4 grid grid-cols-2 gap-4 overflow-y-auto flex-1 text-xs">
                <div className="border border-stone-200 rounded-lg p-3.5 bg-stone-50 flex flex-col space-y-2">
                  <div className="border-b border-stone-200 pb-2">
                    <div className="text-[11px] text-stone-500">
                      {comparing.source_document_title}
                    </div>
                    <div className="font-semibold text-stone-900">
                      {comparing.source_heading_text}
                    </div>
                  </div>
                  <div className="whitespace-pre-wrap text-stone-700 leading-relaxed overflow-y-auto">
                    {sectionsByDoc[comparing.source_document_id]?.find(
                      (sec) => sec.id === comparing.source_section_id
                    )?.content_markdown ?? "(Section content unavailable)"}
                  </div>
                </div>

                <div className="border border-stone-200 rounded-lg p-3.5 bg-stone-50 flex flex-col space-y-2">
                  <div className="border-b border-stone-200 pb-2">
                    <div className="text-[11px] text-stone-500">
                      {comparing.target_document_title}
                    </div>
                    <div className="font-semibold text-stone-900">
                      {comparing.target_heading_text}
                    </div>
                  </div>
                  <div className="whitespace-pre-wrap text-stone-700 leading-relaxed overflow-y-auto">
                    {sectionsByDoc[comparing.target_document_id]?.find(
                      (sec) => sec.id === comparing.target_section_id
                    )?.content_markdown ?? "(Section content unavailable)"}
                  </div>
                </div>
              </div>

              <div className="px-5 py-3 border-t border-stone-200 bg-stone-50 rounded-b-xl flex items-center gap-3 text-xs">
                <input
                  type="text"
                  value={compareNote}
                  onChange={(e) => setCompareNote(e.target.value)}
                  placeholder="Optional link note…"
                  className="flex-1 rounded border border-stone-300 bg-white px-2.5 py-1.5"
                />
                <button
                  type="button"
                  onClick={() => setComparing(null)}
                  className="px-3 py-1.5 rounded border border-stone-300 text-stone-700 hover:bg-stone-100"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    await api.createSectionLink({
                      workspaceId,
                      sourceSectionId: comparing.source_section_id,
                      targetSectionId: comparing.target_section_id,
                      linkNote:
                        compareNote.trim() ||
                        `Embedding match (${(comparing.similarity * 100).toFixed(0)}%)`,
                    });
                    setSuggested((prev) =>
                      prev.filter(
                        (x) =>
                          !(
                            x.source_section_id === comparing.source_section_id &&
                            x.target_section_id === comparing.target_section_id
                          )
                      )
                    );
                    setComparing(null);
                    await onLinksChanged();
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded bg-amber-700 text-white font-medium hover:bg-amber-800"
                >
                  <Plus className="w-3.5 h-3.5" /> Link These Sections
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
