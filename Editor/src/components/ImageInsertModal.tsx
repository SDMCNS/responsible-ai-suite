import { useState } from "react";
import { open } from "@tauri-apps/plugin-dialog";
import { X, Image as ImageIcon, Sparkles, Loader2, Trash2 } from "lucide-react";
import { api, type ImageDescriptorRecord, type ImageLoadResult } from "../services/api";

interface ImageInsertModalProps {
  documentId: string;
  activeSectionId: string | null;
  existingDescriptors: ImageDescriptorRecord[];
  onInsertImage: (
    src: string,
    alt: string,
    descriptorId: string | null,
    hiddenDescriptor: string
  ) => void;
  onDescriptorsChanged: () => Promise<void>;
  onClose: () => void;
}

export function ImageInsertModal({
  documentId,
  activeSectionId,
  existingDescriptors,
  onInsertImage,
  onDescriptorsChanged,
  onClose,
}: ImageInsertModalProps) {
  const [loaded, setLoaded] = useState<ImageLoadResult | null>(null);
  const [visibleAlt, setVisibleAlt] = useState("");
  const [generateWithGemini, setGenerateWithGemini] = useState(true);
  const [manualDescriptor, setManualDescriptor] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handlePickFile = async () => {
    setError(null);
    const filePath = await open({
      filters: [
        { name: "Images", extensions: ["png", "jpg", "jpeg", "webp", "gif", "svg"] },
      ],
    });
    if (!filePath || Array.isArray(filePath)) return;
    try {
      const res = await api.readImageAsDataUri(filePath);
      setLoaded(res);
      setVisibleAlt(res.file_name.replace(/\.[^.]+$/, ""));
    } catch (err) {
      setError(String(err));
    }
  };

  const handleInsert = async () => {
    if (!loaded) return;
    setBusy(true);
    setError(null);
    try {
      let descriptorId: string | null = null;
      let hiddenDescriptor = "";

      if (generateWithGemini) {
        const rec = await api.analyzeImageForDescriptor({
          documentId,
          sectionId: activeSectionId,
          imageLabel: visibleAlt.trim() || loaded.file_name,
          mimeType: loaded.mime_type,
          base64Data: loaded.base64_data,
        });
        descriptorId = rec.id;
        hiddenDescriptor = rec.hidden_descriptor;
        await onDescriptorsChanged();
      } else if (manualDescriptor.trim()) {
        const rec = await api.saveManualImageDescriptor({
          documentId,
          sectionId: activeSectionId,
          imageLabel: visibleAlt.trim() || loaded.file_name,
          imageHash: loaded.file_name,
          hiddenDescriptor: manualDescriptor.trim(),
        });
        descriptorId = rec.id;
        hiddenDescriptor = rec.hidden_descriptor;
        await onDescriptorsChanged();
      }

      onInsertImage(
        loaded.data_uri,
        visibleAlt.trim() || loaded.file_name,
        descriptorId,
        hiddenDescriptor
      );
      onClose();
    } catch (err) {
      setError(String(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-stone-900/50 flex items-center justify-center p-4">
      <div className="bg-white rounded-xl shadow-xl border border-stone-200 w-full max-w-2xl max-h-[85vh] flex flex-col">
        <div className="px-5 py-3.5 border-b border-stone-200 flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold text-stone-900">
              Embed Image & Hidden Search Descriptor
            </h2>
            <p className="text-xs text-stone-500">
              Optionally analyse the image with Gemini to store hidden searchable descriptor text.
            </p>
          </div>
          <button type="button" onClick={onClose} className="p-1 rounded hover:bg-stone-100">
            <X className="w-4 h-4 text-stone-500" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-4 text-xs">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={handlePickFile}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md bg-stone-900 text-white font-medium hover:bg-stone-800"
            >
              <ImageIcon className="w-4 h-4" /> Choose Image File…
            </button>
            {loaded && (
              <span className="text-stone-600 truncate">
                Selected: <strong>{loaded.file_name}</strong> ({loaded.mime_type})
              </span>
            )}
          </div>

          {loaded && (
            <div className="space-y-3 p-3.5 rounded-lg border border-stone-200 bg-stone-50">
              <img
                src={loaded.data_uri}
                alt={visibleAlt}
                className="max-h-48 rounded border border-stone-200 mx-auto object-contain bg-white"
              />

              <label className="block space-y-1">
                <span className="font-medium text-stone-700">Visible Caption / Alt Label</span>
                <input
                  type="text"
                  value={visibleAlt}
                  onChange={(e) => setVisibleAlt(e.target.value)}
                  className="w-full rounded border border-stone-300 bg-white px-2.5 py-1.5"
                />
              </label>

              <label className="flex items-start gap-2 pt-1 cursor-pointer">
                <input
                  type="checkbox"
                  checked={generateWithGemini}
                  onChange={(e) => setGenerateWithGemini(e.target.checked)}
                  className="mt-0.5 rounded border-stone-300"
                />
                <span className="text-stone-700">
                  <strong className="inline-flex items-center gap-1 text-amber-900">
                    <Sparkles className="w-3.5 h-3.5 text-amber-600" /> Generate hidden alternative
                    descriptor text with Gemini
                  </strong>
                  <span className="block text-[11px] text-stone-500">
                    Stored in SQLite (not shown in document prose) so BM25 & HyDE search can find this image.
                  </span>
                </span>
              </label>

              {!generateWithGemini && (
                <label className="block space-y-1">
                  <span className="font-medium text-stone-700">
                    Optional Manual Hidden Descriptor (for search)
                  </span>
                  <textarea
                    rows={2}
                    value={manualDescriptor}
                    onChange={(e) => setManualDescriptor(e.target.value)}
                    placeholder="Describe diagram, chart, or visual details for search indexing…"
                    className="w-full rounded border border-stone-300 bg-white px-2.5 py-1.5"
                  />
                </label>
              )}
            </div>
          )}

          {error && (
            <div className="p-2.5 rounded bg-rose-50 border border-rose-200 text-rose-800">
              {error}
            </div>
          )}

          {existingDescriptors.length > 0 && (
            <div className="space-y-2 pt-2 border-t border-stone-200">
              <h3 className="font-semibold text-stone-700">
                Indexed Hidden Image Descriptors ({existingDescriptors.length})
              </h3>
              <div className="space-y-1.5 max-h-40 overflow-y-auto">
                {existingDescriptors.map((d) => (
                  <div
                    key={d.id}
                    className="p-2 rounded border border-stone-200 bg-stone-50 flex items-start justify-between gap-2"
                  >
                    <div className="space-y-0.5">
                      <div className="font-medium text-stone-800">{d.image_label}</div>
                      <div className="text-stone-600">{d.hidden_descriptor}</div>
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        await api.deleteImageDescriptor(d.id);
                        await onDescriptorsChanged();
                      }}
                      className="p-1 text-stone-400 hover:text-rose-600 shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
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
            disabled={!loaded || busy}
            onClick={handleInsert}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded bg-stone-900 text-white text-xs font-medium hover:bg-stone-800 disabled:opacity-40"
          >
            {busy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            {generateWithGemini ? "Analyse & Embed Image" : "Embed Image"}
          </button>
        </div>
      </div>
    </div>
  );
}
