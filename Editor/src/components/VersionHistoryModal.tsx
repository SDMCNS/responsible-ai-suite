import { useState } from "react";
import { diffLines } from "diff";
import { X, RotateCcw, Plus } from "lucide-react";
import type { VersionSnapshot } from "../types/editorial";

interface VersionHistoryModalProps {
  snapshots: VersionSnapshot[];
  currentMarkdown: string;
  onCreateSnapshot: (label: string) => Promise<void>;
  onRestoreSnapshot: (snapshot: VersionSnapshot) => Promise<void>;
  onClose: () => void;
}

export function VersionHistoryModal({
  snapshots,
  currentMarkdown,
  onCreateSnapshot,
  onRestoreSnapshot,
  onClose,
}: VersionHistoryModalProps) {
  const [selected, setSelected] = useState<VersionSnapshot | null>(snapshots[0] ?? null);
  const [label, setLabel] = useState("");
  const [busy, setBusy] = useState(false);

  const diff = selected ? diffLines(selected.content_markdown, currentMarkdown) : [];

  return (
    <div className="fixed inset-0 z-50 bg-stone-900/50 flex items-center justify-center p-4">
      <div className="bg-white rounded-xl shadow-xl border border-stone-200 w-full max-w-5xl h-[82vh] flex flex-col">
        <div className="px-5 py-3.5 border-b border-stone-200 flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold text-stone-900">Document Version History</h2>
            <p className="text-xs text-stone-500">
              Inspect snapshots, compare against current text, or restore previous versions.
            </p>
          </div>
          <button type="button" onClick={onClose} className="p-1 rounded hover:bg-stone-100">
            <X className="w-4 h-4 text-stone-500" />
          </button>
        </div>

        <div className="flex-1 flex min-h-0">
          {/* Left Snapshot List */}
          <div className="w-72 border-r border-stone-200 flex flex-col bg-stone-50">
            <div className="p-3 border-b border-stone-200 flex gap-1.5">
              <input
                type="text"
                placeholder="Snapshot label…"
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                className="flex-1 rounded border border-stone-300 px-2 py-1 text-xs bg-white"
              />
              <button
                type="button"
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  try {
                    await onCreateSnapshot(label.trim() || "Manual snapshot");
                    setLabel("");
                  } finally {
                    setBusy(false);
                  }
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-stone-900 text-white text-xs"
              >
                <Plus className="w-3.5 h-3.5" /> Save
              </button>
            </div>

            <div className="flex-1 overflow-y-auto divide-y divide-stone-200">
              {snapshots.map((snap) => (
                <button
                  key={snap.id}
                  type="button"
                  onClick={() => setSelected(snap)}
                  className={`w-full text-left p-3 text-xs space-y-1 transition-colors ${
                    selected?.id === snap.id ? "bg-amber-50 border-l-2 border-amber-600" : "hover:bg-stone-100"
                  }`}
                >
                  <div className="font-medium text-stone-900 truncate">{snap.label}</div>
                  <div className="flex items-center justify-between text-[11px] text-stone-500">
                    <span>{snap.trigger_type.replace(/_/g, " ")}</span>
                    <span>{new Date(snap.created_at).toLocaleTimeString()}</span>
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Right Diff View */}
          <div className="flex-1 flex flex-col min-w-0">
            {selected ? (
              <>
                <div className="px-4 py-2.5 border-b border-stone-200 flex items-center justify-between bg-stone-50/70">
                  <span className="text-xs text-stone-600">
                    Comparing <strong>{selected.label}</strong> vs. Current Document
                  </span>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={async () => {
                      setBusy(true);
                      try {
                        await onRestoreSnapshot(selected);
                        onClose();
                      } finally {
                        setBusy(false);
                      }
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded bg-amber-700 text-white text-xs font-medium hover:bg-amber-800"
                  >
                    <RotateCcw className="w-3.5 h-3.5" /> Restore This Version
                  </button>
                </div>
                <div className="flex-1 overflow-y-auto p-4 font-mono text-xs whitespace-pre-wrap leading-relaxed">
                  {diff.map((part, idx) => (
                    <div
                      key={idx}
                      className={
                        part.added
                          ? "bg-emerald-50 text-emerald-900 border-l-2 border-emerald-500 pl-2"
                          : part.removed
                          ? "bg-rose-50 text-rose-900 border-l-2 border-rose-500 pl-2"
                          : "text-stone-700 pl-2"
                      }
                    >
                      {part.value}
                    </div>
                  ))}
                </div>
              </>
            ) : (
              <div className="flex-1 flex items-center justify-center text-xs text-stone-400">
                Select a snapshot to inspect or restore.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
