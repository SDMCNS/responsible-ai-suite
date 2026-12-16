import { useEffect, useRef, useState } from "react";
import { marked } from "marked";
import {
  Link2,
  BookOpen,
  X,
  Plus,
  Trash2,
  Calendar,
  AlertTriangle,
  FileText,
  Scale,
  GitBranch,
  List,
  LayoutGrid,
} from "lucide-react";
import { v4 as uuidv4 } from "uuid";
import { PMP_PHASES } from "../data/pmpTemplates";
import { RichMarkdownEditor } from "./RichMarkdownEditor";
import { WbsGraphicalView } from "./WbsGraphicalView";
import { RiskGraphicalView } from "./RiskGraphicalView";
import type {
  DecisionRecordExcerpt,
  DecisionRoomContextBundle,
  DecisionRoomSummary,
  DeliverableStatus,
  EditorDocumentExcerpt,
  EditorWorkspaceContextBundle,
  EditorWorkspaceSummary,
  PmTargetArea,
  PmpDeliverable,
  PmpPhase,
  PmpProject,
  RiskCategory,
  RiskItem,
  RiskLevel,
  RiskStatus,
  ScheduleTask,
  TaskStatus,
} from "../types/workflow";

export type WorkbenchTab = "deliverables" | "schedule" | "risks";

interface PmpWorkbenchProps {
  project: PmpProject;
  deliverables: PmpDeliverable[];
  activeDeliverable: PmpDeliverable | null;
  tasks: ScheduleTask[];
  risks: RiskItem[];
  editorWorkspaces: EditorWorkspaceSummary[];
  decisionRooms: DecisionRoomSummary[];
  editorContext: EditorWorkspaceContextBundle | null;
  decisionContext: DecisionRoomContextBundle | null;
  jumpTarget: { area: PmTargetArea; nonce: number } | null;
  onChangeProject: (updated: PmpProject) => void;
  onLinkEditorWorkspace: (wsId: string | null) => Promise<void>;
  onLinkDecisionRoom: (roomId: string | null) => Promise<void>;
  onChangeDeliverable: (updated: PmpDeliverable) => void;
  onDeleteDeliverable: (id: string) => Promise<void>;
  onSaveTask: (task: ScheduleTask) => Promise<void>;
  onDeleteTask: (id: string) => Promise<void>;
  onSaveRisk: (item: RiskItem) => Promise<void>;
  onDeleteRisk: (id: string) => Promise<void>;
}

export function PmpWorkbench({
  project,
  activeDeliverable,
  tasks,
  risks,
  editorWorkspaces,
  decisionRooms,
  editorContext,
  decisionContext,
  jumpTarget,
  onChangeProject,
  onLinkEditorWorkspace,
  onLinkDecisionRoom,
  onChangeDeliverable,
  onDeleteDeliverable,
  onSaveTask,
  onDeleteTask,
  onSaveRisk,
  onDeleteRisk,
}: PmpWorkbenchProps) {
  const [tab, setTab] = useState<WorkbenchTab>("deliverables");
  const [wbsViewMode, setWbsViewMode] = useState<"list" | "graphical">("list");
  const [riskViewMode, setRiskViewMode] = useState<"list" | "graphical">("list");
  const [showContextDrawer, setShowContextDrawer] = useState(false);
  const [readingEditorDoc, setReadingEditorDoc] = useState<EditorDocumentExcerpt | null>(null);
  const [readingDecision, setReadingDecision] = useState<DecisionRecordExcerpt | null>(null);
  const [rawView, setRawView] = useState(false);
  const [highlightedArea, setHighlightedArea] = useState<PmTargetArea | null>(null);

  const contextRef = useRef<HTMLDivElement | null>(null);
  const deliverableRef = useRef<HTMLDivElement | null>(null);
  const scheduleRef = useRef<HTMLDivElement | null>(null);
  const risksRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!jumpTarget) return;
    if (jumpTarget.area === "schedule") setTab("schedule");
    else if (jumpTarget.area === "risks") setTab("risks");
    else if (jumpTarget.area === "deliverable") setTab("deliverables");
    else if (jumpTarget.area === "context") setShowContextDrawer(true);

    const timerScroll = window.setTimeout(() => {
      const refMap: Record<PmTargetArea, React.RefObject<HTMLDivElement | null>> = {
        context: contextRef,
        deliverable: deliverableRef,
        schedule: scheduleRef,
        risks: risksRef,
      };
      refMap[jumpTarget.area]?.current?.scrollIntoView({
        behavior: "smooth",
        block: "center",
      });
    }, 60);

    setHighlightedArea(jumpTarget.area);
    const timerClear = window.setTimeout(() => {
      setHighlightedArea((prev) => (prev === jumpTarget.area ? null : prev));
    }, 1800);

    return () => {
      window.clearTimeout(timerScroll);
      window.clearTimeout(timerClear);
    };
  }, [jumpTarget]);

  // Deterministic Iron-Triangle & PMP Metrics
  const scheduledCost = tasks.reduce((sum, t) => sum + (Number(t.estimated_cost) || 0), 0);
  const requiredReserve = (project.baseline_budget * project.contingency_reserve_pct) / 100;
  const remainingHeadroom = project.baseline_budget - scheduledCost;
  const reserveShortfall = remainingHeadroom < requiredReserve;
  const avgProgress =
    tasks.length > 0
      ? Math.round(tasks.reduce((s, t) => s + t.progress_pct, 0) / tasks.length)
      : 0;
  const highRiskCount = risks.filter(
    (r) => r.status !== "closed" && (r.impact === "high" || r.probability === "high")
  ).length;

  return (
    <div className="flex-1 overflow-y-auto px-6 py-5 bg-stone-100/40">
      <div className="max-w-5xl mx-auto space-y-4">
        {/* Project Header & Iron-Triangle Metrics */}
        <div className="bg-white border border-stone-200 rounded-lg p-5 shadow-xs space-y-4">
          <div className="flex items-start justify-between gap-4 flex-wrap">
            <div className="flex-1 min-w-[260px] space-y-1">
              <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-900 text-[10px] font-semibold uppercase tracking-wider">
                PMP Project Workbench
              </span>
              <input
                type="text"
                value={project.name}
                onChange={(e) => onChangeProject({ ...project, name: e.target.value })}
                className="w-full text-xl font-bold text-stone-900 bg-transparent focus:outline-none border-b border-transparent focus:border-amber-400"
              />
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
              <div className="px-3 py-2 rounded-md bg-stone-50 border border-stone-200">
                <div className="text-[10px] text-stone-500 uppercase">Scheduled Cost</div>
                <div className="font-semibold text-stone-900">
                  {scheduledCost.toLocaleString()}
                </div>
              </div>
              <div
                className={`px-3 py-2 rounded-md border ${
                  reserveShortfall
                    ? "bg-rose-50 border-rose-200 text-rose-900"
                    : "bg-emerald-50 border-emerald-200 text-emerald-900"
                }`}
              >
                <div className="text-[10px] uppercase opacity-80">
                  Headroom vs {project.contingency_reserve_pct}% Reserve
                </div>
                <div className="font-semibold">
                  {remainingHeadroom.toLocaleString()} / {requiredReserve.toLocaleString()}
                </div>
              </div>
              <div className="px-3 py-2 rounded-md bg-stone-50 border border-stone-200">
                <div className="text-[10px] text-stone-500 uppercase">WBS Progress</div>
                <div className="font-semibold text-stone-900">{avgProgress}%</div>
              </div>
              <div className="px-3 py-2 rounded-md bg-stone-50 border border-stone-200">
                <div className="text-[10px] text-stone-500 uppercase">High Risks</div>
                <div className="font-semibold text-rose-700">{highRiskCount} open</div>
              </div>
            </div>
          </div>

          {/* Project Metadata Row */}
          <div className="grid grid-cols-2 sm:grid-cols-6 gap-2.5 text-xs pt-2 border-t border-stone-100">
            <label className="space-y-0.5">
              <span className="text-[10px] text-stone-500 uppercase">Project Manager</span>
              <input
                type="text"
                value={project.project_manager}
                onChange={(e) =>
                  onChangeProject({ ...project, project_manager: e.target.value })
                }
                className="w-full rounded border border-stone-300 px-2 py-1"
              />
            </label>
            <label className="space-y-0.5">
              <span className="text-[10px] text-stone-500 uppercase">Sponsor</span>
              <input
                type="text"
                value={project.sponsor}
                onChange={(e) => onChangeProject({ ...project, sponsor: e.target.value })}
                className="w-full rounded border border-stone-300 px-2 py-1"
              />
            </label>
            <label className="space-y-0.5">
              <span className="text-[10px] text-stone-500 uppercase">Baseline Budget</span>
              <input
                type="number"
                value={project.baseline_budget}
                onChange={(e) =>
                  onChangeProject({
                    ...project,
                    baseline_budget: Number(e.target.value) || 0,
                  })
                }
                className="w-full rounded border border-stone-300 px-2 py-1"
              />
            </label>
            <label className="space-y-0.5">
              <span className="text-[10px] text-stone-500 uppercase">Reserve %</span>
              <input
                type="number"
                value={project.contingency_reserve_pct}
                onChange={(e) =>
                  onChangeProject({
                    ...project,
                    contingency_reserve_pct: Number(e.target.value) || 0,
                  })
                }
                className="w-full rounded border border-stone-300 px-2 py-1"
              />
            </label>
            <label className="space-y-0.5">
              <span className="text-[10px] text-stone-500 uppercase">Start Date</span>
              <input
                type="text"
                value={project.start_date}
                onChange={(e) => onChangeProject({ ...project, start_date: e.target.value })}
                placeholder="YYYY-MM-DD"
                className="w-full rounded border border-stone-300 px-2 py-1"
              />
            </label>
            <label className="space-y-0.5">
              <span className="text-[10px] text-stone-500 uppercase">Target End</span>
              <input
                type="text"
                value={project.target_end_date}
                onChange={(e) =>
                  onChangeProject({ ...project, target_end_date: e.target.value })
                }
                placeholder="YYYY-MM-DD"
                className="w-full rounded border border-stone-300 px-2 py-1"
              />
            </label>
          </div>

          {/* Dual SQLite Bridge Bar (Editor + DecisionRoom) */}
          <div
            ref={contextRef}
            className={`p-3 rounded-md border bg-amber-50/50 border-amber-200/80 space-y-2 transition-all duration-700 ${
              highlightedArea === "context" ? "ring-2 ring-amber-400" : ""
            }`}
          >
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 font-medium text-amber-950 shrink-0">
                  <Link2 className="w-3.5 h-3.5" /> Editor Project
                </span>
                <select
                  value={project.linked_editor_workspace_id ?? ""}
                  onChange={(e) => onLinkEditorWorkspace(e.target.value || null)}
                  className="flex-1 rounded border border-amber-300 bg-white px-2 py-1 text-stone-800"
                >
                  <option value="">None</option>
                  {editorWorkspaces.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.name} ({w.document_count} docs)
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 font-medium text-amber-950 shrink-0">
                  <Scale className="w-3.5 h-3.5" /> DecisionRoom
                </span>
                <select
                  value={project.linked_decision_room_id ?? ""}
                  onChange={(e) => onLinkDecisionRoom(e.target.value || null)}
                  className="flex-1 rounded border border-amber-300 bg-white px-2 py-1 text-stone-800"
                >
                  <option value="">None</option>
                  {decisionRooms.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name} ({r.decision_count} decisions)
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {(editorContext || decisionContext) && (
              <div className="flex items-center justify-between text-[11px] text-amber-900 pt-1">
                <span>
                  Grounded in{" "}
                  <strong>{editorContext?.documents.length ?? 0}</strong> Editor doc(s) and{" "}
                  <strong>{decisionContext?.decisions.length ?? 0}</strong> DecisionRoom
                  record(s).
                </span>
                <button
                  type="button"
                  onClick={() => setShowContextDrawer((v) => !v)}
                  className="font-medium underline hover:text-amber-700"
                >
                  {showContextDrawer ? "Hide Linked Context" : "Inspect Linked Context"}
                </button>
              </div>
            )}

            {showContextDrawer && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2 border-t border-amber-200/70">
                <div className="space-y-1.5">
                  <div className="text-[11px] font-semibold uppercase text-stone-600">
                    Editor Documents
                  </div>
                  {(editorContext?.documents ?? []).map((doc) => (
                    <div
                      key={doc.id}
                      className="p-2 rounded bg-white border border-amber-200 flex items-center justify-between gap-2 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="font-medium text-stone-900 truncate">{doc.title}</div>
                        <div className="text-[10px] text-stone-500">
                          {doc.word_count} words
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setRawView(false);
                          setReadingEditorDoc(doc);
                        }}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded border border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100 text-[11px] shrink-0"
                      >
                        <BookOpen className="w-3 h-3" /> Read
                      </button>
                    </div>
                  ))}
                </div>

                <div className="space-y-1.5">
                  <div className="text-[11px] font-semibold uppercase text-stone-600">
                    DecisionRoom Governance Records
                  </div>
                  {(decisionContext?.decisions ?? []).map((dec) => (
                    <div
                      key={dec.id}
                      className="p-2 rounded bg-white border border-amber-200 flex items-center justify-between gap-2 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="font-medium text-stone-900 truncate">{dec.title}</div>
                        <div className="text-[10px] text-stone-500 uppercase">
                          {dec.status} · {dec.open_challenges_count} open challenges
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setReadingDecision(dec)}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded border border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100 text-[11px] shrink-0"
                      >
                        <BookOpen className="w-3 h-3" /> Read
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Workbench Tabs */}
        <div className="bg-white border border-stone-200 rounded-lg shadow-xs overflow-hidden">
          <div className="flex border-b border-stone-200 bg-stone-50 text-xs font-medium">
            <button
              type="button"
              onClick={() => setTab("deliverables")}
              className={`px-4 py-2.5 inline-flex items-center gap-1.5 border-b-2 ${
                tab === "deliverables"
                  ? "border-amber-600 bg-white text-stone-900"
                  : "border-transparent text-stone-500 hover:text-stone-800"
              }`}
            >
              <FileText className="w-3.5 h-3.5" /> Deliverables & Constraints
            </button>
            <button
              type="button"
              onClick={() => setTab("schedule")}
              className={`px-4 py-2.5 inline-flex items-center gap-1.5 border-b-2 ${
                tab === "schedule"
                  ? "border-amber-600 bg-white text-stone-900"
                  : "border-transparent text-stone-500 hover:text-stone-800"
              }`}
            >
              <Calendar className="w-3.5 h-3.5" /> WBS & Schedule ({tasks.length})
            </button>
            <button
              type="button"
              onClick={() => setTab("risks")}
              className={`px-4 py-2.5 inline-flex items-center gap-1.5 border-b-2 ${
                tab === "risks"
                  ? "border-amber-600 bg-white text-stone-900"
                  : "border-transparent text-stone-500 hover:text-stone-800"
              }`}
            >
              <AlertTriangle className="w-3.5 h-3.5" /> Risks & Assumptions ({risks.length})
            </button>
          </div>

          {/* Tab 1: Deliverables */}
          {tab === "deliverables" && (
            <div
              ref={deliverableRef}
              className={`p-6 space-y-4 transition-all duration-700 ${
                highlightedArea === "deliverable" ? "ring-2 ring-amber-400 bg-amber-50/40" : ""
              }`}
            >
              {activeDeliverable ? (
                <>
                  <div className="flex items-start justify-between gap-3 flex-wrap">
                    <div className="flex-1 min-w-[240px] space-y-1">
                      <select
                        value={activeDeliverable.phase}
                        onChange={(e) =>
                          onChangeDeliverable({
                            ...activeDeliverable,
                            phase: e.target.value as PmpPhase,
                          })
                        }
                        className="rounded border border-amber-300 bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-900"
                      >
                        {PMP_PHASES.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.label}
                          </option>
                        ))}
                      </select>
                      <input
                        type="text"
                        value={activeDeliverable.title}
                        onChange={(e) =>
                          onChangeDeliverable({ ...activeDeliverable, title: e.target.value })
                        }
                        className="w-full text-lg font-bold text-stone-900 bg-transparent focus:outline-none border-b border-transparent focus:border-amber-400"
                      />
                    </div>

                    <div className="flex items-center gap-2">
                      <select
                        value={activeDeliverable.status}
                        onChange={(e) =>
                          onChangeDeliverable({
                            ...activeDeliverable,
                            status: e.target.value as DeliverableStatus,
                          })
                        }
                        className="rounded border border-stone-300 bg-stone-50 px-2.5 py-1 text-xs font-medium"
                      >
                        <option value="not_started">Not Started</option>
                        <option value="in_progress">In Progress</option>
                        <option value="at_risk">At Risk</option>
                        <option value="in_review">In Review</option>
                        <option value="completed">Completed</option>
                      </select>
                      <button
                        type="button"
                        onClick={() => onDeleteDeliverable(activeDeliverable.id)}
                        title="Delete Deliverable"
                        className="p-1.5 rounded border border-stone-200 text-stone-400 hover:text-rose-600 hover:bg-rose-50"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                    <label className="space-y-1">
                      <span className="text-stone-500">Deliverable Owner</span>
                      <input
                        type="text"
                        value={activeDeliverable.owner}
                        onChange={(e) =>
                          onChangeDeliverable({ ...activeDeliverable, owner: e.target.value })
                        }
                        className="w-full rounded border border-stone-300 px-2.5 py-1.5"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-stone-500">Target Due Date</span>
                      <input
                        type="text"
                        value={activeDeliverable.due_date}
                        onChange={(e) =>
                          onChangeDeliverable({ ...activeDeliverable, due_date: e.target.value })
                        }
                        placeholder="YYYY-MM-DD"
                        className="w-full rounded border border-stone-300 px-2.5 py-1.5"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-stone-500">Gate / PMP Constraints</span>
                      <input
                        type="text"
                        value={activeDeliverable.constraints_notes}
                        onChange={(e) =>
                          onChangeDeliverable({
                            ...activeDeliverable,
                            constraints_notes: e.target.value,
                          })
                        }
                        className="w-full rounded border border-stone-300 px-2.5 py-1.5"
                      />
                    </label>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold uppercase tracking-wider text-stone-600">
                      Deliverable Content & Acceptance Evidence
                    </label>
                    <RichMarkdownEditor
                      recordKey={activeDeliverable.id}
                      markdown={activeDeliverable.content_markdown}
                      onChange={(md) =>
                        onChangeDeliverable({ ...activeDeliverable, content_markdown: md })
                      }
                    />
                  </div>
                </>
              ) : (
                <div className="text-center py-10 text-xs text-stone-400">
                  Select a PMP deliverable from the left navigator or add a new one.
                </div>
              )}
            </div>
          )}

          {/* Tab 2: WBS & Schedule */}
          {tab === "schedule" && (
            <div
              ref={scheduleRef}
              className={`p-5 space-y-4 transition-all duration-700 ${
                highlightedArea === "schedule" ? "ring-2 ring-amber-400 bg-amber-50/40" : ""
              }`}
            >
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div className="flex items-center gap-3">
                  <div className="inline-flex rounded-md border border-stone-300 bg-stone-50 p-0.5 text-xs">
                    <button
                      type="button"
                      onClick={() => setWbsViewMode("list")}
                      className={`px-2.5 py-1 rounded inline-flex items-center gap-1.5 font-medium ${
                        wbsViewMode === "list"
                          ? "bg-white text-stone-900 shadow-2xs"
                          : "text-stone-600 hover:text-stone-900"
                      }`}
                    >
                      <List className="w-3.5 h-3.5" /> Edit List
                    </button>
                    <button
                      type="button"
                      onClick={() => setWbsViewMode("graphical")}
                      className={`px-2.5 py-1 rounded inline-flex items-center gap-1.5 font-medium ${
                        wbsViewMode === "graphical"
                          ? "bg-white text-stone-900 shadow-2xs"
                          : "text-stone-600 hover:text-stone-900"
                      }`}
                    >
                      <GitBranch className="w-3.5 h-3.5" /> Graphical WBS
                    </button>
                  </div>
                  <span className="text-xs text-stone-500 hidden sm:inline">
                    Human PM controls all WBS sequencing, durations, costs, and resources.
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setWbsViewMode("list");
                    onSaveTask({
                      id: uuidv4(),
                      project_id: project.id,
                      wbs_code: `${tasks.length + 1}.1`,
                      title: "New WBS Work Package",
                      phase: "planning",
                      owner_role: "PM / Lead",
                      duration_days: 15,
                      start_date: project.start_date || "2027-02-01",
                      end_date: project.start_date || "2027-02-16",
                      dependencies: "",
                      estimated_cost: 0,
                      resource_allocation: "1 FTE",
                      progress_pct: 0,
                      status: "planned",
                      notes: "",
                      updated_at: new Date().toISOString(),
                    });
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-stone-900 text-white text-xs hover:bg-stone-800"
                >
                  <Plus className="w-3.5 h-3.5" /> Add WBS Task
                </button>
              </div>

              {wbsViewMode === "graphical" ? (
                <WbsGraphicalView
                  project={project}
                  tasks={tasks}
                  onSelectTaskForEdit={() => setWbsViewMode("list")}
                />
              ) : (
              <div className="space-y-2.5">
                {tasks.map((t) => (
                  <div
                    key={t.id}
                    className="p-3 rounded-lg border border-stone-200 bg-stone-50/60 space-y-2 text-xs"
                  >
                    <div className="flex items-center gap-2 flex-wrap">
                      <input
                        type="text"
                        value={t.wbs_code}
                        onChange={(e) => onSaveTask({ ...t, wbs_code: e.target.value })}
                        className="w-14 rounded border border-stone-300 bg-white px-2 py-1 font-mono font-semibold"
                        title="WBS Code"
                      />
                      <input
                        type="text"
                        value={t.title}
                        onChange={(e) => onSaveTask({ ...t, title: e.target.value })}
                        className="flex-1 min-w-[200px] rounded border border-stone-300 bg-white px-2.5 py-1 font-semibold text-stone-900"
                      />
                      <select
                        value={t.phase}
                        onChange={(e) =>
                          onSaveTask({ ...t, phase: e.target.value as PmpPhase })
                        }
                        className="rounded border border-stone-300 bg-white px-2 py-1"
                      >
                        {PMP_PHASES.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.shortLabel}
                          </option>
                        ))}
                      </select>
                      <select
                        value={t.status}
                        onChange={(e) =>
                          onSaveTask({ ...t, status: e.target.value as TaskStatus })
                        }
                        className="rounded border border-stone-300 bg-white px-2 py-1"
                      >
                        <option value="planned">Planned</option>
                        <option value="active">Active</option>
                        <option value="blocked">Blocked</option>
                        <option value="done">Done</option>
                      </select>
                      <button
                        type="button"
                        onClick={() => onDeleteTask(t.id)}
                        className="p-1 text-stone-400 hover:text-rose-600"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-6 gap-2">
                      <label className="space-y-0.5">
                        <span className="text-[10px] text-stone-500">Start</span>
                        <input
                          type="text"
                          value={t.start_date}
                          onChange={(e) => onSaveTask({ ...t, start_date: e.target.value })}
                          className="w-full rounded border border-stone-300 bg-white px-2 py-1"
                        />
                      </label>
                      <label className="space-y-0.5">
                        <span className="text-[10px] text-stone-500">End</span>
                        <input
                          type="text"
                          value={t.end_date}
                          onChange={(e) => onSaveTask({ ...t, end_date: e.target.value })}
                          className="w-full rounded border border-stone-300 bg-white px-2 py-1"
                        />
                      </label>
                      <label className="space-y-0.5">
                        <span className="text-[10px] text-stone-500">Days</span>
                        <input
                          type="number"
                          value={t.duration_days}
                          onChange={(e) =>
                            onSaveTask({ ...t, duration_days: Number(e.target.value) || 0 })
                          }
                          className="w-full rounded border border-stone-300 bg-white px-2 py-1"
                        />
                      </label>
                      <label className="space-y-0.5">
                        <span className="text-[10px] text-stone-500">Deps (WBS)</span>
                        <input
                          type="text"
                          value={t.dependencies}
                          onChange={(e) => onSaveTask({ ...t, dependencies: e.target.value })}
                          className="w-full rounded border border-stone-300 bg-white px-2 py-1"
                        />
                      </label>
                      <label className="space-y-0.5">
                        <span className="text-[10px] text-stone-500">Est. Cost</span>
                        <input
                          type="number"
                          value={t.estimated_cost}
                          onChange={(e) =>
                            onSaveTask({ ...t, estimated_cost: Number(e.target.value) || 0 })
                          }
                          className="w-full rounded border border-stone-300 bg-white px-2 py-1"
                        />
                      </label>
                      <label className="space-y-0.5">
                        <span className="text-[10px] text-stone-500">Progress %</span>
                        <input
                          type="number"
                          min={0}
                          max={100}
                          value={t.progress_pct}
                          onChange={(e) =>
                            onSaveTask({
                              ...t,
                              progress_pct: Math.min(100, Math.max(0, Number(e.target.value) || 0)),
                            })
                          }
                          className="w-full rounded border border-stone-300 bg-white px-2 py-1"
                        />
                      </label>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <input
                        type="text"
                        placeholder="Resource Allocation (e.g., 2 FTE Grid Eng)…"
                        value={t.resource_allocation}
                        onChange={(e) =>
                          onSaveTask({ ...t, resource_allocation: e.target.value })
                        }
                        className="rounded border border-stone-300 bg-white px-2 py-1"
                      />
                      <input
                        type="text"
                        placeholder="Scheduling / assumption notes…"
                        value={t.notes}
                        onChange={(e) => onSaveTask({ ...t, notes: e.target.value })}
                        className="rounded border border-stone-300 bg-white px-2 py-1"
                      />
                    </div>

                    {/* Visual Progress Bar */}
                    <div className="w-full h-1.5 bg-stone-200 rounded-full overflow-hidden">
                      <div
                        className={`h-full transition-all ${
                          t.status === "blocked"
                            ? "bg-rose-500"
                            : t.status === "done"
                            ? "bg-emerald-600"
                            : "bg-amber-500"
                        }`}
                        style={{ width: `${t.progress_pct}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
              )}
            </div>
          )}

          {/* Tab 3: Risks & Assumptions */}
          {tab === "risks" && (
            <div
              ref={risksRef}
              className={`p-5 space-y-4 transition-all duration-700 ${
                highlightedArea === "risks" ? "ring-2 ring-amber-400 bg-amber-50/40" : ""
              }`}
            >
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div className="flex items-center gap-3">
                  <div className="inline-flex rounded-md border border-stone-300 bg-stone-50 p-0.5 text-xs">
                    <button
                      type="button"
                      onClick={() => setRiskViewMode("list")}
                      className={`px-2.5 py-1 rounded inline-flex items-center gap-1.5 font-medium ${
                        riskViewMode === "list"
                          ? "bg-white text-stone-900 shadow-2xs"
                          : "text-stone-600 hover:text-stone-900"
                      }`}
                    >
                      <List className="w-3.5 h-3.5" /> Edit List
                    </button>
                    <button
                      type="button"
                      onClick={() => setRiskViewMode("graphical")}
                      className={`px-2.5 py-1 rounded inline-flex items-center gap-1.5 font-medium ${
                        riskViewMode === "graphical"
                          ? "bg-white text-stone-900 shadow-2xs"
                          : "text-stone-600 hover:text-stone-900"
                      }`}
                    >
                      <LayoutGrid className="w-3.5 h-3.5" /> Risk Matrix
                    </button>
                  </div>
                  <span className="text-xs text-stone-500 hidden sm:inline">
                    Track PMP risks, cost/schedule/resource assumptions, and constraints.
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setRiskViewMode("list");
                    onSaveRisk({
                      id: uuidv4(),
                      project_id: project.id,
                      title: "New Risk or Planning Assumption",
                      category: "risk",
                      probability: "medium",
                      impact: "medium",
                      cost_exposure: 0,
                      mitigation_plan: "",
                      owner: project.project_manager || "PM",
                      status: "open",
                      updated_at: new Date().toISOString(),
                    });
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-stone-900 text-white text-xs hover:bg-stone-800"
                >
                  <Plus className="w-3.5 h-3.5" /> Add Risk / Assumption
                </button>
              </div>

              {riskViewMode === "graphical" ? (
                <RiskGraphicalView
                  risks={risks}
                  onSelectRiskForEdit={() => setRiskViewMode("list")}
                />
              ) : (
              <div className="space-y-2.5">
                {risks.map((r) => (
                  <div
                    key={r.id}
                    className="p-3 rounded-lg border border-stone-200 bg-stone-50/60 space-y-2 text-xs"
                  >
                    <div className="flex items-center gap-2 flex-wrap">
                      <select
                        value={r.category}
                        onChange={(e) =>
                          onSaveRisk({ ...r, category: e.target.value as RiskCategory })
                        }
                        className="rounded border border-stone-300 bg-white px-2 py-1 font-medium"
                      >
                        <option value="risk">Risk</option>
                        <option value="cost_assumption">Cost Assumption</option>
                        <option value="schedule_assumption">Schedule Assumption</option>
                        <option value="resource_assumption">Resource Assumption</option>
                        <option value="constraint">Constraint</option>
                      </select>
                      <input
                        type="text"
                        value={r.title}
                        onChange={(e) => onSaveRisk({ ...r, title: e.target.value })}
                        className="flex-1 min-w-[200px] rounded border border-stone-300 bg-white px-2.5 py-1 font-semibold text-stone-900"
                      />
                      <select
                        value={r.status}
                        onChange={(e) =>
                          onSaveRisk({ ...r, status: e.target.value as RiskStatus })
                        }
                        className="rounded border border-stone-300 bg-white px-2 py-1"
                      >
                        <option value="open">Open</option>
                        <option value="mitigated">Mitigated</option>
                        <option value="escalated">Escalated</option>
                        <option value="closed">Closed</option>
                      </select>
                      <button
                        type="button"
                        onClick={() => onDeleteRisk(r.id)}
                        className="p-1 text-stone-400 hover:text-rose-600"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      <label className="space-y-0.5">
                        <span className="text-[10px] text-stone-500">Probability</span>
                        <select
                          value={r.probability}
                          onChange={(e) =>
                            onSaveRisk({ ...r, probability: e.target.value as RiskLevel })
                          }
                          className="w-full rounded border border-stone-300 bg-white px-2 py-1"
                        >
                          <option value="low">Low</option>
                          <option value="medium">Medium</option>
                          <option value="high">High</option>
                        </select>
                      </label>
                      <label className="space-y-0.5">
                        <span className="text-[10px] text-stone-500">Impact</span>
                        <select
                          value={r.impact}
                          onChange={(e) =>
                            onSaveRisk({ ...r, impact: e.target.value as RiskLevel })
                          }
                          className="w-full rounded border border-stone-300 bg-white px-2 py-1"
                        >
                          <option value="low">Low</option>
                          <option value="medium">Medium</option>
                          <option value="high">High</option>
                        </select>
                      </label>
                      <label className="space-y-0.5">
                        <span className="text-[10px] text-stone-500">Cost Exposure</span>
                        <input
                          type="number"
                          value={r.cost_exposure}
                          onChange={(e) =>
                            onSaveRisk({ ...r, cost_exposure: Number(e.target.value) || 0 })
                          }
                          className="w-full rounded border border-stone-300 bg-white px-2 py-1"
                        />
                      </label>
                      <label className="space-y-0.5">
                        <span className="text-[10px] text-stone-500">Owner</span>
                        <input
                          type="text"
                          value={r.owner}
                          onChange={(e) => onSaveRisk({ ...r, owner: e.target.value })}
                          className="w-full rounded border border-stone-300 bg-white px-2 py-1"
                        />
                      </label>
                    </div>

                    <input
                      type="text"
                      placeholder="Mitigation / verification plan…"
                      value={r.mitigation_plan}
                      onChange={(e) => onSaveRisk({ ...r, mitigation_plan: e.target.value })}
                      className="w-full rounded border border-stone-300 bg-white px-2.5 py-1.5"
                    />
                  </div>
                ))}
              </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Editor Document Reader Modal */}
      {readingEditorDoc && (
        <div className="fixed inset-0 z-50 bg-stone-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-2xl border border-stone-200 w-full max-w-4xl h-[85vh] flex flex-col">
            <div className="px-5 py-3.5 border-b border-stone-200 flex items-center justify-between gap-4">
              <div className="min-w-0">
                <h3 className="text-sm font-semibold text-stone-900 truncate">
                  {readingEditorDoc.title}
                </h3>
                <p className="text-xs text-stone-500">
                  Read-only reference from Responsible.ai Editor ({readingEditorDoc.word_count}{" "}
                  words)
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setRawView((v) => !v)}
                  className="px-2.5 py-1 rounded border border-stone-300 text-xs hover:bg-stone-100"
                >
                  {rawView ? "Rendered View" : "Raw Markdown"}
                </button>
                <button
                  type="button"
                  onClick={() => setReadingEditorDoc(null)}
                  className="p-1 rounded hover:bg-stone-100"
                >
                  <X className="w-4 h-4 text-stone-500" />
                </button>
              </div>
            </div>
            <div className="flex-1 overflow-y-auto p-6">
              {rawView ? (
                <pre className="whitespace-pre-wrap font-mono text-xs text-stone-800 leading-relaxed">
                  {readingEditorDoc.content_markdown}
                </pre>
              ) : (
                <div
                  className="ProseMirror max-w-none"
                  dangerouslySetInnerHTML={{
                    __html: marked.parse(readingEditorDoc.content_markdown || "", {
                      async: false,
                    }) as string,
                  }}
                />
              )}
            </div>
          </div>
        </div>
      )}

      {/* DecisionRoom Record Reader Modal */}
      {readingDecision && (
        <div className="fixed inset-0 z-50 bg-stone-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-2xl border border-stone-200 w-full max-w-4xl h-[85vh] flex flex-col">
            <div className="px-5 py-3.5 border-b border-stone-200 flex items-center justify-between gap-4">
              <div className="min-w-0">
                <h3 className="text-sm font-semibold text-stone-900 truncate">
                  {readingDecision.title}
                </h3>
                <p className="text-xs text-stone-500 uppercase">
                  DecisionRoom ({readingDecision.status}) · Owner: {readingDecision.owner} ·
                  Approver: {readingDecision.approver}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setReadingDecision(null)}
                className="p-1 rounded hover:bg-stone-100"
              >
                <X className="w-4 h-4 text-stone-500" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-6 space-y-4 text-xs">
              <div>
                <div className="font-semibold uppercase text-stone-500 mb-1">Summary</div>
                <p className="text-stone-800">{readingDecision.summary}</p>
              </div>
              <div>
                <div className="font-semibold uppercase text-stone-500 mb-1">
                  Context & Evidence
                </div>
                <div
                  className="ProseMirror border border-stone-200 rounded p-3 bg-stone-50"
                  dangerouslySetInnerHTML={{
                    __html: marked.parse(readingDecision.context_markdown || "", {
                      async: false,
                    }) as string,
                  }}
                />
              </div>
              {readingDecision.dissent_markdown && (
                <div>
                  <div className="font-semibold uppercase text-rose-800 mb-1">
                    Dissent & Minority Views
                  </div>
                  <div className="p-3 rounded border border-rose-200 bg-rose-50/40 whitespace-pre-wrap">
                    {readingDecision.dissent_markdown}
                  </div>
                </div>
              )}
              {readingDecision.final_decision_markdown && (
                <div>
                  <div className="font-semibold uppercase text-emerald-800 mb-1">
                    Final Human Decision
                  </div>
                  <div className="p-3 rounded border border-emerald-200 bg-emerald-50/40 whitespace-pre-wrap">
                    {readingDecision.final_decision_markdown}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
