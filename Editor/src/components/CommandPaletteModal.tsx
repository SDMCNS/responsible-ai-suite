import { useMemo, useState } from "react";
import { Search, Target, Sparkles, BookOpen, BarChart3, Upload, X } from "lucide-react";
import type { DocumentSection, EditingScope } from "../types/editorial";

interface CommandPaletteModalProps {
  sections: DocumentSection[];
  onNavigateSection: (sec: DocumentSection) => void;
  onSetScope: (type: EditingScope["scope_type"], sectionId?: string) => void;
  onOpenModal: (modal: "search" | "context" | "dashboard" | "history" | "style" | "settings" | "importer") => void;
  onClose: () => void;
}

export function CommandPaletteModal({
  sections,
  onNavigateSection,
  onSetScope,
  onOpenModal,
  onClose,
}: CommandPaletteModalProps) {
  const [query, setQuery] = useState("");

  const commands = useMemo(() => {
    const base = [
      {
        id: "open-search",
        label: "Search Sections (BM25 / HyDE)",
        group: "Navigation",
        icon: Search,
        run: () => onOpenModal("search"),
      },
      {
        id: "open-importer",
        label: "Import Document (.doc, .docx, .md, .txt)",
        group: "Document",
        icon: Upload,
        run: () => onOpenModal("importer"),
      },
      {
        id: "open-context",
        label: "Open Editorial & Alignment Context",
        group: "Editorial",
        icon: BookOpen,
        run: () => onOpenModal("context"),
      },
      {
        id: "open-dashboard",
        label: "Open Editorial Dashboard",
        group: "Editorial",
        icon: BarChart3,
        run: () => onOpenModal("dashboard"),
      },
      {
        id: "scope-selection",
        label: "Set Editing Scope: Selection",
        group: "Scope",
        icon: Target,
        run: () => onSetScope("selection"),
      },
      {
        id: "scope-paragraph",
        label: "Set Editing Scope: Active Paragraph",
        group: "Scope",
        icon: Target,
        run: () => onSetScope("paragraph"),
      },
      {
        id: "scope-document",
        label: "Set Editing Scope: Complete Document",
        group: "Scope",
        icon: Target,
        run: () => onSetScope("document"),
      },
      ...sections.map((s) => ({
        id: `sec-${s.id}`,
        label: `Jump to Section: ${s.heading_text}`,
        group: "Sections",
        icon: Sparkles,
        run: () => {
          onNavigateSection(s);
          onSetScope("section", s.id);
        },
      })),
    ];

    const q = query.trim().toLowerCase();
    if (!q) return base;
    return base.filter(
      (c) => c.label.toLowerCase().includes(q) || c.group.toLowerCase().includes(q)
    );
  }, [query, sections, onNavigateSection, onSetScope, onOpenModal]);

  return (
    <div className="fixed inset-0 z-50 bg-stone-900/50 flex items-start justify-center pt-20 p-4">
      <div className="bg-white rounded-xl shadow-2xl border border-stone-200 w-full max-w-lg overflow-hidden">
        <div className="flex items-center gap-2 px-3 py-2.5 border-b border-stone-200">
          <Search className="w-4 h-4 text-stone-400" />
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Type a command or section name…"
            className="flex-1 text-xs focus:outline-none"
          />
          <button type="button" onClick={onClose} className="p-1 rounded hover:bg-stone-100">
            <X className="w-3.5 h-3.5 text-stone-500" />
          </button>
        </div>

        <div className="max-h-80 overflow-y-auto divide-y divide-stone-100">
          {commands.map((cmd) => {
            const Icon = cmd.icon;
            return (
              <button
                key={cmd.id}
                type="button"
                onClick={() => {
                  cmd.run();
                  onClose();
                }}
                className="w-full px-3.5 py-2 text-left flex items-center justify-between hover:bg-amber-50 text-xs"
              >
                <span className="inline-flex items-center gap-2 text-stone-800">
                  <Icon className="w-3.5 h-3.5 text-stone-500" />
                  {cmd.label}
                </span>
                <span className="text-[10px] text-stone-400 uppercase">{cmd.group}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
