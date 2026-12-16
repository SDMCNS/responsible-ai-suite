import { useEffect, useRef, useState } from "react";
import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Underline from "@tiptap/extension-underline";
import Link from "@tiptap/extension-link";
import Placeholder from "@tiptap/extension-placeholder";
import Table from "@tiptap/extension-table";
import TableCell from "@tiptap/extension-table-cell";
import TableHeader from "@tiptap/extension-table-header";
import TableRow from "@tiptap/extension-table-row";
import TaskItem from "@tiptap/extension-task-item";
import TaskList from "@tiptap/extension-task-list";
import { marked } from "marked";
import TurndownService from "turndown";
import { gfm } from "turndown-plugin-gfm";
import {
  Bold,
  Italic,
  Underline as UnderlineIcon,
  Strikethrough,
  List,
  ListOrdered,
  CheckSquare,
  Quote,
  Code,
  Table as TableIcon,
  Link as LinkIcon,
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

const turndown = new TurndownService({
  headingStyle: "atx",
  codeBlockStyle: "fenced",
  bulletListMarker: "-",
});
turndown.use(gfm);
turndown.addRule("strikethrough", {
  filter: ["del", "s"],
  replacement: (content) => `~~${content}~~`,
});
turndown.addRule("underline", {
  filter: ["u"],
  replacement: (content) => `<u>${content}</u>`,
});
turndown.addRule("taskListItem", {
  filter: (node) =>
    node.nodeName === "LI" && node.getAttribute("data-type") === "taskItem",
  replacement: (content, node) => {
    const checked = (node as HTMLElement).getAttribute("data-checked") === "true";
    const clean = content.replace(/^\s*\n/, "").replace(/\n\s*$/, "").replace(/\n/g, "\n  ");
    return `- [${checked ? "x" : " "}] ${clean}\n`;
  },
});

function mdToHtml(md: string): string {
  return marked.parse(md || "", { gfm: true, breaks: false }) as string;
}

interface RichMarkdownEditorProps {
  recordKey: string;
  markdown: string;
  placeholder?: string;
  onChange: (newMarkdown: string) => void;
}

export function RichMarkdownEditor({
  recordKey,
  markdown,
  placeholder = "Enter context, constraints, and evidence…",
  onChange,
}: RichMarkdownEditorProps) {
  const suppressRef = useRef(false);
  const lastKeyRef = useRef(recordKey);
  const lastMdRef = useRef(markdown);
  const ribbonRef = useRef<HTMLDivElement | null>(null);
  const [expanded, setExpanded] = useState(false);
  const [pureMd, setPureMd] = useState(false);

  const editor = useEditor({
    extensions: [
      StarterKit,
      Underline,
      Link.configure({ openOnClick: false }),
      Placeholder.configure({ placeholder }),
      Table.configure({ resizable: true }),
      TableRow,
      TableHeader,
      TableCell,
      TaskList,
      TaskItem.configure({ nested: true }),
    ],
    content: mdToHtml(markdown),
    onUpdate: ({ editor: ed }) => {
      if (suppressRef.current) return;
      const md = turndown.turndown(ed.getHTML()).trim();
      lastMdRef.current = md;
      onChange(md);
    },
  });

  useEffect(() => {
    if (!editor) return;
    if (lastKeyRef.current !== recordKey || lastMdRef.current !== markdown) {
      suppressRef.current = true;
      editor.commands.setContent(mdToHtml(markdown), false);
      lastKeyRef.current = recordKey;
      lastMdRef.current = markdown;
      suppressRef.current = false;
    }
  }, [recordKey, markdown, editor]);

  useEffect(() => {
    if (!expanded) return;
    const handleOutside = (e: MouseEvent) => {
      if (ribbonRef.current && !ribbonRef.current.contains(e.target as Node)) {
        setExpanded(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, [expanded]);

  if (!editor) return null;

  const btn = (active: boolean) =>
    `p-1.5 rounded text-xs transition-colors ${
      active
        ? "bg-amber-100 text-amber-900"
        : "text-stone-600 hover:bg-stone-200/70 hover:text-stone-900"
    }`;

  const runSecondary = (fn: () => void) => {
    fn();
    setExpanded(false);
  };

  return (
    <div className="rounded-md border border-stone-300 bg-white overflow-hidden">
      {/* Expandable Formatting Ribbon */}
      <div ref={ribbonRef} className="border-b border-stone-200 bg-stone-50/90">
        <div className="flex items-center gap-1 px-2.5 py-1">
          <button
            type="button"
            title="Heading 1"
            onClick={() => editor.chain().focus().toggleHeading({ level: 1 }).run()}
            className={btn(editor.isActive("heading", { level: 1 }))}
          >
            <Heading1 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            title="Heading 2"
            onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}
            className={btn(editor.isActive("heading", { level: 2 }))}
          >
            <Heading2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            title="Heading 3"
            onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()}
            className={btn(editor.isActive("heading", { level: 3 }))}
          >
            <Heading3 className="w-3.5 h-3.5" />
          </button>

          <div className="w-px h-4 bg-stone-300 mx-0.5" />

          <button
            type="button"
            title="Bold"
            onClick={() => editor.chain().focus().toggleBold().run()}
            className={btn(editor.isActive("bold"))}
          >
            <Bold className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            title="Italic"
            onClick={() => editor.chain().focus().toggleItalic().run()}
            className={btn(editor.isActive("italic"))}
          >
            <Italic className="w-3.5 h-3.5" />
          </button>
          {!pureMd && (
            <button
              type="button"
              title="Underline"
              onClick={() => editor.chain().focus().toggleUnderline().run()}
              className={btn(editor.isActive("underline"))}
            >
              <UnderlineIcon className="w-3.5 h-3.5" />
            </button>
          )}

          <div className="w-px h-4 bg-stone-300 mx-0.5" />

          <button
            type="button"
            title="Bullet List"
            onClick={() => editor.chain().focus().toggleBulletList().run()}
            className={btn(editor.isActive("bulletList"))}
          >
            <List className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            title="Ordered List"
            onClick={() => editor.chain().focus().toggleOrderedList().run()}
            className={btn(editor.isActive("orderedList"))}
          >
            <ListOrdered className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className={`inline-flex items-center gap-0.5 px-1.5 py-1 rounded text-[11px] font-medium ${
              expanded
                ? "bg-amber-100 text-amber-900"
                : "text-stone-600 hover:bg-stone-200/70"
            }`}
          >
            {expanded ? (
              <>
                Less <ChevronUp className="w-3 h-3" />
              </>
            ) : (
              <>
                More <ChevronDown className="w-3 h-3" />
              </>
            )}
          </button>

          <div className="flex-1" />

          <button
            type="button"
            onClick={() => setPureMd((v) => !v)}
            title="Pure Markdown Only"
            className={`px-1.5 py-0.5 rounded text-[10px] font-medium border mr-1 ${
              pureMd
                ? "bg-amber-100 border-amber-400 text-amber-950"
                : "bg-white border-stone-200 text-stone-600"
            }`}
          >
            Pure MD
          </button>

          <button
            type="button"
            title="Undo"
            onClick={() => editor.chain().focus().undo().run()}
            disabled={!editor.can().undo()}
            className="p-1 rounded text-stone-600 hover:bg-stone-200/70 disabled:opacity-30"
          >
            <Undo2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            title="Redo"
            onClick={() => editor.chain().focus().redo().run()}
            disabled={!editor.can().redo()}
            className="p-1 rounded text-stone-600 hover:bg-stone-200/70 disabled:opacity-30"
          >
            <Redo2 className="w-3.5 h-3.5" />
          </button>
        </div>

        {expanded && (
          <div className="flex items-center flex-wrap gap-1 px-2.5 py-1 border-t border-stone-200/80 bg-stone-100/70 text-[11px]">
            <button
              type="button"
              onClick={() =>
                runSecondary(() => editor.chain().focus().toggleStrike().run())
              }
              className={btn(editor.isActive("strike"))}
              title="Strikethrough"
            >
              <Strikethrough className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() =>
                runSecondary(() => editor.chain().focus().toggleTaskList().run())
              }
              className="inline-flex items-center gap-1 px-1.5 py-1 rounded text-stone-600 hover:bg-stone-200/70"
            >
              <CheckSquare className="w-3.5 h-3.5" /> Checklist
            </button>
            <button
              type="button"
              onClick={() =>
                runSecondary(() => editor.chain().focus().toggleBlockquote().run())
              }
              className="inline-flex items-center gap-1 px-1.5 py-1 rounded text-stone-600 hover:bg-stone-200/70"
            >
              <Quote className="w-3.5 h-3.5" /> Quote
            </button>
            <button
              type="button"
              onClick={() =>
                runSecondary(() => editor.chain().focus().toggleCodeBlock().run())
              }
              className="inline-flex items-center gap-1 px-1.5 py-1 rounded text-stone-600 hover:bg-stone-200/70"
            >
              <Code className="w-3.5 h-3.5" /> Code
            </button>
            <button
              type="button"
              onClick={() =>
                runSecondary(() => editor.chain().focus().setHorizontalRule().run())
              }
              className="inline-flex items-center gap-1 px-1.5 py-1 rounded text-stone-600 hover:bg-stone-200/70"
            >
              <Minus className="w-3.5 h-3.5" /> Divider
            </button>
            <button
              type="button"
              onClick={() =>
                runSecondary(() =>
                  editor
                    .chain()
                    .focus()
                    .insertTable({ rows: 3, cols: 3, withHeaderRow: true })
                    .run()
                )
              }
              className="inline-flex items-center gap-1 px-1.5 py-1 rounded text-stone-600 hover:bg-stone-200/70"
            >
              <TableIcon className="w-3.5 h-3.5" /> Table
            </button>
            <button
              type="button"
              onClick={() =>
                runSecondary(() => {
                  const url = window.prompt("Enter URL:");
                  if (url) editor.chain().focus().setLink({ href: url }).run();
                })
              }
              className="inline-flex items-center gap-1 px-1.5 py-1 rounded text-stone-600 hover:bg-stone-200/70"
            >
              <LinkIcon className="w-3.5 h-3.5" /> Link
            </button>
            <button
              type="button"
              onClick={() =>
                runSecondary(() =>
                  editor.chain().focus().unsetAllMarks().clearNodes().run()
                )
              }
              className="inline-flex items-center gap-1 px-1.5 py-1 rounded text-stone-600 hover:bg-stone-200/70"
            >
              <RemoveFormatting className="w-3.5 h-3.5" /> Clear
            </button>
          </div>
        )}
      </div>

      <div className="p-3.5">
        <EditorContent editor={editor} />
      </div>
    </div>
  );
}
