import { useState } from "react";
import { open } from "@tauri-apps/plugin-dialog";
import { X, Upload, Merge, Split, Check, Wand2 } from "lucide-react";
import { api, type ImportedBlock } from "../services/api";

interface DocumentImporterModalProps {
  onImportComplete: (title: string, markdown: string) => Promise<void>;
  onClose: () => void;
}

export function DocumentImporterModal({
  onImportComplete,
  onClose,
}: DocumentImporterModalProps) {
  const [title, setTitle] = useState("");
  const [sourceFormat, setSourceFormat] = useState("");
  const [blocks, setBlocks] = useState<ImportedBlock[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handlePickFile = async () => {
    setError(null);
    const filePath = await open({
      filters: [
        {
          name: "Documents",
          extensions: ["doc", "docx", "md", "markdown", "txt", "html", "htm"],
        },
      ],
    });
    if (!filePath || Array.isArray(filePath)) return;
    try {
      const preview = await api.parseDocumentForImport(filePath);
      setTitle(preview.title);
      setSourceFormat(preview.source_format);
      setBlocks(preview.blocks);
    } catch (err) {
      setError(String(err));
    }
  };

  const updateBlock = (id: string, patch: Partial<ImportedBlock>) => {
    setBlocks((prev) => prev.map((b) => (b.id === id ? { ...b, ...patch } : b)));
  };

  const mergeWithPrevious = (idx: number) => {
    if (idx <= 0) return;
    setBlocks((prev) => {
      const next = [...prev];
      const target = next[idx];
      const prevBlock = next[idx - 1];
      const addition = [
        target.heading_level > 0 ? target.heading_text : "",
        target.body_markdown,
      ]
        .filter(Boolean)
        .join("\n\n");
      next[idx - 1] = {
        ...prevBlock,
        body_markdown: [prevBlock.body_markdown, addition].filter(Boolean).join("\n\n"),
      };
      next.splice(idx, 1);
      return next;
    });
  };

  const splitFirstParagraphIntoSection = (idx: number) => {
    setBlocks((prev) => {
      const target = prev[idx];
      const paras = target.body_markdown.split(/\n\n+/);
      if (paras.length < 2) return prev;
      const firstLine = paras[0].trim();
      const restBody = paras.slice(1).join("\n\n");
      const newBlock: ImportedBlock = {
        id: `${target.id}-split-${Date.now()}`,
        heading_level: Math.max(1, target.heading_level || 2),
        heading_text: firstLine.slice(0, 72),
        body_markdown: restBody,
        suggested_by: "manual",
      };
      const next = [...prev];
      next[idx] = { ...target, body_markdown: "" };
      next.splice(idx + 1, 0, newBlock);
      return next;
    });
  };

  const assembleMarkdown = (): string => {
    return blocks
      .map((b) => {
        const heading =
          b.heading_level > 0
            ? `${"#".repeat(Math.min(6, Math.max(1, b.heading_level)))} ${b.heading_text.trim()}`
            : "";
        return [heading, b.body_markdown.trim()].filter(Boolean).join("\n\n");
      })
      .filter(Boolean)
      .join("\n\n");
  };

  return (
    <div className="fixed inset-0 z-50 bg-stone-900/50 flex items-center justify-center p-4">
      <div className="bg-white rounded-xl shadow-xl border border-stone-200 w-full max-w-4xl max-h-[88vh] flex flex-col">
        <div className="px-5 py-3.5 border-b border-stone-200 flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold text-stone-900">
              Document Importer & Interactive Sectioning
            </h2>
            <p className="text-xs text-stone-500">
              Import .doc, .docx, .md, or .txt files with suggested sectioning, then adjust headings interactively.
            </p>
          </div>
          <button type="button" onClick={onClose} className="p-1 rounded hover:bg-stone-100">
            <X className="w-4 h-4 text-stone-500" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-4 text-xs flex-1">
          <div className="flex items-center gap-3 flex-wrap">
            <button
              type="button"
              onClick={handlePickFile}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md bg-stone-900 text-white font-medium hover:bg-stone-800"
            >
              <Upload className="w-4 h-4" /> Choose File (.doc, .docx, .md, .txt)…
            </button>
            {sourceFormat && (
              <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-900 font-medium uppercase text-[11px]">
                {sourceFormat} • {blocks.length} section block(s)
              </span>
            )}
          </div>

          {error && (
            <div className="p-2.5 rounded bg-rose-50 border border-rose-200 text-rose-800">
              {error}
            </div>
          )}

          {blocks.length > 0 && (
            <>
              <label className="block space-y-1">
                <span className="font-medium text-stone-700">Document Title</span>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full rounded border border-stone-300 px-2.5 py-1.5"
                />
              </label>

              <div className="space-y-2.5">
                {blocks.map((blk, idx) => (
                  <div
                    key={blk.id}
                    className="p-3 rounded-lg border border-stone-200 bg-stone-50 space-y-2"
                  >
                    <div className="flex items-center gap-2 flex-wrap">
                      <select
                        value={blk.heading_level}
                        onChange={(e) =>
                          updateBlock(blk.id, {
                            heading_level: parseInt(e.target.value, 10),
                          })
                        }
                        className="rounded border border-stone-300 bg-white px-2 py-1 font-medium"
                      >
                        <option value={0}>Body Only (No Heading)</option>
                        <option value={1}>H1 — Major Section</option>
                        <option value={2}>H2 — Section</option>
                        <option value={3}>H3 — Subsection</option>
                        <option value={4}>H4 — Sub-subsection</option>
                      </select>

                      {blk.heading_level > 0 && (
                        <input
                          type="text"
                          value={blk.heading_text}
                          onChange={(e) =>
                            updateBlock(blk.id, { heading_text: e.target.value })
                          }
                          className="flex-1 rounded border border-stone-300 bg-white px-2.5 py-1 font-semibold text-stone-900"
                        />
                      )}

                      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-stone-200 text-stone-600 text-[10px]">
                        <Wand2 className="w-3 h-3" /> {blk.suggested_by}
                      </span>

                      {idx > 0 && (
                        <button
                          type="button"
                          title="Merge into previous section"
                          onClick={() => mergeWithPrevious(idx)}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded border border-stone-300 bg-white hover:bg-stone-100 text-[11px]"
                        >
                          <Merge className="w-3 h-3" /> Merge Up
                        </button>
                      )}

                      {blk.body_markdown.includes("\n\n") && (
                        <button
                          type="button"
                          title="Split next paragraph into a new section"
                          onClick={() => splitFirstParagraphIntoSection(idx)}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded border border-stone-300 bg-white hover:bg-stone-100 text-[11px]"
                        >
                          <Split className="w-3 h-3" /> Split Section
                        </button>
                      )}
                    </div>

                    <textarea
                      rows={3}
                      value={blk.body_markdown}
                      onChange={(e) =>
                        updateBlock(blk.id, { body_markdown: e.target.value })
                      }
                      className="w-full rounded border border-stone-300 bg-white p-2 text-xs text-stone-700"
                    />
                  </div>
                ))}
              </div>
            </>
          )}
        </div>

        <div className="px-5 py-3 border-t border-stone-200 flex justify-end gap-2 bg-stone-50 rounded-b-xl">
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1.5 rounded border border-stone-300 text-xs text-stone-700"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={busy || blocks.length === 0}
            onClick={async () => {
              setBusy(true);
              try {
                await onImportComplete(
                  title.trim() || "Imported Document",
                  assembleMarkdown()
                );
                onClose();
              } finally {
                setBusy(false);
              }
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded bg-stone-900 text-white text-xs font-medium hover:bg-stone-800 disabled:opacity-40"
          >
            <Check className="w-3.5 h-3.5" /> Import Document
          </button>
        </div>
      </div>
    </div>
  );
}
