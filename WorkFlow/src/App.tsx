import { useCallback, useEffect, useRef, useState } from "react";
import { save } from "@tauri-apps/plugin-dialog";
import {
  FilePlus2,
  Download,
  Settings,
  CheckCircle2,
  Loader2,
  Sparkles,
  Trash2,
} from "lucide-react";
import { v4 as uuidv4 } from "uuid";
import { api } from "./services/api";
import {
  createDefaultPmpDeliverables,
  createNorthbridgePmpProjectBundle,
} from "./data/pmpTemplates";
import type {
  DecisionRoomContextBundle,
  DecisionRoomSummary,
  EditorWorkspaceContextBundle,
  EditorWorkspaceSummary,
  PmChallenge,
  PmChallengeType,
  PmMessage,
  PmTargetArea,
  PmpDeliverable,
  PmpPhase,
  PmpProject,
  RiskItem,
  ScheduleTask,
} from "./types/workflow";
import { PhaseNavigator } from "./components/PhaseNavigator";
import { PmpWorkbench } from "./components/PmpWorkbench";
import { PmChallenger } from "./components/PmChallenger";
import { SettingsModal } from "./components/SettingsModal";

export function App() {
  const [projects, setProjects] = useState<PmpProject[]>([]);
  const [activeProject, setActiveProject] = useState<PmpProject | null>(null);
  const [deliverables, setDeliverables] = useState<PmpDeliverable[]>([]);
  const [activeDeliverableId, setActiveDeliverableId] = useState<string | null>(null);
  const [tasks, setTasks] = useState<ScheduleTask[]>([]);
  const [risks, setRisks] = useState<RiskItem[]>([]);
  const [challenges, setChallenges] = useState<PmChallenge[]>([]);
  const [messages, setMessages] = useState<PmMessage[]>([]);

  const [editorWorkspaces, setEditorWorkspaces] = useState<EditorWorkspaceSummary[]>([]);
  const [decisionRooms, setDecisionRooms] = useState<DecisionRoomSummary[]>([]);
  const [editorContext, setEditorContext] =
    useState<EditorWorkspaceContextBundle | null>(null);
  const [decisionContext, setDecisionContext] =
    useState<DecisionRoomContextBundle | null>(null);

  const [jumpTarget, setJumpTarget] = useState<{
    area: PmTargetArea;
    nonce: number;
  } | null>(null);

  const [saveState, setSaveState] = useState<"saved" | "saving">("saved");
  const [challengeBusy, setChallengeBusy] = useState(false);
  const [messageBusy, setMessageBusy] = useState(false);
  const [lastError, setLastError] = useState<string | null>(null);
  const [showSettings, setShowSettings] = useState(false);

  const saveProjTimerRef = useRef<number | null>(null);
  const saveDelivTimerRef = useRef<number | null>(null);

  const loadBridges = useCallback(async () => {
    try {
      const [ws, dr] = await Promise.all([
        api.listEditorWorkspaces(),
        api.listDecisionRooms(),
      ]);
      setEditorWorkspaces(ws);
      setDecisionRooms(dr);
    } catch {
      // Optional sibling SQLite bridges
    }
  }, []);

  const loadProjectBundle = useCallback(async (proj: PmpProject) => {
    setActiveProject(proj);
    setLastError(null);
    const [delivs, tks, rsks, chs, msgs] = await Promise.all([
      api.listDeliverables(proj.id),
      api.listScheduleTasks(proj.id),
      api.listRiskItems(proj.id),
      api.listChallenges(proj.id),
      api.listMessages(proj.id),
    ]);
    setDeliverables(delivs);
    setActiveDeliverableId(delivs[0]?.id ?? null);
    setTasks(tks);
    setRisks(rsks);
    setChallenges(chs);
    setMessages(msgs);

    if (proj.linked_editor_workspace_id) {
      try {
        setEditorContext(
          await api.loadEditorWorkspaceContext(proj.linked_editor_workspace_id)
        );
      } catch {
        setEditorContext(null);
      }
    } else {
      setEditorContext(null);
    }

    if (proj.linked_decision_room_id) {
      try {
        setDecisionContext(
          await api.loadDecisionRoomContext(proj.linked_decision_room_id)
        );
      } catch {
        setDecisionContext(null);
      }
    } else {
      setDecisionContext(null);
    }
  }, []);

  const refreshProjects = useCallback(async () => {
    const list = await api.listProjects();
    setProjects(list);
    if (list.length > 0 && !activeProject) {
      await loadProjectBundle(list[0]);
    }
  }, [activeProject, loadProjectBundle]);

  useEffect(() => {
    loadBridges();
    refreshProjects();
  }, [loadBridges, refreshProjects]);

  const handleProjectChange = (updated: PmpProject) => {
    setActiveProject(updated);
    setProjects((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
    setSaveState("saving");
    if (saveProjTimerRef.current) window.clearTimeout(saveProjTimerRef.current);
    saveProjTimerRef.current = window.setTimeout(async () => {
      try {
        const saved = await api.saveProject(updated);
        setProjects((prev) => prev.map((p) => (p.id === saved.id ? saved : p)));
      } finally {
        setSaveState("saved");
      }
    }, 450);
  };

  const handleDeliverableChange = (updated: PmpDeliverable) => {
    setDeliverables((prev) => prev.map((d) => (d.id === updated.id ? updated : d)));
    setSaveState("saving");
    if (saveDelivTimerRef.current) window.clearTimeout(saveDelivTimerRef.current);
    saveDelivTimerRef.current = window.setTimeout(async () => {
      try {
        const saved = await api.saveDeliverable(updated);
        setDeliverables((prev) => prev.map((d) => (d.id === saved.id ? saved : d)));
      } finally {
        setSaveState("saved");
      }
    }, 450);
  };

  const handleNewProject = async () => {
    const now = new Date().toISOString();
    const id = uuidv4();
    const newProj: PmpProject = {
      id,
      name: `New PMP Project (${projects.length + 1})`,
      description: "",
      project_manager: "Project Manager",
      sponsor: "Project Sponsor",
      linked_editor_workspace_id: null,
      linked_editor_workspace_name: null,
      linked_decision_room_id: null,
      linked_decision_room_name: null,
      baseline_budget: 1000000,
      contingency_reserve_pct: 10,
      start_date: now.slice(0, 10),
      target_end_date: "",
      created_at: now,
      updated_at: now,
    };
    const savedProj = await api.saveProject(newProj);
    const defs = createDefaultPmpDeliverables(savedProj.id);
    for (const d of defs) {
      await api.saveDeliverable(d);
    }
    setProjects((prev) => [savedProj, ...prev]);
    await loadProjectBundle(savedProj);
  };

  const handleLoadSampleProject = async () => {
    const bundle = createNorthbridgePmpProjectBundle();
    const [freshWorkspaces, freshRooms] = await Promise.all([
      api.listEditorWorkspaces().catch(() => editorWorkspaces),
      api.listDecisionRooms().catch(() => decisionRooms),
    ]);
    setEditorWorkspaces(freshWorkspaces);
    setDecisionRooms(freshRooms);

    const northbridgeWs =
      freshWorkspaces.find((w) => w.name.toLowerCase().includes("northbridge")) ??
      freshWorkspaces.find((w) => w.document_count > 0) ??
      freshWorkspaces[0];
    if (northbridgeWs) {
      bundle.project.linked_editor_workspace_id = northbridgeWs.id;
      bundle.project.linked_editor_workspace_name = northbridgeWs.name;
    }

    const targetRoom =
      freshRooms.find((r) => r.name.toLowerCase().includes("northbridge")) ??
      freshRooms.find((r) => r.decision_count > 0) ??
      freshRooms[0];
    if (targetRoom) {
      bundle.project.linked_decision_room_id = targetRoom.id;
      bundle.project.linked_decision_room_name = targetRoom.name;
    }

    const savedProj = await api.saveProject(bundle.project);
    for (const d of bundle.deliverables) {
      await api.saveDeliverable(d);
    }
    for (const t of bundle.tasks) {
      await api.saveScheduleTask(t);
    }
    for (const r of bundle.risks) {
      await api.saveRiskItem(r);
    }
    setProjects((prev) => [savedProj, ...prev]);
    await loadProjectBundle(savedProj);
  };

  const handleExportMarkdown = async () => {
    if (!activeProject) return;
    const path = await save({
      defaultPath: `${activeProject.name.replace(/[^a-z0-9-_]+/gi, "_")}.md`,
      filters: [{ name: "Markdown", extensions: ["md"] }],
    });
    if (!path) return;

    const md = [
      `# ${activeProject.name}`,
      `- **Project Manager:** ${activeProject.project_manager}`,
      `- **Sponsor:** ${activeProject.sponsor}`,
      `- **Baseline Budget:** ${activeProject.baseline_budget.toLocaleString()} (${activeProject.contingency_reserve_pct}% Contingency)`,
      `- **Timeline:** ${activeProject.start_date} -> ${activeProject.target_end_date}`,
      activeProject.linked_editor_workspace_name
        ? `- **Linked Editor Project:** ${activeProject.linked_editor_workspace_name}`
        : "",
      activeProject.linked_decision_room_name
        ? `- **Linked DecisionRoom:** ${activeProject.linked_decision_room_name}`
        : "",
      "",
      `## PMP Deliverables`,
      ...deliverables.map(
        (d) =>
          `### [${d.phase.toUpperCase()}] ${d.title} (${d.status})\nOwner: ${d.owner} | Due: ${d.due_date}\nConstraints: ${d.constraints_notes}\n\n${d.content_markdown}\n`
      ),
      `## WBS & Schedule Tasks`,
      ...tasks.map(
        (t) =>
          `- **${t.wbs_code} ${t.title}** (${t.phase} | ${t.duration_days}d | ${t.start_date} -> ${t.end_date} | Cost: ${t.estimated_cost.toLocaleString()} | ${t.progress_pct}% | ${t.status})`
      ),
      "",
      `## Risks & Assumptions`,
      ...risks.map(
        (r) =>
          `- **[${r.category}] ${r.title}** (P:${r.probability} / I:${r.impact} | Exposure: ${r.cost_exposure.toLocaleString()} | ${r.status}) — Mitigation: ${r.mitigation_plan}`
      ),
    ]
      .filter(Boolean)
      .join("\n");

    const { writeTextFile } = await import("@tauri-apps/plugin-fs");
    await writeTextFile(path, md);
  };

  const activeDeliverable =
    deliverables.find((d) => d.id === activeDeliverableId) ?? null;

  return (
    <div className="h-screen w-screen flex flex-col bg-stone-50 text-stone-900 overflow-hidden">
      {/* Top Bar */}
      <header className="h-12 shrink-0 px-4 border-b border-stone-200 bg-white flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-7 h-7 rounded-md bg-stone-900 text-amber-400 flex items-center justify-center font-bold text-xs">
            WF
          </div>
          <span className="font-semibold text-sm tracking-tight text-stone-900">
            Responsible.ai — WorkFlow
          </span>
          <span className="text-[11px] text-stone-400 hidden md:inline">
            PMP Project Workbench · AI Challenges, Human Control
          </span>

          <select
            value={activeProject?.id ?? ""}
            onChange={(e) => {
              const p = projects.find((x) => x.id === e.target.value);
              if (p) loadProjectBundle(p);
            }}
            className="ml-2 rounded-md border border-stone-300 bg-stone-50 px-2.5 py-1 text-xs font-medium text-stone-800 max-w-[230px]"
          >
            {projects.length === 0 && <option value="">No PMP Projects</option>}
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={handleNewProject}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-stone-900 text-white text-xs font-medium hover:bg-stone-800"
          >
            <FilePlus2 className="w-3.5 h-3.5" /> New PMP Project
          </button>

          <button
            type="button"
            onClick={handleLoadSampleProject}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-amber-300 bg-amber-50 text-amber-900 text-xs font-medium hover:bg-amber-100"
          >
            <Sparkles className="w-3.5 h-3.5" /> PMP Sample Suite
          </button>
        </div>

        <div className="flex items-center gap-2 text-xs">
          <span className="inline-flex items-center gap-1 text-[11px] text-stone-500 mr-1">
            {saveState === "saving" ? (
              <>
                <Loader2 className="w-3 h-3 animate-spin" /> Saving…
              </>
            ) : (
              <>
                <CheckCircle2 className="w-3 h-3 text-emerald-600" /> Saved locally
              </>
            )}
          </span>

          {activeProject && (
            <>
              <button
                type="button"
                onClick={handleExportMarkdown}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-stone-300 hover:bg-stone-100"
              >
                <Download className="w-3.5 h-3.5" /> Export .md
              </button>
              <button
                type="button"
                onClick={async () => {
                  await api.deleteProject(activeProject.id);
                  const remaining = projects.filter((p) => p.id !== activeProject.id);
                  setProjects(remaining);
                  if (remaining.length > 0) {
                    await loadProjectBundle(remaining[0]);
                  } else {
                    setActiveProject(null);
                    setDeliverables([]);
                    setTasks([]);
                    setRisks([]);
                    setChallenges([]);
                    setMessages([]);
                  }
                }}
                title="Delete active project"
                className="p-1.5 rounded-md border border-stone-300 text-stone-500 hover:text-rose-600 hover:bg-rose-50"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </>
          )}

          <button
            type="button"
            onClick={() => setShowSettings(true)}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-stone-300 hover:bg-stone-100"
          >
            <Settings className="w-3.5 h-3.5" /> Settings
          </button>
        </div>
      </header>

      {/* Three-Pane PMP Workbench */}
      <div className="flex-1 flex min-h-0">
        {activeProject ? (
          <>
            <aside className="w-64 shrink-0 min-h-0">
              <PhaseNavigator
                deliverables={deliverables}
                activeDeliverableId={activeDeliverableId}
                onSelectDeliverable={(d) => setActiveDeliverableId(d.id)}
                onAddDeliverable={async (phase: PmpPhase) => {
                  const created = await api.saveDeliverable({
                    id: uuidv4(),
                    project_id: activeProject.id,
                    phase,
                    title: "New Deliverable",
                    owner: activeProject.project_manager || "PM",
                    status: "not_started",
                    due_date: "",
                    constraints_notes: "",
                    content_markdown: "",
                    updated_at: new Date().toISOString(),
                  });
                  setDeliverables((prev) => [...prev, created]);
                  setActiveDeliverableId(created.id);
                }}
              />
            </aside>

            <main className="flex-1 flex min-w-0 min-h-0">
              <PmpWorkbench
                project={activeProject}
                deliverables={deliverables}
                activeDeliverable={activeDeliverable}
                tasks={tasks}
                risks={risks}
                editorWorkspaces={editorWorkspaces}
                decisionRooms={decisionRooms}
                editorContext={editorContext}
                decisionContext={decisionContext}
                jumpTarget={jumpTarget}
                onChangeProject={handleProjectChange}
                onLinkEditorWorkspace={async (wsId) => {
                  const ws = editorWorkspaces.find((w) => w.id === wsId);
                  const saved = await api.saveProject({
                    ...activeProject,
                    linked_editor_workspace_id: wsId,
                    linked_editor_workspace_name: ws ? ws.name : null,
                  });
                  setActiveProject(saved);
                  setProjects((prev) =>
                    prev.map((p) => (p.id === saved.id ? saved : p))
                  );
                  setEditorContext(
                    wsId ? await api.loadEditorWorkspaceContext(wsId) : null
                  );
                }}
                onLinkDecisionRoom={async (roomId) => {
                  const room = decisionRooms.find((r) => r.id === roomId);
                  const saved = await api.saveProject({
                    ...activeProject,
                    linked_decision_room_id: roomId,
                    linked_decision_room_name: room ? room.name : null,
                  });
                  setActiveProject(saved);
                  setProjects((prev) =>
                    prev.map((p) => (p.id === saved.id ? saved : p))
                  );
                  setDecisionContext(
                    roomId ? await api.loadDecisionRoomContext(roomId) : null
                  );
                }}
                onChangeDeliverable={handleDeliverableChange}
                onDeleteDeliverable={async (id) => {
                  await api.deleteDeliverable(id);
                  const next = deliverables.filter((d) => d.id !== id);
                  setDeliverables(next);
                  setActiveDeliverableId(next[0]?.id ?? null);
                }}
                onSaveTask={async (task) => {
                  const saved = await api.saveScheduleTask(task);
                  setTasks((prev) => {
                    const exists = prev.some((x) => x.id === saved.id);
                    return exists
                      ? prev.map((x) => (x.id === saved.id ? saved : x))
                      : [...prev, saved];
                  });
                }}
                onDeleteTask={async (id) => {
                  await api.deleteScheduleTask(id);
                  setTasks((prev) => prev.filter((t) => t.id !== id));
                }}
                onSaveRisk={async (item) => {
                  const saved = await api.saveRiskItem(item);
                  setRisks((prev) => {
                    const exists = prev.some((x) => x.id === saved.id);
                    return exists
                      ? prev.map((x) => (x.id === saved.id ? saved : x))
                      : [saved, ...prev];
                  });
                }}
                onDeleteRisk={async (id) => {
                  await api.deleteRiskItem(id);
                  setRisks((prev) => prev.filter((r) => r.id !== id));
                }}
              />
            </main>

            <aside className="w-96 shrink-0 min-h-0">
              <PmChallenger
                challenges={challenges}
                messages={messages}
                busy={challengeBusy}
                messageBusy={messageBusy}
                lastError={lastError}
                onRunChallenge={async (type: PmChallengeType) => {
                  setChallengeBusy(true);
                  setLastError(null);
                  try {
                    await api.runPmChallenge(activeProject, activeDeliverableId, type);
                    setChallenges(await api.listChallenges(activeProject.id));
                  } catch (err) {
                    setLastError(String(err));
                  } finally {
                    setChallengeBusy(false);
                  }
                }}
                onUpdateChallengeStatus={async (id, status) => {
                  await api.updateChallengeStatus(id, status);
                  setChallenges(await api.listChallenges(activeProject.id));
                }}
                onJumpToArea={(area) =>
                  setJumpTarget({ area, nonce: Date.now() })
                }
                onSendMessage={async (text) => {
                  setMessageBusy(true);
                  setLastError(null);
                  try {
                    await api.sendPmMessage(activeProject, text);
                    setMessages(await api.listMessages(activeProject.id));
                  } catch (err) {
                    setLastError(String(err));
                  } finally {
                    setMessageBusy(false);
                  }
                }}
              />
            </aside>
          </>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center gap-3 text-center p-6">
            <div className="text-sm font-semibold text-stone-800">
              Welcome to Responsible.ai — WorkFlow
            </div>
            <p className="text-xs text-stone-500 max-w-md">
              A PMP Project Manager&apos;s toolbox grounded in your Editor documents and
              DecisionRoom governance records. AI challenges risk, schedule, cost, and
              resource assumptions without ever taking automatic action.
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={handleNewProject}
                className="px-3.5 py-2 rounded-md bg-stone-900 text-white text-xs font-medium hover:bg-stone-800"
              >
                + New PMP Project
              </button>
              <button
                type="button"
                onClick={handleLoadSampleProject}
                className="px-3.5 py-2 rounded-md border border-amber-300 bg-amber-50 text-amber-900 text-xs font-medium hover:bg-amber-100"
              >
                Load Northbridge PMP Sample
              </button>
            </div>
          </div>
        )}
      </div>

      <SettingsModal
        open={showSettings}
        onClose={() => setShowSettings(false)}
        onSaved={() => {
          loadBridges();
          refreshProjects();
        }}
      />
    </div>
  );
}
