import { describe, expect, it } from "vitest";
import { htmlToMarkdown, markdownToHtml, parseMarkdownSections } from "./markdown";

describe("Markdown portability and section identity", () => {
  it("preserves headings, lists, and blockquotes across Markdown <-> HTML round-trip", () => {
    const md = `# Policy Brief

This is a **bold** and *italic* paragraph.

> Key assumption: local-first persistence.

- First point
- Second point`;

    const html = markdownToHtml(md);
    const backToMd = htmlToMarkdown(html);

    expect(backToMd).toContain("# Policy Brief");
    expect(backToMd).toContain("**bold**");
    expect(backToMd).toMatch(/[_*]italic[_*]/);
    expect(backToMd).toContain("> Key assumption: local-first persistence.");
    expect(backToMd).toMatch(/-\s+First point/);
  });

  it("derives hierarchical sections from H1-H6 headings", () => {
    const md = `# Introduction
Intro text.

## Problem Statement
Problem details.

### Specific Risk
Risk details.

# Conclusion
Final summary.`;

    const sections = parseMarkdownSections(md);
    expect(sections).toHaveLength(4);
    expect(sections[0].heading_level).toBe(1);
    expect(sections[0].parent_id).toBeNull();
    expect(sections[1].heading_level).toBe(2);
    expect(sections[1].parent_id).toBe(sections[0].id);
    expect(sections[2].heading_level).toBe(3);
    expect(sections[2].parent_id).toBe(sections[1].id);
    expect(sections[3].heading_level).toBe(1);
    expect(sections[3].parent_id).toBeNull();
  });

  it("preserves stable section IDs when a heading is renamed", () => {
    const initialMd = `# Old Title

This section contains a distinctive body paragraph that should keep its identity.`;
    const initialSections = parseMarkdownSections(initialMd);
    const originalId = initialSections[0].id;

    const renamedMd = `# Renamed Title

This section contains a distinctive body paragraph that should keep its identity.`;
    const updatedSections = parseMarkdownSections(renamedMd, initialSections);

    expect(updatedSections[0].id).toBe(originalId);
    expect(updatedSections[0].heading_text).toBe("Renamed Title");
  });

  it("round-trips strikethrough, underline, subscript, and superscript", () => {
    const md = `Text with ~~strike~~, <u>underline</u>, H<sub>2</sub>O, and x<sup>2</sup>.`;
    const html = markdownToHtml(md);
    const back = htmlToMarkdown(html);
    expect(back).toContain("~~strike~~");
    expect(back).toContain("<u>underline</u>");
    expect(back).toContain("<sub>2</sub>");
    expect(back).toContain("<sup>2</sup>");
  });
});
