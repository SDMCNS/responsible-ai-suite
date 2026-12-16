import { useState } from "react";
import { X, FileCheck2 } from "lucide-react";
import { GOVERNANCE_TEMPLATES } from "../data/templates";
import type { GovernanceTemplateType } from "../types/governance";

interface TemplatePickerModalProps {
  onSelectTemplate: (templateId: GovernanceTemplateType, title: string) => Promise<void>;
  onClose: () => void;
}

export function TemplatePickerModal({
  onSelectTemplate,
  onClose,
}: TemplatePickerModalProps) {
  const [selected, setSelected] = useState<GovernanceTemplateType>("pmp_pitch_business_case");
  const [title, setTitle] = useState("");
  const [busy, setBusy] = useState(false);

  return (
    <div className="fixed inset-0 z-50 bg-stone-900/50 flex items-center justify-center p-4">
      <div className="bg-white rounded-xl shadow-xl border border-stone-200 w-full max-w-2xl flex flex-col">
        <div className="px-5 py-3.5 border-b border-stone-200 flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold text-stone-900">
              New Governance Decision from Template
            </h2>
            <p className="text-xs text-stone-500">
              Best-practice governance templates with protected Dissent and Human Decision sections.
            </p>
          </div>
          <button type="button" onClick={onClose} className="p-1 rounded hover:bg-stone-100">
            <X className="w-4 h-4 text-stone-500" />
          </button>
        </div>

        <div className="p-5 space-y-4 text-xs">
          <label className="block space-y-1">
            <span className="font-medium text-stone-700">Decision Title</span>
            <input
              type="text"
              autoFocus
              placeholder="e.g., Phase 1 Procurement Gate Approval"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full rounded border border-stone-300 px-3 py-1.5"
            />
          </label>

          <div className="space-y-2">
            {GOVERNANCE_TEMPLATES.map((tpl) => (
              <button
                key={tpl.id}
                type="button"
                onClick={() => setSelected(tpl.id)}
                className={`w-full text-left p-3 rounded-lg border transition-colors ${
                  selected === tpl.id
                    ? "border-amber-500 bg-amber-50/70"
                    : "border-stone-200 hover:bg-stone-50"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="font-semibold text-stone-900 flex items-center gap-1.5">
                    <FileCheck2 className="w-3.5 h-3.5 text-amber-700" />
                    {tpl.name}
                  </div>
                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-stone-100 text-stone-600 font-medium">
                    {tpl.stage}
                  </span>
                </div>
                <div className="text-stone-600 mt-0.5">{tpl.subtitle}</div>
              </button>
            ))}
          </div>
        </div>

        <div className="px-5 py-3 border-t border-stone-200 flex justify-end gap-2 bg-stone-50 rounded-b-xl">
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1.5 rounded border border-stone-300 text-xs text-stone-700"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              try {
                await onSelectTemplate(selected, title.trim());
                onClose();
              } finally {
                setBusy(false);
              }
            }}
            className="px-3.5 py-1.5 rounded bg-stone-900 text-white text-xs font-medium hover:bg-stone-800"
          >
            Create Decision Record
          </button>
        </div>
      </div>
    </div>
  );
}
