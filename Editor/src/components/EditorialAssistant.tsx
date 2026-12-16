import { useState } from "react";
import {
  ShieldCheck,
  Play,
  MessageSquare,
  GitCompare,
  Eye,
  Send,
  Loader2,
  CheckCheck,
  XCircle,
  Network,
  ListChecks,
} from "lucide-react";
import type {
  AdversarialPersona,
  AiPermissions,
  AlternativeWordingStyle,
  ArgumentMapNode,
  AuthorialVoiceMode,
  DocumentSection,
  EditingScope,
  EditorialMessage,
  EditorialObservation,
  EditorialSuggestion,
  FeedbackApproach,
  InterventionLevel,
  ReviewConfiguration,
  ReviewDimension,
  ReviewOperationType,
  ReviewSessionRecord,
  StyleGuide,
} from "../types/editorial";
import { runOfflineLinter } from "../utils/linter";
import { DiffSuggestionCard } from "./DiffSuggestionCard";

interface EditorialAssistantProps {
  scope: EditingScope;
  scopeLabel: string;
  onChangeScopeType: (type: EditingScope["scope_type"]) => void;
  permissions: AiPermissions;
  onChangePermissions: (perms: AiPermissions) => void;
  config: ReviewConfiguration;
  onChangeConfig: (cfg: ReviewConfiguration) => void;
  operationType: ReviewOperationType;
  onChangeOperationType: (op: ReviewOperationType) => void;
  onRunReview: () => Promise<void>;
  reviewBusy: boolean;
  lastError: string | null;
  sessions: ReviewSessionRecord[];
  sections: DocumentSection[];
  observations: EditorialObservation[];
  suggestions: EditorialSuggestion[];
  styleGuides: StyleGuide[];
  currentDocumentMarkdown: string;
  onNavigateToSection: (sectionId: string | null, fallbackText?: string | null) => void;
  onUpdateObservationStatus: (
    id: string,
    status: string,
    assertionResolution?: string | null
  ) => Promise<void>;
  onAcceptSuggestion: (id: string, editedText?: string) => Promise<void>;
  onRejectSuggestion: (id: string) => Promise<void>;
  onAcceptAllInScope: () => Promise<void>;
  onRejectAllPending: () => Promise<void>;
  messages: EditorialMessage[];
  onSendMessage: (text: string, observationId?: string | null) => Promise<void>;
  messageBusy: boolean;
  onOpenReviewsModal: () => void;
}

const OPERATIONS: Array<{ value: ReviewOperationType; label: string }> = [
  { value: "structural_review", label: "Structural Review" },
  { value: "rhetorical_review", label: "Rhetorical Review" },
  { value: "tone_audience_review", label: "Tone & Audience Review" },
  { value: "language_clarity_review", label: "Language & Clarity Review" },
  { value: "alternative_wording", label: "Alternative Wording" },
  { value: "critical_review", label: "Critical Review" },
  { value: "hostile_fair_review", label: "Hostile but Fair Reviewer" },
  { value: "argument_mapping", label: "Argument Mapping" },
  { value: "assertion_detection", label: "Unsubstantiated Assertion Detection" },
  { value: "coherence_review", label: "Whole-Document Coherence Review" },
  { value: "alignment_review", label: "Alignment Reference Review" },
  { value: "socratic_brief", label: "Socratic Pre-Writing Brief" },
  { value: "rushed_reader_audit", label: "Rushed Reader Skim Audit" },
  { value: "commitments_register", label: "Commitments & Obligations Register" },
  { value: "meaning_drift", label: "Meaning-Drift & Position Check" },
  { value: "combined_review", label: "Combined Custom Review" },
];

const DIMENSIONS: Array<{ value: ReviewDimension; label: string }> = [
  { value: "structure", label: "Structure" },
  { value: "rhetoric", label: "Rhetoric" },
  { value: "tone", label: "Tone" },
  { value: "language", label: "Language" },
  { value: "critical_review", label: "Critical" },
  { value: "factual_discipline", label: "Factual" },
  { value: "audience_suitability", label: "Audience" },
  { value: "argument_strength", label: "Argument" },
];

function ArgumentTree({ node, depth = 0 }: { node: ArgumentMapNode; depth?: number }) {
  return (
    <div style={{ marginLeft: depth * 12 }} className="border-l border-stone-300 pl-2.5 py-1 space-y-1">
      <div className="text-xs">
        <span className="inline-block px-1.5 py-0.5 rounded bg-stone-200 text-stone-800 text-[10px] font-semibold uppercase mr-1.5">
          {node.node_type.replace(/_/g, " ")}
        </span>
        <span className="text-stone-800">{node.summary}</span>
      </div>
      {node.quoted_text && (
        <div className="text-[11px] italic text-stone-500">"{node.quoted_text}"</div>
      )}
      {node.children?.map((child) => (
        <ArgumentTree key={child.id} node={child} depth={depth + 1} />
      ))}
    </div>
  );
}

export function EditorialAssistant({
  scope,
  scopeLabel,
  onChangeScopeType,
  permissions,
  onChangePermissions,
  config,
  onChangeConfig,
  operationType,
  onChangeOperationType,
  onRunReview,
  reviewBusy,
  lastError,
  sessions,
  sections,
  observations,
  suggestions,
  styleGuides,
  currentDocumentMarkdown,
  onNavigateToSection,
  onUpdateObservationStatus,
  onAcceptSuggestion,
  onRejectSuggestion,
  onAcceptAllInScope,
  onRejectAllPending,
  messages,
  onSendMessage,
  messageBusy,
  onOpenReviewsModal,
}: EditorialAssistantProps) {
  const [activeTab, setActiveTab] = useState<"review" | "suggestions" | "discuss">("review");
  const [chatInput, setChatInput] = useState("");
  const [replyObsId, setReplyObsId] = useState<string | null>(null);

  const pendingSuggestions = suggestions.filter((s) => s.status === "pending");
  const openObservations = observations.filter(
    (o) => o.status === "open" || o.status === "saved"
  );
  const latestSession = sessions[0] ?? null;
  const offlineLintIssues = runOfflineLinter(scope.target_text, styleGuides);

  let parsedArgMap: ArgumentMapNode | null = null;
  if (latestSession?.argument_map_json) {
    try {
      parsedArgMap = JSON.parse(latestSession.argument_map_json) as ArgumentMapNode;
    } catch {
      parsedArgMap = null;
    }
  }

  const handleDiscussSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim() || messageBusy) return;
    const text = chatInput.trim();
    setChatInput("");
    await onSendMessage(text, replyObsId);
    setReplyObsId(null);
  };

  return (
    <div className="flex flex-col h-full bg-stone-50 border-l border-stone-200">
      {/* Scope & Permission Header */}
      <div className="p-3 border-b border-stone-200 bg-white space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wider text-stone-600">
            Editorial Assistant
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onOpenReviewsModal}
              title="Open Reviews & Outstanding Items modal"
              className="inline-flex items-center gap-1 text-[11px] text-stone-700 bg-stone-100 hover:bg-stone-200 px-2 py-0.5 rounded-full font-medium"
            >
              <ListChecks className="w-3 h-3" /> All Items
            </button>
            <span
              className="inline-flex items-center gap-1 text-[11px] text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full font-medium"
              title="AI cannot modify the document without your explicit approval"
            >
              <ShieldCheck className="w-3 h-3" /> Author Owns Text
            </span>
          </div>
        </div>

        {/* Editing Scope Selector */}
        <div className="space-y-1">
          <div className="flex items-center justify-between text-[11px] text-stone-500">
            <span>Authorised Editing Scope</span>
            <span className="font-medium text-stone-700">{scope.target_text.length} chars</span>
          </div>
          <div className="grid grid-cols-4 gap-1">
            {(["selection", "paragraph", "section", "document"] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => onChangeScopeType(st)}
                className={`py-1 px-1.5 rounded text-[11px] capitalize border transition-colors ${
                  scope.scope_type === st
                    ? "bg-amber-100 border-amber-400 text-amber-950 font-medium"
                    : "bg-stone-50 border-stone-200 text-stone-600 hover:bg-stone-100"
                }`}
              >
                {st}
              </button>
            ))}
          </div>
          <div className="text-[11px] text-stone-600 truncate bg-stone-100 px-2 py-1 rounded">
            Scope: <strong>{scopeLabel}</strong>
          </div>
        </div>

        {/* Permissions */}
        <div className="flex items-center flex-wrap gap-2 text-[11px] text-stone-600 pt-0.5">
          <label className="inline-flex items-center gap-1 cursor-pointer">
            <input
              type="checkbox"
              checked={permissions.read_document}
              onChange={(e) =>
                onChangePermissions({ ...permissions, read_document: e.target.checked })
              }
              className="rounded border-stone-300 text-amber-600"
            />
            Read full doc
          </label>
          <label className="inline-flex items-center gap-1 cursor-pointer">
            <input
              type="checkbox"
              checked={permissions.read_context}
              onChange={(e) =>
                onChangePermissions({ ...permissions, read_context: e.target.checked })
              }
              className="rounded border-stone-300 text-amber-600"
            />
            Read context
          </label>
          <label className="inline-flex items-center gap-1 cursor-pointer">
            <input
              type="checkbox"
              checked={permissions.suggest}
              onChange={(e) =>
                onChangePermissions({ ...permissions, suggest: e.target.checked })
              }
              className="rounded border-stone-300 text-amber-600"
            />
            Allow suggestions
          </label>
        </div>
      </div>

      {/* Operation & Config Controls */}
      <div className="p-3 border-b border-stone-200 space-y-2 bg-stone-50">
        <select
          value={operationType}
          onChange={(e) => onChangeOperationType(e.target.value as ReviewOperationType)}
          className="w-full rounded-md border border-stone-300 bg-white px-2.5 py-1.5 text-xs font-medium text-stone-800 focus:outline-none focus:ring-2 focus:ring-amber-500"
        >
          {OPERATIONS.map((op) => (
            <option key={op.value} value={op.value}>
              {op.label}
            </option>
          ))}
        </select>

        {operationType === "alternative_wording" && (
          <select
            value={config.alternative_style ?? "clearer"}
            onChange={(e) =>
              onChangeConfig({
                ...config,
                alternative_style: e.target.value as AlternativeWordingStyle,
              })
            }
            className="w-full rounded-md border border-stone-300 bg-white px-2.5 py-1.5 text-xs text-stone-700"
          >
            <option value="more_concise">More concise</option>
            <option value="more_direct">More direct</option>
            <option value="more_diplomatic">More diplomatic</option>
            <option value="more_formal">More formal</option>
            <option value="more_persuasive">More persuasive</option>
            <option value="clearer">Clearer</option>
            <option value="less_ambiguous">Less ambiguous</option>
            <option value="simpler_technical">Simpler technical language</option>
            <option value="stronger_argument">Stronger argument</option>
            <option value="same_meaning_better_expression">
              Same meaning, better expression
            </option>
          </select>
        )}

        {operationType === "hostile_fair_review" && (
          <select
            value={config.adversarial_persona ?? "sceptical_regulator"}
            onChange={(e) =>
              onChangeConfig({
                ...config,
                adversarial_persona: e.target.value as AdversarialPersona,
              })
            }
            className="w-full rounded-md border border-stone-300 bg-white px-2.5 py-1.5 text-xs text-stone-700"
          >
            <option value="sceptical_regulator">Sceptical regulator</option>
            <option value="technical_specialist">Experienced technical specialist</option>
            <option value="disagreeing_stakeholder">Stakeholder who disagrees</option>
            <option value="time_poor_executive">Executive with limited time</option>
            <option value="adversely_affected_person">Adversely affected person</option>
            <option value="critical_academic">Critical academic reviewer</option>
            <option value="business_case_decision_maker">
              Decision-maker scrutinising business case
            </option>
          </select>
        )}

        {operationType === "combined_review" && (
          <div className="flex flex-wrap gap-1">
            {DIMENSIONS.map((d) => {
              const active = config.dimensions.includes(d.value);
              return (
                <button
                  key={d.value}
                  type="button"
                  onClick={() => {
                    const next = active
                      ? config.dimensions.filter((x) => x !== d.value)
                      : [...config.dimensions, d.value];
                    onChangeConfig({ ...config, dimensions: next });
                  }}
                  className={`px-2 py-0.5 rounded text-[11px] border ${
                    active
                      ? "bg-stone-800 text-white border-stone-800"
                      : "bg-white text-stone-600 border-stone-300"
                  }`}
                >
                  {d.label}
                </button>
              );
            })}
          </div>
        )}

        <div className="grid grid-cols-3 gap-1.5 text-[11px]">
          <select
            value={config.intervention_level}
            onChange={(e) =>
              onChangeConfig({
                ...config,
                intervention_level: e.target.value as InterventionLevel,
              })
            }
            title="Intervention Level"
            className="rounded border border-stone-300 bg-white px-1.5 py-1 text-stone-700"
          >
            <option value="light">Light</option>
            <option value="moderate">Moderate</option>
            <option value="extensive">Extensive</option>
          </select>

          <select
            value={config.authorial_voice}
            onChange={(e) =>
              onChangeConfig({
                ...config,
                authorial_voice: e.target.value as AuthorialVoiceMode,
              })
            }
            title="Authorial Voice"
            className="rounded border border-stone-300 bg-white px-1.5 py-1 text-stone-700"
          >
            <option value="strict">Strict Voice</option>
            <option value="balanced">Balanced Voice</option>
            <option value="flexible">Flexible Voice</option>
          </select>

          <select
            value={config.feedback_approach}
            onChange={(e) =>
              onChangeConfig({
                ...config,
                feedback_approach: e.target.value as FeedbackApproach,
              })
            }
            title="Feedback Approach"
            className="rounded border border-stone-300 bg-white px-1.5 py-1 text-stone-700"
          >
            <option value="observations_only">Observations only</option>
            <option value="observations_with_explanations">With explanations</option>
            <option value="observations_with_suggestions">With suggestions</option>
            <option value="alternative_wording">Alt. wording</option>
            <option value="detailed_critique">Detailed critique</option>
          </select>
        </div>

        <button
          type="button"
          disabled={reviewBusy || !scope.target_text.trim()}
          onClick={async () => {
            await onRunReview();
            if (operationType === "alternative_wording") {
              setActiveTab("suggestions");
            }
          }}
          className="w-full inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-md bg-stone-900 text-white text-xs font-medium hover:bg-stone-800 disabled:opacity-40 transition-colors"
        >
          {reviewBusy ? (
            <>
              <Loader2 className="w-3.5 h-3.5 animate-spin" /> Sending to Gemini…
            </>
          ) : (
            <>
              <Play className="w-3.5 h-3.5" /> Run Editorial Operation
            </>
          )}
        </button>

        {lastError && (
          <div className="p-2 rounded bg-rose-50 border border-rose-200 text-rose-800 text-[11px]">
            {lastError}
          </div>
        )}
      </div>

      {/* Sub-navigation Tabs */}
      <div className="grid grid-cols-3 border-b border-stone-200 bg-white text-xs font-medium">
        <button
          type="button"
          onClick={() => setActiveTab("review")}
          className={`py-2 flex items-center justify-center gap-1 border-b-2 ${
            activeTab === "review"
              ? "border-amber-600 text-amber-900"
              : "border-transparent text-stone-500 hover:text-stone-800"
          }`}
        >
          <Eye className="w-3.5 h-3.5" />
          Review ({openObservations.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("suggestions")}
          className={`py-2 flex items-center justify-center gap-1 border-b-2 ${
            activeTab === "suggestions"
              ? "border-amber-600 text-amber-900"
              : "border-transparent text-stone-500 hover:text-stone-800"
          }`}
        >
          <GitCompare className="w-3.5 h-3.5" />
          Diffs ({pendingSuggestions.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("discuss")}
          className={`py-2 flex items-center justify-center gap-1 border-b-2 ${
            activeTab === "discuss"
              ? "border-amber-600 text-amber-900"
              : "border-transparent text-stone-500 hover:text-stone-800"
          }`}
        >
          <MessageSquare className="w-3.5 h-3.5" />
          Discuss ({messages.length})
        </button>
      </div>

      {/* Tab Content */}
      <div className="flex-1 overflow-y-auto p-3 space-y-3">
        {activeTab === "review" && (
          <>
            {offlineLintIssues.length > 0 && (
              <details className="p-2.5 rounded-lg bg-amber-50/60 border border-amber-200 text-xs">
                <summary className="cursor-pointer font-semibold text-amber-900">
                  Offline Style & Readability Lint ({offlineLintIssues.length} in scope • 0 AI calls)
                </summary>
                <ul className="mt-2 space-y-1.5 text-[11px] text-stone-700">
                  {offlineLintIssues.slice(0, 8).map((li) => (
                    <li key={li.id} className="border-l-2 border-amber-400 pl-2">
                      {li.message}
                    </li>
                  ))}
                </ul>
              </details>
            )}

            {latestSession && (
              <div className="p-2.5 rounded-lg bg-white border border-stone-200 text-xs space-y-1.5">
                <div className="flex items-center justify-between text-[11px] text-stone-500">
                  <span>Model: {latestSession.model_id}</span>
                  {latestSession.total_tokens != null && (
                    <span>{latestSession.total_tokens} tokens</span>
                  )}
                </div>
                {latestSession.no_change_recommended ? (
                  <div className="p-2 rounded bg-emerald-50 text-emerald-900 font-medium">
                    No change recommended. {latestSession.summary}
                  </div>
                ) : (
                  <p className="text-stone-700 leading-relaxed">{latestSession.summary}</p>
                )}
                <div className="text-[10px] text-stone-400 border-t border-stone-100 pt-1">
                  Transmitted: {latestSession.transmitted_summary}
                </div>
              </div>
            )}

            {parsedArgMap && (
              <div className="p-2.5 rounded-lg bg-white border border-stone-200 space-y-2">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-stone-800">
                  <Network className="w-3.5 h-3.5 text-amber-700" /> Argument Map
                </div>
                <ArgumentTree node={parsedArgMap} />
              </div>
            )}

            {observations.length === 0 ? (
              <div className="text-center py-8 text-xs text-stone-400">
                No observations yet. Select a scope and run an editorial review.
              </div>
            ) : (
              observations.map((obs) => {
                const secName = obs.section_id
                  ? sections.find((s) => s.id === obs.section_id)?.heading_text
                  : null;
                return (
                  <div
                    key={obs.id}
                    className={`p-3 rounded-lg border text-xs space-y-1.5 ${
                      obs.status === "resolved" || obs.status === "dismissed"
                        ? "bg-stone-100/70 border-stone-200 opacity-70"
                        : obs.status === "saved"
                        ? "bg-amber-50/40 border-amber-300"
                        : "bg-white border-stone-200"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          onNavigateToSection(obs.section_id, obs.quoted_text)
                        }
                        title="Jump to this part of the document"
                        className="font-semibold text-stone-900 text-left hover:text-amber-800 hover:underline cursor-pointer"
                      >
                        {obs.title}
                      </button>
                      <span
                        className={`px-1.5 py-0.5 rounded text-[10px] font-medium uppercase shrink-0 ${
                          obs.severity === "major"
                            ? "bg-rose-100 text-rose-800"
                            : obs.severity === "moderate"
                            ? "bg-amber-100 text-amber-800"
                            : "bg-stone-100 text-stone-700"
                        }`}
                      >
                        {obs.dimension}
                      </span>
                    </div>

                    {(secName || obs.quoted_text) && (
                      <button
                        type="button"
                        onClick={() =>
                          onNavigateToSection(obs.section_id, obs.quoted_text)
                        }
                        className="text-[11px] text-amber-800 hover:underline block cursor-pointer text-left"
                      >
                        Jump to: {secName ?? "Quoted passage"}
                      </button>
                    )}

                    {obs.quoted_text && (
                      <div className="text-[11px] italic text-stone-500 border-l-2 border-stone-300 pl-2">
                        "{obs.quoted_text}"
                      </div>
                    )}

                    <p className="text-stone-700 leading-relaxed">{obs.explanation}</p>

                    {obs.assertion_category && (
                      <div className="pt-1 flex items-center gap-1.5 flex-wrap">
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-800 font-medium">
                          {obs.assertion_category.replace(/_/g, " ")}
                        </span>
                        <select
                          value={obs.assertion_resolution ?? "unresolved"}
                          onChange={(e) =>
                            onUpdateObservationStatus(
                              obs.id,
                              e.target.value === "unresolved" ? "open" : "resolved",
                              e.target.value
                            )
                          }
                          className="text-[11px] rounded border border-stone-300 bg-white px-1.5 py-0.5"
                        >
                          <option value="unresolved">Unresolved</option>
                          <option value="verified">Verified</option>
                          <option value="intentional">Intentional</option>
                          <option value="requires_evidence">Requires evidence</option>
                          <option value="requires_qualification">Requires qualification</option>
                          <option value="not_applicable">Not applicable</option>
                        </select>
                      </div>
                    )}

                    <div className="flex items-center justify-between pt-1.5 border-t border-stone-100 gap-2 flex-wrap">
                      <button
                        type="button"
                        onClick={() => {
                          setReplyObsId(obs.id);
                          setChatInput(`Regarding "${obs.title}": `);
                          setActiveTab("discuss");
                        }}
                        className="text-[11px] text-amber-800 hover:underline inline-flex items-center gap-1"
                      >
                        <MessageSquare className="w-3 h-3" /> Discuss
                      </button>

                      <div className="flex items-center gap-2">
                        {obs.status === "open" && (
                          <button
                            type="button"
                            onClick={() => onUpdateObservationStatus(obs.id, "saved")}
                            className="text-[11px] text-amber-800 hover:underline font-medium"
                          >
                            Save
                          </button>
                        )}
                        {(obs.status === "open" || obs.status === "saved") && (
                          <>
                            <button
                              type="button"
                              onClick={() => onUpdateObservationStatus(obs.id, "resolved")}
                              className="text-[11px] text-emerald-700 hover:underline font-medium"
                            >
                              Mark Resolved
                            </button>
                            <button
                              type="button"
                              onClick={() => onUpdateObservationStatus(obs.id, "dismissed")}
                              className="text-[11px] text-stone-500 hover:underline"
                            >
                              Dismiss
                            </button>
                          </>
                        )}
                        {(obs.status === "resolved" || obs.status === "dismissed") && (
                          <>
                            <span className="text-[10px] uppercase text-stone-400">
                              {obs.status}
                            </span>
                            {obs.status === "dismissed" && (
                              <button
                                type="button"
                                onClick={() => onUpdateObservationStatus(obs.id, "resolved")}
                                className="text-[11px] text-emerald-700 hover:underline"
                              >
                                Mark Resolved
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => onUpdateObservationStatus(obs.id, "open")}
                              className="text-[11px] text-stone-600 hover:underline"
                            >
                              Reopen
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </>
        )}

        {activeTab === "suggestions" && (
          <>
            {pendingSuggestions.length > 1 && (
              <div className="flex items-center justify-between gap-2 pb-1">
                <button
                  type="button"
                  onClick={onAcceptAllInScope}
                  className="flex-1 inline-flex items-center justify-center gap-1 py-1.5 px-2 rounded bg-emerald-700 text-white text-[11px] font-medium hover:bg-emerald-800"
                >
                  <CheckCheck className="w-3.5 h-3.5" /> Accept All Fresh
                </button>
                <button
                  type="button"
                  onClick={onRejectAllPending}
                  className="flex-1 inline-flex items-center justify-center gap-1 py-1.5 px-2 rounded border border-stone-300 bg-white text-stone-700 text-[11px] font-medium hover:bg-stone-100"
                >
                  <XCircle className="w-3.5 h-3.5" /> Reject All
                </button>
              </div>
            )}

            {suggestions.length === 0 ? (
              <div className="text-center py-8 text-xs text-stone-400">
                No suggested changes yet. Enable "Allow suggestions" and run a review.
              </div>
            ) : (
              suggestions.map((sug) => {
                const isStale = !currentDocumentMarkdown.includes(sug.original_text);
                const secName = sug.section_id
                  ? sections.find((s) => s.id === sug.section_id)?.heading_text
                  : null;
                return (
                  <DiffSuggestionCard
                    key={sug.id}
                    suggestion={sug}
                    sectionName={secName}
                    isStale={isStale}
                    onJumpToSection={() =>
                      onNavigateToSection(sug.section_id, sug.original_text)
                    }
                    onAccept={onAcceptSuggestion}
                    onReject={onRejectSuggestion}
                    onAskExplanation={(s) => {
                      setChatInput(
                        `Why did you suggest replacing "${s.original_text}" with "${s.proposed_text}"?`
                      );
                      setActiveTab("discuss");
                    }}
                    onRequestAlternative={(s) => {
                      setChatInput(
                        `Can you suggest another alternative for "${s.original_text}" that preserves the original meaning?`
                      );
                      setActiveTab("discuss");
                    }}
                  />
                );
              })
            )}
          </>
        )}

        {activeTab === "discuss" && (
          <div className="flex flex-col h-full justify-between space-y-3">
            <div className="space-y-2.5 flex-1">
              {messages.length === 0 ? (
                <div className="text-center py-8 text-xs text-stone-400">
                  Ask questions about any observation, argument, or audience reaction. Discussions never modify your document.
                </div>
              ) : (
                messages.map((m) => (
                  <div
                    key={m.id}
                    className={`p-2.5 rounded-lg text-xs leading-relaxed ${
                      m.role === "user"
                        ? "bg-amber-50 border border-amber-200 text-stone-900 ml-4"
                        : "bg-white border border-stone-200 text-stone-800 mr-4"
                    }`}
                  >
                    <div className="text-[10px] font-semibold uppercase text-stone-400 mb-1">
                      {m.role === "user" ? "Author" : `Editor (${m.model_id ?? "Gemini"})`}
                    </div>
                    <div className="whitespace-pre-wrap">{m.content}</div>
                  </div>
                ))
              )}
            </div>

            <form onSubmit={handleDiscussSubmit} className="pt-2 border-t border-stone-200 space-y-1.5">
              <textarea
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                rows={2}
                placeholder="Discuss an observation or challenge the critique…"
                className="w-full rounded-md border border-stone-300 bg-white p-2 text-xs focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
              <button
                type="submit"
                disabled={messageBusy || !chatInput.trim()}
                className="w-full inline-flex items-center justify-center gap-1.5 py-1.5 px-3 rounded bg-stone-900 text-white text-xs font-medium hover:bg-stone-800 disabled:opacity-40"
              >
                {messageBusy ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Send className="w-3.5 h-3.5" />
                )}
                Send Editorial Question
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
