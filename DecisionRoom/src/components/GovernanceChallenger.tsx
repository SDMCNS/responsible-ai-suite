import { useState } from "react";
import {
  ShieldCheck,
  Play,
  Loader2,
  MessageSquare,
  AlertTriangle,
  Send,
  BookmarkPlus,
  ArrowUpRight,
} from "lucide-react";
import type {
  ChallengeType,
  DecisionChallenge,
  GovernanceMessage,
} from "../types/governance";

export type DecisionSectionKey =
  | "summary"
  | "context"
  | "options"
  | "dissent"
  | "final_decision";

function resolveTargetSection(c: DecisionChallenge): {
  key: DecisionSectionKey;
  label: string;
} {
  if (c.challenge_type === "option_stress_test") {
    return { key: "options", label: "Options Considered" };
  }
  if (c.challenge_type === "dissent_audit") {
    return { key: "dissent", label: "Dissent & Minority Views" };
  }

  const text = `${c.title} ${c.explanation} ${c.evidence_gap ?? ""}`;
  if (/\b(dissent|minority|objection|abstention|counter-argument)\b/i.test(text)) {
    return { key: "dissent", label: "Dissent & Minority Views" };
  }
  if (/\b(option|options|alternative|trade-?off)\b/i.test(text)) {
    return { key: "options", label: "Options Considered" };
  }
  if (/\b(final decision|rationale|sign-?off|condition)\b/i.test(text)) {
    return { key: "final_decision", label: "Final Human Decision" };
  }
  if (/\b(summary)\b/i.test(text)) {
    return { key: "summary", label: "Decision Summary" };
  }

  return { key: "context", label: "Context & Evidence" };
}

interface GovernanceChallengerProps {
  challenges: DecisionChallenge[];
  messages: GovernanceMessage[];
  busy: boolean;
  messageBusy: boolean;
  lastError: string | null;
  onRunChallenge: (type: ChallengeType) => Promise<void>;
  onUpdateChallengeStatus: (id: string, status: string) => Promise<void>;
  onAddChallengeToDissent: (c: DecisionChallenge) => void;
  onJumpToSection: (section: DecisionSectionKey) => void;
  onSendMessage: (text: string) => Promise<void>;
}

const CHALLENGE_MODES: Array<{ value: ChallengeType; label: string }> = [
  { value: "pre_mortem", label: "Pre-Mortem Analysis (18-Month Failure)" },
  { value: "assumption_audit", label: "Assumption & Blind-Spot Audit" },
  { value: "option_stress_test", label: "Option Stress-Test" },
  { value: "dissent_audit", label: "Dissent & Minority-View Audit" },
  { value: "commitment_check", label: "Commitment & Editor Consistency Check" },
];

export function GovernanceChallenger({
  challenges,
  messages,
  busy,
  messageBusy,
  lastError,
  onRunChallenge,
  onUpdateChallengeStatus,
  onAddChallengeToDissent,
  onJumpToSection,
  onSendMessage,
}: GovernanceChallengerProps) {
  const [challengeType, setChallengeType] = useState<ChallengeType>("pre_mortem");
  const [tab, setTab] = useState<"challenges" | "deliberate">("challenges");
  const [chatInput, setChatInput] = useState("");

  const openCount = challenges.filter((c) => c.status === "open" || c.status === "saved").length;

  return (
    <div className="flex flex-col h-full bg-stone-50 border-l border-stone-200">
      <div className="p-3 border-b border-stone-200 bg-white space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wider text-stone-600">
            AI Governance Challenger
          </span>
          <span className="inline-flex items-center gap-1 text-[11px] text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full font-medium">
            <ShieldCheck className="w-3 h-3" /> Human Decides
          </span>
        </div>

        <select
          value={challengeType}
          onChange={(e) => setChallengeType(e.target.value as ChallengeType)}
          className="w-full rounded-md border border-stone-300 bg-white px-2.5 py-1.5 text-xs font-medium text-stone-800"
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
          onClick={() => onRunChallenge(challengeType)}
          className="w-full inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-md bg-stone-900 text-white text-xs font-medium hover:bg-stone-800 disabled:opacity-40"
        >
          {busy ? (
            <>
              <Loader2 className="w-3.5 h-3.5 animate-spin" /> Running Scrutiny…
            </>
          ) : (
            <>
              <Play className="w-3.5 h-3.5" /> Run Governance Challenge
            </>
          )}
        </button>

        {lastError && (
          <div className="p-2 rounded bg-rose-50 border border-rose-200 text-rose-800 text-[11px]">
            {lastError}
          </div>
        )}
      </div>

      <div className="grid grid-cols-2 border-b border-stone-200 bg-white text-xs font-medium">
        <button
          type="button"
          onClick={() => setTab("challenges")}
          className={`py-2 flex items-center justify-center gap-1 border-b-2 ${
            tab === "challenges"
              ? "border-amber-600 text-amber-900"
              : "border-transparent text-stone-500"
          }`}
        >
          <AlertTriangle className="w-3.5 h-3.5" /> Challenges ({openCount})
        </button>
        <button
          type="button"
          onClick={() => setTab("deliberate")}
          className={`py-2 flex items-center justify-center gap-1 border-b-2 ${
            tab === "deliberate"
              ? "border-amber-600 text-amber-900"
              : "border-transparent text-stone-500"
          }`}
        >
          <MessageSquare className="w-3.5 h-3.5" /> Deliberate ({messages.length})
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-3">
        {tab === "challenges" ? (
          challenges.length === 0 ? (
            <div className="text-center py-8 text-xs text-stone-400">
              Run a Pre-Mortem, Assumption Audit, or Commitment Check to stress-test this decision.
            </div>
          ) : (
            challenges.map((c) => {
              const target = resolveTargetSection(c);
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
                    onClick={() => onJumpToSection(target.key)}
                    title={`Jump to ${target.label}`}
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
                    onClick={() => onJumpToSection(target.key)}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-800 hover:text-amber-950 hover:underline"
                  >
                    <ArrowUpRight className="w-3 h-3" /> Jump to {target.label}
                  </button>
                </div>

                <p className="text-stone-700 leading-relaxed">{c.explanation}</p>

                {c.evidence_gap && (
                  <div className="p-2 rounded bg-indigo-50/70 border border-indigo-200 text-indigo-950 text-[11px]">
                    <strong>Evidence Gap:</strong> {c.evidence_gap}
                  </div>
                )}

                <div className="flex items-center justify-between pt-1.5 border-t border-stone-100 gap-2 flex-wrap">
                  <button
                    type="button"
                    onClick={() => onAddChallengeToDissent(c)}
                    className="inline-flex items-center gap-1 text-[11px] text-rose-800 hover:underline"
                  >
                    <BookmarkPlus className="w-3 h-3" /> Log in Dissent
                  </button>

                  <div className="flex items-center gap-2">
                    {c.status === "open" && (
                      <button
                        type="button"
                        onClick={() => onUpdateChallengeStatus(c.id, "saved")}
                        className="text-[11px] text-amber-800 hover:underline"
                      >
                        Save
                      </button>
                    )}
                    {(c.status === "open" || c.status === "saved") ? (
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
              </div>
              );
            })
          )
        ) : (
          <div className="flex flex-col h-full justify-between space-y-3">
            <div className="space-y-2.5 flex-1">
              {messages.map((m) => (
                <div
                  key={m.id}
                  className={`p-2.5 rounded-lg text-xs leading-relaxed ${
                    m.role === "user"
                      ? "bg-amber-50 border border-amber-200 text-stone-900 ml-4"
                      : "bg-white border border-stone-200 text-stone-800 mr-4"
                  }`}
                >
                  <div className="text-[10px] font-semibold uppercase text-stone-400 mb-1">
                    {m.role === "user" ? "Decision-Maker" : `Challenger (${m.model_id ?? "AI"})`}
                  </div>
                  <div className="whitespace-pre-wrap">{m.content}</div>
                </div>
              ))}
            </div>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!chatInput.trim() || messageBusy) return;
                const t = chatInput.trim();
                setChatInput("");
                await onSendMessage(t);
              }}
              className="pt-2 border-t border-stone-200 space-y-1.5"
            >
              <textarea
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                rows={2}
                placeholder="Ask a deliberation question…"
                className="w-full rounded-md border border-stone-300 bg-white p-2 text-xs"
              />
              <button
                type="submit"
                disabled={messageBusy || !chatInput.trim()}
                className="w-full inline-flex items-center justify-center gap-1.5 py-1.5 px-3 rounded bg-stone-900 text-white text-xs font-medium disabled:opacity-40"
              >
                {messageBusy ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Send className="w-3.5 h-3.5" />
                )}
                Ask Sounding Board
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
