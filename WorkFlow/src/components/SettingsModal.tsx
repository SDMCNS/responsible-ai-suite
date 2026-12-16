import { useEffect, useState } from "react";
import { X, KeyRound, Database, RefreshCw, CheckCircle2 } from "lucide-react";
import { api } from "../services/api";
import type { AppSettings, BackupInfo } from "../types/workflow";

interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
}

export function SettingsModal({ open, onClose, onSaved }: SettingsModalProps) {
  const [settings, setSettings] = useState<AppSettings | null>(null);
  const [hasKey, setHasKey] = useState(false);
  const [apiKeyInput, setApiKeyInput] = useState("");
  const [lmModels, setLmModels] = useState<string[]>([]);
  const [backups, setBackups] = useState<BackupInfo[]>([]);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    api.getAppSettings().then(setSettings).catch(() => {});
    api.hasGeminiApiKey().then(setHasKey).catch(() => {});
    api.listBackups().then(setBackups).catch(() => {});
  }, [open]);

  if (!open || !settings) return null;

  const saveAll = async () => {
    await api.saveAppSettings(settings);
    if (apiKeyInput.trim()) {
      await api.setGeminiApiKey(apiKeyInput.trim());
      setApiKeyInput("");
      setHasKey(true);
    }
    setStatusMsg("Settings saved.");
    onSaved();
  };

  return (
    <div className="fixed inset-0 z-50 bg-stone-900/50 flex items-center justify-center p-4">
      <div className="bg-white rounded-xl shadow-2xl border border-stone-200 w-full max-w-2xl max-h-[88vh] flex flex-col">
        <div className="px-5 py-3.5 border-b border-stone-200 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-stone-900">
            WorkFlow Settings & Suite Bridges
          </h2>
          <button type="button" onClick={onClose} className="p-1 rounded hover:bg-stone-100">
            <X className="w-4 h-4 text-stone-500" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-5 text-xs">
          {/* AI Provider */}
          <div className="space-y-3">
            <h3 className="font-semibold text-stone-800 uppercase tracking-wider text-[11px]">
              AI PM Challenger Provider
            </h3>
            <div className="grid grid-cols-2 gap-3">
              <label className="space-y-1">
                <span className="text-stone-600">Provider</span>
                <select
                  value={settings.ai_provider}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      ai_provider: e.target.value as "gemini" | "lm_studio",
                    })
                  }
                  className="w-full rounded border border-stone-300 px-2.5 py-1.5"
                >
                  <option value="gemini">Google Gemini</option>
                  <option value="lm_studio">Local LM Studio (Offline)</option>
                </select>
              </label>

              {settings.ai_provider === "gemini" ? (
                <label className="space-y-1">
                  <span className="text-stone-600">Gemini Model</span>
                  <select
                    value={settings.default_model}
                    onChange={(e) =>
                      setSettings({ ...settings, default_model: e.target.value })
                    }
                    className="w-full rounded border border-stone-300 px-2.5 py-1.5"
                  >
                    <option value="gemini-4-hydrogen">gemini-4-hydrogen</option>
                    <option value="gemini-3.5-flash-lite">gemini-3.5-flash-lite</option>
                    <option value="gemini-4-neon">gemini-4-neon</option>
                    <option value="gemini-4-carbon">gemini-4-carbon</option>
                  </select>
                </label>
              ) : (
                <label className="space-y-1">
                  <span className="text-stone-600">LM Studio Base URL</span>
                  <input
                    type="text"
                    value={settings.lm_studio_base_url}
                    onChange={(e) =>
                      setSettings({ ...settings, lm_studio_base_url: e.target.value })
                    }
                    className="w-full rounded border border-stone-300 px-2.5 py-1.5"
                  />
                </label>
              )}
            </div>

            {settings.ai_provider === "gemini" ? (
              <div className="p-3 rounded-lg bg-stone-50 border border-stone-200 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-medium text-stone-700 inline-flex items-center gap-1.5">
                    <KeyRound className="w-3.5 h-3.5" /> Gemini API Key
                  </span>
                  <span className={hasKey ? "text-emerald-700 font-medium" : "text-amber-700"}>
                    {hasKey ? "Stored in OS Keyring" : "Not configured"}
                  </span>
                </div>
                <input
                  type="password"
                  value={apiKeyInput}
                  onChange={(e) => setApiKeyInput(e.target.value)}
                  placeholder="Paste new Gemini API key (leave blank to keep existing)…"
                  className="w-full rounded border border-stone-300 bg-white px-2.5 py-1.5"
                />
              </div>
            ) : (
              <div className="p-3 rounded-lg bg-stone-50 border border-stone-200 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <input
                    type="text"
                    value={settings.lm_studio_model}
                    onChange={(e) =>
                      setSettings({ ...settings, lm_studio_model: e.target.value })
                    }
                    placeholder="LM Studio model identifier…"
                    className="flex-1 rounded border border-stone-300 bg-white px-2.5 py-1.5"
                  />
                  <button
                    type="button"
                    onClick={async () => {
                      const models = await api.listLmStudioModels(settings.lm_studio_base_url);
                      setLmModels(models);
                      if (models.length && !settings.lm_studio_model) {
                        setSettings({ ...settings, lm_studio_model: models[0] });
                      }
                    }}
                    className="px-2.5 py-1.5 rounded border border-stone-300 bg-white hover:bg-stone-100 inline-flex items-center gap-1"
                  >
                    <RefreshCw className="w-3 h-3" /> Detect
                  </button>
                </div>
                {lmModels.length > 0 && (
                  <div className="flex flex-wrap gap-1">
                    {lmModels.map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setSettings({ ...settings, lm_studio_model: m })}
                        className="px-2 py-0.5 rounded bg-white border border-stone-300 text-[11px] hover:bg-amber-50"
                      >
                        {m}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            <label className="inline-flex items-center gap-2 text-stone-700">
              <input
                type="checkbox"
                checked={settings.offline_mode}
                onChange={(e) =>
                  setSettings({ ...settings, offline_mode: e.target.checked })
                }
              />
              Strict Offline Mode (blocks external Gemini calls)
            </label>
          </div>

          {/* Suite Bridges */}
          <div className="space-y-2.5 pt-3 border-t border-stone-200">
            <h3 className="font-semibold text-stone-800 uppercase tracking-wider text-[11px]">
              Responsible.ai Suite SQLite Bridges (Read-Only)
            </h3>
            <label className="block space-y-1">
              <span className="text-stone-600">Editor SQLite Path (`editorial.sqlite`)</span>
              <input
                type="text"
                value={settings.editor_db_path}
                onChange={(e) =>
                  setSettings({ ...settings, editor_db_path: e.target.value })
                }
                className="w-full rounded border border-stone-300 px-2.5 py-1.5 font-mono text-[11px]"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-stone-600">
                DecisionRoom SQLite Path (`decision_room.sqlite`)
              </span>
              <input
                type="text"
                value={settings.decision_room_db_path}
                onChange={(e) =>
                  setSettings({ ...settings, decision_room_db_path: e.target.value })
                }
                className="w-full rounded border border-stone-300 px-2.5 py-1.5 font-mono text-[11px]"
              />
            </label>
          </div>

          {/* Backups */}
          <div className="space-y-2.5 pt-3 border-t border-stone-200">
            <div className="flex items-center justify-between">
              <h3 className="font-semibold text-stone-800 uppercase tracking-wider text-[11px] inline-flex items-center gap-1.5">
                <Database className="w-3.5 h-3.5" /> SQLite Online Backups
              </h3>
              <button
                type="button"
                onClick={async () => {
                  await api.createBackup();
                  setBackups(await api.listBackups());
                  setStatusMsg("Integrity-verified backup created.");
                }}
                className="px-2.5 py-1 rounded border border-stone-300 hover:bg-stone-100 text-[11px]"
              >
                Create Backup Now
              </button>
            </div>
            <div className="space-y-1 max-h-32 overflow-y-auto">
              {backups.map((b) => (
                <div
                  key={b.file_path}
                  className="flex items-center justify-between px-2.5 py-1.5 rounded bg-stone-50 border border-stone-200 text-[11px]"
                >
                  <span className="truncate font-mono">{b.file_name}</span>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className={b.integrity_ok ? "text-emerald-700" : "text-rose-700"}>
                      {b.integrity_ok ? "OK" : "Corrupt"}
                    </span>
                    <button
                      type="button"
                      onClick={async () => {
                        await api.restoreBackup(b.file_path);
                        setStatusMsg("Backup restored. Reloading…");
                        onSaved();
                      }}
                      className="text-amber-800 hover:underline"
                    >
                      Restore
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {statusMsg && (
            <div className="p-2 rounded bg-emerald-50 border border-emerald-200 text-emerald-800 flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5" /> {statusMsg}
            </div>
          )}
        </div>

        <div className="px-5 py-3 border-t border-stone-200 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1.5 rounded border border-stone-300 text-xs hover:bg-stone-100"
          >
            Close
          </button>
          <button
            type="button"
            onClick={saveAll}
            className="px-4 py-1.5 rounded bg-stone-900 text-white text-xs font-medium hover:bg-stone-800"
          >
            Save Settings
          </button>
        </div>
      </div>
    </div>
  );
}
