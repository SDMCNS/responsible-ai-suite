import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { save } from "@tauri-apps/plugin-dialog";
import {
  FilePlus2,
  FolderOpen,
  Download,
  BookOpen,
  BarChart3,
  History,
  Palette,
  Settings,
  PanelRightClose,
  PanelRightOpen,
  Search,
  CheckCircle2,
  Loader2,
  AlertTriangle,
  Sparkles,
  FileText,
  Link2,
  FolderPlus,
} from "lucide-react";
import { api, type ImageDescriptorRecord, type SearchResultItem } from "./services/api";
import {
  SAMPLE_CFO_MEMO_MARKDOWN,
  SAMPLE_CFO_MEMO_TITLE,
  SAMPLE_COMMUNITY_BRIEF_MARKDOWN,
  SAMPLE_COMMUNITY_BRIEF_TITLE,
  SAMPLE_DOCUMENT_MARKDOWN,
  SAMPLE_DOCUMENT_TITLE,
  SAMPLE_SAFETY_ANNEX_MARKDOWN,
  SAMPLE_SAFETY_ANNEX_TITLE,
  SAMPLE_WORKSPACE_NAME,
  buildSampleEditorialContext,
} from "./data/sampleDocument";
import type {
  AiPermissions,
  AlignmentReference,
  AppSettings,
  BackupInfo,
  DashboardSummary,
  DocumentRecord,
  DocumentSection,
  EditingScope,
  EditorialContext,
  EditorialMessage,
  EditorialObservation,
  EditorialSuggestion,
  ReviewConfiguration,
  ReviewOperationType,
  ReviewSessionRecord,
  SectionLinkRecord,
  StyleGuide,
  VersionSnapshot,
  VoiceSample,
  WorkspaceRecord,
} from "./types/editorial";
import { parseMarkdownSections, markdownToHtml } from "./utils/markdown";
import { DocumentOutline } from "./components/DocumentOutline";
import {
  EditorialEditor,
  type PendingImageAction,
  type SelectionSnapshot,
} from "./components/EditorialEditor";
import { EditorialAssistant } from "./components/EditorialAssistant";
import { EditorialContextModal } from "./components/EditorialContextModal";
import { EditorialDashboardModal } from "./components/EditorialDashboardModal";
import { VersionHistoryModal } from "./components/VersionHistoryModal";
import { StyleGuideModal } from "./components/StyleGuideModal";
import { SettingsAndBackupModal } from "./components/SettingsAndBackupModal";
import { ImageInsertModal } from "./components/ImageInsertModal";
import { ImageEditModal, type ClickedImageInfo } from "./components/ImageEditModal";
import { DocumentImporterModal } from "./components/DocumentImporterModal";
import { CommandPaletteModal } from "./components/CommandPaletteModal";
import { LinkedSectionsModal } from "./components/LinkedSectionsModal";
import { ReviewsAndOutstandingModal } from "./components/ReviewsAndOutstandingModal";
import { WorkspaceManagerModal } from "./components/WorkspaceManagerModal";

export function App() {
  const [workspaces, setWorkspaces] = useState<WorkspaceRecord[]>([]);
  const [activeWorkspaceId, setActiveWorkspaceId] = useState<string>("default-workspace");
  const [documents, setDocuments] = useState<DocumentRecord[]>([]);
  const [sectionLinks, setSectionLinks] = useState<SectionLinkRecord[]>([]);
  const [activeDoc, setActiveDoc] = useState<DocumentRecord | null>(null);
  const [sections, setSections] = useState<DocumentSection[]>([]);
  const [observations, setObservations] = useState<EditorialObservation[]>([]);
  const [suggestions, setSuggestions] = useState<EditorialSuggestion[]>([]);
  const [sessions, setSessions] = useState<ReviewSessionRecord[]>([]);
  const [messages, setMessages] = useState<EditorialMessage[]>([]);
  const [snapshots, setSnapshots] = useState<VersionSnapshot[]>([]);
  const [editorialContext, setEditorialContext] = useState<EditorialContext | null>(null);
  const [styleGuides, setStyleGuides] = useState<StyleGuide[]>([]);
  const [voiceSamples, setVoiceSamples] = useState<VoiceSample[]>([]);
  const [settings, setSettings] = useState<AppSettings | null>(null);
  const [hasApiKey, setHasApiKey] = useState(false);
  const [backups, setBackups] = useState<BackupInfo[]>([]);
  const [dashboardSummary, setDashboardSummary] = useState<DashboardSummary | null>(null);
  const [recoveryDocs, setRecoveryDocs] = useState<DocumentRecord[]>([]);

  const [showAssistant, setShowAssistant] = useState(true);
  const [saveState, setSaveState] = useState<"saved" | "saving" | "dirty">("saved");
  const [scrollToHeading, setScrollToHeading] = useState<string | null>(null);
  const [selectionSnap, setSelectionSnap] = useState<SelectionSnapshot>({
    selectedText: "",
    paragraphText: "",
    from: 0,
    to: 0,
    activeHeadingText: null,
    activeSectionId: null,
  });

  // Scope & Review Config (conservative defaults per Section 8)
  const [scopeType, setScopeType] = useState<EditingScope["scope_type"]>("section");
  const [lockedSectionId, setLockedSectionId] = useState<string | null>(null);
  const [permissions, setPermissions] = useState<AiPermissions>({
    read_selection: true,
    read_section: true,
    read_document: true,
    read_context: true,
    review: true,
    suggest: true,
  });
  const [reviewConfig, setReviewConfig] = useState<ReviewConfiguration>({
    dimensions: ["structure", "rhetoric", "language"],
    intervention_level: "light",
    authorial_voice: "strict",
    feedback_approach: "observations_with_suggestions",
    alternative_style: "clearer",
    adversarial_persona: "sceptical_regulator",
  });
  const [operationType, setOperationType] = useState<ReviewOperationType>("structural_review");
  const [reviewBusy, setReviewBusy] = useState(false);
  const [messageBusy, setMessageBusy] = useState(false);
  const [lastError, setLastError] = useState<string | null>(null);

  // Modals
  const [modal, setModal] = useState<
    | null
    | "context"
    | "dashboard"
    | "history"
    | "style"
    | "settings"
    | "search"
    | "image"
    | "image_edit"
    | "importer"
    | "palette"
    | "links"
    | "reviews_modal"
    | "workspaces"
  >(null);
  const [imageDescriptors, setImageDescriptors] = useState<ImageDescriptorRecord[]>([]);
  const [alignmentReferences, setAlignmentReferences] = useState<AlignmentReference[]>([]);
  const [pendingImageAction, setPendingImageAction] = useState<PendingImageAction | null>(null);
  const [clickedImage, setClickedImage] = useState<ClickedImageInfo | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchMode, setSearchMode] = useState<"bm25" | "hyde" | "hybrid">("bm25");
  const [searchBusy, setSearchBusy] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [hydePassage, setHydePassage] = useState<string | null>(null);
  const [newlyEmbeddedCount, setNewlyEmbeddedCount] = useState(0);
  const [searchResults, setSearchResults] = useState<SearchResultItem[]>([]);

  const autosaveTimerRef = useRef<number | null>(null);
  const sectionsRef = useRef<DocumentSection[]>([]);
  sectionsRef.current = sections;

  const loadDocumentBundle = useCallback(async (doc: DocumentRecord) => {
    setActiveDoc(doc);
    const [secs, obs, sugs, sess, msgs, snaps, ctx, guides, imgDescs, alignRefs] = await Promise.all([
      api.listSections(doc.id),
      api.listObservations(doc.id),
      api.listSuggestions(doc.id),
      api.listReviewSessions(doc.id),
      api.listEditorialMessages(doc.id, null),
      api.listVersionSnapshots(doc.id),
      api.getEditorialContext(doc.id),
      api.listStyleGuides(doc.id),
      api.listImageDescriptors(doc.id),
      api.listAlignmentReferences(doc.id),
    ]);
    setSections(secs);
    setObservations(obs);
    setSuggestions(sugs);
    setSessions(sess);
    setMessages(msgs);
    setSnapshots(snaps);
    setEditorialContext(ctx);
    setStyleGuides(guides);
    setImageDescriptors(imgDescs);
    setAlignmentReferences(alignRefs);
    setLockedSectionId(secs[0]?.id ?? null);
    setSaveState("saved");
  }, []);

  useEffect(() => {
    async function init() {
      const [wsList, docs, appSet, keyExists, samples, dirty] = await Promise.all([
        api.listWorkspaces(),
        api.listDocuments(),
        api.getAppSettings(),
        api.hasGeminiApiKey(),
        api.listVoiceSamples(),
        api.listDirtyRecoveryDocuments(),
      ]);
      setWorkspaces(wsList);
      const initialWsId = wsList[0]?.id ?? "default-workspace";
      setActiveWorkspaceId(initialWsId);
      setSettings(appSet);
      setHasApiKey(keyExists);
      setVoiceSamples(samples);
      setRecoveryDocs(dirty);
      setSectionLinks(await api.listSectionLinks(initialWsId));

      if (docs.length === 0) {
        await createSampleProjectSuite(initialWsId);
      } else {
        setDocuments(docs);
        const wsDocs = docs.filter((d) => !d.workspace_id || d.workspace_id === initialWsId);
        await loadDocumentBundle(wsDocs[0] ?? docs[0]);
      }
    }
    init().catch((err) => setLastError(String(err)));
  }, [loadDocumentBundle]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setModal((prev) => (prev === "palette" ? null : "palette"));
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const persistDocument = useCallback(
    async (
      docId: string,
      title: string,
      md: string,
      headingIds?: Array<string | null>,
      dirty = false
    ) => {
      setSaveState("saving");
      const parsed = parseMarkdownSections(md, sectionsRef.current, headingIds);
      const saved = await api.saveDocument(docId, title, md, parsed, null, dirty);
      const updatedSections = await api.listSections(docId);
      setSections(updatedSections);
      setDocuments((prev) => prev.map((d) => (d.id === saved.id ? saved : d)));
      setSectionLinks(await api.listSectionLinks(activeWorkspaceId));
      setSaveState(dirty ? "dirty" : "saved");
      return saved;
    },
    [activeWorkspaceId]
  );

  const handleMarkdownChange = useCallback(
    (newMd: string, headingIds: Array<string | null>) => {
      if (!activeDoc) return;
      const docId = activeDoc.id;
      const title = activeDoc.title;
      setActiveDoc((prev) => (prev ? { ...prev, content_markdown: newMd } : prev));
      setSaveState("dirty");

      if (autosaveTimerRef.current) {
        window.clearTimeout(autosaveTimerRef.current);
      }
      const delay = settings?.autosave_interval_ms ?? 1200;
      autosaveTimerRef.current = window.setTimeout(() => {
        persistDocument(docId, title, newMd, headingIds, false).catch((e) =>
          setLastError(String(e))
        );
      }, delay);
    },
    [activeDoc, settings, persistDocument]
  );

  const handleTitleChange = (newTitle: string) => {
    if (!activeDoc) return;
    setActiveDoc({ ...activeDoc, title: newTitle });
    setSaveState("dirty");
    if (autosaveTimerRef.current) window.clearTimeout(autosaveTimerRef.current);
    autosaveTimerRef.current = window.setTimeout(() => {
      persistDocument(activeDoc.id, newTitle, activeDoc.content_markdown, undefined, false).catch(
        (e) => setLastError(String(e))
      );
    }, 800);
  };

  // Resolve current EditingScope deterministically
  const { currentScope, scopeLabel } = useMemo(() => {
    const docMd = activeDoc?.content_markdown ?? "";
    if (scopeType === "selection" && selectionSnap.selectedText.trim()) {
      return {
        currentScope: {
          scope_type: "selection" as const,
          section_id: lockedSectionId ?? selectionSnap.activeSectionId,
          target_text: selectionSnap.selectedText,
          target_hash: "",
          selection_from: selectionSnap.from,
          selection_to: selectionSnap.to,
        },
        scopeLabel: `Selected text (${selectionSnap.selectedText.slice(0, 36)}…)`,
      };
    }
    if (scopeType === "paragraph" && selectionSnap.paragraphText.trim()) {
      return {
        currentScope: {
          scope_type: "paragraph" as const,
          section_id: lockedSectionId ?? selectionSnap.activeSectionId,
          target_text: selectionSnap.paragraphText,
          target_hash: "",
        },
        scopeLabel: `Active paragraph (${selectionSnap.paragraphText.slice(0, 36)}…)`,
      };
    }
    if (scopeType === "section" || scopeType === "subsection") {
      const targetSec =
        sections.find((s) => s.id === lockedSectionId) ??
        sections.find((s) => s.heading_text === selectionSnap.activeHeadingText) ??
        sections[0];
      if (targetSec) {
        return {
          currentScope: {
            scope_type: "section" as const,
            section_id: targetSec.id,
            target_text: targetSec.content_markdown,
            target_hash: targetSec.content_hash,
          },
          scopeLabel: `Section: ${targetSec.heading_text}`,
        };
      }
    }
    return {
      currentScope: {
        scope_type: "document" as const,
        section_id: null,
        target_text: docMd,
        target_hash: "",
      },
      scopeLabel: `Complete document (${activeDoc?.title ?? ""})`,
    };
  }, [activeDoc, scopeType, selectionSnap, lockedSectionId, sections]);

  const handleRunReview = async () => {
    if (!activeDoc) return;
    setReviewBusy(true);
    setLastError(null);
    try {
      await persistDocument(activeDoc.id, activeDoc.title, activeDoc.content_markdown);
      const effectivePermissions =
        operationType === "coherence_review"
          ? { ...permissions, read_document: true, suggest: false }
          : permissions;

      const effectiveScope =
        operationType === "coherence_review"
          ? {
              scope_type: "document" as const,
              section_id: null,
              target_text: activeDoc.content_markdown,
              target_hash: "",
            }
          : currentScope;

      await api.runAiReview({
        documentId: activeDoc.id,
        fullDocumentMarkdown: activeDoc.content_markdown,
        operationType,
        scope: effectiveScope,
        permissions: effectivePermissions,
        config: reviewConfig,
      });

      const [obs, sugs, sess, secs] = await Promise.all([
        api.listObservations(activeDoc.id),
        api.listSuggestions(activeDoc.id),
        api.listReviewSessions(activeDoc.id),
        api.listSections(activeDoc.id),
      ]);
      setObservations(obs);
      setSuggestions(sugs);
      setSessions(sess);
      setSections(secs);
    } catch (err) {
      setLastError(String(err));
    } finally {
      setReviewBusy(false);
    }
  };

  const handleAcceptSuggestion = async (id: string, editedText?: string) => {
    if (!activeDoc) return;
    setLastError(null);
    try {
      const updatedMd = await api.applySuggestion(
        id,
        activeDoc.content_markdown,
        editedText ?? null
      );
      const saved = await persistDocument(activeDoc.id, activeDoc.title, updatedMd);
      setActiveDoc(saved);
      const [sugs, snaps] = await Promise.all([
        api.listSuggestions(activeDoc.id),
        api.listVersionSnapshots(activeDoc.id),
      ]);
      setSuggestions(sugs);
      setSnapshots(snaps);
    } catch (err) {
      setLastError(String(err));
      const sugs = await api.listSuggestions(activeDoc.id);
      setSuggestions(sugs);
    }
  };

  const handleRejectSuggestion = async (id: string) => {
    if (!activeDoc) return;
    await api.rejectSuggestion(id);
    setSuggestions(await api.listSuggestions(activeDoc.id));
  };

  const handleNewDocument = async () => {
    const created = await api.createDocument(
      "Untitled Document",
      "# Introduction\n\n",
      null,
      activeWorkspaceId
    );
    const parsed = parseMarkdownSections("# Introduction\n\n");
    const saved = await api.saveDocument(
      created.id,
      created.title,
      "# Introduction\n\n",
      parsed,
      null,
      false
    );
    setDocuments((prev) => [saved, ...prev]);
    await loadDocumentBundle(saved);
  };

  const createSampleProjectSuite = async (targetWorkspaceId?: string) => {
    let wsId = targetWorkspaceId;
    if (!wsId) {
      const ws = await api.createWorkspace(
        SAMPLE_WORKSPACE_NAME,
        "4 linked documents demonstrating cross-document alignment and change flagging"
      );
      setWorkspaces((prev) => [...prev, ws]);
      wsId = ws.id;
    }
    setActiveWorkspaceId(wsId);

    const specs = [
      { title: SAMPLE_DOCUMENT_TITLE, md: SAMPLE_DOCUMENT_MARKDOWN },
      { title: SAMPLE_CFO_MEMO_TITLE, md: SAMPLE_CFO_MEMO_MARKDOWN },
      { title: SAMPLE_COMMUNITY_BRIEF_TITLE, md: SAMPLE_COMMUNITY_BRIEF_MARKDOWN },
      { title: SAMPLE_SAFETY_ANNEX_TITLE, md: SAMPLE_SAFETY_ANNEX_MARKDOWN },
    ];

    const savedDocs: DocumentRecord[] = [];
    const sectionsByTitle: Record<string, DocumentSection[]> = {};

    for (const sp of specs) {
      const created = await api.createDocument(sp.title, sp.md, null, wsId);
      const parsed = parseMarkdownSections(sp.md);
      const saved = await api.saveDocument(created.id, sp.title, sp.md, parsed, null, false);
      savedDocs.push(saved);
      sectionsByTitle[sp.title] = await api.listSections(saved.id);
    }

    const proposalDoc = savedDocs[0];
    const cfoDoc = savedDocs[1];
    const communityDoc = savedDocs[2];

    await api.saveEditorialContext(buildSampleEditorialContext(proposalDoc.id));

    // Wire Alignment References onto the Proposal
    await api.saveAlignmentReference({
      documentId: proposalDoc.id,
      referenceDocumentId: cfoDoc.id,
      title: cfoDoc.title,
      alignmentNotes:
        "Must align with £14.5M Phase 1 cap, 10% contingency requirement, and 4.5-year payback floor.",
      excerptMarkdown: "",
      enabled: true,
    });
    await api.saveAlignmentReference({
      documentId: proposalDoc.id,
      referenceDocumentId: communityDoc.id,
      title: communityDoc.title,
      alignmentNotes:
        "Tone and consultation commitments must match the Oakridge Community Consultation Brief.",
      excerptMarkdown: "",
      enabled: true,
    });

    // Wire Linked Sections across documents
    const findSec = (docTitle: string, substr: string) =>
      sectionsByTitle[docTitle]?.find((s) =>
        s.heading_text.toLowerCase().includes(substr.toLowerCase())
      )?.id;

    const pairs: Array<[string | undefined, string | undefined, string]> = [
      [
        findSec(SAMPLE_DOCUMENT_TITLE, "Financial Case"),
        findSec(SAMPLE_CFO_MEMO_TITLE, "Capital Ceiling"),
        "CapEx, contingency reserve, and payback assumptions must match CFO Memo",
      ],
      [
        findSec(SAMPLE_DOCUMENT_TITLE, "Community Impact"),
        findSec(SAMPLE_COMMUNITY_BRIEF_TITLE, "Acoustic & Visual"),
        "Community engagement tone & Oakridge mitigation commitments",
      ],
    ];

    for (const [a, b, note] of pairs) {
      if (a && b) {
        await api.createSectionLink({
          workspaceId: wsId,
          sourceSectionId: a,
          targetSectionId: b,
          linkNote: note,
        });
      }
    }

    setDocuments((prev) => [...savedDocs, ...prev]);
    setSectionLinks(await api.listSectionLinks(wsId));
    await loadDocumentBundle(proposalDoc);
  };

  const handleLoadSampleCase = async () => {
    await createSampleProjectSuite();
  };

  const handleExportMarkdown = async () => {
    if (!activeDoc) return;
    const dest = await save({
      defaultPath: `${activeDoc.title.replace(/[^a-z0-9-_ ]/gi, "_")}.md`,
      filters: [{ name: "Markdown", extensions: ["md"] }],
    });
    if (!dest) return;
    await api.exportMarkdownFile(dest, activeDoc.content_markdown);
  };

  const handleExportDoc = async () => {
    if (!activeDoc) return;
    const dest = await save({
      defaultPath: `${activeDoc.title.replace(/[^a-z0-9-_ ]/gi, "_")}.doc`,
      filters: [{ name: "Word Document", extensions: ["doc"] }],
    });
    if (!dest) return;
    const htmlBody = markdownToHtml(activeDoc.content_markdown);
    await api.exportDocFile(dest, activeDoc.title, htmlBody);
  };

  const workspaceDocs = useMemo(
    () =>
      documents.filter(
        (d) => !d.workspace_id || d.workspace_id === activeWorkspaceId
      ),
    [documents, activeWorkspaceId]
  );

  const flaggedSectionIds = useMemo(() => {
    const ids = new Set<string>();
    for (const l of sectionLinks) {
      if (l.needs_review) {
        ids.add(l.source_section_id);
        ids.add(l.target_section_id);
      }
    }
    return ids;
  }, [sectionLinks]);

  const flaggedLinkCount = useMemo(
    () => sectionLinks.filter((l) => l.needs_review).length,
    [sectionLinks]
  );

  return (
    <div className="h-screen w-screen flex flex-col bg-stone-100 text-stone-900 overflow-hidden">
      {/* Top Application Bar */}
      <header className="h-12 px-3 bg-white border-b border-stone-200 flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <select
            value={activeWorkspaceId}
            onChange={async (e) => {
              const wsId = e.target.value;
              setActiveWorkspaceId(wsId);
              setSectionLinks(await api.listSectionLinks(wsId));
              const wsDocs = documents.filter((d) => d.workspace_id === wsId);
              if (wsDocs[0]) {
                await loadDocumentBundle(wsDocs[0]);
              }
            }}
            title="Active Project Workspace"
            className="max-w-36 rounded border border-amber-300 bg-amber-50/70 px-2 py-1 text-xs font-semibold text-amber-950 truncate"
          >
            {workspaces.map((w) => (
              <option key={w.id} value={w.id}>
                📁 {w.name}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => setModal("workspaces")}
            title="Manage Project Workspaces (Create, Export, Import, Delete, Move Files)"
            className="p-1.5 rounded hover:bg-stone-100 text-stone-600"
          >
            <FolderPlus className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={async () => {
              const ws = workspaces.find((w) => w.id === activeWorkspaceId);
              const name = (ws?.name ?? "workspace").replace(/[^a-z0-9-_ ]/gi, "_");
              const dest = await save({
                defaultPath: `${name}.workspace.json`,
                filters: [{ name: "Workspace Bundle", extensions: ["json"] }],
              });
              if (!dest) return;
              await api.exportWorkspaceToFile(activeWorkspaceId, dest);
            }}
            title="Export Entire Project Workspace (.json)"
            className="inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-medium text-stone-700 hover:bg-stone-100 border border-stone-200"
          >
            <Download className="w-3 h-3" /> Export Project
          </button>

          <select
            value={activeDoc?.id ?? ""}
            onChange={(e) => {
              const found = workspaceDocs.find((d) => d.id === e.target.value);
              if (found) loadDocumentBundle(found);
            }}
            className="max-w-44 rounded border border-stone-300 bg-stone-50 px-2 py-1 text-xs font-medium text-stone-800 truncate"
          >
            {workspaceDocs.map((d) => (
              <option key={d.id} value={d.id}>
                {d.title}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={handleNewDocument}
            title="New Document"
            className="p-1.5 rounded hover:bg-stone-100 text-stone-600"
          >
            <FilePlus2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setModal("importer")}
            title="Import Document (.doc, .docx, .md, .txt) with Interactive Sectioning"
            className="p-1.5 rounded hover:bg-stone-100 text-stone-600"
          >
            <FolderOpen className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={handleExportMarkdown}
            title="Export Portable Markdown (.md)"
            className="p-1.5 rounded hover:bg-stone-100 text-stone-600"
          >
            <Download className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={handleExportDoc}
            title="Export for Microsoft Word (.doc)"
            className="inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-medium text-stone-700 hover:bg-stone-100 border border-stone-200"
          >
            <FileText className="w-3.5 h-3.5" /> .doc
          </button>
          <button
            type="button"
            onClick={handleLoadSampleCase}
            title="Load Multi-Document Sample Project (4 Linked Documents)"
            className="inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-medium text-amber-800 bg-amber-50 hover:bg-amber-100 border border-amber-200"
          >
            <Sparkles className="w-3 h-3" /> Sample Project
          </button>

          <div className="w-px h-5 bg-stone-200 mx-1" />

          {activeDoc && (
            <input
              type="text"
              value={activeDoc.title}
              onChange={(e) => handleTitleChange(e.target.value)}
              className="text-sm font-semibold text-stone-900 bg-transparent border-b border-transparent focus:border-amber-500 focus:outline-none px-1 py-0.5 min-w-48"
            />
          )}
        </div>

        <div className="flex items-center gap-1.5">
          {/* Save State Indicator */}
          <span className="text-[11px] text-stone-500 inline-flex items-center gap-1 mr-2">
            {saveState === "saving" ? (
              <>
                <Loader2 className="w-3 h-3 animate-spin" /> Saving…
              </>
            ) : saveState === "dirty" ? (
              "Unsaved changes…"
            ) : (
              <>
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /> Saved locally
              </>
            )}
          </span>

          <button
            type="button"
            onClick={() => setModal("links")}
            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded text-xs ${
              flaggedLinkCount > 0
                ? "bg-rose-50 text-rose-800 border border-rose-200 font-medium"
                : "text-stone-700 hover:bg-stone-100"
            }`}
          >
            <Link2 className="w-3.5 h-3.5" /> Links
            {flaggedLinkCount > 0 && (
              <span className="px-1.5 py-0.2 rounded-full bg-rose-600 text-white text-[10px]">
                {flaggedLinkCount}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => setModal("search")}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded text-xs text-stone-700 hover:bg-stone-100"
          >
            <Search className="w-3.5 h-3.5" /> Search
          </button>
          <button
            type="button"
            onClick={() => setModal("context")}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded text-xs text-stone-700 hover:bg-stone-100"
          >
            <BookOpen className="w-3.5 h-3.5" /> Context
          </button>
          <button
            type="button"
            onClick={async () => {
              if (!activeDoc) return;
              setDashboardSummary(await api.getDashboardSummary(activeDoc.id));
              setModal("dashboard");
            }}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded text-xs text-stone-700 hover:bg-stone-100"
          >
            <BarChart3 className="w-3.5 h-3.5" /> Dashboard
          </button>
          <button
            type="button"
            onClick={() => setModal("history")}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded text-xs text-stone-700 hover:bg-stone-100"
          >
            <History className="w-3.5 h-3.5" /> History
          </button>
          <button
            type="button"
            onClick={() => setModal("style")}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded text-xs text-stone-700 hover:bg-stone-100"
          >
            <Palette className="w-3.5 h-3.5" /> Style
          </button>
          <button
            type="button"
            onClick={async () => {
              setBackups(await api.listBackups());
              setHasApiKey(await api.hasGeminiApiKey());
              setModal("settings");
            }}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded text-xs text-stone-700 hover:bg-stone-100"
          >
            <Settings className="w-3.5 h-3.5" /> Settings
          </button>

          <div className="w-px h-5 bg-stone-200 mx-1" />

          <button
            type="button"
            onClick={() => setShowAssistant((v) => !v)}
            title={showAssistant ? "Hide Editorial Assistant" : "Show Editorial Assistant"}
            className="p-1.5 rounded hover:bg-stone-100 text-stone-700"
          >
            {showAssistant ? (
              <PanelRightClose className="w-4 h-4" />
            ) : (
              <PanelRightOpen className="w-4 h-4" />
            )}
          </button>
        </div>
      </header>

      {/* Crash Recovery Banner */}
      {recoveryDocs.length > 0 && (
        <div className="px-4 py-2 bg-amber-50 border-b border-amber-200 flex items-center justify-between text-xs text-amber-950">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-700" />
            <span>
              Recovered {recoveryDocs.length} document(s) with unsaved local state from an abnormal termination.
            </span>
          </div>
          <button
            type="button"
            onClick={async () => {
              for (const d of recoveryDocs) {
                await persistDocument(d.id, d.title, d.content_markdown, undefined, false);
              }
              setRecoveryDocs([]);
            }}
            className="px-2.5 py-1 rounded bg-amber-700 text-white font-medium"
          >
            Mark Recovered & Clear
          </button>
        </div>
      )}

      {/* Main Three-Pane Workspace */}
      <div className="flex-1 flex min-h-0">
        {/* Left: Document Outline */}
        <aside className="w-64 shrink-0 min-h-0">
          <DocumentOutline
            sections={sections}
            observations={observations}
            suggestions={suggestions}
            flaggedSectionIds={flaggedSectionIds}
            activeSectionId={
              sections.find((s) => s.heading_text === selectionSnap.activeHeadingText)?.id ?? null
            }
            selectedScopeSectionId={scopeType === "section" ? lockedSectionId : null}
            onNavigateToSection={(sec) => {
              setScrollToHeading(sec.heading_text);
            }}
            onSelectSectionScope={(sec) => {
              setLockedSectionId(sec.id);
              setScopeType("section");
              setShowAssistant(true);
            }}
          />
        </aside>

        {/* Center: Document Editor */}
        <main className="flex-1 min-w-0 min-h-0">
          {activeDoc && (
            <EditorialEditor
              documentId={activeDoc.id}
              markdown={activeDoc.content_markdown}
              scrollToHeadingText={scrollToHeading}
              highlightOnJump={settings?.highlight_on_jump ?? true}
              pendingImageAction={pendingImageAction}
              onPendingImageActionHandled={() => setPendingImageAction(null)}
              onRequestInsertImage={() => setModal("image")}
              onImageClick={(info) => {
                // Hydrate hiddenDescriptor from SQLite if node attribute is empty
                const matched = info.descriptorId
                  ? imageDescriptors.find((d) => d.id === info.descriptorId)
                  : imageDescriptors.find(
                      (d) => d.image_label.toLowerCase() === info.alt.toLowerCase()
                    );
                setClickedImage({
                  ...info,
                  descriptorId: info.descriptorId ?? matched?.id ?? null,
                  hiddenDescriptor: info.hiddenDescriptor || matched?.hidden_descriptor || "",
                });
                setModal("image_edit");
              }}
              onScrollHandled={() => setScrollToHeading(null)}
              onMarkdownChange={handleMarkdownChange}
              onSelectionChange={setSelectionSnap}
            />
          )}
        </main>

        {/* Right: Contextual Editorial Assistant */}
        {showAssistant && activeDoc && (
          <aside className="w-96 shrink-0 min-h-0">
            <EditorialAssistant
              scope={currentScope}
              scopeLabel={scopeLabel}
              onChangeScopeType={setScopeType}
              permissions={permissions}
              onChangePermissions={setPermissions}
              config={reviewConfig}
              onChangeConfig={setReviewConfig}
              operationType={operationType}
              onChangeOperationType={setOperationType}
              onRunReview={handleRunReview}
              reviewBusy={reviewBusy}
              lastError={lastError}
              sessions={sessions}
              sections={sections}
              observations={observations}
              suggestions={suggestions}
              styleGuides={styleGuides}
              currentDocumentMarkdown={activeDoc.content_markdown}
              onNavigateToSection={(sectionId, fallbackText) => {
                const sec = sectionId
                  ? sections.find((s) => s.id === sectionId)
                  : null;
                if (sec) {
                  setScrollToHeading(sec.heading_text);
                  setLockedSectionId(sec.id);
                } else if (fallbackText) {
                  setScrollToHeading(fallbackText);
                }
              }}
              onUpdateObservationStatus={async (id, status, assertionResolution) => {
                await api.updateObservationStatus(id, status, assertionResolution ?? null);
                setObservations(await api.listObservations(activeDoc.id));
              }}
              onAcceptSuggestion={handleAcceptSuggestion}
              onRejectSuggestion={handleRejectSuggestion}
              onAcceptAllInScope={async () => {
                const freshPending = suggestions.filter(
                  (s) =>
                    s.status === "pending" &&
                    activeDoc.content_markdown.includes(s.original_text)
                );
                for (const s of freshPending) {
                  await handleAcceptSuggestion(s.id);
                }
              }}
              onRejectAllPending={async () => {
                const pending = suggestions.filter((s) => s.status === "pending");
                for (const s of pending) {
                  await api.rejectSuggestion(s.id);
                }
                setSuggestions(await api.listSuggestions(activeDoc.id));
              }}
              messages={messages}
              onSendMessage={async (text, observationId) => {
                setMessageBusy(true);
                setLastError(null);
                try {
                  await api.sendEditorialMessage({
                    documentId: activeDoc.id,
                    sectionId: currentScope.section_id,
                    observationId: observationId ?? null,
                    userMessage: text,
                    scopeText: currentScope.target_text,
                  });
                  setMessages(await api.listEditorialMessages(activeDoc.id, null));
                } catch (err) {
                  setLastError(String(err));
                } finally {
                  setMessageBusy(false);
                }
              }}
              messageBusy={messageBusy}
              onOpenReviewsModal={() => setModal("reviews_modal")}
            />
          </aside>
        )}
      </div>

      {/* Modals */}
      {modal === "context" && editorialContext && (
        <EditorialContextModal
          context={editorialContext}
          documents={documents}
          alignmentReferences={alignmentReferences}
          onAlignmentChanged={async () => {
            setAlignmentReferences(await api.listAlignmentReferences(editorialContext.document_id));
          }}
          onSave={async (ctx) => {
            const saved = await api.saveEditorialContext(ctx);
            setEditorialContext(saved);
          }}
          onClose={() => setModal(null)}
        />
      )}

      {modal === "importer" && (
        <DocumentImporterModal
          onImportComplete={async (title, content) => {
            const created = await api.createDocument(title, content, null, activeWorkspaceId);
            const parsed = parseMarkdownSections(content);
            const saved = await api.saveDocument(
              created.id,
              title,
              content,
              parsed,
              null,
              false
            );
            setDocuments((prev) => [saved, ...prev]);
            await loadDocumentBundle(saved);
          }}
          onClose={() => setModal(null)}
        />
      )}

      {modal === "workspaces" && (
        <WorkspaceManagerModal
          workspaces={workspaces}
          activeWorkspaceId={activeWorkspaceId}
          documents={documents}
          onRefreshAll={async (preferredWsId, preferredDocId) => {
            const [wsList, docs] = await Promise.all([
              api.listWorkspaces(),
              api.listDocuments(),
            ]);
            setWorkspaces(wsList);
            setDocuments(docs);
            const targetWs =
              preferredWsId && wsList.some((w) => w.id === preferredWsId)
                ? preferredWsId
                : wsList[0]?.id ?? "default-workspace";
            setActiveWorkspaceId(targetWs);
            setSectionLinks(await api.listSectionLinks(targetWs));
            const wsDocs = docs.filter(
              (d) => (d.workspace_id ?? "default-workspace") === targetWs
            );
            const targetDoc =
              (preferredDocId && docs.find((d) => d.id === preferredDocId)) ||
              wsDocs[0] ||
              docs[0];
            if (targetDoc) {
              await loadDocumentBundle(targetDoc);
            }
          }}
          onOpenDocument={async (doc) => {
            const wsId = doc.workspace_id ?? "default-workspace";
            setActiveWorkspaceId(wsId);
            setSectionLinks(await api.listSectionLinks(wsId));
            await loadDocumentBundle(doc);
          }}
          onClose={() => setModal(null)}
        />
      )}

      {modal === "links" && (
        <LinkedSectionsModal
          workspaceId={activeWorkspaceId}
          documents={workspaceDocs}
          links={sectionLinks}
          onLinksChanged={async () => {
            setSectionLinks(await api.listSectionLinks(activeWorkspaceId));
          }}
          onNavigateToSection={async (docId, headingText) => {
            const d = await api.getDocument(docId);
            if (d) {
              await loadDocumentBundle(d);
              setScrollToHeading(headingText);
            }
          }}
          onClose={() => setModal(null)}
        />
      )}

      {modal === "palette" && (
        <CommandPaletteModal
          sections={sections}
          onNavigateSection={(sec) => setScrollToHeading(sec.heading_text)}
          onSetScope={(type, secId) => {
            setScopeType(type);
            if (secId) setLockedSectionId(secId);
            setShowAssistant(true);
          }}
          onOpenModal={(m) => setModal(m)}
          onClose={() => setModal(null)}
        />
      )}

      {modal === "dashboard" && dashboardSummary && (
        <EditorialDashboardModal
          summary={dashboardSummary}
          onNavigateToSection={(sec) => {
            setScrollToHeading(sec.heading_text);
            setLockedSectionId(sec.id);
          }}
          onOpenReviewsModal={() => setModal("reviews_modal")}
          onClose={() => setModal(null)}
        />
      )}

      {modal === "reviews_modal" && activeDoc && (
        <ReviewsAndOutstandingModal
          sections={sections}
          sessions={sessions}
          observations={observations}
          suggestions={suggestions}
          flaggedLinks={sectionLinks.filter(
            (l) =>
              l.needs_review &&
              (l.source_document_id === activeDoc.id ||
                l.target_document_id === activeDoc.id)
          )}
          onUpdateObservationStatus={async (id, status, assertionResolution) => {
            await api.updateObservationStatus(id, status, assertionResolution ?? null);
            setObservations(await api.listObservations(activeDoc.id));
          }}
          onAcceptSuggestion={handleAcceptSuggestion}
          onRejectSuggestion={handleRejectSuggestion}
          onClearLinkFlag={async (id) => {
            await api.clearSectionLinkFlag(id);
            setSectionLinks(await api.listSectionLinks(activeWorkspaceId));
          }}
          onNavigateToSection={(sec) => {
            setScrollToHeading(sec.heading_text);
            setLockedSectionId(sec.id);
          }}
          onClose={() => setModal(null)}
        />
      )}

      {modal === "history" && activeDoc && (
        <VersionHistoryModal
          snapshots={snapshots}
          currentMarkdown={activeDoc.content_markdown}
          onCreateSnapshot={async (label) => {
            await api.createVersionSnapshot(
              activeDoc.id,
              label,
              "manual",
              activeDoc.content_markdown
            );
            setSnapshots(await api.listVersionSnapshots(activeDoc.id));
          }}
          onRestoreSnapshot={async (snap) => {
            await api.createVersionSnapshot(
              activeDoc.id,
              `Before restore (${snap.label})`,
              "pre_restore",
              activeDoc.content_markdown
            );
            const saved = await persistDocument(
              activeDoc.id,
              activeDoc.title,
              snap.content_markdown
            );
            setActiveDoc(saved);
            setSnapshots(await api.listVersionSnapshots(activeDoc.id));
          }}
          onClose={() => setModal(null)}
        />
      )}

      {modal === "style" && activeDoc && (
        <StyleGuideModal
          documentId={activeDoc.id}
          guides={styleGuides}
          voiceSamples={voiceSamples}
          onSaveGuide={async (g) => {
            await api.saveStyleGuide(g);
            setStyleGuides(await api.listStyleGuides(activeDoc.id));
          }}
          onAddVoiceSample={async (title, sampleText) => {
            await api.saveVoiceSample(title, sampleText, true);
            setVoiceSamples(await api.listVoiceSamples());
          }}
          onToggleVoiceSample={async (id, enabled) => {
            await api.toggleVoiceSample(id, enabled);
            setVoiceSamples(await api.listVoiceSamples());
          }}
          onDeleteVoiceSample={async (id) => {
            await api.deleteVoiceSample(id);
            setVoiceSamples(await api.listVoiceSamples());
          }}
          onClose={() => setModal(null)}
        />
      )}

      {modal === "settings" && settings && (
        <SettingsAndBackupModal
          settings={settings}
          hasApiKey={hasApiKey}
          backups={backups}
          onSaveSettings={async (s) => {
            await api.saveAppSettings(s);
            setSettings(s);
          }}
          onSaveApiKey={async (key) => {
            await api.setGeminiApiKey(key);
            setHasApiKey(await api.hasGeminiApiKey());
          }}
          onDeleteApiKey={async () => {
            await api.deleteGeminiApiKey();
            setHasApiKey(await api.hasGeminiApiKey());
          }}
          onCreateBackup={async () => {
            await api.createBackup();
            setBackups(await api.listBackups());
          }}
          onRestoreBackup={async (path) => {
            await api.restoreBackup(path);
            const docs = await api.listDocuments();
            setDocuments(docs);
            if (docs[0]) await loadDocumentBundle(docs[0]);
          }}
          onClose={() => setModal(null)}
        />
      )}

      {modal === "image" && activeDoc && (
        <ImageInsertModal
          documentId={activeDoc.id}
          activeSectionId={
            sections.find((s) => s.heading_text === selectionSnap.activeHeadingText)?.id ??
            lockedSectionId
          }
          existingDescriptors={imageDescriptors}
          onInsertImage={(src, alt, descriptorId, hiddenDescriptor) =>
            setPendingImageAction({
              type: "insert",
              src,
              alt,
              descriptorId,
              hiddenDescriptor,
            })
          }
          onDescriptorsChanged={async () => {
            setImageDescriptors(await api.listImageDescriptors(activeDoc.id));
          }}
          onClose={() => setModal(null)}
        />
      )}

      {modal === "image_edit" && activeDoc && clickedImage && (
        <ImageEditModal
          documentId={activeDoc.id}
          activeSectionId={
            sections.find((s) => s.heading_text === selectionSnap.activeHeadingText)?.id ??
            lockedSectionId
          }
          image={clickedImage}
          onSaveEdits={async (pos, newAlt, newHiddenDescriptor, descriptorId) => {
            let finalDescriptorId = descriptorId;
            if (descriptorId) {
              await api.updateImageDescriptor(
                descriptorId,
                newAlt || "image",
                newHiddenDescriptor
              );
            } else if (newHiddenDescriptor) {
              const rec = await api.saveManualImageDescriptor({
                documentId: activeDoc.id,
                sectionId:
                  sections.find((s) => s.heading_text === selectionSnap.activeHeadingText)?.id ??
                  lockedSectionId,
                imageLabel: newAlt || "image",
                imageHash: `${Date.now()}`,
                hiddenDescriptor: newHiddenDescriptor,
              });
              finalDescriptorId = rec.id;
            }
            setImageDescriptors(await api.listImageDescriptors(activeDoc.id));
            setPendingImageAction({
              type: "update",
              pos,
              alt: newAlt,
              descriptorId: finalDescriptorId,
              hiddenDescriptor: newHiddenDescriptor,
            });
          }}
          onDeleteImage={async (pos, descriptorId) => {
            if (descriptorId) {
              await api.deleteImageDescriptor(descriptorId);
              setImageDescriptors(await api.listImageDescriptors(activeDoc.id));
            }
            setPendingImageAction({
              type: "delete",
              pos,
            });
          }}
          onClose={() => {
            setClickedImage(null);
            setModal(null);
          }}
        />
      )}

      {modal === "search" && (
        <div className="fixed inset-0 z-50 bg-stone-900/50 flex items-start justify-center pt-16 p-4">
          <div className="bg-white rounded-xl shadow-xl border border-stone-200 w-full max-w-2xl p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1 bg-stone-100 p-0.5 rounded-md text-xs">
                {(
                  [
                    { id: "bm25", label: "BM25 (Offline)" },
                    { id: "hyde", label: "HyDE (Embeddings)" },
                    { id: "hybrid", label: "Hybrid (BM25 + HyDE)" },
                  ] as const
                ).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setSearchMode(m.id)}
                    className={`px-2.5 py-1 rounded transition-colors ${
                      searchMode === m.id
                        ? "bg-white shadow-2xs font-medium text-stone-900"
                        : "text-stone-600 hover:text-stone-900"
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => setModal(null)}
                className="px-2.5 py-1 rounded border border-stone-300 text-xs text-stone-600 hover:bg-stone-100"
              >
                Close
              </button>
            </div>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!searchQuery.trim()) return;
                setSearchBusy(true);
                setSearchError(null);
                try {
                  const res = await api.searchSections(searchQuery, searchMode);
                  setSearchResults(res.results);
                  setHydePassage(res.hyde_passage);
                  setNewlyEmbeddedCount(res.newly_embedded_count);
                } catch (err) {
                  setSearchError(String(err));
                } finally {
                  setSearchBusy(false);
                }
              }}
              className="flex gap-2"
            >
              <input
                type="text"
                autoFocus
                placeholder={
                  searchMode === "bm25"
                    ? "Search sections with BM25 keywords…"
                    : "Describe what you are looking for (HyDE expands into a hypothetical passage)…"
                }
                value={searchQuery}
                onChange={async (e) => {
                  const q = e.target.value;
                  setSearchQuery(q);
                  if (searchMode === "bm25" && q.trim().length > 1) {
                    const res = await api.searchSections(q, "bm25");
                    setSearchResults(res.results);
                    setHydePassage(null);
                  } else if (q.trim().length <= 1) {
                    setSearchResults([]);
                  }
                }}
                className="flex-1 rounded border border-stone-300 px-3 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
              <button
                type="submit"
                disabled={searchBusy || !searchQuery.trim()}
                className="px-3.5 py-1.5 rounded bg-stone-900 text-white text-xs font-medium hover:bg-stone-800 disabled:opacity-40 inline-flex items-center gap-1.5"
              >
                {searchBusy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                Search
              </button>
            </form>

            {searchError && (
              <div className="p-2 rounded bg-rose-50 border border-rose-200 text-rose-800 text-xs">
                {searchError}
              </div>
            )}

            {hydePassage && (
              <div className="p-2.5 rounded-lg bg-amber-50/70 border border-amber-200 text-xs space-y-1">
                <div className="flex items-center justify-between text-[11px] font-semibold text-amber-900">
                  <span>HyDE Hypothetical Passage</span>
                  {newlyEmbeddedCount > 0 && (
                    <span className="font-normal text-amber-700">
                      Embedded {newlyEmbeddedCount} updated section(s)
                    </span>
                  )}
                </div>
                <p className="text-stone-700 italic leading-snug">{hydePassage}</p>
              </div>
            )}

            <div className="max-h-80 overflow-y-auto divide-y divide-stone-200">
              {searchResults.length === 0 && !searchBusy ? (
                <div className="py-6 text-center text-xs text-stone-400">
                  Enter a query and run {searchMode.toUpperCase()} section search.
                </div>
              ) : (
                searchResults.map((r, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={async () => {
                      const d = await api.getDocument(r.document_id);
                      if (d) {
                        await loadDocumentBundle(d);
                        if (r.heading_text) setScrollToHeading(r.heading_text);
                      }
                      setModal(null);
                    }}
                    className="w-full text-left py-2.5 px-2 hover:bg-amber-50 text-xs space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-stone-900 truncate">
                        {r.document_title}
                        {r.heading_text ? ` › ${r.heading_text}` : ""}
                      </span>
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-stone-100 text-stone-600 shrink-0">
                        score {r.score.toFixed(3)}
                        {r.semantic_score != null ? ` • sem ${r.semantic_score.toFixed(2)}` : ""}
                        {r.bm25_score != null ? ` • bm25 ${r.bm25_score.toFixed(2)}` : ""}
                      </span>
                    </div>
                    <div className="text-stone-500 line-clamp-2">{r.snippet}</div>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
