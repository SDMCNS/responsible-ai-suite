import {
  FileText,
  Scale,
  Briefcase,
  FolderPlus,
  Sparkles,
  Settings,
  Trash2,
  DownloadCloud,
  ArrowRight,
  ShieldCheck,
} from "lucide-react";
import type { ProjectOverview, SuiteMode } from "../types/suite";

interface ProjectHubProps {
  overviews: ProjectOverview[];
  busy: boolean;
  importNotice: string | null;
  onOpenProject: (projectId: string, mode?: SuiteMode) => void;
  onCreateProject: () => void;
  onLoadSampleSuite: () => void;
  onImportLegacy: () => void;
  onDeleteProject: (projectId: string) => void;
  onOpenSettings: () => void;
}

export function ProjectHub({
  overviews,
  busy,
  importNotice,
  onOpenProject,
  onCreateProject,
  onLoadSampleSuite,
  onImportLegacy,
  onDeleteProject,
  onOpenSettings,
}: ProjectHubProps) {
  return (
    <div className="h-screen w-screen flex flex-col bg-stone-50 text-stone-900 overflow-hidden">
      {/* Header */}
      <header className="px-8 py-5 bg-white border-b border-stone-200 flex items-center justify-between gap-4 flex-wrap">
        <div className="flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-lg bg-stone-900 text-amber-400 flex items-center justify-center font-bold text-sm shadow-xs">
            R.ai
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-lg font-bold tracking-tight text-stone-900">
                Responsible.ai Suite
              </h1>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-[10px] font-medium">
                <ShieldCheck className="w-3 h-3" /> Local-First · Human Authority
              </span>
            </div>
            <p className="text-xs text-stone-500">
              AI judgement, human authority — accountable tools for writing, governance, and PMP delivery.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            disabled={busy}
            onClick={onCreateProject}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md bg-stone-900 text-white text-xs font-medium hover:bg-stone-800 disabled:opacity-50"
          >
            <FolderPlus className="w-3.5 h-3.5" /> New Project
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={onLoadSampleSuite}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md border border-amber-300 bg-amber-50 text-amber-950 text-xs font-medium hover:bg-amber-100 disabled:opacity-50"
          >
            <Sparkles className="w-3.5 h-3.5" /> Load Sample Projects (4)
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={onImportLegacy}
            title="Import projects from standalone Editor, DecisionRoom, and WorkFlow SQLite databases"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md border border-stone-300 bg-white text-stone-700 text-xs font-medium hover:bg-stone-100 disabled:opacity-50"
          >
            <DownloadCloud className="w-3.5 h-3.5" /> Import Legacy DBs
          </button>
          <button
            type="button"
            onClick={onOpenSettings}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md border border-stone-300 bg-white text-stone-700 text-xs font-medium hover:bg-stone-100"
          >
            <Settings className="w-3.5 h-3.5" /> Settings
          </button>
        </div>
      </header>

      {/* Main Hub Canvas */}
      <main className="flex-1 overflow-y-auto px-8 py-7">
        <div className="max-w-6xl mx-auto space-y-5">
          {importNotice && (
            <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-950">
              {importNotice}
            </div>
          )}

          <div className="flex items-center justify-between">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-stone-500">
              Unified Projects ({overviews.length})
            </h2>
            <span className="text-[11px] text-stone-400">
              Select a project to enter Editor, DecisionRoom, or WorkFlow
            </span>
          </div>

          {overviews.length === 0 ? (
            <div className="bg-white border border-dashed border-stone-300 rounded-xl p-12 text-center space-y-3">
              <div className="text-sm font-semibold text-stone-800">
                No Unified Projects Yet
              </div>
              <p className="text-xs text-stone-500 max-w-md mx-auto">
                Create a blank project, import your existing standalone Responsible.ai databases,
                or load the 4 coordinated sample projects across all three modes.
              </p>
              <div className="flex items-center justify-center gap-2 pt-2">
                <button
                  type="button"
                  onClick={onCreateProject}
                  className="px-4 py-2 rounded-md bg-stone-900 text-white text-xs font-medium hover:bg-stone-800"
                >
                  + New Project
                </button>
                <button
                  type="button"
                  onClick={onLoadSampleSuite}
                  className="px-4 py-2 rounded-md border border-amber-300 bg-amber-50 text-amber-950 text-xs font-medium hover:bg-amber-100"
                >
                  Load Sample Projects (4)
                </button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {overviews.map((ov) => {
                const p = ov.project;
                return (
                  <div
                    key={p.id}
                    className="bg-white border border-stone-200 rounded-xl p-5 shadow-xs hover:border-amber-300 transition-colors flex flex-col justify-between gap-4"
                  >
                    <div className="space-y-2">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <h3 className="text-base font-bold text-stone-900 truncate">
                            {p.name}
                          </h3>
                          <p className="text-[11px] text-stone-500 mt-0.5">
                            PM: {p.project_manager || "Unassigned"} · Sponsor:{" "}
                            {p.sponsor || "Unassigned"}
                            {p.baseline_budget > 0
                              ? ` · Budget: ${p.baseline_budget.toLocaleString()}`
                              : ""}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => onDeleteProject(p.id)}
                          title="Delete Project"
                          className="p-1.5 rounded text-stone-400 hover:text-rose-600 hover:bg-rose-50 shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      {p.description && (
                        <p className="text-xs text-stone-600 line-clamp-2">
                          {p.description}
                        </p>
                      )}
                    </div>

                    {/* Three-Mode Summary Pills */}
                    <div className="grid grid-cols-3 gap-2 text-xs">
                      <button
                        type="button"
                        onClick={() => onOpenProject(p.id, "editor")}
                        className="p-2.5 rounded-lg border border-stone-200 bg-stone-50/70 hover:bg-amber-50 hover:border-amber-300 text-left transition-colors"
                      >
                        <div className="flex items-center gap-1.5 font-semibold text-stone-800">
                          <FileText className="w-3.5 h-3.5 text-sky-700" />
                          Editor
                        </div>
                        <div className="mt-1 text-[11px] text-stone-600">
                          {ov.doc_count} doc(s)
                        </div>
                        <div className="text-[10px] text-stone-500">
                          {ov.open_editor_items} open review(s)
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => onOpenProject(p.id, "decision")}
                        className="p-2.5 rounded-lg border border-stone-200 bg-stone-50/70 hover:bg-amber-50 hover:border-amber-300 text-left transition-colors"
                      >
                        <div className="flex items-center gap-1.5 font-semibold text-stone-800">
                          <Scale className="w-3.5 h-3.5 text-amber-700" />
                          DecisionRoom
                        </div>
                        <div className="mt-1 text-[11px] text-stone-600">
                          {ov.decision_count} decision(s)
                        </div>
                        <div className="text-[10px] text-rose-700">
                          {ov.challenged_decisions} challenged
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => onOpenProject(p.id, "workflow")}
                        className="p-2.5 rounded-lg border border-stone-200 bg-stone-50/70 hover:bg-amber-50 hover:border-amber-300 text-left transition-colors"
                      >
                        <div className="flex items-center gap-1.5 font-semibold text-stone-800">
                          <Briefcase className="w-3.5 h-3.5 text-emerald-700" />
                          WorkFlow
                        </div>
                        <div className="mt-1 text-[11px] text-stone-600">
                          {ov.avg_progress_pct}% WBS ({ov.task_count})
                        </div>
                        <div className="text-[10px] text-rose-700">
                          {ov.open_high_risks} high risk(s)
                        </div>
                      </button>
                    </div>

                    <div className="pt-2 border-t border-stone-100 flex items-center justify-between text-xs">
                      <span className="text-[11px] text-stone-400">
                        Last mode:{" "}
                        <strong className="text-stone-600 uppercase">
                          {p.last_active_mode}
                        </strong>
                      </span>
                      <button
                        type="button"
                        onClick={() => onOpenProject(p.id, p.last_active_mode)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md bg-stone-900 text-white text-xs font-medium hover:bg-stone-800"
                      >
                        Open Project <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
