import { useCallback, useEffect, useRef, useState } from "react";
import { save } from "@tauri-apps/plugin-dialog";
import {
  FilePlus2,
  Download,
  Settings,
  CheckCircle2,
  Loader2,
  FolderPlus,
  Sparkles,
  Trash2,
} from "lucide-react";
import { api } from "./services/api";
import {
  createDecisionFromTemplate,
  createNorthbridgePmpSuite,
} from "./data/templates";
import type {
  AppSettings,
  BackupInfo,
  ChallengeType,
  DecisionChallenge,
  DecisionRecord,
  EditorWorkspaceContextBundle,
  EditorWorkspaceSummary,
  GovernanceMessage,
  GovernanceRoom,
  GovernanceTemplateType,
} from "./types/governance";
import { DecisionRegister } from "./components/DecisionRegister";
import { DecisionCanvas } from "./components/DecisionCanvas";
import {
  GovernanceChallenger,
  type DecisionSectionKey,
} from "./components/GovernanceChallenger";
import { TemplatePickerModal } from "./components/TemplatePickerModal";
import { SettingsModal } from "./components/SettingsModal";

export function App() {
  const [rooms, setRooms] = useState<GovernanceRoom[]>([]);
  const [activeRoomId, setActiveRoomId] = useState("default-room");
  const [decisions, setDecisions] = useState<DecisionRecord[]>([]);
  const [activeDecision, setActiveDecision] = useState<DecisionRecord | null>(null);
  const [challenges, setChallenges] = useState<DecisionChallenge[]>([]);
  const [messages, setMessages] = useState<GovernanceMessage[]>([]);

  const [editorWorkspaces, setEditorWorkspaces] = useState<EditorWorkspaceSummary[]>([]);
  const [linkedContext, setLinkedContext] = useState<EditorWorkspaceContextBundle | null>(null);
  const [jumpTarget, setJumpTarget] = useState<{
    section: DecisionSectionKey;
    nonce: number;
  } | null>(null);

  const [settings, setSettings] = useState<AppSettings | null>(null);
  const [hasApiKey, setHasApiKey] = useState(false);
  const [backups, setBackups] = useState<BackupInfo[]>([]);

  const [saveState, setSaveState] = useState<"saved" | "saving" | "dirty">("saved");
  const [challengeBusy, setChallengeBusy] = useState(false);
  const [messageBusy, setMessageBusy] = useState(false);
  const [lastError, setLastError] = useState<string | null>(null);
  const [modal, setModal] = useState<null | "template" | "settings">(null);

  const autosaveRef = useRef<number | null>(null);

  const loadDecisionBundle = useCallback(async (dec: DecisionRecord) => {
    setActiveDecision(dec);
    const [ch, msgs] = await Promise.all([
      api.listChallenges(dec.id),
      api.listMessages(dec.id),
    ]);
    setChallenges(ch);
    setMessages(msgs);
    if (dec.linked_editor_workspace_id) {
      try {
        setLinkedContext(
          await api.loadEditorWorkspaceContext(dec.linked_editor_workspace_id)
        );
      } catch {
        setLinkedContext(null);
      }
    } else {
      setLinkedContext(null);
    }
    setSaveState("saved");
  }, []);

  useEffect(() => {
    async function init() {
      const [roomList, decList, edWs, appSet, keyExists] = await Promise.all([
        api.listRooms(),
        api.listDecisions("default-room"),
        api.listEditorWorkspaces().catch(() => [] as EditorWorkspaceSummary[]),
        api.getAppSettings(),
        api.hasGeminiApiKey(),
      ]);
      setRooms(roomList);
      setEditorWorkspaces(edWs);
      setSettings(appSet);
      setHasApiKey(keyExists);

      if (decList.length === 0) {
        const northbridge = edWs.find((w) =>
          w.name.toLowerCase().includes("northbridge")
        );
        const suite = createNorthbridgePmpSuite(
          "default-room",
          northbridge?.id ?? null,
          northbridge?.name ?? null
        );
        const savedList: DecisionRecord[] = [];
        for (const item of suite) {
          savedList.push(await api.saveDecision(item));
        }
        setDecisions(savedList);
        if (savedList[0]) await loadDecisionBundle(savedList[0]);
      } else {
        setDecisions(decList);
        await loadDecisionBundle(decList[0]);
      }
    }
    init().catch((err) => setLastError(String(err)));
  }, [loadDecisionBundle]);

  const handleDecisionChange = (updated: DecisionRecord) => {
    setActiveDecision(updated);
    setSaveState("dirty");
    if (autosaveRef.current) window.clearTimeout(autosaveRef.current);
    autosaveRef.current = window.setTimeout(async () => {
      setSaveState("saving");
      const saved = await api.saveDecision(updated);
      setDecisions((prev) => prev.map((d) => (d.id === saved.id ? saved : d)));
      setSaveState("saved");
    }, 800);
  };

  const handleExportMarkdown = async () => {
    if (!activeDecision) return;
    const dest = await save({
      defaultPath: `${activeDecision.title.replace(/[^a-z0-9-_ ]/gi, "_")}.md`,
      filters: [{ name: "Markdown", extensions: ["md"] }],
    });
    if (!dest) return;
    const md = `# ${activeDecision.title}

- **Template:** ${activeDecision.template_type}
- **Status:** ${activeDecision.status}
- **Owner:** ${activeDecision.owner}
- **Approver:** ${activeDecision.approver}
- **Decision Date:** ${activeDecision.decision_date}
- **Linked Editor Project:** ${activeDecision.linked_editor_workspace_name ?? "None"}

## Summary
${activeDecision.summary}

## Context & Constraints
${activeDecision.context_markdown}

## Dissent & Minority Views
${activeDecision.dissent_markdown}

## Final Human Decision & Rationale
${activeDecision.final_decision_markdown}
`;
    await api.exportGovernanceFile(dest, md);
  };

  return (
    <div className="h-screen w-screen flex flex-col bg-stone-100 text-stone-900 overflow-hidden">
      {/* Top Bar */}
      <header className="h-12 px-3 bg-white border-b border-stone-200 flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <select
            value={activeRoomId}
            onChange={async (e) => {
              const rid = e.target.value;
              setActiveRoomId(rid);
              const decs = await api.listDecisions(rid);
              setDecisions(decs);
              if (decs[0]) await loadDecisionBundle(decs[0]);
              else setActiveDecision(null);
            }}
            className="max-w-48 rounded border border-amber-300 bg-amber-50/70 px-2 py-1 text-xs font-semibold text-amber-950 truncate"
          >
            {rooms.map((r) => (
              <option key={r.id} value={r.id}>
                🏛️ {r.name}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={async () => {
              const name = window.prompt("New Governance Room name:");
              if (!name?.trim()) return;
              const created = await api.createRoom(name.trim(), "");
              setRooms((prev) => [...prev, created]);
              setActiveRoomId(created.id);
              setDecisions([]);
              setActiveDecision(null);
            }}
            title="New Governance Room"
            className="p-1.5 rounded hover:bg-stone-100 text-stone-600"
          >
            <FolderPlus className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => setModal("template")}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-stone-900 text-white text-xs font-medium hover:bg-stone-800"
          >
            <FilePlus2 className="w-3.5 h-3.5" /> New from Template
          </button>

          <button
            type="button"
            onClick={async () => {
              const room = await api.createRoom(
                "Northbridge BESS 2027 — PMP Suite",
                "Full PMP lifecycle governance from Pitch to Close-Out"
              );
              setRooms((prev) => [...prev, room]);
              setActiveRoomId(room.id);
              const northbridge = editorWorkspaces.find((w) =>
                w.name.toLowerCase().includes("northbridge")
              );
              const suite = createNorthbridgePmpSuite(
                room.id,
                northbridge?.id ?? null,
                northbridge?.name ?? null
              );
              const savedList: DecisionRecord[] = [];
              for (const item of suite) {
                savedList.push(await api.saveDecision(item));
              }
              setDecisions(savedList);
              if (savedList[0]) await loadDecisionBundle(savedList[0]);
            }}
            title="Build full 6-stage PMP Governance Suite from Northbridge BESS 2027 test case"
            className="inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-medium text-amber-800 bg-amber-50 hover:bg-amber-100 border border-amber-200"
          >
            <Sparkles className="w-3 h-3" /> PMP Sample Suite
          </button>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-[11px] text-stone-500 inline-flex items-center gap-1 mr-1">
            {saveState === "saving" ? (
              <>
                <Loader2 className="w-3 h-3 animate-spin" /> Saving…
              </>
            ) : saveState === "dirty" ? (
              "Unsaved…"
            ) : (
              <>
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /> Saved locally
              </>
            )}
          </span>

          {activeDecision && (
            <>
              <button
                type="button"
                onClick={handleExportMarkdown}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded text-xs text-stone-700 hover:bg-stone-100"
              >
                <Download className="w-3.5 h-3.5" /> Export .md
              </button>
              <button
                type="button"
                onClick={async () => {
                  if (!window.confirm(`Delete decision "${activeDecision.title}"?`)) return;
                  await api.deleteDecision(activeDecision.id);
                  const remaining = decisions.filter((d) => d.id !== activeDecision.id);
                  setDecisions(remaining);
                  if (remaining[0]) await loadDecisionBundle(remaining[0]);
                  else setActiveDecision(null);
                }}
                className="p-1.5 rounded text-stone-400 hover:text-rose-600"
                title="Delete Decision"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </>
          )}

          <button
            type="button"
            onClick={async () => {
              setBackups(await api.listBackups());
              setHasApiKey(await api.hasGeminiApiKey());
              setModal("settings");
            }}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded text-xs text-stone-700 hover:bg-stone-100"
          >
            <Settings className="w-3.5 h-3.5" /> Settings
          </button>
        </div>
      </header>

      {/* Three-Pane Governance Workspace */}
      <div className="flex-1 flex min-h-0">
        <aside className="w-64 shrink-0 min-h-0">
          <DecisionRegister
            decisions={decisions}
            activeDecisionId={activeDecision?.id ?? null}
            onSelectDecision={loadDecisionBundle}
          />
        </aside>

        <main className="flex-1 flex min-w-0 min-h-0">
          {activeDecision ? (
            <DecisionCanvas
              decision={activeDecision}
              editorWorkspaces={editorWorkspaces}
              linkedContext={linkedContext}
              jumpTarget={jumpTarget}
              onChange={handleDecisionChange}
              onLinkEditorWorkspace={async (wsId) => {
                const ws = editorWorkspaces.find((w) => w.id === wsId);
                const updated: DecisionRecord = {
                  ...activeDecision,
                  linked_editor_workspace_id: wsId,
                  linked_editor_workspace_name: ws ? ws.name : null,
                };
                const saved = await api.saveDecision(updated);
                setActiveDecision(saved);
                setDecisions((prev) => prev.map((d) => (d.id === saved.id ? saved : d)));
                if (wsId) {
                  setLinkedContext(await api.loadEditorWorkspaceContext(wsId));
                } else {
                  setLinkedContext(null);
                }
              }}
            />
          ) : (
            <div className="flex-1 flex items-center justify-center text-xs text-stone-400">
              Select or create a Governance Decision Record.
            </div>
          )}
        </main>

        {activeDecision && (
          <aside className="w-96 shrink-0 min-h-0">
            <GovernanceChallenger
              challenges={challenges}
              messages={messages}
              busy={challengeBusy}
              messageBusy={messageBusy}
              lastError={lastError}
              onRunChallenge={async (type: ChallengeType) => {
                setChallengeBusy(true);
                setLastError(null);
                try {
                  await api.runGovernanceChallenge(activeDecision, type);
                  setChallenges(await api.listChallenges(activeDecision.id));
                } catch (err) {
                  setLastError(String(err));
                } finally {
                  setChallengeBusy(false);
                }
              }}
              onUpdateChallengeStatus={async (id, status) => {
                await api.updateChallengeStatus(id, status);
                setChallenges(await api.listChallenges(activeDecision.id));
              }}
              onAddChallengeToDissent={(c) => {
                const line = `- **[${c.severity.toUpperCase()}] ${c.title}:** ${c.explanation}`;
                const nextDissent = activeDecision.dissent_markdown.trim()
                  ? `${activeDecision.dissent_markdown.trim()}\n${line}`
                  : line;
                handleDecisionChange({ ...activeDecision, dissent_markdown: nextDissent });
              }}
              onJumpToSection={(section) =>
                setJumpTarget({ section, nonce: Date.now() })
              }
              onSendMessage={async (text) => {
                setMessageBusy(true);
                setLastError(null);
                try {
                  await api.sendGovernanceMessage(activeDecision, text);
                  setMessages(await api.listMessages(activeDecision.id));
                } catch (err) {
                  setLastError(String(err));
                } finally {
                  setMessageBusy(false);
                }
              }}
            />
          </aside>
        )}
      </div>

      {modal === "template" && (
        <TemplatePickerModal
          onSelectTemplate={async (templateId: GovernanceTemplateType, title: string) => {
            const draft = createDecisionFromTemplate(activeRoomId, templateId, title);
            const saved = await api.saveDecision(draft);
            setDecisions((prev) => [saved, ...prev]);
            await loadDecisionBundle(saved);
          }}
          onClose={() => setModal(null)}
        />
      )}

      {modal === "settings" && settings && (
        <SettingsModal
          settings={settings}
          hasApiKey={hasApiKey}
          backups={backups}
          onSaveSettings={async (s) => {
            await api.saveAppSettings(s);
            setSettings(s);
            setEditorWorkspaces(await api.listEditorWorkspaces().catch(() => []));
          }}
          onSaveApiKey={async (key) => {
            await api.setGeminiApiKey(key);
            setHasApiKey(await api.hasGeminiApiKey());
          }}
          onDeleteApiKey={async () => {
            await api.deleteGeminiApiKey();
            setHasApiKey(await api.hasGeminiApiKey());
          }}
          onCreateBackup={async () => {
            await api.createBackup();
            setBackups(await api.listBackups());
          }}
          onRestoreBackup={async (path) => {
            await api.restoreBackup(path);
            const decs = await api.listDecisions(activeRoomId);
            setDecisions(decs);
            if (decs[0]) await loadDecisionBundle(decs[0]);
          }}
          onClose={() => setModal(null)}
        />
      )}
    </div>
  );
}

export default App;
