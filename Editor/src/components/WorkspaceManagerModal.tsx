import { useState } from "react";
import { open, save } from "@tauri-apps/plugin-dialog";
import {
  X,
  FolderPlus,
  Upload,
  Download,
  Trash2,
  FileText,
  Pencil,
  Check,
  ExternalLink,
} from "lucide-react";
import { api } from "../services/api";
import type { DocumentRecord, WorkspaceRecord } from "../types/editorial";

interface WorkspaceManagerModalProps {
  workspaces: WorkspaceRecord[];
  activeWorkspaceId: string;
  documents: DocumentRecord[];
  onRefreshAll: (preferredWorkspaceId?: string, preferredDocId?: string) => Promise<void>;
  onOpenDocument: (doc: DocumentRecord) => Promise<void>;
  onClose: () => void;
}

export function WorkspaceManagerModal({
  workspaces,
  activeWorkspaceId,
  documents,
  onRefreshAll,
  onOpenDocument,
  onClose,
}: WorkspaceManagerModalProps) {
  const [selectedWsId, setSelectedWsId] = useState(activeWorkspaceId);
  const [newWsName, setNewWsName] = useState("");
  const [renaming, setRenaming] = useState(false);
  const [renameDraft, setRenameDraft] = useState("");
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const selectedWs =
    workspaces.find((w) => w.id === selectedWsId) ?? workspaces[0] ?? null;

  const wsDocs = documents.filter(
    (d) => (d.workspace_id ?? "default-workspace") === selectedWs?.id
  );

  const handleCreateWorkspace = async () => {
    if (!newWsName.trim()) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      const ws = await api.createWorkspace(newWsName.trim(), "");
      setNewWsName("");
      setSelectedWsId(ws.id);
      await onRefreshAll(ws.id);
      setStatusMsg(`Created workspace "${ws.name}".`);
    } catch (err) {
      setErrorMsg(String(err));
    } finally {
      setBusy(false);
    }
  };

  const handleExportWorkspace = async () => {
    if (!selectedWs) return;
    const dest = await save({
      defaultPath: `${selectedWs.name.replace(/[^a-z0-9-_ ]/gi, "_")}.workspace.json`,
      filters: [{ name: "Workspace Bundle", extensions: ["json"] }],
    });
    if (!dest) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      await api.exportWorkspaceToFile(selectedWs.id, dest);
      setStatusMsg(`Exported "${selectedWs.name}" (${wsDocs.length} documents).`);
    } catch (err) {
      setErrorMsg(String(err));
    } finally {
      setBusy(false);
    }
  };

  const handleImportWorkspace = async () => {
    const filePath = await open({
      filters: [{ name: "Workspace Bundle", extensions: ["json"] }],
    });
    if (!filePath || Array.isArray(filePath)) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      const imported = await api.importWorkspaceFromFile(filePath);
      setSelectedWsId(imported.id);
      await onRefreshAll(imported.id);
      setStatusMsg(`Imported workspace "${imported.name}".`);
    } catch (err) {
      setErrorMsg(String(err));
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteWorkspace = async () => {
    if (!selectedWs || workspaces.length <= 1) return;
    if (
      !window.confirm(
        `Delete workspace "${selectedWs.name}" and all ${wsDocs.length} document(s) inside it?`
      )
    ) {
      return;
    }
    setBusy(true);
    setErrorMsg(null);
    try {
      await api.deleteWorkspace(selectedWs.id);
      const fallback = workspaces.find((w) => w.id !== selectedWs.id);
      if (fallback) setSelectedWsId(fallback.id);
      await onRefreshAll(fallback?.id);
      setStatusMsg(`Deleted workspace "${selectedWs.name}".`);
    } catch (err) {
      setErrorMsg(String(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-stone-900/50 flex items-center justify-center p-4">
      <div className="bg-white rounded-xl shadow-xl border border-stone-200 w-full max-w-4xl h-[82vh] flex flex-col">
        <div className="px-5 py-3.5 border-b border-stone-200 flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold text-stone-900">
              Project Workspace Manager
            </h2>
            <p className="text-xs text-stone-500">
              Create, rename, export, import, or delete workspaces and organise documents between them.
            </p>
          </div>
          <button type="button" onClick={onClose} className="p-1 rounded hover:bg-stone-100">
            <X className="w-4 h-4 text-stone-500" />
          </button>
        </div>

        {(statusMsg || errorMsg) && (
          <div className="px-5 pt-3 text-xs">
            {statusMsg && (
              <div className="p-2 rounded bg-emerald-50 border border-emerald-200 text-emerald-900">
                {statusMsg}
              </div>
            )}
            {errorMsg && (
              <div className="p-2 rounded bg-rose-50 border border-rose-200 text-rose-900">
                {errorMsg}
              </div>
            )}
          </div>
        )}

        <div className="flex-1 flex min-h-0 mt-2">
          {/* Left: Workspaces List */}
          <div className="w-72 border-r border-stone-200 flex flex-col bg-stone-50">
            <div className="p-3 border-b border-stone-200 space-y-2">
              <div className="flex gap-1.5">
                <input
                  type="text"
                  placeholder="New workspace name…"
                  value={newWsName}
                  onChange={(e) => setNewWsName(e.target.value)}
                  className="flex-1 rounded border border-stone-300 bg-white px-2 py-1 text-xs"
                />
                <button
                  type="button"
                  disabled={busy || !newWsName.trim()}
                  onClick={handleCreateWorkspace}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-stone-900 text-white text-xs disabled:opacity-40"
                >
                  <FolderPlus className="w-3.5 h-3.5" /> Add
                </button>
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={handleImportWorkspace}
                className="w-full inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded border border-stone-300 bg-white hover:bg-stone-100 text-xs font-medium text-stone-700"
              >
                <Upload className="w-3.5 h-3.5" /> Import Workspace (.json)
              </button>
            </div>

            <div className="flex-1 overflow-y-auto divide-y divide-stone-200">
              {workspaces.map((ws) => {
                const count = documents.filter(
                  (d) => (d.workspace_id ?? "default-workspace") === ws.id
                ).length;
                return (
                  <button
                    key={ws.id}
                    type="button"
                    onClick={() => {
                      setSelectedWsId(ws.id);
                      setRenaming(false);
                    }}
                    className={`w-full text-left p-3 text-xs space-y-0.5 transition-colors ${
                      selectedWs?.id === ws.id
                        ? "bg-amber-50 border-l-2 border-amber-600"
                        : "hover:bg-stone-100"
                    }`}
                  >
                    <div className="font-semibold text-stone-900 truncate">📁 {ws.name}</div>
                    <div className="text-[11px] text-stone-500">{count} document(s)</div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right: Selected Workspace & Files */}
          <div className="flex-1 flex flex-col min-w-0 p-4 overflow-y-auto space-y-4 text-xs">
            {selectedWs && (
              <>
                <div className="p-3.5 rounded-lg border border-stone-200 bg-stone-50 flex items-center justify-between gap-3 flex-wrap">
                  <div className="flex items-center gap-2 min-w-0">
                    {renaming ? (
                      <div className="flex items-center gap-1.5">
                        <input
                          type="text"
                          value={renameDraft}
                          onChange={(e) => setRenameDraft(e.target.value)}
                          className="rounded border border-stone-300 bg-white px-2 py-1 text-xs font-semibold"
                        />
                        <button
                          type="button"
                          onClick={async () => {
                            if (!renameDraft.trim()) return;
                            await api.renameWorkspace(selectedWs.id, renameDraft.trim());
                            setRenaming(false);
                            await onRefreshAll(selectedWs.id);
                          }}
                          className="p-1 rounded bg-emerald-700 text-white"
                        >
                          <Check className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ) : (
                      <>
                        <h3 className="text-sm font-semibold text-stone-900 truncate">
                          {selectedWs.name}
                        </h3>
                        <button
                          type="button"
                          onClick={() => {
                            setRenameDraft(selectedWs.name);
                            setRenaming(true);
                          }}
                          className="p-1 rounded text-stone-500 hover:bg-stone-200"
                          title="Rename workspace"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                      </>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={handleExportWorkspace}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-stone-300 bg-white hover:bg-stone-100 font-medium text-stone-700"
                    >
                      <Download className="w-3.5 h-3.5" /> Export (.json)
                    </button>
                    <button
                      type="button"
                      disabled={busy || workspaces.length <= 1}
                      onClick={handleDeleteWorkspace}
                      title={
                        workspaces.length <= 1
                          ? "Cannot delete the only workspace"
                          : "Delete workspace and its documents"
                      }
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-rose-300 text-rose-700 hover:bg-rose-50 disabled:opacity-40"
                    >
                      <Trash2 className="w-3.5 h-3.5" /> Delete
                    </button>
                  </div>
                </div>

                <div className="space-y-2">
                  <h4 className="font-semibold text-stone-800">
                    Documents in Workspace ({wsDocs.length})
                  </h4>
                  {wsDocs.length === 0 ? (
                    <div className="py-8 text-center text-stone-400 border border-dashed border-stone-300 rounded-lg">
                      No documents in this workspace yet.
                    </div>
                  ) : (
                    <div className="border border-stone-200 rounded-lg divide-y divide-stone-200">
                      {wsDocs.map((doc) => (
                        <div
                          key={doc.id}
                          className="p-3 flex items-center justify-between gap-3 hover:bg-stone-50"
                        >
                          <div className="min-w-0 flex-1">
                            <div className="font-medium text-stone-900 flex items-center gap-1.5 truncate">
                              <FileText className="w-3.5 h-3.5 text-stone-400 shrink-0" />
                              <span className="truncate">{doc.title}</span>
                            </div>
                            <div className="text-[11px] text-stone-500">
                              {doc.word_count} words • Updated{" "}
                              {new Date(doc.updated_at).toLocaleString()}
                            </div>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <select
                              value={doc.workspace_id ?? "default-workspace"}
                              onChange={async (e) => {
                                await api.moveDocumentToWorkspace(doc.id, e.target.value);
                                await onRefreshAll(selectedWs.id);
                                setStatusMsg(`Moved "${doc.title}" to another workspace.`);
                              }}
                              title="Move document to workspace"
                              className="rounded border border-stone-300 bg-white px-2 py-1 text-[11px]"
                            >
                              {workspaces.map((w) => (
                                <option key={w.id} value={w.id}>
                                  Move → {w.name}
                                </option>
                              ))}
                            </select>

                            <button
                              type="button"
                              onClick={async () => {
                                await onOpenDocument(doc);
                                onClose();
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-stone-900 text-white text-[11px]"
                            >
                              <ExternalLink className="w-3 h-3" /> Open
                            </button>

                            <button
                              type="button"
                              onClick={async () => {
                                if (!window.confirm(`Delete "${doc.title}"?`)) return;
                                await api.deleteDocument(doc.id);
                                await onRefreshAll(selectedWs.id);
                              }}
                              className="p-1 text-stone-400 hover:text-rose-600"
                              title="Delete document"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
