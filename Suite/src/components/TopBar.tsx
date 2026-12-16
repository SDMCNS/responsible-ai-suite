import {
  ArrowLeft,
  FileText,
  Scale,
  Briefcase,
  CheckCircle2,
  Loader2,
  Download,
  Settings,
} from "lucide-react";
import type { SuiteMode, UnifiedProject } from "../types/suite";

interface TopBarProps {
  project: UnifiedProject;
  mode: SuiteMode;
  saveState: "saved" | "saving";
  onExitToHub: () => void;
  onSwitchMode: (mode: SuiteMode) => void;
  onExportCurrent: () => void;
  onOpenSettings: () => void;
}

export function TopBar({
  project,
  mode,
  saveState,
  onExitToHub,
  onSwitchMode,
  onExportCurrent,
  onOpenSettings,
}: TopBarProps) {
  return (
    <header className="h-12 shrink-0 px-4 border-b border-stone-200 bg-white flex items-center justify-between gap-3">
      {/* Left: Back to Hub + Active Project */}
      <div className="flex items-center gap-2.5 min-w-0">
        <button
          type="button"
          onClick={onExitToHub}
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-stone-300 bg-stone-50 text-xs font-medium text-stone-700 hover:bg-stone-100 shrink-0"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> Projects
        </button>

        <div className="h-5 w-px bg-stone-200 shrink-0" />

        <div className="flex items-center gap-2 min-w-0">
          <div className="w-6 h-6 rounded bg-stone-900 text-amber-400 flex items-center justify-center font-bold text-[10px] shrink-0">
            R.ai
          </div>
          <span className="font-semibold text-sm text-stone-900 truncate max-w-[240px]">
            {project.name}
          </span>
        </div>
      </div>

      {/* Center: Mode Switcher */}
      <div className="inline-flex rounded-lg border border-stone-200 bg-stone-100 p-0.5 text-xs shrink-0">
        <button
          type="button"
          onClick={() => onSwitchMode("editor")}
          className={`px-3 py-1 rounded-md inline-flex items-center gap-1.5 font-medium transition-colors ${
            mode === "editor"
              ? "bg-white text-stone-900 shadow-2xs"
              : "text-stone-600 hover:text-stone-900"
          }`}
        >
          <FileText className="w-3.5 h-3.5 text-sky-700" />
          Editor
        </button>
        <button
          type="button"
          onClick={() => onSwitchMode("decision")}
          className={`px-3 py-1 rounded-md inline-flex items-center gap-1.5 font-medium transition-colors ${
            mode === "decision"
              ? "bg-white text-stone-900 shadow-2xs"
              : "text-stone-600 hover:text-stone-900"
          }`}
        >
          <Scale className="w-3.5 h-3.5 text-amber-700" />
          DecisionRoom
        </button>
        <button
          type="button"
          onClick={() => onSwitchMode("workflow")}
          className={`px-3 py-1 rounded-md inline-flex items-center gap-1.5 font-medium transition-colors ${
            mode === "workflow"
              ? "bg-white text-stone-900 shadow-2xs"
              : "text-stone-600 hover:text-stone-900"
          }`}
        >
          <Briefcase className="w-3.5 h-3.5 text-emerald-700" />
          WorkFlow
        </button>
      </div>

      {/* Right: Save State + Export + Settings */}
      <div className="flex items-center gap-2 text-xs shrink-0">
        <span className="inline-flex items-center gap-1 text-[11px] text-stone-500 mr-1">
          {saveState === "saving" ? (
            <>
              <Loader2 className="w-3 h-3 animate-spin" /> Saving…
            </>
          ) : (
            <>
              <CheckCircle2 className="w-3 h-3 text-emerald-600" /> Saved
            </>
          )}
        </span>

        <button
          type="button"
          onClick={onExportCurrent}
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-stone-300 hover:bg-stone-100"
        >
          <Download className="w-3.5 h-3.5" /> Export .md
        </button>

        <button
          type="button"
          onClick={onOpenSettings}
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-stone-300 hover:bg-stone-100"
        >
          <Settings className="w-3.5 h-3.5" /> Settings
        </button>
      </div>
    </header>
  );
}
