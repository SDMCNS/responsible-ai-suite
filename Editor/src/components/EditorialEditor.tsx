import { useEffect, useRef, useState } from "react";
import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Heading from "@tiptap/extension-heading";
import Link from "@tiptap/extension-link";
import Placeholder from "@tiptap/extension-placeholder";
import Table from "@tiptap/extension-table";
import TableCell from "@tiptap/extension-table-cell";
import TableHeader from "@tiptap/extension-table-header";
import TableRow from "@tiptap/extension-table-row";
import TaskItem from "@tiptap/extension-task-item";
import TaskList from "@tiptap/extension-task-list";
import Image from "@tiptap/extension-image";
import Underline from "@tiptap/extension-underline";
import Subscript from "@tiptap/extension-subscript";
import Superscript from "@tiptap/extension-superscript";
import {
  Bold,
  Italic,
  Underline as UnderlineIcon,
  Strikethrough,
  Subscript as SubscriptIcon,
  Superscript as SuperscriptIcon,
  List,
  ListOrdered,
  CheckSquare,
  Quote,
  Code,
  Table as TableIcon,
  Link as LinkIcon,
  Image as ImageIcon,
  Undo2,
  Redo2,
  Heading1,
  Heading2,
  Heading3,
  ChevronDown,
  ChevronUp,
  Minus,
  RemoveFormatting,
} from "lucide-react";
import { htmlToMarkdown, markdownToHtml } from "../utils/markdown";
import type { ClickedImageInfo } from "./ImageEditModal";

const StableHeading = Heading.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      sectionId: {
        default: null,
        parseHTML: (el) => el.getAttribute("data-section-id"),
        renderHTML: (attrs) =>
          attrs.sectionId ? { "data-section-id": attrs.sectionId } : {},
      },
    };
  },
});

const EditorialImage = Image.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      descriptorId: {
        default: null,
        parseHTML: (el) => el.getAttribute("data-descriptor-id"),
        renderHTML: (attrs) =>
          attrs.descriptorId ? { "data-descriptor-id": attrs.descriptorId } : {},
      },
      hiddenDescriptor: {
        default: "",
        parseHTML: (el) => el.getAttribute("data-hidden-descriptor") || "",
        renderHTML: (attrs) =>
          attrs.hiddenDescriptor
            ? { "data-hidden-descriptor": attrs.hiddenDescriptor }
            : {},
      },
    };
  },
});

export interface PendingImageAction {
  type: "insert" | "update" | "delete";
  pos?: number;
  src?: string;
  alt?: string;
  descriptorId?: string | null;
  hiddenDescriptor?: string;
}

export interface SelectionSnapshot {
  selectedText: string;
  paragraphText: string;
  from: number;
  to: number;
  activeHeadingText: string | null;
  activeSectionId: string | null;
}

interface EditorialEditorProps {
  documentId: string;
  markdown: string;
  scrollToHeadingText: string | null;
  highlightOnJump?: boolean;
  pendingImageAction: PendingImageAction | null;
  onPendingImageActionHandled: () => void;
  onRequestInsertImage: () => void;
  onImageClick: (info: ClickedImageInfo) => void;
  onScrollHandled: () => void;
  onMarkdownChange: (newMarkdown: string, headingIds: Array<string | null>) => void;
  onSelectionChange: (snap: SelectionSnapshot) => void;
}

export function EditorialEditor({
  documentId,
  markdown,
  scrollToHeadingText,
  highlightOnJump = true,
  pendingImageAction,
  onPendingImageActionHandled,
  onRequestInsertImage,
  onImageClick,
  onScrollHandled,
  onMarkdownChange,
  onSelectionChange,
}: EditorialEditorProps) {
  const suppressUpdateRef = useRef(false);
  const lastDocIdRef = useRef<string>(documentId);
  const lastExternalMdRef = useRef<string>(markdown);
  const paperRef = useRef<HTMLDivElement | null>(null);
  const ribbonRef = useRef<HTMLDivElement | null>(null);
  const [ribbonExpanded, setRibbonExpanded] = useState(false);
  const [pureMarkdownOnly, setPureMarkdownOnly] = useState(false);
  const [highlightBox, setHighlightBox] = useState<{
    top: number;
    left: number;
    width: number;
    height: number;
    fading: boolean;
  } | null>(null);

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: false,
      }),
      StableHeading.configure({
        levels: [1, 2, 3, 4, 5, 6],
      }),
      Link.configure({
        openOnClick: false,
      }),
      Placeholder.configure({
        placeholder: "Begin writing your document… Use headings (#, ##, ###) to structure sections.",
      }),
      Table.configure({ resizable: true }),
      TableRow,
      TableHeader,
      TableCell,
      TaskList,
      TaskItem.configure({ nested: true }),
      EditorialImage.configure({ inline: false, allowBase64: true }),
      Underline,
      Subscript,
      Superscript,
    ],
    editorProps: {
      handleClickOn: (_view, _pos, node, nodePos) => {
        if (node.type.name === "image") {
          onImageClick({
            pos: nodePos,
            src: (node.attrs.src as string) || "",
            alt: (node.attrs.alt as string) || "",
            descriptorId: (node.attrs.descriptorId as string | null) ?? null,
            hiddenDescriptor: (node.attrs.hiddenDescriptor as string) || "",
          });
          return true;
        }
        return false;
      },
    },
    content: markdownToHtml(markdown),
    onUpdate: ({ editor: ed }) => {
      if (suppressUpdateRef.current) return;
      const html = ed.getHTML();
      const md = htmlToMarkdown(html);
      lastExternalMdRef.current = md;

      const headingIds: Array<string | null> = [];
      ed.state.doc.descendants((node) => {
        if (node.type.name === "heading") {
          headingIds.push((node.attrs.sectionId as string | null) ?? null);
        }
      });

      onMarkdownChange(md, headingIds);
    },
    onSelectionUpdate: ({ editor: ed }) => {
      const { from, to } = ed.state.selection;
      const selectedText =
        from !== to ? ed.state.doc.textBetween(from, to, "\n").trim() : "";

      const $from = ed.state.selection.$from;
      let paragraphText = "";
      for (let d = $from.depth; d > 0; d--) {
        const n = $from.node(d);
        if (n.type.name === "paragraph" || n.type.name === "heading") {
          paragraphText = n.textContent;
          break;
        }
      }

      // Find nearest preceding heading
      let activeHeadingText: string | null = null;
      let activeSectionId: string | null = null;
      ed.state.doc.nodesBetween(0, from, (node) => {
        if (node.type.name === "heading") {
          activeHeadingText = node.textContent;
          activeSectionId = (node.attrs.sectionId as string | null) ?? null;
        }
      });

      onSelectionChange({
        selectedText,
        paragraphText,
        from,
        to,
        activeHeadingText,
        activeSectionId,
      });
    },
  });

  // Sync when switching documents or when external markdown changes (e.g. suggestion applied / version restored)
  useEffect(() => {
    if (!editor) return;
    const docChanged = lastDocIdRef.current !== documentId;
    const mdChanged = lastExternalMdRef.current !== markdown;

    if (docChanged || mdChanged) {
      suppressUpdateRef.current = true;
      editor.commands.setContent(markdownToHtml(markdown), false);
      lastDocIdRef.current = documentId;
      lastExternalMdRef.current = markdown;
      suppressUpdateRef.current = false;
    }
  }, [documentId, markdown, editor]);

  // Scroll to heading (or quoted text) when clicked in DocumentOutline or Review Item
  useEffect(() => {
    if (!editor || !scrollToHeadingText) return;
    const needle = scrollToHeadingText.trim().toLowerCase();
    let targetPos: number | null = null;

    if (needle === "preamble") {
      targetPos = 0;
    } else {
      // 1. Exact or partial heading match
      editor.state.doc.descendants((node, pos) => {
        if (
          targetPos === null &&
          node.type.name === "heading" &&
          (node.textContent.trim().toLowerCase() === needle ||
            node.textContent.trim().toLowerCase().includes(needle))
        ) {
          targetPos = pos;
        }
      });

      // 2. Fallback: match quoted text snippet anywhere in the document
      if (targetPos === null && needle.length >= 6) {
        const snippet = needle.slice(0, 48);
        editor.state.doc.descendants((node, pos) => {
          if (
            targetPos === null &&
            node.isBlock &&
            node.textContent.toLowerCase().includes(snippet)
          ) {
            targetPos = pos;
          }
        });
      }
    }

    if (targetPos !== null) {
      const safePos = Math.min(targetPos + 1, editor.state.doc.content.size);
      editor.chain().focus().setTextSelection(safePos).run();
      const dom = editor.view.nodeDOM(targetPos);
      const targetEl =
        dom instanceof HTMLElement
          ? dom
          : (() => {
              const domAt = editor.view.domAtPos(safePos);
              return domAt.node instanceof HTMLElement
                ? domAt.node
                : domAt.node.parentElement;
            })();
      if (targetEl) {
        targetEl.scrollIntoView({ behavior: "smooth", block: "center" });
        if (highlightOnJump && paperRef.current) {
          const measureAndHighlight = () => {
            if (!paperRef.current) return;
            const paperRect = paperRef.current.getBoundingClientRect();
            const elRect = targetEl.getBoundingClientRect();
            setHighlightBox({
              top: elRect.top - paperRect.top - 4,
              left: elRect.left - paperRect.left - 6,
              width: elRect.width + 12,
              height: elRect.height + 8,
              fading: false,
            });
            window.setTimeout(() => {
              setHighlightBox((prev) => (prev ? { ...prev, fading: true } : null));
            }, 350);
            window.setTimeout(() => {
              setHighlightBox(null);
            }, 1900);
          };
          requestAnimationFrame(measureAndHighlight);
        }
      }
    }
    onScrollHandled();
  }, [scrollToHeadingText, highlightOnJump, editor, onScrollHandled]);

  useEffect(() => {
    if (!editor || !pendingImageAction) return;
    if (pendingImageAction.type === "insert" && pendingImageAction.src) {
      editor
        .chain()
        .focus()
        .setImage({
          src: pendingImageAction.src,
          alt: pendingImageAction.alt ?? "",
        })
        .updateAttributes("image", {
          descriptorId: pendingImageAction.descriptorId ?? null,
          hiddenDescriptor: pendingImageAction.hiddenDescriptor ?? "",
        })
        .run();
    } else if (
      pendingImageAction.type === "update" &&
      pendingImageAction.pos !== undefined
    ) {
      editor
        .chain()
        .focus()
        .setNodeSelection(pendingImageAction.pos)
        .updateAttributes("image", {
          alt: pendingImageAction.alt ?? "",
          descriptorId: pendingImageAction.descriptorId ?? null,
          hiddenDescriptor: pendingImageAction.hiddenDescriptor ?? "",
        })
        .run();
    } else if (
      pendingImageAction.type === "delete" &&
      pendingImageAction.pos !== undefined
    ) {
      editor
        .chain()
        .focus()
        .setNodeSelection(pendingImageAction.pos)
        .deleteSelection()
        .run();
    }
    onPendingImageActionHandled();
  }, [pendingImageAction, editor, onPendingImageActionHandled]);

  useEffect(() => {
    if (!ribbonExpanded) return;
    const handleOutside = (e: MouseEvent) => {
      if (ribbonRef.current && !ribbonRef.current.contains(e.target as Node)) {
        setRibbonExpanded(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, [ribbonExpanded]);

  if (!editor) return null;

  const btn = (active: boolean) =>
    `p-1.5 rounded text-xs transition-colors ${
      active
        ? "bg-amber-100 text-amber-900"
        : "text-stone-600 hover:bg-stone-200/70 hover:text-stone-900"
    }`;

  const runSecondary = (fn: () => void) => {
    fn();
    setRibbonExpanded(false);
  };

  return (
    <div className="flex flex-col h-full bg-white">
      {/* Expandable Formatting Ribbon */}
      <div
        ref={ribbonRef}
        className="border-b border-stone-200 bg-stone-50/80 transition-all"
      >
        {/* Primary Compact Ribbon */}
        <div className="flex items-center gap-1 px-4 py-1.5">
          <button
            type="button"
            title="Heading 1"
            onClick={() => editor.chain().focus().toggleHeading({ level: 1 }).run()}
            className={btn(editor.isActive("heading", { level: 1 }))}
          >
            <Heading1 className="w-4 h-4" />
          </button>
          <button
            type="button"
            title="Heading 2"
            onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}
            className={btn(editor.isActive("heading", { level: 2 }))}
          >
            <Heading2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            title="Heading 3"
            onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()}
            className={btn(editor.isActive("heading", { level: 3 }))}
          >
            <Heading3 className="w-4 h-4" />
          </button>

          <div className="w-px h-4 bg-stone-300 mx-1" />

          <button
            type="button"
            title="Bold"
            onClick={() => editor.chain().focus().toggleBold().run()}
            className={btn(editor.isActive("bold"))}
          >
            <Bold className="w-4 h-4" />
          </button>
          <button
            type="button"
            title="Italic"
            onClick={() => editor.chain().focus().toggleItalic().run()}
            className={btn(editor.isActive("italic"))}
          >
            <Italic className="w-4 h-4" />
          </button>
          {!pureMarkdownOnly && (
            <button
              type="button"
              title="Underline (uses inline HTML <u>)"
              onClick={() => editor.chain().focus().toggleUnderline().run()}
              className={btn(editor.isActive("underline"))}
            >
              <UnderlineIcon className="w-4 h-4" />
            </button>
          )}

          <div className="w-px h-4 bg-stone-300 mx-1" />

          <button
            type="button"
            title="Bullet List"
            onClick={() => editor.chain().focus().toggleBulletList().run()}
            className={btn(editor.isActive("bulletList"))}
          >
            <List className="w-4 h-4" />
          </button>
          <button
            type="button"
            title="Ordered List"
            onClick={() => editor.chain().focus().toggleOrderedList().run()}
            className={btn(editor.isActive("orderedList"))}
          >
            <ListOrdered className="w-4 h-4" />
          </button>

          <div className="w-px h-4 bg-stone-300 mx-1" />

          <button
            type="button"
            onClick={() => setRibbonExpanded((v) => !v)}
            title="Show more formatting options"
            className={`inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-medium transition-colors ${
              ribbonExpanded
                ? "bg-amber-100 text-amber-900"
                : "text-stone-600 hover:bg-stone-200/70 hover:text-stone-900"
            }`}
          >
            {ribbonExpanded ? (
              <>
                Less <ChevronUp className="w-3.5 h-3.5" />
              </>
            ) : (
              <>
                More <ChevronDown className="w-3.5 h-3.5" />
              </>
            )}
          </button>

          <div className="flex-1" />

          <button
            type="button"
            onClick={() => setPureMarkdownOnly((v) => !v)}
            title="Pure Markdown Only: hides non-Markdown HTML formatting (Underline, Subscript, Superscript)"
            className={`px-2 py-1 rounded text-[11px] font-medium border transition-colors mr-1 ${
              pureMarkdownOnly
                ? "bg-amber-100 border-amber-400 text-amber-950"
                : "bg-white border-stone-200 text-stone-600 hover:bg-stone-100"
            }`}
          >
            Pure MD
          </button>

          <button
            type="button"
            title="Undo"
            onClick={() => editor.chain().focus().undo().run()}
            disabled={!editor.can().undo()}
            className="p-1.5 rounded text-stone-600 hover:bg-stone-200/70 disabled:opacity-30"
          >
            <Undo2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            title="Redo"
            onClick={() => editor.chain().focus().redo().run()}
            disabled={!editor.can().redo()}
            className="p-1.5 rounded text-stone-600 hover:bg-stone-200/70 disabled:opacity-30"
          >
            <Redo2 className="w-4 h-4" />
          </button>
        </div>

        {/* Temporarily Expanded Secondary Options (rebounds on selection) */}
        {ribbonExpanded && (
          <div className="flex items-center flex-wrap gap-1 px-4 py-1.5 border-t border-stone-200/80 bg-stone-100/70">
            {([4, 5, 6] as const).map((lvl) => (
              <button
                key={lvl}
                type="button"
                title={`Heading ${lvl}`}
                onClick={() =>
                  runSecondary(() =>
                    editor.chain().focus().toggleHeading({ level: lvl }).run()
                  )
                }
                className={`${btn(editor.isActive("heading", { level: lvl }))} px-2 font-semibold`}
              >
                H{lvl}
              </button>
            ))}

            <div className="w-px h-4 bg-stone-300 mx-1" />

            <button
              type="button"
              title="Strikethrough"
              onClick={() =>
                runSecondary(() => editor.chain().focus().toggleStrike().run())
              }
              className={btn(editor.isActive("strike"))}
            >
              <Strikethrough className="w-4 h-4" />
            </button>
            {!pureMarkdownOnly && (
              <>
                <button
                  type="button"
                  title="Subscript (uses inline HTML <sub>)"
                  onClick={() =>
                    runSecondary(() => editor.chain().focus().toggleSubscript().run())
                  }
                  className={btn(editor.isActive("subscript"))}
                >
                  <SubscriptIcon className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  title="Superscript (uses inline HTML <sup>)"
                  onClick={() =>
                    runSecondary(() => editor.chain().focus().toggleSuperscript().run())
                  }
                  className={btn(editor.isActive("superscript"))}
                >
                  <SuperscriptIcon className="w-4 h-4" />
                </button>
              </>
            )}

            <div className="w-px h-4 bg-stone-300 mx-1" />

            <button
              type="button"
              title="Checklist"
              onClick={() =>
                runSecondary(() => editor.chain().focus().toggleTaskList().run())
              }
              className={`inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] ${
                editor.isActive("taskList")
                  ? "bg-amber-100 text-amber-900"
                  : "text-stone-600 hover:bg-stone-200/70"
              }`}
            >
              <CheckSquare className="w-3.5 h-3.5" /> Checklist
            </button>
            <button
              type="button"
              title="Blockquote"
              onClick={() =>
                runSecondary(() => editor.chain().focus().toggleBlockquote().run())
              }
              className={`inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] ${
                editor.isActive("blockquote")
                  ? "bg-amber-100 text-amber-900"
                  : "text-stone-600 hover:bg-stone-200/70"
              }`}
            >
              <Quote className="w-3.5 h-3.5" /> Quote
            </button>
            <button
              type="button"
              title="Code Block"
              onClick={() =>
                runSecondary(() => editor.chain().focus().toggleCodeBlock().run())
              }
              className={`inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] ${
                editor.isActive("codeBlock")
                  ? "bg-amber-100 text-amber-900"
                  : "text-stone-600 hover:bg-stone-200/70"
              }`}
            >
              <Code className="w-3.5 h-3.5" /> Code
            </button>
            <button
              type="button"
              title="Horizontal Divider"
              onClick={() =>
                runSecondary(() => editor.chain().focus().setHorizontalRule().run())
              }
              className="inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] text-stone-600 hover:bg-stone-200/70"
            >
              <Minus className="w-3.5 h-3.5" /> Divider
            </button>

            <div className="w-px h-4 bg-stone-300 mx-1" />

            <button
              type="button"
              title="Insert Table"
              onClick={() =>
                runSecondary(() =>
                  editor
                    .chain()
                    .focus()
                    .insertTable({ rows: 3, cols: 3, withHeaderRow: true })
                    .run()
                )
              }
              className={`inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] ${
                editor.isActive("table")
                  ? "bg-amber-100 text-amber-900"
                  : "text-stone-600 hover:bg-stone-200/70"
              }`}
            >
              <TableIcon className="w-3.5 h-3.5" /> Table
            </button>
            <button
              type="button"
              title="Add Link"
              onClick={() =>
                runSecondary(() => {
                  const url = window.prompt("Enter URL:");
                  if (url) editor.chain().focus().setLink({ href: url }).run();
                })
              }
              className={`inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] ${
                editor.isActive("link")
                  ? "bg-amber-100 text-amber-900"
                  : "text-stone-600 hover:bg-stone-200/70"
              }`}
            >
              <LinkIcon className="w-3.5 h-3.5" /> Link
            </button>
            <button
              type="button"
              title="Embed Image"
              onClick={() => runSecondary(onRequestInsertImage)}
              className={`inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] ${
                editor.isActive("image")
                  ? "bg-amber-100 text-amber-900"
                  : "text-stone-600 hover:bg-stone-200/70"
              }`}
            >
              <ImageIcon className="w-3.5 h-3.5" /> Image
            </button>
            <button
              type="button"
              title="Clear Formatting"
              onClick={() =>
                runSecondary(() =>
                  editor.chain().focus().unsetAllMarks().clearNodes().run()
                )
              }
              className="inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] text-stone-600 hover:bg-stone-200/70"
            >
              <RemoveFormatting className="w-3.5 h-3.5" /> Clear
            </button>
          </div>
        )}
      </div>

      {/* Paper-like Editing Surface */}
      <div className="flex-1 overflow-y-auto px-8 py-8 bg-stone-100/40">
        <div
          ref={paperRef}
          className="relative max-w-3xl mx-auto bg-white border border-stone-200/80 shadow-xs rounded-lg px-10 py-10 min-h-[75vh]"
        >
          {highlightBox && (
            <div
              aria-hidden="true"
              style={{
                top: highlightBox.top,
                left: highlightBox.left,
                width: highlightBox.width,
                height: highlightBox.height,
              }}
              className={`pointer-events-none absolute rounded-md bg-amber-300/55 ring-2 ring-amber-400/70 transition-opacity duration-[1500ms] ease-out ${
                highlightBox.fading ? "opacity-0" : "opacity-100"
              }`}
            />
          )}
          <EditorContent editor={editor} />
        </div>
      </div>
    </div>
  );
}
