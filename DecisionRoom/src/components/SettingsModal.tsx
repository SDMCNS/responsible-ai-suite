import { useState } from "react";
import { open } from "@tauri-apps/plugin-dialog";
import {
  X,
  KeyRound,
  Database,
  Cpu,
  Zap,
  Loader2,
  RefreshCw,
  Save,
  RotateCcw,
  CheckCircle2,
  FolderOpen,
} from "lucide-react";
import { api } from "../services/api";
import type { AppSettings, BackupInfo } from "../types/governance";

interface SettingsModalProps {
  settings: AppSettings;
  hasApiKey: boolean;
  backups: BackupInfo[];
  onSaveSettings: (s: AppSettings) => Promise<void>;
  onSaveApiKey: (key: string) => Promise<void>;
  onDeleteApiKey: () => Promise<void>;
  onCreateBackup: () => Promise<void>;
  onRestoreBackup: (path: string) => Promise<void>;
  onClose: () => void;
}

export function SettingsModal({
  settings,
  hasApiKey,
  backups,
  onSaveSettings,
  onSaveApiKey,
  onDeleteApiKey,
  onCreateBackup,
  onRestoreBackup,
  onClose,
}: SettingsModalProps) {
  const [form, setForm] = useState<AppSettings>(settings);
  const [apiKeyInput, setApiKeyInput] = useState("");
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [testing, setTesting] = useState(false);
  const [lmModels, setLmModels] = useState<string[]>([]);

  return (
    <div className="fixed inset-0 z-50 bg-stone-900/50 flex items-center justify-center p-4">
      <div className="bg-white rounded-xl shadow-xl border border-stone-200 w-full max-w-3xl max-h-[88vh] flex flex-col">
        <div className="px-5 py-3.5 border-b border-stone-200 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-stone-900">
            DecisionRoom Settings, Editor DB Bridge & Backups
          </h2>
          <button type="button" onClick={onClose} className="p-1 rounded hover:bg-stone-100">
            <X className="w-4 h-4 text-stone-500" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-5 text-xs">
          {statusMsg && (
            <div className="p-2.5 rounded bg-emerald-50 border border-emerald-200 text-emerald-900">
              {statusMsg}
            </div>
          )}
          {errorMsg && (
            <div className="p-2.5 rounded bg-rose-50 border border-rose-200 text-rose-900">
              {errorMsg}
            </div>
          )}

          {/* Editor SQLite DB Path */}
          <section className="space-y-2 p-4 rounded-lg border border-amber-200 bg-amber-50/40">
            <div className="font-semibold text-stone-900 flex items-center gap-2">
              <Database className="w-4 h-4 text-amber-700" />
              Responsible.ai Editor SQLite Database (Read-Only Context Bridge)
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                value={form.editor_db_path}
                onChange={(e) => setForm({ ...form, editor_db_path: e.target.value })}
                className="flex-1 rounded border border-stone-300 bg-white px-2.5 py-1.5"
              />
              <button
                type="button"
                onClick={async () => {
                  const f = await open({
                    filters: [{ name: "SQLite DB", extensions: ["sqlite", "db"] }],
                  });
                  if (f && !Array.isArray(f)) {
                    setForm({ ...form, editor_db_path: f });
                  }
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-stone-300 bg-white hover:bg-stone-100"
              >
                <FolderOpen className="w-3.5 h-3.5" /> Browse
              </button>
            </div>
          </section>

          {/* AI Provider & LM Studio */}
          <section className="space-y-3 p-4 rounded-lg border border-stone-200 bg-stone-50">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 font-semibold text-stone-900">
                <Cpu className="w-4 h-4 text-amber-700" />
                AI Challenger Provider (Gemini or Local LM Studio)
              </div>
              <button
                type="button"
                onClick={async () => {
                  try {
                    const models = await api.listLmStudioModels(form.lm_studio_base_url);
                    setLmModels(models);
                    setStatusMsg(`Detected ${models.length} LM Studio model(s).`);
                  } catch (err) {
                    setErrorMsg(String(err));
                  }
                }}
                className="inline-flex items-center gap-1 px-2 py-1 rounded border border-stone-300 bg-white hover:bg-stone-100 text-[11px]"
              >
                <RefreshCw className="w-3 h-3" /> Detect LM Studio
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <label className="block space-y-1">
                <span className="font-medium text-stone-700">Provider</span>
                <select
                  value={form.llm_provider}
                  onChange={(e) =>
                    setForm({ ...form, llm_provider: e.target.value as "gemini" | "lm_studio" })
                  }
                  className="w-full rounded border border-stone-300 bg-white px-2.5 py-1.5"
                >
                  <option value="gemini">Google Gemini API</option>
                  <option value="lm_studio">Local LM Studio (Offline)</option>
                </select>
              </label>

              <label className="block space-y-1">
                <span className="font-medium text-stone-700">Gemini Model ID</span>
                <input
                  type="text"
                  list="dr-gemini-models"
                  value={form.gemini_model}
                  onChange={(e) => setForm({ ...form, gemini_model: e.target.value })}
                  className="w-full rounded border border-stone-300 bg-white px-2.5 py-1.5"
                />
                <datalist id="dr-gemini-models">
                  <option value="gemini-3.5-flash-lite" />
                  <option value="gemini-4-hydrogen" />
                  <option value="gemini-4-neon" />
                  <option value="gemini-4-carbon" />
                </datalist>
              </label>

              <label className="block space-y-1">
                <span className="font-medium text-stone-700">LM Studio Base URL</span>
                <input
                  type="text"
                  value={form.lm_studio_base_url}
                  onChange={(e) => setForm({ ...form, lm_studio_base_url: e.target.value })}
                  className="w-full rounded border border-stone-300 bg-white px-2.5 py-1.5"
                />
              </label>

              <label className="block space-y-1">
                <span className="font-medium text-stone-700">LM Studio Model ID</span>
                <input
                  type="text"
                  list="dr-lm-models"
                  value={form.lm_studio_model}
                  onChange={(e) => setForm({ ...form, lm_studio_model: e.target.value })}
                  className="w-full rounded border border-stone-300 bg-white px-2.5 py-1.5"
                />
                <datalist id="dr-lm-models">
                  {lmModels.map((m) => (
                    <option key={m} value={m} />
                  ))}
                </datalist>
              </label>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  try {
                    await onSaveSettings(form);
                    setStatusMsg("Settings saved.");
                  } finally {
                    setBusy(false);
                  }
                }}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded bg-stone-900 text-white font-medium"
              >
                <Save className="w-3.5 h-3.5" /> Save Settings
              </button>

              <button
                type="button"
                disabled={testing}
                onClick={async () => {
                  setTesting(true);
                  setErrorMsg(null);
                  setStatusMsg(null);
                  try {
                    await onSaveSettings(form);
                    setStatusMsg(await api.testAiConnection());
                  } catch (err) {
                    setErrorMsg(String(err));
                  } finally {
                    setTesting(false);
                  }
                }}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded border border-amber-300 bg-amber-50 text-amber-900 font-medium"
              >
                {testing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Zap className="w-3.5 h-3.5" />}
                Test AI Connection
              </button>
            </div>
          </section>

          {/* OS Keyring API Key */}
          <section className="space-y-2 p-4 rounded-lg border border-stone-200 bg-stone-50">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-stone-900 flex items-center gap-1.5">
                <KeyRound className="w-4 h-4 text-amber-700" /> Gemini API Key (OS Keyring)
              </span>
              <span className="text-[11px] text-emerald-700 font-medium">
                {hasApiKey ? "Configured" : "Not configured"}
              </span>
            </div>
            <div className="flex gap-2">
              <input
                type="password"
                placeholder="Paste Gemini API key…"
                value={apiKeyInput}
                onChange={(e) => setApiKeyInput(e.target.value)}
                className="flex-1 rounded border border-stone-300 bg-white px-2.5 py-1.5"
              />
              <button
                type="button"
                disabled={!apiKeyInput.trim()}
                onClick={async () => {
                  await onSaveApiKey(apiKeyInput.trim());
                  setApiKeyInput("");
                  setStatusMsg("Gemini API key saved to OS credential store.");
                }}
                className="px-3 py-1.5 rounded bg-stone-900 text-white font-medium disabled:opacity-40"
              >
                Save Key
              </button>
              {hasApiKey && (
                <button
                  type="button"
                  onClick={onDeleteApiKey}
                  className="px-3 py-1.5 rounded border border-rose-300 text-rose-700"
                >
                  Remove
                </button>
              )}
            </div>
          </section>

          {/* SQLite Online Backups */}
          <section className="space-y-2 pt-2 border-t border-stone-200">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-stone-900">SQLite Online Backups</span>
              <button
                type="button"
                onClick={onCreateBackup}
                className="px-3 py-1.5 rounded bg-amber-700 text-white font-medium"
              >
                Create Backup Now
              </button>
            </div>
            <div className="border border-stone-200 rounded-lg divide-y divide-stone-200">
              {backups.length === 0 ? (
                <div className="p-3 text-center text-stone-400">No backups yet.</div>
              ) : (
                backups.map((b) => (
                  <div key={b.file_path} className="p-2.5 flex items-center justify-between">
                    <div className="flex items-center gap-1.5">
                      <span>{b.file_name}</span>
                      {b.integrity_ok && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />}
                    </div>
                    <button
                      type="button"
                      onClick={() => onRestoreBackup(b.file_path)}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded border border-stone-300"
                    >
                      <RotateCcw className="w-3 h-3" /> Restore
                    </button>
                  </div>
                ))
              )}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
