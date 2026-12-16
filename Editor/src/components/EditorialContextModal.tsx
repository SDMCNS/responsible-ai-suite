import { useState } from "react";
import { X, Save, Plus, Trash2, Link2 } from "lucide-react";
import type {
  AlignmentReference,
  DocumentRecord,
  DocumentType,
  EditorialContext,
} from "../types/editorial";
import { api } from "../services/api";

interface EditorialContextModalProps {
  context: EditorialContext;
  documents: DocumentRecord[];
  alignmentReferences: AlignmentReference[];
  onAlignmentChanged: () => Promise<void>;
  onSave: (ctx: EditorialContext) => Promise<void>;
  onClose: () => void;
}

export function EditorialContextModal({
  context,
  documents,
  alignmentReferences,
  onAlignmentChanged,
  onSave,
  onClose,
}: EditorialContextModalProps) {
  const [tab, setTab] = useState<"profile" | "alignment">("profile");
  const [form, setForm] = useState<EditorialContext>(context);
  const [saving, setSaving] = useState(false);

  const [selectedRefDocId, setSelectedRefDocId] = useState<string>("");
  const [customTitle, setCustomTitle] = useState("");
  const [alignmentNotes, setAlignmentNotes] = useState("");
  const [customExcerpt, setCustomExcerpt] = useState("");

  const field = (
    label: string,
    key: keyof EditorialContext,
    multiline = false
  ) => (
    <label className="block space-y-1">
      <span className="text-xs font-medium text-stone-700">{label}</span>
      {multiline ? (
        <textarea
          rows={2}
          value={String(form[key] ?? "")}
          onChange={(e) => setForm({ ...form, [key]: e.target.value })}
          className="w-full rounded border border-stone-300 px-2.5 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-amber-500"
        />
      ) : (
        <input
          type="text"
          value={String(form[key] ?? "")}
          onChange={(e) => setForm({ ...form, [key]: e.target.value })}
          className="w-full rounded border border-stone-300 px-2.5 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-amber-500"
        />
      )}
    </label>
  );

  const handleSave = async () => {
    setSaving(true);
    try {
      await onSave(form);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-stone-900/50 flex items-center justify-center p-4">
      <div className="bg-white rounded-xl shadow-xl border border-stone-200 w-full max-w-3xl max-h-[88vh] flex flex-col">
        <div className="px-5 py-3.5 border-b border-stone-200 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div>
              <h2 className="text-sm font-semibold text-stone-900">
                Editorial & Alignment Context
              </h2>
              <p className="text-xs text-stone-500">
                Stored separately from your document. Never inserted into document text.
              </p>
            </div>
            <div className="flex gap-1 bg-stone-100 p-0.5 rounded-md text-xs">
              <button
                type="button"
                onClick={() => setTab("profile")}
                className={`px-2.5 py-1 rounded ${
                  tab === "profile" ? "bg-white shadow-2xs font-medium" : "text-stone-600"
                }`}
              >
                Editorial Profile
              </button>
              <button
                type="button"
                onClick={() => setTab("alignment")}
                className={`px-2.5 py-1 rounded ${
                  tab === "alignment" ? "bg-white shadow-2xs font-medium" : "text-stone-600"
                }`}
              >
                Alignment References ({alignmentReferences.filter((a) => a.enabled).length})
              </button>
            </div>
          </div>
          <button type="button" onClick={onClose} className="p-1 rounded hover:bg-stone-100">
            <X className="w-4 h-4 text-stone-500" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-5 flex-1">
          {tab === "alignment" ? (
            <div className="space-y-4 text-xs">
              <p className="text-stone-600">
                Link existing documents or reference excerpts that this document must remain aligned with. Enabled references are automatically included during AI reviews.
              </p>

              <div className="p-3.5 rounded-lg border border-stone-200 bg-stone-50 space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <label className="block space-y-1">
                    <span className="font-medium text-stone-700">
                      Link Existing Workspace Document
                    </span>
                    <select
                      value={selectedRefDocId}
                      onChange={(e) => setSelectedRefDocId(e.target.value)}
                      className="w-full rounded border border-stone-300 bg-white px-2.5 py-1.5"
                    >
                      <option value="">-- External / Custom Excerpt --</option>
                      {documents
                        .filter((d) => d.id !== context.document_id)
                        .map((d) => (
                          <option key={d.id} value={d.id}>
                            {d.title}
                          </option>
                        ))}
                    </select>
                  </label>

                  {!selectedRefDocId && (
                    <label className="block space-y-1">
                      <span className="font-medium text-stone-700">Reference Title</span>
                      <input
                        type="text"
                        placeholder="e.g., 2026 Capital Budget Policy"
                        value={customTitle}
                        onChange={(e) => setCustomTitle(e.target.value)}
                        className="w-full rounded border border-stone-300 bg-white px-2.5 py-1.5"
                      />
                    </label>
                  )}
                </div>

                <label className="block space-y-1">
                  <span className="font-medium text-stone-700">
                    Alignment Requirement / Notes
                  </span>
                  <input
                    type="text"
                    placeholder="e.g., Must not contradict approved £14.5M cap or safety commitments"
                    value={alignmentNotes}
                    onChange={(e) => setAlignmentNotes(e.target.value)}
                    className="w-full rounded border border-stone-300 bg-white px-2.5 py-1.5"
                  />
                </label>

                {!selectedRefDocId && (
                  <label className="block space-y-1">
                    <span className="font-medium text-stone-700">Reference Content Excerpt</span>
                    <textarea
                      rows={3}
                      placeholder="Paste key policy text, figures, or commitments to align with…"
                      value={customExcerpt}
                      onChange={(e) => setCustomExcerpt(e.target.value)}
                      className="w-full rounded border border-stone-300 bg-white px-2.5 py-1.5"
                    />
                  </label>
                )}

                <button
                  type="button"
                  disabled={!selectedRefDocId && (!customTitle.trim() || !customExcerpt.trim())}
                  onClick={async () => {
                    const linked = documents.find((d) => d.id === selectedRefDocId);
                    await api.saveAlignmentReference({
                      documentId: context.document_id,
                      referenceDocumentId: linked ? linked.id : null,
                      title: linked ? linked.title : customTitle.trim(),
                      alignmentNotes: alignmentNotes.trim() || "Maintain factual and policy alignment",
                      excerptMarkdown: linked ? "" : customExcerpt.trim(),
                      enabled: true,
                    });
                    setSelectedRefDocId("");
                    setCustomTitle("");
                    setAlignmentNotes("");
                    setCustomExcerpt("");
                    await onAlignmentChanged();
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-stone-900 text-white font-medium disabled:opacity-40"
                >
                  <Plus className="w-3.5 h-3.5" /> Add Alignment Reference
                </button>
              </div>

              <div className="space-y-2">
                {alignmentReferences.length === 0 ? (
                  <div className="text-center py-6 text-stone-400">
                    No alignment references configured for this document yet.
                  </div>
                ) : (
                  alignmentReferences.map((ar) => (
                    <div
                      key={ar.id}
                      className="p-3 rounded-lg border border-stone-200 flex items-start justify-between gap-3"
                    >
                      <div className="space-y-1 flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <input
                            type="checkbox"
                            checked={ar.enabled}
                            onChange={async (e) => {
                              await api.toggleAlignmentReference(ar.id, e.target.checked);
                              await onAlignmentChanged();
                            }}
                          />
                          <Link2 className="w-3.5 h-3.5 text-amber-700 shrink-0" />
                          <span className="font-semibold text-stone-900 truncate">{ar.title}</span>
                        </div>
                        <div className="text-stone-700">{ar.alignment_notes}</div>
                        <div className="text-[11px] text-stone-500 line-clamp-2">
                          {ar.excerpt_markdown}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={async () => {
                          await api.deleteAlignmentReference(ar.id);
                          await onAlignmentChanged();
                        }}
                        className="p-1 text-stone-400 hover:text-rose-600"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
          ) : (
            <>
          <section className="space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-amber-800">
              Document Purpose
            </h3>
            <div className="grid grid-cols-2 gap-3">
              <label className="block space-y-1">
                <span className="text-xs font-medium text-stone-700">Document Type</span>
                <select
                  value={form.document_type}
                  onChange={(e) =>
                    setForm({ ...form, document_type: e.target.value as DocumentType })
                  }
                  className="w-full rounded border border-stone-300 px-2.5 py-1.5 text-xs"
                >
                  <option value="technical_report">Technical report</option>
                  <option value="policy_paper">Policy paper</option>
                  <option value="business_case">Business case</option>
                  <option value="regulatory_submission">Regulatory submission</option>
                  <option value="consultation_document">Consultation document</option>
                  <option value="proposal">Proposal</option>
                  <option value="presentation_material">Presentation material</option>
                  <option value="general_correspondence">General correspondence</option>
                  <option value="other">Other</option>
                </select>
              </label>
              {field("Intended Objective", "intended_objective")}
              {field("Problem Being Addressed", "problem_addressed")}
              {field("Desired Outcome", "desired_outcome")}
              {field("Decisions Supported", "decisions_supported")}
            </div>
          </section>

          <section className="space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-amber-800">
              Target Audience
            </h3>
            <div className="grid grid-cols-2 gap-3">
              {field("Intended Readers", "intended_readers")}
              {field("Technical Knowledge", "technical_knowledge")}
              {field("Organisational Position", "organisational_position")}
              {field("Likely Interests & Concerns", "interests_concerns")}
            </div>
          </section>

          <section className="space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-amber-800">
              Communication Approach
            </h3>
            <div className="grid grid-cols-3 gap-3">
              {field("Formality", "formality")}
              {field("Technical Depth", "technical_depth")}
              {field("Directness", "directness")}
              {field("Diplomacy", "diplomacy")}
              {field("Persuasiveness", "persuasiveness")}
              {field("Desired Detail", "desired_detail")}
            </div>
          </section>

          <section className="space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-amber-800">
              Additional Context
            </h3>
            <div className="grid grid-cols-2 gap-3">
              {field("Background Information", "background_info", true)}
              {field("Known Sensitivities", "sensitivities", true)}
              {field("Constraints", "constraints", true)}
              {field("Important Assumptions", "assumptions", true)}
              {field("Key Messages", "key_messages", true)}
              {field("Terminology Preferences", "terminology_preferences", true)}
              {field("Things to Avoid", "things_to_avoid", true)}
              {field("Free-text Editorial Notes", "free_text", true)}
            </div>
          </section>
            </>
          )}
        </div>

        <div className="px-5 py-3 border-t border-stone-200 flex justify-end gap-2 bg-stone-50 rounded-b-xl">
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1.5 rounded border border-stone-300 text-xs text-stone-700 hover:bg-stone-100"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={handleSave}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded bg-stone-900 text-white text-xs font-medium hover:bg-stone-800"
          >
            <Save className="w-3.5 h-3.5" /> Save Editorial Context
          </button>
        </div>
      </div>
    </div>
  );
}
