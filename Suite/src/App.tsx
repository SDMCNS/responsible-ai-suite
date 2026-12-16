import { useCallback, useEffect, useState } from "react";
import { save } from "@tauri-apps/plugin-dialog";
import { v4 as uuidv4 } from "uuid";
import { api } from "./services/api";
import {
  createAllSampleSuiteBundles,
  createDecisionFromTemplate,
  PMP_PHASES,
} from "./data/sampleSuite";
import type {
  DecisionRecord,
  PmpDeliverable,
  ProjectOverview,
  RiskItem,
  ScheduleTask,
  SuiteDocument,
  SuiteMode,
  SuiteSectionLink,
  UnifiedProject,
} from "./types/suite";
import { ProjectHub } from "./components/ProjectHub";
import { TopBar } from "./components/TopBar";
import { EditorMode } from "./components/editor/EditorMode";
import { DecisionRoomMode } from "./components/decision/DecisionRoomMode";
import { WorkFlowMode } from "./components/workflow/WorkFlowMode";
import { SettingsModal } from "./components/shared/SettingsModal";

export function App() {
  const [overviews, setOverviews] = useState<ProjectOverview[]>([]);
  const [activeProject, setActiveProject] = useState<UnifiedProject | null>(null);
  const [activeMode, setActiveMode] = useState<SuiteMode>("editor");

  const [documents, setDocuments] = useState<SuiteDocument[]>([]);
  const [sectionLinks, setSectionLinks] = useState<SuiteSectionLink[]>([]);
  const [decisions, setDecisions] = useState<DecisionRecord[]>([]);
  const [deliverables, setDeliverables] = useState<PmpDeliverable[]>([]);
  const [tasks, setTasks] = useState<ScheduleTask[]>([]);
  const [risks, setRisks] = useState<RiskItem[]>([]);

  const [targetDocId, setTargetDocId] = useState<string | null>(null);
  const [targetDecisionId, setTargetDecisionId] = useState<string | null>(null);

  const [hubBusy, setHubBusy] = useState(false);
  const [importNotice, setImportNotice] = useState<string | null>(null);
  const [saveState, setSaveState] = useState<"saved" | "saving">("saved");
  const [showSettings, setShowSettings] = useState(false);

  const refreshOverviews = useCallback(async () => {
    const list = await api.listProjectOverviews();
    setOverviews(list);
    return list;
  }, []);

  useEffect(() => {
    refreshOverviews().catch(() => {});
  }, [refreshOverviews]);

  const openProject = async (projectId: string, modeOverride?: SuiteMode) => {
    const ov = overviews.find((o) => o.project.id === projectId);
    if (!ov) return;
    const proj = ov.project;
    const nextMode = modeOverride ?? proj.last_active_mode ?? "editor";

    const [docs, links, decs, delivs, tks, rsks] = await Promise.all([
      api.listDocuments(proj.id),
      api.listSectionLinks(proj.id),
      api.listDecisions(proj.id),
      api.listDeliverables(proj.id),
      api.listScheduleTasks(proj.id),
      api.listRiskItems(proj.id),
    ]);

    setDocuments(docs);
    setSectionLinks(links);
    setDecisions(decs);
    setDeliverables(delivs);
    setTasks(tks);
    setRisks(rsks);
    setTargetDocId(null);
    setTargetDecisionId(null);
    setActiveMode(nextMode);
    setActiveProject({ ...proj, last_active_mode: nextMode });
  };

  const handleExitToHub = async () => {
    if (activeProject) {
      await api
        .saveProject({ ...activeProject, last_active_mode: activeMode })
        .catch(() => {});
    }
    setActiveProject(null);
    await refreshOverviews();
  };

  const handleSwitchMode = async (nextMode: SuiteMode) => {
    setActiveMode(nextMode);
    if (activeProject) {
      const updated = { ...activeProject, last_active_mode: nextMode };
      setActiveProject(updated);
      await api.saveProject(updated).catch(() => {});
    }
  };

  const handleCreateProject = async () => {
    setHubBusy(true);
    try {
      const now = new Date().toISOString();
      const id = uuidv4();
      const proj = await api.saveProject({
        id,
        name: `New Project (${overviews.length + 1})`,
        description: "",
        project_manager: "Project Manager",
        sponsor: "Sponsor",
        baseline_budget: 1000000,
        contingency_reserve_pct: 10,
        start_date: now.slice(0, 10),
        target_end_date: "",
        last_active_mode: "editor",
        created_at: now,
        updated_at: now,
      });

      await api.saveDocument({
        id: uuidv4(),
        project_id: id,
        title: "Project Proposal",
        content_markdown: "# Executive Summary\n",
        objective: "",
        audience: "",
        alignment_notes: "",
        word_count: 2,
        updated_at: now,
      });

      await api.saveDecision(
        createDecisionFromTemplate(id, "pmp_pitch_business_case", "1. Business Case Gate")
      );

      for (const ph of PMP_PHASES) {
        await api.saveDeliverable({
          id: uuidv4(),
          project_id: id,
          phase: ph.id,
          title: `${ph.label} Deliverable`,
          owner: "Project Manager",
          status: "not_started",
          due_date: "",
          constraints_notes: "",
          content_markdown: "",
          updated_at: now,
        });
      }

      const list = await refreshOverviews();
      const createdOv = list.find((o) => o.project.id === proj.id);
      if (createdOv) {
        setActiveProject(createdOv.project);
        setDocuments(await api.listDocuments(id));
        setSectionLinks([]);
        setDecisions(await api.listDecisions(id));
        setDeliverables(await api.listDeliverables(id));
        setTasks([]);
        setRisks([]);
        setActiveMode("editor");
      }
    } finally {
      setHubBusy(false);
    }
  };

  const handleLoadSampleSuite = async () => {
    setHubBusy(true);
    setImportNotice(null);
    try {
      const existingNames = new Set(
        overviews.map((o) => o.project.name.trim().toLowerCase())
      );
      const bundles = createAllSampleSuiteBundles();
      let added = 0;
      for (const bundle of bundles) {
        if (existingNames.has(bundle.project.name.trim().toLowerCase())) {
          continue;
        }
        await api.saveProject(bundle.project);
        for (const d of bundle.documents) await api.saveDocument(d);
        for (const l of bundle.sectionLinks) await api.saveSectionLink(l);
        for (const dec of bundle.decisions) await api.saveDecision(dec);
        for (const deliv of bundle.deliverables) await api.saveDeliverable(deliv);
        for (const t of bundle.tasks) await api.saveScheduleTask(t);
        for (const r of bundle.risks) await api.saveRiskItem(r);
        added++;
      }
      await refreshOverviews();
      setImportNotice(
        added > 0
          ? `Loaded ${added} sample project(s) across Editor, DecisionRoom, and WorkFlow.`
          : "All 4 sample projects are already loaded."
      );
    } finally {
      setHubBusy(false);
    }
  };

  const handleImportLegacy = async () => {
    setHubBusy(true);
    try {
      const count = await api.importLegacyProjects();
      await refreshOverviews();
      setImportNotice(
        count > 0
          ? `Imported ${count} project(s) from standalone Responsible.ai databases.`
          : "No standalone WorkFlow/Editor/DecisionRoom projects found to import."
      );
    } catch (err) {
      setImportNotice(`Import failed: ${String(err)}`);
    } finally {
      setHubBusy(false);
    }
  };

  const handleExportProjectMarkdown = async () => {
    if (!activeProject) return;
    const path = await save({
      defaultPath: `${activeProject.name.replace(/[^a-z0-9-_]+/gi, "_")}_Suite.md`,
      filters: [{ name: "Markdown", extensions: ["md"] }],
    });
    if (!path) return;

    const md = [
      `# ${activeProject.name}`,
      `- **Project Manager:** ${activeProject.project_manager}`,
      `- **Sponsor:** ${activeProject.sponsor}`,
      `- **Baseline Budget:** ${activeProject.baseline_budget.toLocaleString()} (${activeProject.contingency_reserve_pct}% Reserve)`,
      "",
      `## 1. Editorial Documents`,
      ...documents.map((d) => `### ${d.title}\n${d.content_markdown}\n`),
      `## 2. Governance Decisions`,
      ...decisions.map(
        (dec) =>
          `### ${dec.title} (${dec.status})\n**Summary:** ${dec.summary}\n\n**Dissent:** ${dec.dissent_markdown}\n\n**Final Human Decision:** ${dec.final_decision_markdown}\n`
      ),
      `## 3. PMP Deliverables & WBS`,
      ...deliverables.map((d) => `- **[${d.phase}] ${d.title}** (${d.status})`),
      ...tasks.map(
        (t) =>
          `- **WBS ${t.wbs_code} ${t.title}** (${t.duration_days}d | Cost: ${t.estimated_cost.toLocaleString()} | ${t.progress_pct}%)`
      ),
      "",
      `## 4. Risks & Assumptions`,
      ...risks.map(
        (r) =>
          `- **[${r.category}] ${r.title}** (P:${r.probability}/I:${r.impact} | Exposure: ${r.cost_exposure.toLocaleString()})`
      ),
    ].join("\n");

    const { writeTextFile } = await import("@tauri-apps/plugin-fs");
    await writeTextFile(path, md);
  };

  return (
    <>
      {!activeProject ? (
        <ProjectHub
          overviews={overviews}
          busy={hubBusy}
          importNotice={importNotice}
          onOpenProject={openProject}
          onCreateProject={handleCreateProject}
          onLoadSampleSuite={handleLoadSampleSuite}
          onImportLegacy={handleImportLegacy}
          onDeleteProject={async (id) => {
            await api.deleteProject(id);
            await refreshOverviews();
          }}
          onOpenSettings={() => setShowSettings(true)}
        />
      ) : (
        <div className="h-screen w-screen flex flex-col bg-stone-50 text-stone-900 overflow-hidden">
          <TopBar
            project={activeProject}
            mode={activeMode}
            saveState={saveState}
            onExitToHub={handleExitToHub}
            onSwitchMode={handleSwitchMode}
            onExportCurrent={handleExportProjectMarkdown}
            onOpenSettings={() => setShowSettings(true)}
          />

          <div className="flex-1 flex min-h-0">
            {activeMode === "editor" && (
              <EditorMode
                project={activeProject}
                documents={documents}
                sectionLinks={sectionLinks}
                initialDocumentId={targetDocId}
                onDocumentsChange={setDocuments}
                onSectionLinksChange={setSectionLinks}
                onSaveStateChange={setSaveState}
              />
            )}

            {activeMode === "decision" && (
              <DecisionRoomMode
                project={activeProject}
                decisions={decisions}
                documents={documents}
                initialDecisionId={targetDecisionId}
                onDecisionsChange={setDecisions}
                onOpenInEditor={(docId) => {
                  setTargetDocId(docId);
                  handleSwitchMode("editor");
                }}
                onSaveStateChange={setSaveState}
              />
            )}

            {activeMode === "workflow" && (
              <WorkFlowMode
                project={activeProject}
                deliverables={deliverables}
                tasks={tasks}
                risks={risks}
                documents={documents}
                decisions={decisions}
                onProjectChange={(updated) => {
                  setActiveProject(updated);
                  setSaveState("saving");
                  window.setTimeout(async () => {
                    try {
                      await api.saveProject(updated);
                    } finally {
                      setSaveState("saved");
                    }
                  }, 350);
                }}
                onDeliverablesChange={setDeliverables}
                onTasksChange={setTasks}
                onRisksChange={setRisks}
                onOpenInEditor={(docId) => {
                  setTargetDocId(docId);
                  handleSwitchMode("editor");
                }}
                onOpenInDecisionRoom={(decId) => {
                  setTargetDecisionId(decId);
                  handleSwitchMode("decision");
                }}
                onSaveStateChange={setSaveState}
              />
            )}
          </div>
        </div>
      )}

      <SettingsModal
        open={showSettings}
        onClose={() => setShowSettings(false)}
        onSaved={() => {
          refreshOverviews().catch(() => {});
        }}
      />
    </>
  );
}
