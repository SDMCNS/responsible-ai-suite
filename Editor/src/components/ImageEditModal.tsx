import { useState } from "react";
import { X, Save, Trash2, Sparkles, Loader2 } from "lucide-react";
import { api } from "../services/api";

export interface ClickedImageInfo {
  pos: number;
  src: string;
  alt: string;
  descriptorId: string | null;
  hiddenDescriptor: string;
}

interface ImageEditModalProps {
  documentId: string;
  activeSectionId: string | null;
  image: ClickedImageInfo;
  onSaveEdits: (
    pos: number,
    newAlt: string,
    newHiddenDescriptor: string,
    descriptorId: string | null
  ) => Promise<void>;
  onDeleteImage: (pos: number, descriptorId: string | null) => Promise<void>;
  onClose: () => void;
}

export function ImageEditModal({
  documentId,
  activeSectionId,
  image,
  onSaveEdits,
  onDeleteImage,
  onClose,
}: ImageEditModalProps) {
  const [alt, setAlt] = useState(image.alt);
  const [hiddenText, setHiddenText] = useState(image.hiddenDescriptor);
  const [descriptorId, setDescriptorId] = useState<string | null>(image.descriptorId);
  const [busy, setBusy] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleReanalyze = async () => {
    if (!image.src.startsWith("data:")) {
      setError("Gemini Vision analysis requires an embedded data-URI image.");
      return;
    }
    const commaIdx = image.src.indexOf(",");
    const header = image.src.slice(5, commaIdx); // e.g. image/png;base64
    const mimeType = header.split(";")[0] || "image/png";
    const base64Data = image.src.slice(commaIdx + 1);

    setAnalyzing(true);
    setError(null);
    try {
      const rec = await api.analyzeImageForDescriptor({
        documentId,
        sectionId: activeSectionId,
        imageLabel: alt.trim() || "image",
        mimeType,
        base64Data,
      });
      setHiddenText(rec.hidden_descriptor);
      setDescriptorId(rec.id);
    } catch (err) {
      setError(String(err));
    } finally {
      setAnalyzing(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-stone-900/50 flex items-center justify-center p-4">
      <div className="bg-white rounded-xl shadow-xl border border-stone-200 w-full max-w-xl max-h-[88vh] flex flex-col">
        <div className="px-5 py-3.5 border-b border-stone-200 flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold text-stone-900">
              Image Properties & Hidden Search Text
            </h2>
            <p className="text-xs text-stone-500">
              View or edit the hidden descriptor used by BM25 & HyDE search, or delete the image.
            </p>
          </div>
          <button type="button" onClick={onClose} className="p-1 rounded hover:bg-stone-100">
            <X className="w-4 h-4 text-stone-500" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-4 text-xs">
          <div className="p-3 rounded-lg border border-stone-200 bg-stone-50 flex justify-center">
            <img
              src={image.src}
              alt={alt}
              className="max-h-52 rounded border border-stone-200 object-contain bg-white"
            />
          </div>

          <label className="block space-y-1">
            <span className="font-medium text-stone-700">Visible Alt / Caption</span>
            <input
              type="text"
              value={alt}
              onChange={(e) => setAlt(e.target.value)}
              className="w-full rounded border border-stone-300 px-2.5 py-1.5 focus:outline-none focus:ring-2 focus:ring-amber-500"
            />
          </label>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="font-medium text-stone-700">
                Hidden Alternative Descriptor Text (Indexed for Search)
              </span>
              <button
                type="button"
                disabled={analyzing || busy}
                onClick={handleReanalyze}
                className="inline-flex items-center gap-1 px-2 py-1 rounded bg-amber-50 text-amber-900 border border-amber-200 hover:bg-amber-100 text-[11px] font-medium disabled:opacity-40"
              >
                {analyzing ? (
                  <Loader2 className="w-3 h-3 animate-spin" />
                ) : (
                  <Sparkles className="w-3 h-3 text-amber-600" />
                )}
                Analyse with Gemini
              </button>
            </div>
            <textarea
              rows={4}
              value={hiddenText}
              onChange={(e) => setHiddenText(e.target.value)}
              placeholder="No hidden descriptor text yet. Type a description or click 'Analyse with Gemini'."
              className="w-full rounded border border-stone-300 px-2.5 py-2 focus:outline-none focus:ring-2 focus:ring-amber-500"
            />
          </div>

          {error && (
            <div className="p-2.5 rounded bg-rose-50 border border-rose-200 text-rose-800">
              {error}
            </div>
          )}
        </div>

        <div className="px-5 py-3 border-t border-stone-200 flex items-center justify-between bg-stone-50 rounded-b-xl">
          <button
            type="button"
            disabled={busy || analyzing}
            onClick={async () => {
              setBusy(true);
              try {
                await onDeleteImage(image.pos, descriptorId);
                onClose();
              } finally {
                setBusy(false);
              }
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-rose-300 text-rose-700 hover:bg-rose-50 text-xs font-medium disabled:opacity-40"
          >
            <Trash2 className="w-3.5 h-3.5" /> Delete Image
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 rounded border border-stone-300 text-xs text-stone-700 hover:bg-stone-100"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={busy || analyzing}
              onClick={async () => {
                setBusy(true);
                try {
                  await onSaveEdits(image.pos, alt.trim(), hiddenText.trim(), descriptorId);
                  onClose();
                } finally {
                  setBusy(false);
                }
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded bg-stone-900 text-white text-xs font-medium hover:bg-stone-800 disabled:opacity-40"
            >
              <Save className="w-3.5 h-3.5" /> Save Changes
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
