import { useState } from "react";
import { X, KeyRound, Database, CheckCircle2, RotateCcw, Save, Zap, Loader2, Cpu, RefreshCw } from "lucide-react";
import { api } from "../services/api";
import type { AppSettings, BackupInfo } from "../types/editorial";

interface SettingsAndBackupModalProps {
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

export function SettingsAndBackupModal({
  settings,
  hasApiKey,
  backups,
  onSaveSettings,
  onSaveApiKey,
  onDeleteApiKey,
  onCreateBackup,
  onRestoreBackup,
  onClose,
}: SettingsAndBackupModalProps) {
  const [form, setForm] = useState<AppSettings>(settings);
  const [apiKeyInput, setApiKeyInput] = useState("");
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [testing, setTesting] = useState(false);
  const [lmModels, setLmModels] = useState<string[]>([]);
  const [detectingLm, setDetectingLm] = useState(false);

  return (
    <div className="fixed inset-0 z-50 bg-stone-900/50 flex items-center justify-center p-4">
      <div className="bg-white rounded-xl shadow-xl border border-stone-200 w-full max-w-3xl max-h-[88vh] flex flex-col">
        <div className="px-5 py-3.5 border-b border-stone-200 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-stone-900">
            Settings, Gemini Security & SQLite Backup
          </h2>
          <button type="button" onClick={onClose} className="p-1 rounded hover:bg-stone-100">
            <X className="w-4 h-4 text-stone-500" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-6 text-xs">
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

          {/* Secure Credential Storage */}
          <section className="space-y-3 p-4 rounded-lg border border-stone-200 bg-stone-50">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 font-semibold text-stone-900">
                <KeyRound className="w-4 h-4 text-amber-700" />
                Google Gemini API Key (OS Credential Store)
              </div>
              <span
                className={`px-2 py-0.5 rounded-full text-[11px] font-medium ${
                  hasApiKey
                    ? "bg-emerald-100 text-emerald-800"
                    : "bg-amber-100 text-amber-800"
                }`}
              >
                {hasApiKey ? "Stored securely in OS Keyring" : "Not configured"}
              </span>
            </div>
            <p className="text-stone-600">
              Your API key is stored in the operating system's secure credential manager and is never written to SQLite, settings files, or logs.
            </p>
            <div className="flex gap-2">
              <input
                type="password"
                placeholder={hasApiKey ? "Enter new API key to replace…" : "Paste Gemini API key…"}
                value={apiKeyInput}
                onChange={(e) => setApiKeyInput(e.target.value)}
                className="flex-1 rounded border border-stone-300 bg-white px-2.5 py-1.5"
              />
              <button
                type="button"
                disabled={busy || !apiKeyInput.trim()}
                onClick={async () => {
                  setBusy(true);
                  try {
                    await onSaveApiKey(apiKeyInput.trim());
                    setApiKeyInput("");
                    setStatusMsg("Gemini API key saved to OS credential store.");
                  } finally {
                    setBusy(false);
                  }
                }}
                className="px-3 py-1.5 rounded bg-stone-900 text-white font-medium disabled:opacity-40"
              >
                Save Key
              </button>
              {hasApiKey && (
                <>
                  <button
                    type="button"
                    disabled={busy || testing}
                    onClick={async () => {
                      setTesting(true);
                      setStatusMsg(null);
                      setErrorMsg(null);
                      try {
                        await onSaveSettings(form);
                        const msg = await api.testGeminiConnection();
                        setStatusMsg(msg);
                      } catch (err) {
                        setErrorMsg(String(err));
                      } finally {
                        setTesting(false);
                      }
                    }}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded border border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100 font-medium"
                  >
                    {testing ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Zap className="w-3.5 h-3.5" />
                    )}
                    Test Connection
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={async () => {
                      setBusy(true);
                      try {
                        await onDeleteApiKey();
                        setStatusMsg("Gemini API key removed from OS credential store.");
                      } finally {
                        setBusy(false);
                      }
                    }}
                    className="px-3 py-1.5 rounded border border-rose-300 text-rose-700 hover:bg-rose-50"
                  >
                    Remove
                  </button>
                </>
              )}
            </div>
          </section>

          {/* AI & Embedding Providers */}
          <section className="space-y-3 p-4 rounded-lg border border-stone-200 bg-stone-50">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 font-semibold text-stone-900">
                <Cpu className="w-4 h-4 text-amber-700" />
                AI Provider & Local LM Studio
              </div>
              <button
                type="button"
                disabled={detectingLm}
                onClick={async () => {
                  setDetectingLm(true);
                  setErrorMsg(null);
                  setStatusMsg(null);
                  try {
                    const models = await api.listLmStudioModels(form.lm_studio_base_url);
                    setLmModels(models);
                    setStatusMsg(
                      models.length > 0
                        ? `Detected ${models.length} LM Studio model(s).`
                        : "Connected to LM Studio, but no models are currently loaded."
                    );
                  } catch (err) {
                    setErrorMsg(String(err));
                  } finally {
                    setDetectingLm(false);
                  }
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-stone-300 bg-white hover:bg-stone-100 text-[11px] font-medium"
              >
                {detectingLm ? (
                  <Loader2 className="w-3 h-3 animate-spin" />
                ) : (
                  <RefreshCw className="w-3 h-3" />
                )}
                Detect LM Studio Models
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <label className="block space-y-1">
                <span className="font-medium text-stone-700">LLM Provider (Reviews & HyDE)</span>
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
                <span className="font-medium text-stone-700">
                  Embedding Provider (HyDE & Section Links)
                </span>
                <select
                  value={form.embedding_provider}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      embedding_provider: e.target.value as "gemini" | "lm_studio",
                    })
                  }
                  className="w-full rounded border border-stone-300 bg-white px-2.5 py-1.5"
                >
                  <option value="gemini">Google Gemini (gemini-embedding-001)</option>
                  <option value="lm_studio">Local LM Studio Embeddings (Offline)</option>
                </select>
              </label>

              <label className="block space-y-1 col-span-2">
                <span className="font-medium text-stone-700">LM Studio Server Base URL</span>
                <input
                  type="text"
                  value={form.lm_studio_base_url}
                  onChange={(e) => setForm({ ...form, lm_studio_base_url: e.target.value })}
                  placeholder="http://localhost:1234/v1"
                  className="w-full rounded border border-stone-300 bg-white px-2.5 py-1.5"
                />
              </label>

              <label className="block space-y-1">
                <span className="font-medium text-stone-700">LM Studio Chat Model ID</span>
                <input
                  type="text"
                  list="lm-studio-models"
                  value={form.lm_studio_model}
                  onChange={(e) => setForm({ ...form, lm_studio_model: e.target.value })}
                  className="w-full rounded border border-stone-300 bg-white px-2.5 py-1.5"
                />
              </label>

              <label className="block space-y-1">
                <span className="font-medium text-stone-700">LM Studio Embedding Model ID</span>
                <input
                  type="text"
                  list="lm-studio-models"
                  value={form.lm_studio_embedding_model}
                  onChange={(e) =>
                    setForm({ ...form, lm_studio_embedding_model: e.target.value })
                  }
                  className="w-full rounded border border-stone-300 bg-white px-2.5 py-1.5"
                />
              </label>
            </div>

            <datalist id="lm-studio-models">
              {lmModels.map((m) => (
                <option key={m} value={m} />
              ))}
            </datalist>
          </section>

          {/* Gemini & App Settings */}
          <section className="space-y-3">
            <h3 className="font-semibold text-stone-900">Gemini & Editor Configuration</h3>
            <div className="grid grid-cols-2 gap-3">
              <label className="block space-y-1">
                <span className="font-medium text-stone-700">Gemini Model Identifier</span>
                <input
                  type="text"
                  list="gemini-model-presets"
                  value={form.gemini_model}
                  onChange={(e) => setForm({ ...form, gemini_model: e.target.value })}
                  className="w-full rounded border border-stone-300 px-2.5 py-1.5"
                />
                <datalist id="gemini-model-presets">
                  <option value="gemini-4-hydrogen" />
                  <option value="gemini-4-neon" />
                  <option value="gemini-4-carbon" />
                  <option value="gemini-3.5-flash-lite" />
                </datalist>
              </label>
              <label className="block space-y-1">
                <span className="font-medium text-stone-700">Temperature (0.0 – 1.0)</span>
                <input
                  type="number"
                  step="0.05"
                  min="0"
                  max="1"
                  value={form.temperature}
                  onChange={(e) => setForm({ ...form, temperature: parseFloat(e.target.value) || 0.2 })}
                  className="w-full rounded border border-stone-300 px-2.5 py-1.5"
                />
              </label>
              <label className="block space-y-1">
                <span className="font-medium text-stone-700">Max Output Tokens</span>
                <input
                  type="number"
                  value={form.max_output_tokens}
                  onChange={(e) =>
                    setForm({ ...form, max_output_tokens: parseInt(e.target.value, 10) || 4096 })
                  }
                  className="w-full rounded border border-stone-300 px-2.5 py-1.5"
                />
              </label>
              <label className="block space-y-1">
                <span className="font-medium text-stone-700">Autosave Debounce (ms)</span>
                <input
                  type="number"
                  value={form.autosave_interval_ms}
                  onChange={(e) =>
                    setForm({ ...form, autosave_interval_ms: parseInt(e.target.value, 10) || 1200 })
                  }
                  className="w-full rounded border border-stone-300 px-2.5 py-1.5"
                />
              </label>
              <label className="block space-y-1 col-span-2">
                <span className="font-medium text-stone-700">SQLite Backup Directory</span>
                <input
                  type="text"
                  value={form.backup_directory}
                  onChange={(e) => setForm({ ...form, backup_directory: e.target.value })}
                  className="w-full rounded border border-stone-300 px-2.5 py-1.5"
                />
              </label>
            </div>
            <div className="flex items-center flex-wrap gap-4">
              <label className="inline-flex items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={form.auto_backup_on_exit}
                  onChange={(e) => setForm({ ...form, auto_backup_on_exit: e.target.checked })}
                />
                Backup SQLite automatically on exit
              </label>
              <label className="inline-flex items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={form.highlight_on_jump ?? true}
                  onChange={(e) => setForm({ ...form, highlight_on_jump: e.target.checked })}
                />
                Highlight target text briefly when jumping to a section
              </label>
              <label className="inline-flex items-center gap-1.5">
                <span>Retention count:</span>
                <input
                  type="number"
                  min="1"
                  max="100"
                  value={form.backup_retention_count}
                  onChange={(e) =>
                    setForm({ ...form, backup_retention_count: parseInt(e.target.value, 10) || 10 })
                  }
                  className="w-16 rounded border border-stone-300 px-2 py-1"
                />
              </label>
            </div>
            <button
              type="button"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                try {
                  await onSaveSettings(form);
                  setStatusMsg("Application settings saved.");
                } finally {
                  setBusy(false);
                }
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-stone-900 text-white font-medium"
            >
              <Save className="w-3.5 h-3.5" /> Save Settings
            </button>
          </section>

          {/* SQLite Online Backup & Restore */}
          <section className="space-y-3 pt-2 border-t border-stone-200">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 font-semibold text-stone-900">
                <Database className="w-4 h-4 text-stone-700" />
                SQLite Online Backups & Verification
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  try {
                    await onCreateBackup();
                    setStatusMsg("Online SQLite backup created and integrity verified.");
                  } finally {
                    setBusy(false);
                  }
                }}
                className="px-3 py-1.5 rounded bg-amber-700 text-white font-medium hover:bg-amber-800"
              >
                Create Backup Now
              </button>
            </div>

            <div className="border border-stone-200 rounded-lg divide-y divide-stone-200">
              {backups.length === 0 ? (
                <div className="p-4 text-center text-stone-400">No backups found yet.</div>
              ) : (
                backups.map((b) => (
                  <div
                    key={b.file_path}
                    className="p-2.5 flex items-center justify-between gap-3"
                  >
                    <div>
                      <div className="font-medium text-stone-800 flex items-center gap-1.5">
                        {b.file_name}
                        {b.integrity_ok && (
                          <span title="Integrity verified">
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-stone-500">
                        {(b.size_bytes / 1024).toFixed(1)} KB • {new Date(b.created_at).toLocaleString()}
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={busy || !b.integrity_ok}
                      onClick={async () => {
                        setBusy(true);
                        try {
                          await onRestoreBackup(b.file_path);
                          setStatusMsg("Database restored from verified backup.");
                        } finally {
                          setBusy(false);
                        }
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-stone-300 hover:bg-stone-100 disabled:opacity-40"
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
