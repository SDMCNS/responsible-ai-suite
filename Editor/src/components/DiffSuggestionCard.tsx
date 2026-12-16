import { useState } from "react";
import { diffWords } from "diff";
import {
  Check,
  X,
  Pencil,
  AlertTriangle,
  MessageSquare,
  RefreshCw,
} from "lucide-react";
import type { EditorialSuggestion } from "../types/editorial";

interface DiffSuggestionCardProps {
  suggestion: EditorialSuggestion;
  sectionName?: string | null;
  isStale: boolean;
  onJumpToSection?: () => void;
  onAccept: (id: string, editedText?: string) => Promise<void>;
  onReject: (id: string) => Promise<void>;
  onAskExplanation: (suggestion: EditorialSuggestion) => void;
  onRequestAlternative: (suggestion: EditorialSuggestion) => void;
}

export function DiffSuggestionCard({
  suggestion,
  sectionName,
  isStale,
  onJumpToSection,
  onAccept,
  onReject,
  onAskExplanation,
  onRequestAlternative,
}: DiffSuggestionCardProps) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(suggestion.proposed_text);
  const [busy, setBusy] = useState(false);

  const parts = diffWords(suggestion.original_text, suggestion.proposed_text);

  const handleApply = async (text?: string) => {
    setBusy(true);
    try {
      await onAccept(suggestion.id, text);
      setEditing(false);
    } finally {
      setBusy(false);
    }
  };

  const handleReject = async () => {
    setBusy(true);
    try {
      await onReject(suggestion.id);
    } finally {
      setBusy(false);
    }
  };

  const isDecided = suggestion.status !== "pending";

  return (
    <div
      className={`rounded-lg border p-3 text-xs space-y-2.5 ${
        isStale && !isDecided
          ? "border-rose-300 bg-rose-50/40"
          : isDecided
          ? "border-stone-200 bg-stone-50 opacity-75"
          : "border-stone-200 bg-white shadow-2xs"
      }`}
    >
      {/* Header Badges */}
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-1.5">
          <span className="px-1.5 py-0.5 rounded bg-stone-100 text-stone-700 font-medium capitalize">
            {suggestion.change_category}
          </span>
          <span className="text-[11px] text-stone-400">{suggestion.model_id}</span>
        </div>
        <span
          className={`px-1.5 py-0.5 rounded text-[10px] font-semibold uppercase ${
            suggestion.status === "accepted" || suggestion.status === "edited_accepted"
              ? "bg-emerald-100 text-emerald-800"
              : suggestion.status === "rejected"
              ? "bg-stone-200 text-stone-600"
              : suggestion.status === "stale_blocked" || isStale
              ? "bg-rose-100 text-rose-800"
              : "bg-amber-100 text-amber-800"
          }`}
        >
          {isStale && suggestion.status === "pending" ? "stale" : suggestion.status}
        </span>
      </div>

      {onJumpToSection && (
        <button
          type="button"
          onClick={onJumpToSection}
          className="text-[11px] text-amber-800 hover:underline block cursor-pointer text-left"
        >
          Jump to: {sectionName ?? "Matching passage"}
        </button>
      )}

      {suggestion.substantive_warning && (
        <div className="flex items-start gap-1.5 p-2 rounded bg-amber-50 border border-amber-200 text-amber-900">
          <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-amber-700" />
          <span>
            <strong>Substantive change:</strong> Review carefully to ensure your intended meaning is preserved.
          </span>
        </div>
      )}

      {isStale && !isDecided && (
        <div className="flex items-start gap-1.5 p-2 rounded bg-rose-50 border border-rose-200 text-rose-900">
          <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-rose-700" />
          <span>
            The original text has changed since this suggestion was generated. Automatic application is blocked to prevent unsafe overwriting.
          </span>
        </div>
      )}

      {/* Word-level Diff View */}
      <div className="p-2.5 rounded bg-stone-50 border border-stone-200 leading-relaxed font-serif text-[13px]">
        {parts.map((part, idx) => {
          if (part.added) {
            return (
              <ins
                key={idx}
                className="bg-emerald-100 text-emerald-950 no-underline px-0.5 rounded"
              >
                {part.value}
              </ins>
            );
          }
          if (part.removed) {
            return (
              <del
                key={idx}
                className="bg-rose-100 text-rose-900 line-through px-0.5 rounded"
              >
                {part.value}
              </del>
            );
          }
          return <span key={idx}>{part.value}</span>;
        })}
      </div>

      <p className="text-stone-600 leading-snug">{suggestion.rationale}</p>

      {/* Edit Before Applying */}
      {editing && !isDecided && (
        <div className="space-y-2 pt-1">
          <textarea
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            rows={3}
            className="w-full rounded border border-stone-300 p-2 text-xs focus:outline-none focus:ring-2 focus:ring-amber-500"
          />
          <div className="flex justify-end gap-1.5">
            <button
              type="button"
              onClick={() => setEditing(false)}
              className="px-2 py-1 rounded border border-stone-300 text-stone-600 hover:bg-stone-100"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={busy || isStale}
              onClick={() => handleApply(draft)}
              className="px-2.5 py-1 rounded bg-emerald-700 text-white hover:bg-emerald-800 disabled:opacity-40"
            >
              Apply Edited Text
            </button>
          </div>
        </div>
      )}

      {/* Action Buttons */}
      {!isDecided && !editing && (
        <div className="flex items-center justify-between pt-1 border-t border-stone-100">
          <div className="flex items-center gap-1">
            <button
              type="button"
              disabled={busy || isStale}
              onClick={() => handleApply()}
              className="inline-flex items-center gap-1 px-2 py-1 rounded bg-emerald-700 text-white hover:bg-emerald-800 disabled:opacity-40"
            >
              <Check className="w-3 h-3" /> Accept
            </button>
            <button
              type="button"
              disabled={busy || isStale}
              onClick={() => {
                setDraft(suggestion.proposed_text);
                setEditing(true);
              }}
              className="inline-flex items-center gap-1 px-2 py-1 rounded border border-stone-300 text-stone-700 hover:bg-stone-100 disabled:opacity-40"
            >
              <Pencil className="w-3 h-3" /> Edit
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={handleReject}
              className="inline-flex items-center gap-1 px-2 py-1 rounded border border-stone-300 text-stone-700 hover:bg-rose-50 hover:text-rose-700"
            >
              <X className="w-3 h-3" /> Reject
            </button>
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              title="Ask AI for explanation"
              onClick={() => onAskExplanation(suggestion)}
              className="p-1 rounded text-stone-500 hover:bg-stone-100 hover:text-stone-800"
            >
              <MessageSquare className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              title="Request another alternative"
              onClick={() => onRequestAlternative(suggestion)}
              className="p-1 rounded text-stone-500 hover:bg-stone-100 hover:text-stone-800"
            >
              <RefreshCw className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
