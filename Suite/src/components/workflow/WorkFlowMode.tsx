import { useEffect, useRef, useState } from "react";
import {
  Plus,
  Trash2,
  CheckCircle2,
  AlertTriangle,
  Clock,
  CircleDot,
  FileText,
  Calendar,
  GitBranch,
  List,
  LayoutGrid,
  Play,
  Loader2,
  MessageSquare,
  Send,
  ArrowUpRight,
  Lightbulb,
  ShieldCheck,
  ExternalLink,
  Scale,
} from "lucide-react";
import { v4 as uuidv4 } from "uuid";
import { api } from "../../services/api";
import { PMP_PHASES } from "../../data/sampleSuite";
import { RichMarkdownEditor } from "../shared/RichMarkdownEditor";
import { WbsGraphicalView } from "./WbsGraphicalView";
import { RiskGraphicalView } from "./RiskGraphicalView";
import type {
  DecisionRecord,
  PmChallenge,
  PmChallengeType,
  PmMessage,
  PmTargetArea,
  PmpDeliverable,
  RiskItem,
  ScheduleTask,
  SuiteDocument,
  UnifiedProject,
} from "../../types/suite";

interface WorkFlowModeProps {
  project: UnifiedProject;
  deliverables: PmpDeliverable[];
  tasks: ScheduleTask[];
  risks: RiskItem[];
  documents: SuiteDocument[];
  decisions: DecisionRecord[];
  onProjectChange: (updated: UnifiedProject) => void;
  onDeliverablesChange: (items: PmpDeliverable[]) => void;
  onTasksChange: (items: ScheduleTask[]) => void;
  onRisksChange: (items: RiskItem[]) => void;
  onOpenInEditor: (docId: string) => void;
  onOpenInDecisionRoom: (decisionId: string) => void;
  onSaveStateChange: (s: "saved" | "saving") => void;
}

const CHALLENGE_MODES: Array<{ value: PmChallengeType; label: string }> = [
  { value: "risk_assumption_challenge", label: "Risk & Assumption Challenge" },
  { value: "schedule_suggestion_review", label: "Schedule & Sequencing Advisory" },
  { value: "cost_resource_challenge", label: "Cost, Resourcing & Time Challenge" },
  { value: "pmp_phase_gate_audit", label: "PMP Phase & Deliverable Gate Audit" },
];

export function WorkFlowMode({
  project,
  deliverables,
  tasks,
  risks,
  documents,
  decisions,
  onProjectChange,
  onDeliverablesChange,
  onTasksChange,
  onRisksChange,
  onOpenInEditor,
  onOpenInDecisionRoom,
  onSaveStateChange,
}: WorkFlowModeProps) {
  const [activeDelivId, setActiveDelivId] = useState<string | null>(
    deliverables[0]?.id ?? null
  );
  const [tab, setTab] = useState<"deliverables" | "schedule" | "risks">(
    "deliverables"
  );
  const [wbsViewMode, setWbsViewMode] = useState<"list" | "graphical">("list");
  const [riskViewMode, setRiskViewMode] = useState<"list" | "graphical">("list");
  const [showContext, setShowContext] = useState(false);

  const [challenges, setChallenges] = useState<PmChallenge[]>([]);
  const [messages, setMessages] = useState<PmMessage[]>([]);
  const [challengeMode, setChallengeMode] = useState<PmChallengeType>(
    "risk_assumption_challenge"
  );
  const [rightTab, setRightTab] = useState<"challenges" | "chat">("challenges");
  const [busy, setBusy] = useState(false);
  const [chatBusy, setChatBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [draftMsg, setDraftMsg] = useState("");
  const [highlighted, setHighlighted] = useState<PmTargetArea | null>(null);

  const contextRef = useRef<HTMLDivElement | null>(null);
  const delivRef = useRef<HTMLDivElement | null>(null);
  const schedRef = useRef<HTMLDivElement | null>(null);
  const risksRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!activeDelivId && deliverables.length > 0) {
      setActiveDelivId(deliverables[0].id);
    }
  }, [activeDelivId, deliverables]);

  useEffect(() => {
    Promise.all([
      api.listPmChallenges(project.id),
      api.listPmMessages(project.id),
    ])
      .then(([chs, msgs]) => {
        setChallenges(chs);
        setMessages(msgs);
      })
      .catch(() => {});
  }, [project.id]);

  const activeDeliv = deliverables.find((d) => d.id === activeDelivId) ?? null;

  const updateDeliverable = (updated: PmpDeliverable) => {
    onDeliverablesChange(
      deliverables.map((d) => (d.id === updated.id ? updated : d))
    );
    onSaveStateChange("saving");
    window.setTimeout(async () => {
      try {
        await api.saveDeliverable(updated);
      } finally {
        onSaveStateChange("saved");
      }
    }, 350);
  };

  const jumpToArea = (area: PmTargetArea) => {
    if (area === "schedule") setTab("schedule");
    else if (area === "risks") setTab("risks");
    else if (area === "deliverable") setTab("deliverables");
    else if (area === "context") setShowContext(true);

    window.setTimeout(() => {
      const map: Record<PmTargetArea, React.RefObject<HTMLDivElement | null>> = {
        context: contextRef,
        deliverable: delivRef,
        schedule: schedRef,
        risks: risksRef,
      };
      map[area]?.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 60);
    setHighlighted(area);
    window.setTimeout(() => {
      setHighlighted((prev) => (prev === area ? null : prev));
    }, 1800);
  };

  const scheduledCost = tasks.reduce(
    (s, t) => s + (Number(t.estimated_cost) || 0),
    0
  );
  const requiredReserve =
    (project.baseline_budget * project.contingency_reserve_pct) / 100;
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
    <div className="flex-1 flex min-w-0 min-h-0">
      {/* Left: 5-Phase Process Group Navigator */}
      <aside className="w-64 shrink-0 bg-stone-50 border-r border-stone-200 flex flex-col min-h-0">
        <div className="px-4 py-3 border-b border-stone-200">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-stone-500">
            PMP Process Groups
          </span>
          <p className="text-[10px] text-stone-400">
            {deliverables.length} deliverables across 5 phases
          </p>
        </div>
        <div className="flex-1 overflow-y-auto p-2.5 space-y-3">
          {PMP_PHASES.map((phase) => {
            const items = deliverables.filter((d) => d.phase === phase.id);
            return (
              <div key={phase.id} className="space-y-1">
                <div className="px-2 py-1 flex items-center justify-between">
                  <span className="text-[11px] font-semibold text-stone-700">
                    {phase.label}
                  </span>
                  <button
                    type="button"
                    onClick={async () => {
                      const created = await api.saveDeliverable({
                        id: uuidv4(),
                        project_id: project.id,
                        phase: phase.id,
                        title: "New Deliverable",
                        owner: project.project_manager || "PM",
                        status: "not_started",
                        due_date: "",
                        constraints_notes: "",
                        content_markdown: "",
                        updated_at: new Date().toISOString(),
                      });
                      onDeliverablesChange([...deliverables, created]);
                      setActiveDelivId(created.id);
                    }}
                    className="p-0.5 rounded hover:bg-stone-200 text-stone-500"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
                {items.map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => setActiveDelivId(d.id)}
                    className={`w-full text-left px-2.5 py-2 rounded-md border text-xs ${
                      d.id === activeDelivId
                        ? "bg-amber-50 border-amber-300 shadow-2xs"
                        : "bg-white border-stone-200 hover:bg-stone-100"
                    }`}
                  >
                    <div className="flex items-start gap-2">
                      <div className="mt-0.5">
                        {d.status === "completed" ? (
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" />
                        ) : d.status === "at_risk" ? (
                          <AlertTriangle className="w-3.5 h-3.5 text-rose-600" />
                        ) : d.status === "in_review" ? (
                          <Clock className="w-3.5 h-3.5 text-amber-600" />
                        ) : d.status === "in_progress" ? (
                          <CircleDot className="w-3.5 h-3.5 text-sky-600" />
                        ) : (
                          <FileText className="w-3.5 h-3.5 text-stone-400" />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="font-medium text-stone-900 line-clamp-2">
                          {d.title}
                        </div>
                        <div className="text-[10px] text-stone-500 uppercase mt-0.5">
                          {d.status.replace(/_/g, " ")}
                        </div>
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            );
          })}
        </div>
      </aside>

      {/* Center: PMP Workbench */}
      <main className="flex-1 overflow-y-auto px-6 py-5 bg-stone-100/40 min-w-0">
        <div className="max-w-5xl mx-auto space-y-4">
          {/* Header Metrics & Shared Suite Context */}
          <div className="bg-white border border-stone-200 rounded-lg p-5 shadow-xs space-y-4">
            <div className="flex items-start justify-between gap-4 flex-wrap">
              <div>
                <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-900 text-[10px] font-semibold uppercase">
                  PMP Project Workbench
                </span>
                <h2 className="text-lg font-bold text-stone-900 mt-1">
                  {project.name}
                </h2>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
                <div className="px-3 py-2 rounded-md bg-stone-50 border border-stone-200">
                  <div className="text-[10px] text-stone-500 uppercase">
                    Scheduled Cost
                  </div>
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
                    {remainingHeadroom.toLocaleString()} /{" "}
                    {requiredReserve.toLocaleString()}
                  </div>
                </div>
                <div className="px-3 py-2 rounded-md bg-stone-50 border border-stone-200">
                  <div className="text-[10px] text-stone-500 uppercase">
                    WBS Progress
                  </div>
                  <div className="font-semibold text-stone-900">{avgProgress}%</div>
                </div>
                <div className="px-3 py-2 rounded-md bg-stone-50 border border-stone-200">
                  <div className="text-[10px] text-stone-500 uppercase">
                    High Risks
                  </div>
                  <div className="font-semibold text-rose-700">
                    {highRiskCount} open
                  </div>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs pt-2 border-t border-stone-100">
              <label className="space-y-0.5">
                <span className="text-[10px] text-stone-500 uppercase">
                  Project Manager
                </span>
                <input
                  type="text"
                  value={project.project_manager}
                  onChange={(e) =>
                    onProjectChange({ ...project, project_manager: e.target.value })
                  }
                  className="w-full rounded border border-stone-300 px-2 py-1"
                />
              </label>
              <label className="space-y-0.5">
                <span className="text-[10px] text-stone-500 uppercase">
                  Baseline Budget
                </span>
                <input
                  type="number"
                  value={project.baseline_budget}
                  onChange={(e) =>
                    onProjectChange({
                      ...project,
                      baseline_budget: Number(e.target.value) || 0,
                    })
                  }
                  className="w-full rounded border border-stone-300 px-2 py-1"
                />
              </label>
              <label className="space-y-0.5">
                <span className="text-[10px] text-stone-500 uppercase">
                  Reserve %
                </span>
                <input
                  type="number"
                  value={project.contingency_reserve_pct}
                  onChange={(e) =>
                    onProjectChange({
                      ...project,
                      contingency_reserve_pct: Number(e.target.value) || 0,
                    })
                  }
                  className="w-full rounded border border-stone-300 px-2 py-1"
                />
              </label>
              <label className="space-y-0.5">
                <span className="text-[10px] text-stone-500 uppercase">
                  Target End
                </span>
                <input
                  type="text"
                  value={project.target_end_date}
                  onChange={(e) =>
                    onProjectChange({ ...project, target_end_date: e.target.value })
                  }
                  className="w-full rounded border border-stone-300 px-2 py-1"
                />
              </label>
            </div>

            {/* Unified Suite Context Drawer */}
            <div
              ref={contextRef}
              className={`p-3 rounded-md border bg-amber-50/50 border-amber-200/80 text-xs space-y-2 transition-all duration-700 ${
                highlighted === "context" ? "ring-2 ring-amber-400" : ""
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-amber-950 font-medium">
                  Automatically grounded in <strong>{documents.length}</strong> Editor
                  doc(s) and <strong>{decisions.length}</strong> DecisionRoom record(s)
                </span>
                <button
                  type="button"
                  onClick={() => setShowContext((v) => !v)}
                  className="font-medium underline text-amber-900"
                >
                  {showContext ? "Hide Context" : "Inspect & Jump"}
                </button>
              </div>
              {showContext && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2 border-t border-amber-200/70">
                  <div className="space-y-1">
                    <div className="text-[10px] font-semibold uppercase text-stone-500">
                      Editor Documents
                    </div>
                    {documents.map((doc) => (
                      <div
                        key={doc.id}
                        className="p-2 rounded bg-white border border-amber-200 flex items-center justify-between gap-2"
                      >
                        <span className="truncate font-medium">{doc.title}</span>
                        <button
                          type="button"
                          onClick={() => onOpenInEditor(doc.id)}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-stone-300 hover:bg-stone-100 text-[11px] shrink-0"
                        >
                          <ExternalLink className="w-3 h-3" /> Open
                        </button>
                      </div>
                    ))}
                  </div>
                  <div className="space-y-1">
                    <div className="text-[10px] font-semibold uppercase text-stone-500">
                      DecisionRoom Records
                    </div>
                    {decisions.map((dec) => (
                      <div
                        key={dec.id}
                        className="p-2 rounded bg-white border border-amber-200 flex items-center justify-between gap-2"
                      >
                        <span className="truncate font-medium">{dec.title}</span>
                        <button
                          type="button"
                          onClick={() => onOpenInDecisionRoom(dec.id)}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-stone-300 hover:bg-stone-100 text-[11px] shrink-0"
                        >
                          <Scale className="w-3 h-3" /> Open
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
                    : "border-transparent text-stone-500"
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
                    : "border-transparent text-stone-500"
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
                    : "border-transparent text-stone-500"
                }`}
              >
                <AlertTriangle className="w-3.5 h-3.5" /> Risks & Assumptions (
                {risks.length})
              </button>
            </div>

            {tab === "deliverables" && (
              <div
                ref={delivRef}
                className={`p-6 space-y-4 transition-all duration-700 ${
                  highlighted === "deliverable" ? "ring-2 ring-amber-400 bg-amber-50/40" : ""
                }`}
              >
                {activeDeliv ? (
                  <>
                    <div className="flex items-start justify-between gap-3">
                      <input
                        type="text"
                        value={activeDeliv.title}
                        onChange={(e) =>
                          updateDeliverable({ ...activeDeliv, title: e.target.value })
                        }
                        className="flex-1 text-lg font-bold text-stone-900 bg-transparent focus:outline-none border-b border-transparent focus:border-amber-400"
                      />
                      <button
                        type="button"
                        onClick={async () => {
                          await api.deleteDeliverable(activeDeliv.id);
                          const next = deliverables.filter((d) => d.id !== activeDeliv.id);
                          onDeliverablesChange(next);
                          setActiveDelivId(next[0]?.id ?? null);
                        }}
                        className="p-1.5 rounded border border-stone-200 text-stone-400 hover:text-rose-600"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <RichMarkdownEditor
                      recordKey={activeDeliv.id}
                      markdown={activeDeliv.content_markdown}
                      onChange={(md) =>
                        updateDeliverable({ ...activeDeliv, content_markdown: md })
                      }
                    />
                  </>
                ) : (
                  <div className="text-center py-8 text-xs text-stone-400">
                    Select a deliverable from the left navigator.
                  </div>
                )}
              </div>
            )}

            {tab === "schedule" && (
              <div
                ref={schedRef}
                className={`p-5 space-y-4 transition-all duration-700 ${
                  highlighted === "schedule" ? "ring-2 ring-amber-400 bg-amber-50/40" : ""
                }`}
              >
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div className="inline-flex rounded-md border border-stone-300 bg-stone-50 p-0.5 text-xs">
                    <button
                      type="button"
                      onClick={() => setWbsViewMode("list")}
                      className={`px-2.5 py-1 rounded inline-flex items-center gap-1.5 font-medium ${
                        wbsViewMode === "list"
                          ? "bg-white text-stone-900 shadow-2xs"
                          : "text-stone-600"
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
                          : "text-stone-600"
                      }`}
                    >
                      <GitBranch className="w-3.5 h-3.5" /> Graphical WBS
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      const saved = await api.saveScheduleTask({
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
                      onTasksChange([...tasks, saved]);
                      setWbsViewMode("list");
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-stone-900 text-white text-xs"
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
                            onChange={async (e) => {
                              const saved = await api.saveScheduleTask({
                                ...t,
                                wbs_code: e.target.value,
                              });
                              onTasksChange(
                                tasks.map((x) => (x.id === saved.id ? saved : x))
                              );
                            }}
                            className="w-14 rounded border border-stone-300 bg-white px-2 py-1 font-mono font-semibold"
                          />
                          <input
                            type="text"
                            value={t.title}
                            onChange={async (e) => {
                              const saved = await api.saveScheduleTask({
                                ...t,
                                title: e.target.value,
                              });
                              onTasksChange(
                                tasks.map((x) => (x.id === saved.id ? saved : x))
                              );
                            }}
                            className="flex-1 rounded border border-stone-300 bg-white px-2.5 py-1 font-semibold"
                          />
                          <input
                            type="number"
                            value={t.estimated_cost}
                            onChange={async (e) => {
                              const saved = await api.saveScheduleTask({
                                ...t,
                                estimated_cost: Number(e.target.value) || 0,
                              });
                              onTasksChange(
                                tasks.map((x) => (x.id === saved.id ? saved : x))
                              );
                            }}
                            className="w-28 rounded border border-stone-300 bg-white px-2 py-1"
                            title="Estimated Cost"
                          />
                          <button
                            type="button"
                            onClick={async () => {
                              await api.deleteScheduleTask(t.id);
                              onTasksChange(tasks.filter((x) => x.id !== t.id));
                            }}
                            className="p-1 text-stone-400 hover:text-rose-600"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {tab === "risks" && (
              <div
                ref={risksRef}
                className={`p-5 space-y-4 transition-all duration-700 ${
                  highlighted === "risks" ? "ring-2 ring-amber-400 bg-amber-50/40" : ""
                }`}
              >
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div className="inline-flex rounded-md border border-stone-300 bg-stone-50 p-0.5 text-xs">
                    <button
                      type="button"
                      onClick={() => setRiskViewMode("list")}
                      className={`px-2.5 py-1 rounded inline-flex items-center gap-1.5 font-medium ${
                        riskViewMode === "list"
                          ? "bg-white text-stone-900 shadow-2xs"
                          : "text-stone-600"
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
                          : "text-stone-600"
                      }`}
                    >
                      <LayoutGrid className="w-3.5 h-3.5" /> Risk Matrix
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      const saved = await api.saveRiskItem({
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
                      onRisksChange([saved, ...risks]);
                      setRiskViewMode("list");
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-stone-900 text-white text-xs"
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
                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            value={r.title}
                            onChange={async (e) => {
                              const saved = await api.saveRiskItem({
                                ...r,
                                title: e.target.value,
                              });
                              onRisksChange(
                                risks.map((x) => (x.id === saved.id ? saved : x))
                              );
                            }}
                            className="flex-1 rounded border border-stone-300 bg-white px-2.5 py-1 font-semibold"
                          />
                          <button
                            type="button"
                            onClick={async () => {
                              await api.deleteRiskItem(r.id);
                              onRisksChange(risks.filter((x) => x.id !== r.id));
                            }}
                            className="p-1 text-stone-400 hover:text-rose-600"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </main>

      {/* Right: AI PM Challenger */}
      <aside className="w-96 shrink-0 bg-stone-50 border-l border-stone-200 flex flex-col min-h-0">
        <div className="px-4 py-3 border-b border-stone-200 bg-white space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-stone-600">
              AI PM Challenger
            </span>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-[10px] font-medium">
              <ShieldCheck className="w-3 h-3" /> Advisory Only
            </span>
          </div>

          <select
            value={challengeMode}
            onChange={(e) => setChallengeMode(e.target.value as PmChallengeType)}
            className="w-full rounded-md border border-stone-300 bg-white px-2.5 py-1.5 text-xs"
          >
            {CHALLENGE_MODES.map((m) => (
              <option key={m.value} value={m.value}>
                {m.label}
              </option>
            ))}
          </select>

          <button
            type="button"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              setError(null);
              try {
                await api.runPmChallenge(project, activeDelivId, challengeMode);
                setChallenges(await api.listPmChallenges(project.id));
              } catch (err) {
                setError(String(err));
              } finally {
                setBusy(false);
              }
            }}
            className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-md bg-stone-900 text-white text-xs font-medium hover:bg-stone-800 disabled:opacity-50"
          >
            {busy ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Play className="w-3.5 h-3.5" />
            )}
            {busy ? "Challenging…" : "Run PM Challenge"}
          </button>

          {error && (
            <div className="p-2 rounded bg-rose-50 border border-rose-200 text-[11px] text-rose-800 break-words">
              {error}
            </div>
          )}
        </div>

        <div className="flex border-b border-stone-200 bg-white text-xs">
          <button
            type="button"
            onClick={() => setRightTab("challenges")}
            className={`flex-1 py-2 font-medium inline-flex items-center justify-center gap-1.5 border-b-2 ${
              rightTab === "challenges"
                ? "border-amber-600 text-stone-900"
                : "border-transparent text-stone-500"
            }`}
          >
            <AlertTriangle className="w-3.5 h-3.5" />
            Challenges (
            {challenges.filter((c) => c.status === "open" || c.status === "saved").length})
          </button>
          <button
            type="button"
            onClick={() => setRightTab("chat")}
            className={`flex-1 py-2 font-medium inline-flex items-center justify-center gap-1.5 border-b-2 ${
              rightTab === "chat"
                ? "border-amber-600 text-stone-900"
                : "border-transparent text-stone-500"
            }`}
          >
            <MessageSquare className="w-3.5 h-3.5" />
            Sounding Board ({messages.length})
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
          {rightTab === "challenges" ? (
            challenges.map((c) => (
              <div
                key={c.id}
                className={`p-3 rounded-lg border text-xs space-y-1.5 ${
                  c.status === "addressed" || c.status === "dismissed"
                    ? "bg-stone-100/70 border-stone-200 opacity-70"
                    : "bg-white border-stone-200"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => jumpToArea(c.target_area)}
                    className="font-semibold text-stone-900 text-left hover:text-amber-800 hover:underline"
                  >
                    {c.title}
                  </button>
                  <span
                    className={`px-1.5 py-0.5 rounded text-[10px] font-medium uppercase shrink-0 ${
                      c.severity === "major"
                        ? "bg-rose-100 text-rose-800"
                        : c.severity === "moderate"
                        ? "bg-amber-100 text-amber-800"
                        : "bg-stone-100 text-stone-700"
                    }`}
                  >
                    {c.severity}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => jumpToArea(c.target_area)}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-800 hover:underline"
                >
                  <ArrowUpRight className="w-3 h-3" /> Jump to {c.target_area}
                </button>

                <p className="text-stone-700 leading-relaxed">{c.explanation}</p>

                {c.suggested_action && (
                  <div className="p-2 rounded bg-amber-50/70 border border-amber-200 text-amber-950 text-[11px] flex items-start gap-1.5">
                    <Lightbulb className="w-3.5 h-3.5 shrink-0 mt-0.5 text-amber-700" />
                    <div>
                      <strong>Advisory:</strong> {c.suggested_action}
                    </div>
                  </div>
                )}

                <div className="flex justify-end gap-2 pt-1 border-t border-stone-100 text-[11px]">
                  {(c.status === "open" || c.status === "saved") ? (
                    <>
                      <button
                        type="button"
                        onClick={async () => {
                          await api.updatePmChallengeStatus(c.id, "addressed");
                          setChallenges(await api.listPmChallenges(project.id));
                        }}
                        className="text-emerald-700 hover:underline font-medium"
                      >
                        Addressed
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await api.updatePmChallengeStatus(c.id, "dismissed");
                          setChallenges(await api.listPmChallenges(project.id));
                        }}
                        className="text-stone-500 hover:underline"
                      >
                        Dismiss
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={async () => {
                        await api.updatePmChallengeStatus(c.id, "open");
                        setChallenges(await api.listPmChallenges(project.id));
                      }}
                      className="text-stone-600 hover:underline"
                    >
                      Reopen
                    </button>
                  )}
                </div>
              </div>
            ))
          ) : (
            <div className="space-y-2">
              {messages.map((m) => (
                <div
                  key={m.id}
                  className={`p-2.5 rounded-lg text-xs ${
                    m.role === "user"
                      ? "bg-stone-800 text-white ml-6"
                      : "bg-white border border-stone-200 text-stone-800 mr-4"
                  }`}
                >
                  <div className="whitespace-pre-wrap">{m.content}</div>
                </div>
              ))}
            </div>
          )}
        </div>

        {rightTab === "chat" && (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const q = draftMsg.trim();
              if (!q || chatBusy) return;
              setDraftMsg("");
              setChatBusy(true);
              try {
                await api.sendPmMessage(project, q);
                setMessages(await api.listPmMessages(project.id));
              } catch (err) {
                setError(String(err));
              } finally {
                setChatBusy(false);
              }
            }}
            className="p-2.5 border-t border-stone-200 bg-white flex gap-2"
          >
            <input
              type="text"
              value={draftMsg}
              onChange={(e) => setDraftMsg(e.target.value)}
              placeholder="Ask PM sounding board…"
              className="flex-1 rounded-md border border-stone-300 px-2.5 py-1.5 text-xs"
            />
            <button
              type="submit"
              disabled={chatBusy || !draftMsg.trim()}
              className="px-2.5 py-1.5 rounded-md bg-stone-900 text-white text-xs disabled:opacity-50"
            >
              {chatBusy ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Send className="w-3.5 h-3.5" />
              )}
            </button>
          </form>
        )}
      </aside>
    </div>
  );
}
