import { marked } from "marked";
import TurndownService from "turndown";
import { gfm } from "turndown-plugin-gfm";
import { v4 as uuidv4 } from "uuid";
import type { SectionUpsert } from "../services/api";

const turndown = new TurndownService({
  headingStyle: "atx",
  codeBlockStyle: "fenced",
  bulletListMarker: "-",
});
turndown.use(gfm);

// Support TipTap task lists cleanly in Markdown
turndown.addRule("taskListItem", {
  filter: (node) =>
    node.nodeName === "LI" &&
    node.getAttribute("data-type") === "taskItem",
  replacement: (content, node) => {
    const checked = (node as HTMLElement).getAttribute("data-checked") === "true";
    const clean = content.replace(/^\s*\n/, "").replace(/\n\s*$/, "").replace(/\n/g, "\n  ");
    return `- [${checked ? "x" : " "}] ${clean}\n`;
  },
});

// Preserve inline HTML marks and standard double-tilde strikethrough
turndown.addRule("strikethrough", {
  filter: ["del", "s"],
  replacement: (content) => `~~${content}~~`,
});
turndown.addRule("underline", {
  filter: ["u"],
  replacement: (content) => `<u>${content}</u>`,
});
turndown.addRule("subscript", {
  filter: ["sub"],
  replacement: (content) => `<sub>${content}</sub>`,
});
turndown.addRule("superscript", {
  filter: ["sup"],
  replacement: (content) => `<sup>${content}</sup>`,
});

export function markdownToHtml(markdown: string): string {
  return marked.parse(markdown || "", { gfm: true, breaks: false }) as string;
}

export function htmlToMarkdown(html: string): string {
  return turndown.turndown(html || "").trim();
}

export interface ParsedSectionNode {
  id: string;
  parent_id: string | null;
  heading_level: number;
  heading_text: string;
  order_index: number;
  content_markdown: string;
}

/**
 * Parses Markdown into a hierarchical list of sections while preserving
 * stable section IDs when headings are renamed, edited, or reordered.
 */
export function parseMarkdownSections(
  markdown: string,
  previousSections: Array<{ id: string; heading_level: number; heading_text: string; content_markdown: string }> = [],
  explicitIdsByOrder?: Array<string | null | undefined>
): SectionUpsert[] {
  const lines = (markdown || "").split(/\r?\n/);
  const rawSections: Array<{
    level: number;
    heading: string;
    bodyLines: string[];
  }> = [];

  let current: { level: number; heading: string; bodyLines: string[] } | null = null;
  let inCodeFence = false;

  for (const line of lines) {
    if (line.trim().startsWith("```")) {
      inCodeFence = !inCodeFence;
    }
    const headingMatch = !inCodeFence ? line.match(/^(#{1,6})\s+(.+?)\s*$/) : null;
    if (headingMatch) {
      if (current) {
        rawSections.push(current);
      }
      current = {
        level: headingMatch[1].length,
        heading: headingMatch[2],
        bodyLines: [line],
      };
    } else {
      if (!current) {
        current = {
          level: 0,
          heading: "Preamble",
          bodyLines: [],
        };
      }
      current.bodyLines.push(line);
    }
  }
  if (current) {
    rawSections.push(current);
  }

  // Filter out empty preamble if headings exist
  const filtered = rawSections.filter(
    (s, idx) => !(idx === 0 && s.level === 0 && s.bodyLines.join("\n").trim() === "" && rawSections.length > 1)
  );

  const usedIds = new Set<string>();
  const stack: Array<{ id: string; level: number }> = [];
  const result: SectionUpsert[] = [];

  filtered.forEach((sec, index) => {
    let matchedId: string | undefined;

    // 1. Prefer explicit TipTap heading attribute ID if provided
    const explicit = explicitIdsByOrder?.[index];
    if (explicit && !usedIds.has(explicit)) {
      matchedId = explicit;
    }

    // 2. Otherwise match by exact heading text + level
    if (!matchedId) {
      const exact = previousSections.find(
        (p) =>
          !usedIds.has(p.id) &&
          p.heading_level === sec.level &&
          p.heading_text === sec.heading
      );
      if (exact) matchedId = exact.id;
    }

    // 3. Otherwise match by body content similarity (survives heading rename)
    if (!matchedId) {
      const bodyWithoutHeading = sec.bodyLines.slice(1).join("\n").trim();
      const byBody = previousSections.find(
        (p) =>
          !usedIds.has(p.id) &&
          bodyWithoutHeading.length > 20 &&
          p.content_markdown.includes(bodyWithoutHeading.slice(0, 40))
      );
      if (byBody) matchedId = byBody.id;
    }

    const id = matchedId || uuidv4();
    usedIds.add(id);

    while (stack.length > 0 && stack[stack.length - 1].level >= sec.level) {
      stack.pop();
    }
    const parentId = stack.length > 0 ? stack[stack.length - 1].id : null;
    stack.push({ id, level: sec.level });

    result.push({
      id,
      parent_id: parentId,
      heading_level: sec.level,
      heading_text: sec.heading,
      order_index: index,
      content_markdown: sec.bodyLines.join("\n").trim(),
    });
  });

  return result;
}
