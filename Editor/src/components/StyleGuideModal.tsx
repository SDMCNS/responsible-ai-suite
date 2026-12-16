import { useState } from "react";
import { X, Save, Plus, Trash2 } from "lucide-react";
import type { StyleGuide, VoiceSample } from "../types/editorial";

interface StyleGuideModalProps {
  documentId: string;
  guides: StyleGuide[];
  voiceSamples: VoiceSample[];
  onSaveGuide: (guide: StyleGuide) => Promise<void>;
  onAddVoiceSample: (title: string, sampleText: string) => Promise<void>;
  onToggleVoiceSample: (id: string, enabled: boolean) => Promise<void>;
  onDeleteVoiceSample: (id: string) => Promise<void>;
  onClose: () => void;
}

export function StyleGuideModal({
  documentId,
  guides,
  voiceSamples,
  onSaveGuide,
  onAddVoiceSample,
  onToggleVoiceSample,
  onDeleteVoiceSample,
  onClose,
}: StyleGuideModalProps) {
  const existing = guides[0] ?? {
    id: "",
    document_id: null,
    name: "Default Style Guide",
    preferred_terminology: "",
    acronym_definitions: "",
    capitalisation_rules: "",
    spelling_conventions: "UK English",
    expressions_to_avoid: "",
    organisational_conventions: "",
    formatting_preferences: "",
    authorial_style_preferences: "",
    updated_at: "",
  };

  const [guide, setGuide] = useState<StyleGuide>(existing);
  const [sampleTitle, setSampleTitle] = useState("");
  const [sampleText, setSampleText] = useState("");
  const [tab, setTab] = useState<"style" | "voice">("style");

  const field = (label: string, key: keyof StyleGuide) => (
    <label className="block space-y-1">
      <span className="text-xs font-medium text-stone-700">{label}</span>
      <textarea
        rows={2}
        value={String(guide[key] ?? "")}
        onChange={(e) => setGuide({ ...guide, [key]: e.target.value })}
        className="w-full rounded border border-stone-300 px-2.5 py-1.5 text-xs"
      />
    </label>
  );

  return (
    <div className="fixed inset-0 z-50 bg-stone-900/50 flex items-center justify-center p-4">
      <div className="bg-white rounded-xl shadow-xl border border-stone-200 w-full max-w-3xl max-h-[85vh] flex flex-col">
        <div className="px-5 py-3.5 border-b border-stone-200 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <h2 className="text-sm font-semibold text-stone-900">
              Editorial Style Guide & Authorial Voice
            </h2>
            <div className="flex gap-1 bg-stone-100 p-0.5 rounded-md text-xs">
              <button
                type="button"
                onClick={() => setTab("style")}
                className={`px-2.5 py-1 rounded ${
                  tab === "style" ? "bg-white shadow-2xs font-medium" : "text-stone-600"
                }`}
              >
                Style Guide
              </button>
              <button
                type="button"
                onClick={() => setTab("voice")}
                className={`px-2.5 py-1 rounded ${
                  tab === "voice" ? "bg-white shadow-2xs font-medium" : "text-stone-600"
                }`}
              >
                Authorial Voice ({voiceSamples.length})
              </button>
            </div>
          </div>
          <button type="button" onClick={onClose} className="p-1 rounded hover:bg-stone-100">
            <X className="w-4 h-4 text-stone-500" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-4">
          {tab === "style" ? (
            <>
              <div className="grid grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className="text-xs font-medium text-stone-700">Guide Scope</span>
                  <select
                    value={guide.document_id ? "document" : "global"}
                    onChange={(e) =>
                      setGuide({
                        ...guide,
                        document_id: e.target.value === "document" ? documentId : null,
                      })
                    }
                    className="w-full rounded border border-stone-300 px-2.5 py-1.5 text-xs"
                  >
                    <option value="global">Global (all documents)</option>
                    <option value="document">This document only (overrides global)</option>
                  </select>
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-medium text-stone-700">Guide Name</span>
                  <input
                    type="text"
                    value={guide.name}
                    onChange={(e) => setGuide({ ...guide, name: e.target.value })}
                    className="w-full rounded border border-stone-300 px-2.5 py-1.5 text-xs"
                  />
                </label>
              </div>
              <div className="grid grid-cols-2 gap-3">
                {field("Preferred Terminology", "preferred_terminology")}
                {field("Acronym Definitions", "acronym_definitions")}
                {field("Capitalisation Rules", "capitalisation_rules")}
                {field("Spelling Conventions", "spelling_conventions")}
                {field("Expressions to Avoid", "expressions_to_avoid")}
                {field("Organisational Conventions", "organisational_conventions")}
                {field("Formatting Preferences", "formatting_preferences")}
                {field("Authorial Style Preferences", "authorial_style_preferences")}
              </div>
              <div className="flex justify-end pt-2">
                <button
                  type="button"
                  onClick={async () => {
                    await onSaveGuide(guide);
                    onClose();
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded bg-stone-900 text-white text-xs font-medium hover:bg-stone-800"
                >
                  <Save className="w-3.5 h-3.5" /> Save Style Guide
                </button>
              </div>
            </>
          ) : (
            <div className="space-y-4">
              <p className="text-xs text-stone-600">
                Provide examples of your own writing so AI preserves your natural voice. AI suggestions are never automatically added here.
              </p>

              <div className="p-3 rounded-lg border border-stone-200 bg-stone-50 space-y-2">
                <input
                  type="text"
                  placeholder="Sample title (e.g., Executive Memo Style)"
                  value={sampleTitle}
                  onChange={(e) => setSampleTitle(e.target.value)}
                  className="w-full rounded border border-stone-300 px-2.5 py-1.5 text-xs bg-white"
                />
                <textarea
                  rows={3}
                  placeholder="Paste a representative paragraph of your own writing…"
                  value={sampleText}
                  onChange={(e) => setSampleText(e.target.value)}
                  className="w-full rounded border border-stone-300 px-2.5 py-1.5 text-xs bg-white"
                />
                <button
                  type="button"
                  disabled={!sampleTitle.trim() || !sampleText.trim()}
                  onClick={async () => {
                    await onAddVoiceSample(sampleTitle.trim(), sampleText.trim());
                    setSampleTitle("");
                    setSampleText("");
                  }}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded bg-stone-900 text-white text-xs disabled:opacity-40"
                >
                  <Plus className="w-3.5 h-3.5" /> Add Voice Sample
                </button>
              </div>

              <div className="space-y-2">
                {voiceSamples.map((vs) => (
                  <div
                    key={vs.id}
                    className="p-3 rounded-lg border border-stone-200 flex items-start justify-between gap-3 text-xs"
                  >
                    <div className="space-y-1 flex-1">
                      <div className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={vs.enabled}
                          onChange={(e) => onToggleVoiceSample(vs.id, e.target.checked)}
                        />
                        <span className="font-semibold text-stone-900">{vs.title}</span>
                      </div>
                      <p className="text-stone-600 line-clamp-3">{vs.sample_text}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onDeleteVoiceSample(vs.id)}
                      className="p-1 text-stone-400 hover:text-rose-600"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
