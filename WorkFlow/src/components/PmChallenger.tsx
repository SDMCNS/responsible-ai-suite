import { useState } from "react";
import {
  ShieldCheck,
  Play,
  Loader2,
  MessageSquare,
  AlertTriangle,
  Send,
  ArrowUpRight,
  Lightbulb,
} from "lucide-react";
import type {
  PmChallenge,
  PmChallengeType,
  PmMessage,
  PmTargetArea,
} from "../types/workflow";

interface PmChallengerProps {
  challenges: PmChallenge[];
  messages: PmMessage[];
  busy: boolean;
  messageBusy: boolean;
  lastError: string | null;
  onRunChallenge: (type: PmChallengeType) => Promise<void>;
  onUpdateChallengeStatus: (id: string, status: string) => Promise<void>;
  onJumpToArea: (area: PmTargetArea) => void;
  onSendMessage: (text: string) => Promise<void>;
}

const CHALLENGE_MODES: Array<{ value: PmChallengeType; label: string }> = [
  { value: "risk_assumption_challenge", label: "Risk & Assumption Challenge" },
  { value: "schedule_suggestion_review", label: "Schedule & Sequencing Advisory" },
  { value: "cost_resource_challenge", label: "Cost, Resourcing & Time Challenge" },
  { value: "pmp_phase_gate_audit", label: "PMP Phase & Deliverable Gate Audit" },
];

const AREA_LABELS: Record<PmTargetArea, string> = {
  deliverable: "Deliverables & Constraints",
  schedule: "WBS & Schedule",
  risks: "Risks & Assumptions",
  context: "Linked Context",
};

export function PmChallenger({
  challenges,
  messages,
  busy,
  messageBusy,
  lastError,
  onRunChallenge,
  onUpdateChallengeStatus,
  onJumpToArea,
  onSendMessage,
}: PmChallengerProps) {
  const [selectedMode, setSelectedMode] = useState<PmChallengeType>(
    "risk_assumption_challenge"
  );
  const [tab, setTab] = useState<"challenges" | "deliberate">("challenges");
  const [draftMsg, setDraftMsg] = useState("");

  const openCount = challenges.filter(
    (c) => c.status === "open" || c.status === "saved"
  ).length;

  return (
    <div className="h-full flex flex-col bg-stone-50 border-l border-stone-200">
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
          value={selectedMode}
          onChange={(e) => setSelectedMode(e.target.value as PmChallengeType)}
          className="w-full rounded-md border border-stone-300 bg-white px-2.5 py-1.5 text-xs text-stone-800"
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
          onClick={() => onRunChallenge(selectedMode)}
          className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-md bg-stone-900 text-white text-xs font-medium hover:bg-stone-800 disabled:opacity-50"
        >
          {busy ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <Play className="w-3.5 h-3.5" />
          )}
          {busy ? "Challenging Assumptions…" : "Run PM Challenge"}
        </button>

        {lastError && (
          <div className="p-2 rounded bg-rose-50 border border-rose-200 text-[11px] text-rose-800 break-words">
            {lastError}
          </div>
        )}
      </div>

      {/* Tabs */}
      <div className="flex border-b border-stone-200 bg-white text-xs">
        <button
          type="button"
          onClick={() => setTab("challenges")}
          className={`flex-1 py-2 font-medium inline-flex items-center justify-center gap-1.5 border-b-2 ${
            tab === "challenges"
              ? "border-amber-600 text-stone-900"
              : "border-transparent text-stone-500 hover:text-stone-800"
          }`}
        >
          <AlertTriangle className="w-3.5 h-3.5" />
          Challenges ({openCount})
        </button>
        <button
          type="button"
          onClick={() => setTab("deliberate")}
          className={`flex-1 py-2 font-medium inline-flex items-center justify-center gap-1.5 border-b-2 ${
            tab === "deliberate"
              ? "border-amber-600 text-stone-900"
              : "border-transparent text-stone-500 hover:text-stone-800"
          }`}
        >
          <MessageSquare className="w-3.5 h-3.5" />
          PM Sounding Board ({messages.length})
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
        {tab === "challenges" ? (
          challenges.length === 0 ? (
            <div className="text-center py-8 text-xs text-stone-400 px-3">
              Run a Risk & Assumption Challenge, Schedule Advisory, or Cost/Resource Challenge.
              AI never edits your plan automatically.
            </div>
          ) : (
            challenges.map((c) => {
              const areaLabel = AREA_LABELS[c.target_area] ?? "Deliverables & Constraints";
              return (
                <div
                  key={c.id}
                  className={`p-3 rounded-lg border text-xs space-y-1.5 ${
                    c.status === "addressed" || c.status === "dismissed"
                      ? "bg-stone-100/70 border-stone-200 opacity-70"
                      : c.status === "saved"
                      ? "bg-amber-50/40 border-amber-300"
                      : "bg-white border-stone-200"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => onJumpToArea(c.target_area)}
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

                  <div>
                    <button
                      type="button"
                      onClick={() => onJumpToArea(c.target_area)}
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-800 hover:text-amber-950 hover:underline"
                    >
                      <ArrowUpRight className="w-3 h-3" /> Jump to {areaLabel}
                    </button>
                  </div>

                  <p className="text-stone-700 leading-relaxed">{c.explanation}</p>

                  {c.evidence_gap && (
                    <div className="p-2 rounded bg-indigo-50/70 border border-indigo-200 text-indigo-950 text-[11px]">
                      <strong>Evidence Gap:</strong> {c.evidence_gap}
                    </div>
                  )}

                  {c.suggested_action && (
                    <div className="p-2 rounded bg-amber-50/70 border border-amber-200 text-amber-950 text-[11px] flex items-start gap-1.5">
                      <Lightbulb className="w-3.5 h-3.5 shrink-0 mt-0.5 text-amber-700" />
                      <div>
                        <strong>Advisory Suggestion:</strong> {c.suggested_action}
                      </div>
                    </div>
                  )}

                  <div className="flex items-center justify-end pt-1.5 border-t border-stone-100 gap-2.5">
                    {c.status === "open" && (
                      <button
                        type="button"
                        onClick={() => onUpdateChallengeStatus(c.id, "saved")}
                        className="text-[11px] text-amber-800 hover:underline"
                      >
                        Save
                      </button>
                    )}
                    {c.status === "open" || c.status === "saved" ? (
                      <>
                        <button
                          type="button"
                          onClick={() => onUpdateChallengeStatus(c.id, "addressed")}
                          className="text-[11px] text-emerald-700 hover:underline font-medium"
                        >
                          Addressed
                        </button>
                        <button
                          type="button"
                          onClick={() => onUpdateChallengeStatus(c.id, "dismissed")}
                          className="text-[11px] text-stone-500 hover:underline"
                        >
                          Dismiss
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onUpdateChallengeStatus(c.id, "open")}
                        className="text-[11px] text-stone-600 hover:underline"
                      >
                        Reopen
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )
        ) : (
          <div className="space-y-2.5">
            {messages.map((m) => (
              <div
                key={m.id}
                className={`p-2.5 rounded-lg text-xs leading-relaxed ${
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

      {tab === "deliberate" && (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const q = draftMsg.trim();
            if (!q || messageBusy) return;
            setDraftMsg("");
            await onSendMessage(q);
          }}
          className="p-2.5 border-t border-stone-200 bg-white flex gap-2"
        >
          <input
            type="text"
            value={draftMsg}
            onChange={(e) => setDraftMsg(e.target.value)}
            placeholder="Ask about schedule, cost, or risks…"
            className="flex-1 rounded-md border border-stone-300 px-2.5 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-amber-500"
          />
          <button
            type="submit"
            disabled={messageBusy || !draftMsg.trim()}
            className="px-2.5 py-1.5 rounded-md bg-stone-900 text-white text-xs hover:bg-stone-800 disabled:opacity-50"
          >
            {messageBusy ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Send className="w-3.5 h-3.5" />
            )}
          </button>
        </form>
      )}
    </div>
  );
}
