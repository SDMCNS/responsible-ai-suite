import { useEffect, useRef, useState } from "react";
import { marked } from "marked";
import {
  Plus,
  Trash2,
  CheckCircle2,
  Play,
  Loader2,
  MessageSquare,
  AlertTriangle,
  Send,
  BookmarkPlus,
  ArrowUpRight,
  BookOpen,
  X,
  ShieldCheck,
  ExternalLink,
  FileText,
} from "lucide-react";
import { v4 as uuidv4 } from "uuid";
import { api } from "../../services/api";
import {
  createDecisionFromTemplate,
  GOVERNANCE_TEMPLATES,
} from "../../data/sampleSuite";
import { RichMarkdownEditor } from "../shared/RichMarkdownEditor";
import type {
  DecisionChallenge,
  DecisionChallengeType,
  DecisionOption,
  DecisionRecord,
  DecisionStatus,
  GovernanceMessage,
  SuiteDocument,
  UnifiedProject,
} from "../../types/suite";

type SectionKey = "summary" | "context" | "options" | "dissent" | "final_decision";

interface DecisionRoomModeProps {
  project: UnifiedProject;
  decisions: DecisionRecord[];
  documents: SuiteDocument[];
  initialDecisionId?: string | null;
  onDecisionsChange: (decs: DecisionRecord[]) => void;
  onOpenInEditor: (docId: string) => void;
  onSaveStateChange: (s: "saved" | "saving") => void;
}

const CHALLENGE_MODES: Array<{ value: DecisionChallengeType; label: string }> = [
  { value: "pre_mortem", label: "Pre-Mortem Analysis (18-Month Failure)" },
  { value: "assumption_audit", label: "Assumption & Blind-Spot Audit" },
  { value: "option_stress_test", label: "Option Stress-Test" },
  { value: "dissent_audit", label: "Dissent & Minority-View Audit" },
  { value: "commitment_check", label: "Project & Editor Consistency Check" },
];

function resolveSection(c: DecisionChallenge): { key: SectionKey; label: string } {
  if (c.challenge_type === "option_stress_test")
    return { key: "options", label: "Options Considered" };
  if (c.challenge_type === "dissent_audit")
    return { key: "dissent", label: "Dissent & Minority Views" };
  const text = `${c.title} ${c.explanation} ${c.evidence_gap}`;
  if (/\b(dissent|minority|objection|abstention)\b/i.test(text))
    return { key: "dissent", label: "Dissent & Minority Views" };
  if (/\b(option|options|alternative|trade-?off)\b/i.test(text))
    return { key: "options", label: "Options Considered" };
  if (/\b(final decision|rationale|sign-?off)\b/i.test(text))
    return { key: "final_decision", label: "Final Human Decision" };
  return { key: "context", label: "Context & Evidence" };
}

export function DecisionRoomMode({
  project,
  decisions,
  documents,
  initialDecisionId,
  onDecisionsChange,
  onOpenInEditor,
  onSaveStateChange,
}: DecisionRoomModeProps) {
  const [activeId, setActiveId] = useState<string | null>(
    initialDecisionId ?? decisions[0]?.id ?? null
  );
  const [challenges, setChallenges] = useState<DecisionChallenge[]>([]);
  const [messages, setMessages] = useState<GovernanceMessage[]>([]);
  const [mode, setMode] = useState<DecisionChallengeType>("pre_mortem");
  const [tab, setTab] = useState<"challenges" | "chat">("challenges");
  const [busy, setBusy] = useState(false);
  const [chatBusy, setChatBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [draftMsg, setDraftMsg] = useState("");
  const [showDocs, setShowDocs] = useState(false);
  const [readingDoc, setReadingDoc] = useState<SuiteDocument | null>(null);
  const [showTemplateModal, setShowTemplateModal] = useState(false);
  const [tplId, setTplId] = useState(GOVERNANCE_TEMPLATES[0].id);
  const [tplTitle, setTplTitle] = useState("");
  const [highlighted, setHighlighted] = useState<SectionKey | null>(null);

  const summaryRef = useRef<HTMLElement | null>(null);
  const contextRef = useRef<HTMLElement | null>(null);
  const optionsRef = useRef<HTMLElement | null>(null);
  const dissentRef = useRef<HTMLElement | null>(null);
  const finalRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (initialDecisionId && decisions.some((d) => d.id === initialDecisionId)) {
      setActiveId(initialDecisionId);
    } else if (!activeId && decisions.length > 0) {
      setActiveId(decisions[0].id);
    }
  }, [initialDecisionId, decisions, activeId]);

  const activeDecision = decisions.find((d) => d.id === activeId) ?? null;

  useEffect(() => {
    if (!activeDecision) {
      setChallenges([]);
      setMessages([]);
      return;
    }
    Promise.all([
      api.listDecisionChallenges(activeDecision.id),
      api.listGovernanceMessages(activeDecision.id),
    ])
      .then(([chs, msgs]) => {
        setChallenges(chs);
        setMessages(msgs);
      })
      .catch(() => {});
  }, [activeDecision?.id]);

  const updateDecision = (updated: DecisionRecord) => {
    onDecisionsChange(decisions.map((d) => (d.id === updated.id ? updated : d)));
    onSaveStateChange("saving");
    window.setTimeout(async () => {
      try {
        await api.saveDecision(updated);
      } finally {
        onSaveStateChange("saved");
      }
    }, 350);
  };

  const jumpTo = (section: SectionKey) => {
    const map: Record<SectionKey, React.RefObject<HTMLElement | null>> = {
      summary: summaryRef,
      context: contextRef,
      options: optionsRef,
      dissent: dissentRef,
      final_decision: finalRef,
    };
    map[section]?.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    setHighlighted(section);
    window.setTimeout(() => {
      setHighlighted((prev) => (prev === section ? null : prev));
    }, 1800);
  };

  let options: DecisionOption[] = [];
  if (activeDecision) {
    try {
      options = JSON.parse(activeDecision.options_json || "[]") as DecisionOption[];
    } catch {
      options = [];
    }
  }

  return (
    <div className="flex-1 flex min-w-0 min-h-0">
      {/* Left: Decision Register */}
      <aside className="w-64 shrink-0 bg-stone-50 border-r border-stone-200 flex flex-col min-h-0">
        <div className="px-4 py-3 border-b border-stone-200 flex items-center justify-between">
          <div>
            <span className="text-[11px] font-semibold uppercase tracking-wider text-stone-500">
              Decision Register
            </span>
            <p className="text-[10px] text-stone-400">{decisions.length} record(s)</p>
          </div>
          <button
            type="button"
            onClick={() => {
              setTplTitle("");
              setShowTemplateModal(true);
            }}
            className="p-1 rounded hover:bg-stone-200 text-stone-600"
            title="New Decision from PMP Template"
          >
            <Plus className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-2.5 space-y-1.5">
          {decisions.map((d) => {
            const active = d.id === activeDecision?.id;
            return (
              <button
                key={d.id}
                type="button"
                onClick={() => setActiveId(d.id)}
                className={`w-full text-left px-2.5 py-2 rounded-md border transition-colors ${
                  active
                    ? "bg-amber-50 border-amber-300 shadow-2xs"
                    : "bg-white border-stone-200 hover:bg-stone-100"
                }`}
              >
                <div className="text-xs font-medium text-stone-900 line-clamp-2">
                  {d.title}
                </div>
                <div className="mt-1 flex items-center justify-between text-[10px] text-stone-500">
                  <span className="uppercase">{d.template_type.replace(/_/g, " ")}</span>
                  <span
                    className={`font-semibold uppercase ${
                      d.status === "challenged"
                        ? "text-rose-700"
                        : d.status === "approved"
                        ? "text-emerald-700"
                        : "text-stone-600"
                    }`}
                  >
                    {d.status}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </aside>

      {/* Center: Decision Canvas */}
      <main className="flex-1 overflow-y-auto px-8 py-6 bg-stone-100/40 min-w-0">
        {activeDecision ? (
          <div className="max-w-3xl mx-auto bg-white border border-stone-200 rounded-lg shadow-xs p-7 space-y-6">
            <div className="space-y-3 border-b border-stone-200 pb-4">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-900 text-[10px] font-semibold uppercase">
                  {activeDecision.template_type.replace(/_/g, " ")}
                </span>
                <div className="flex items-center gap-2">
                  <select
                    value={activeDecision.status}
                    onChange={(e) =>
                      updateDecision({
                        ...activeDecision,
                        status: e.target.value as DecisionStatus,
                      })
                    }
                    className="rounded border border-stone-300 bg-stone-50 px-2.5 py-1 text-xs font-medium"
                  >
                    <option value="draft">Draft</option>
                    <option value="deliberation">In Deliberation</option>
                    <option value="challenged">Challenged</option>
                    <option value="approved">Approved</option>
                    <option value="deferred">Deferred</option>
                    <option value="superseded">Superseded</option>
                  </select>
                  <button
                    type="button"
                    onClick={async () => {
                      await api.deleteDecision(activeDecision.id);
                      const next = decisions.filter((x) => x.id !== activeDecision.id);
                      onDecisionsChange(next);
                      setActiveId(next[0]?.id ?? null);
                    }}
                    className="p-1.5 rounded border border-stone-200 text-stone-400 hover:text-rose-600 hover:bg-rose-50"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <input
                type="text"
                value={activeDecision.title}
                onChange={(e) =>
                  updateDecision({ ...activeDecision, title: e.target.value })
                }
                className="w-full text-xl font-bold text-stone-900 bg-transparent focus:outline-none border-b border-transparent focus:border-amber-400"
              />

              <div className="grid grid-cols-3 gap-2.5 text-xs">
                <label className="space-y-0.5">
                  <span className="text-[10px] text-stone-500 uppercase">Owner</span>
                  <input
                    type="text"
                    value={activeDecision.owner}
                    onChange={(e) =>
                      updateDecision({ ...activeDecision, owner: e.target.value })
                    }
                    className="w-full rounded border border-stone-300 px-2 py-1"
                  />
                </label>
                <label className="space-y-0.5">
                  <span className="text-[10px] text-stone-500 uppercase">Approver</span>
                  <input
                    type="text"
                    value={activeDecision.approver}
                    onChange={(e) =>
                      updateDecision({ ...activeDecision, approver: e.target.value })
                    }
                    className="w-full rounded border border-stone-300 px-2 py-1"
                  />
                </label>
                <label className="space-y-0.5">
                  <span className="text-[10px] text-stone-500 uppercase">Date</span>
                  <input
                    type="text"
                    value={activeDecision.decision_date}
                    onChange={(e) =>
                      updateDecision({
                        ...activeDecision,
                        decision_date: e.target.value,
                      })
                    }
                    className="w-full rounded border border-stone-300 px-2 py-1"
                  />
                </label>
              </div>

              {/* Unified Project Documents Bar */}
              <div className="p-2.5 rounded-md bg-amber-50/60 border border-amber-200 text-xs space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-medium text-amber-950 inline-flex items-center gap-1.5">
                    <FileText className="w-3.5 h-3.5" /> Project Documents in Scope (
                    {documents.length})
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowDocs((v) => !v)}
                    className="text-[11px] font-medium text-amber-900 underline"
                  >
                    {showDocs ? "Hide Documents" : "Inspect Documents"}
                  </button>
                </div>
                {showDocs && (
                  <div className="space-y-1.5 pt-1 border-t border-amber-200/70">
                    {documents.map((doc) => (
                      <div
                        key={doc.id}
                        className="p-2 rounded bg-white border border-amber-200 flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <div className="font-medium text-stone-900 truncate">
                            {doc.title}
                          </div>
                          <div className="text-[10px] text-stone-500">
                            {doc.word_count} words
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => setReadingDoc(doc)}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded border border-amber-300 bg-amber-50 text-amber-900 text-[11px] hover:bg-amber-100"
                          >
                            <BookOpen className="w-3 h-3" /> Read
                          </button>
                          <button
                            type="button"
                            onClick={() => onOpenInEditor(doc.id)}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded border border-stone-300 bg-white text-stone-700 text-[11px] hover:bg-stone-100"
                          >
                            <ExternalLink className="w-3 h-3" /> Open in Editor
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Summary */}
            <section
              ref={summaryRef}
              className={`space-y-1.5 rounded-lg transition-all duration-700 ${
                highlighted === "summary" ? "ring-2 ring-amber-400 bg-amber-50/70 p-2 -m-2" : ""
              }`}
            >
              <label className="text-xs font-semibold uppercase tracking-wider text-stone-600">
                Decision Summary
              </label>
              <textarea
                rows={2}
                value={activeDecision.summary}
                onChange={(e) =>
                  updateDecision({ ...activeDecision, summary: e.target.value })
                }
                className="w-full rounded-md border border-stone-300 p-2.5 text-sm"
              />
            </section>

            {/* Context */}
            <section
              ref={contextRef}
              className={`space-y-1.5 rounded-lg transition-all duration-700 ${
                highlighted === "context" ? "ring-2 ring-amber-400 bg-amber-50/70 p-2 -m-2" : ""
              }`}
            >
              <label className="text-xs font-semibold uppercase tracking-wider text-stone-600">
                Context, Constraints & Evidence
              </label>
              <RichMarkdownEditor
                recordKey={activeDecision.id}
                markdown={activeDecision.context_markdown}
                onChange={(md) =>
                  updateDecision({ ...activeDecision, context_markdown: md })
                }
              />
            </section>

            {/* Options */}
            <section
              ref={optionsRef}
              className={`space-y-2.5 rounded-lg transition-all duration-700 ${
                highlighted === "options" ? "ring-2 ring-amber-400 bg-amber-50/70 p-2 -m-2" : ""
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-stone-600">
                  Options Considered (Human Selection Only)
                </span>
                <button
                  type="button"
                  onClick={() =>
                    updateDecision({
                      ...activeDecision,
                      options_json: JSON.stringify([
                        ...options,
                        {
                          id: uuidv4(),
                          name: "New Option",
                          pros: "",
                          cons: "",
                          cost_risk: "",
                          selected: false,
                        },
                      ]),
                    })
                  }
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-stone-300 text-xs hover:bg-stone-100"
                >
                  <Plus className="w-3.5 h-3.5" /> Add Option
                </button>
              </div>

              {options.map((opt) => (
                <div
                  key={opt.id}
                  className={`p-3 rounded-lg border text-xs space-y-2 ${
                    opt.selected
                      ? "border-emerald-400 bg-emerald-50/40"
                      : "border-stone-200 bg-stone-50/60"
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        updateDecision({
                          ...activeDecision,
                          options_json: JSON.stringify(
                            options.map((o) => ({ ...o, selected: o.id === opt.id }))
                          ),
                        })
                      }
                      className={`inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-medium border ${
                        opt.selected
                          ? "bg-emerald-700 text-white border-emerald-700"
                          : "bg-white text-stone-600 border-stone-300"
                      }`}
                    >
                      <CheckCircle2 className="w-3 h-3" />
                      {opt.selected ? "Selected" : "Select"}
                    </button>
                    <input
                      type="text"
                      value={opt.name}
                      onChange={(e) =>
                        updateDecision({
                          ...activeDecision,
                          options_json: JSON.stringify(
                            options.map((o) =>
                              o.id === opt.id ? { ...o, name: e.target.value } : o
                            )
                          ),
                        })
                      }
                      className="flex-1 rounded border border-stone-300 bg-white px-2 py-1 font-semibold"
                    />
                  </div>
                </div>
              ))}
            </section>

            {/* Dissent */}
            <section
              ref={dissentRef}
              className={`space-y-1.5 rounded-lg transition-all duration-700 ${
                highlighted === "dissent" ? "ring-2 ring-amber-400 bg-amber-50/70 p-2 -m-2" : ""
              }`}
            >
              <label className="text-xs font-semibold uppercase tracking-wider text-rose-800">
                Dissent & Minority Views (Protected Record)
              </label>
              <textarea
                rows={3}
                value={activeDecision.dissent_markdown}
                onChange={(e) =>
                  updateDecision({
                    ...activeDecision,
                    dissent_markdown: e.target.value,
                  })
                }
                className="w-full rounded-md border border-rose-200 bg-rose-50/30 p-3 text-xs"
              />
            </section>

            {/* Final Human Decision */}
            <section
              ref={finalRef}
              className={`space-y-1.5 rounded-lg transition-all duration-700 ${
                highlighted === "final_decision"
                  ? "ring-2 ring-amber-400 bg-amber-50/70 p-2 -m-2"
                  : ""
              }`}
            >
              <label className="text-xs font-semibold uppercase tracking-wider text-emerald-800">
                Final Human Decision, Conditions & Rationale
              </label>
              <textarea
                rows={3}
                value={activeDecision.final_decision_markdown}
                onChange={(e) =>
                  updateDecision({
                    ...activeDecision,
                    final_decision_markdown: e.target.value,
                  })
                }
                className="w-full rounded-md border border-emerald-200 bg-emerald-50/30 p-3 text-xs"
              />
            </section>
          </div>
        ) : (
          <div className="h-full flex items-center justify-center text-xs text-stone-400">
            Select or create a Governance Decision Record.
          </div>
        )}
      </main>

      {/* Right: AI Governance Challenger */}
      {activeDecision && (
        <aside className="w-96 shrink-0 bg-stone-50 border-l border-stone-200 flex flex-col min-h-0">
          <div className="px-4 py-3 border-b border-stone-200 bg-white space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-stone-600">
                AI Governance Challenger
              </span>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-[10px] font-medium">
                <ShieldCheck className="w-3 h-3" /> Human Decides
              </span>
            </div>

            <select
              value={mode}
              onChange={(e) => setMode(e.target.value as DecisionChallengeType)}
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
                  await api.runDecisionChallenge(project, activeDecision, mode);
                  setChallenges(await api.listDecisionChallenges(activeDecision.id));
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
              {busy ? "Challenging…" : "Run Governance Challenge"}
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
              onClick={() => setTab("challenges")}
              className={`flex-1 py-2 font-medium inline-flex items-center justify-center gap-1.5 border-b-2 ${
                tab === "challenges"
                  ? "border-amber-600 text-stone-900"
                  : "border-transparent text-stone-500"
              }`}
            >
              <AlertTriangle className="w-3.5 h-3.5" />
              Challenges ({challenges.filter((c) => c.status === "open" || c.status === "saved").length})
            </button>
            <button
              type="button"
              onClick={() => setTab("chat")}
              className={`flex-1 py-2 font-medium inline-flex items-center justify-center gap-1.5 border-b-2 ${
                tab === "chat"
                  ? "border-amber-600 text-stone-900"
                  : "border-transparent text-stone-500"
              }`}
            >
              <MessageSquare className="w-3.5 h-3.5" />
              Deliberate ({messages.length})
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
            {tab === "challenges" ? (
              challenges.map((c) => {
                const target = resolveSection(c);
                return (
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
                        onClick={() => jumpTo(target.key)}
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
                      onClick={() => jumpTo(target.key)}
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-800 hover:underline"
                    >
                      <ArrowUpRight className="w-3 h-3" /> Jump to {target.label}
                    </button>

                    <p className="text-stone-700 leading-relaxed">{c.explanation}</p>

                    {c.evidence_gap && (
                      <div className="p-2 rounded bg-indigo-50/70 border border-indigo-200 text-indigo-950 text-[11px]">
                        <strong>Evidence Gap:</strong> {c.evidence_gap}
                      </div>
                    )}

                    <div className="flex items-center justify-between pt-1.5 border-t border-stone-100 text-[11px]">
                      <button
                        type="button"
                        onClick={() => {
                          const line = `- **[${c.severity.toUpperCase()}] ${c.title}:** ${c.explanation}`;
                          const next = activeDecision.dissent_markdown.trim()
                            ? `${activeDecision.dissent_markdown.trim()}\n${line}`
                            : line;
                          updateDecision({ ...activeDecision, dissent_markdown: next });
                        }}
                        className="inline-flex items-center gap-1 text-rose-800 hover:underline"
                      >
                        <BookmarkPlus className="w-3 h-3" /> Log in Dissent
                      </button>
                      <div className="flex items-center gap-2">
                        {(c.status === "open" || c.status === "saved") ? (
                          <>
                            <button
                              type="button"
                              onClick={async () => {
                                await api.updateDecisionChallengeStatus(c.id, "addressed");
                                setChallenges(await api.listDecisionChallenges(activeDecision.id));
                              }}
                              className="text-emerald-700 hover:underline font-medium"
                            >
                              Addressed
                            </button>
                            <button
                              type="button"
                              onClick={async () => {
                                await api.updateDecisionChallengeStatus(c.id, "dismissed");
                                setChallenges(await api.listDecisionChallenges(activeDecision.id));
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
                              await api.updateDecisionChallengeStatus(c.id, "open");
                              setChallenges(await api.listDecisionChallenges(activeDecision.id));
                            }}
                            className="text-stone-600 hover:underline"
                          >
                            Reopen
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })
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

          {tab === "chat" && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const q = draftMsg.trim();
                if (!q || chatBusy) return;
                setDraftMsg("");
                setChatBusy(true);
                try {
                  await api.sendGovernanceMessage(project, activeDecision, q);
                  setMessages(await api.listGovernanceMessages(activeDecision.id));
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
                placeholder="Ask governance sounding board…"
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
      )}

      {/* Template Modal */}
      {showTemplateModal && (
        <div className="fixed inset-0 z-50 bg-stone-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-2xl border border-stone-200 w-full max-w-xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-stone-900">
                New PMP Governance Decision
              </h3>
              <button
                type="button"
                onClick={() => setShowTemplateModal(false)}
                className="p-1 rounded hover:bg-stone-100"
              >
                <X className="w-4 h-4 text-stone-500" />
              </button>
            </div>
            <input
              type="text"
              value={tplTitle}
              onChange={(e) => setTplTitle(e.target.value)}
              placeholder="Decision Title…"
              className="w-full rounded border border-stone-300 px-3 py-1.5 text-xs"
            />
            <div className="space-y-1.5 max-h-64 overflow-y-auto">
              {GOVERNANCE_TEMPLATES.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTplId(t.id)}
                  className={`w-full text-left p-2.5 rounded-lg border text-xs ${
                    tplId === t.id
                      ? "border-amber-500 bg-amber-50"
                      : "border-stone-200 hover:bg-stone-50"
                  }`}
                >
                  <div className="font-semibold text-stone-900">{t.name}</div>
                  <div className="text-[11px] text-stone-500">{t.subtitle}</div>
                </button>
              ))}
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowTemplateModal(false)}
                className="px-3 py-1.5 rounded border border-stone-300 text-xs"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  const created = await api.saveDecision(
                    createDecisionFromTemplate(project.id, tplId, tplTitle)
                  );
                  onDecisionsChange([...decisions, created]);
                  setActiveId(created.id);
                  setShowTemplateModal(false);
                }}
                className="px-4 py-1.5 rounded bg-stone-900 text-white text-xs font-medium"
              >
                Create Record
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Document Reader Modal */}
      {readingDoc && (
        <div className="fixed inset-0 z-50 bg-stone-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-2xl border border-stone-200 w-full max-w-3xl h-[80vh] flex flex-col">
            <div className="px-5 py-3.5 border-b border-stone-200 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-stone-900">{readingDoc.title}</h3>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const id = readingDoc.id;
                    setReadingDoc(null);
                    onOpenInEditor(id);
                  }}
                  className="px-2.5 py-1 rounded bg-stone-900 text-white text-xs inline-flex items-center gap-1"
                >
                  <ExternalLink className="w-3 h-3" /> Open in Editor
                </button>
                <button
                  type="button"
                  onClick={() => setReadingDoc(null)}
                  className="p-1 rounded hover:bg-stone-100"
                >
                  <X className="w-4 h-4 text-stone-500" />
                </button>
              </div>
            </div>
            <div
              className="flex-1 overflow-y-auto p-6 ProseMirror max-w-none"
              dangerouslySetInnerHTML={{
                __html: marked.parse(readingDoc.content_markdown || "", {
                  async: false,
                }) as string,
              }}
            />
          </div>
        </div>
      )}
    </div>
  );
}
