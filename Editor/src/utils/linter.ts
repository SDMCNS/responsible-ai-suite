import type { StyleGuide } from "../types/editorial";

export interface LintIssue {
  id: string;
  category: "style_guide" | "long_sentence" | "buzzword" | "passive_cluster";
  severity: "info" | "minor" | "moderate";
  message: string;
  excerpt: string;
}

const DEFAULT_BUZZWORDS = [
  "synergistic",
  "holistic",
  "value-add",
  "best-in-class",
  "at this juncture in time",
  "across the board",
  "leveraging",
  "paradigms",
];

/**
 * 100% offline deterministic editorial linter (zero AI calls).
 */
export function runOfflineLinter(
  markdown: string,
  styleGuides: StyleGuide[] = []
): LintIssue[] {
  const issues: LintIssue[] = [];
  const plain = markdown
    .replace(/```[\s\S]*?```/g, "")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
    .replace(/^#{1,6}\s+/gm, "");

  // 1. Style guide expressions to avoid
  const customAvoid = styleGuides
    .flatMap((g) => g.expressions_to_avoid.split(/[,;\n]/))
    .map((s) => s.trim())
    .filter((s) => s.length >= 2);

  for (const phrase of customAvoid) {
    const regex = new RegExp(`\\b${escapeRegExp(phrase)}\\b`, "gi");
    if (regex.test(plain)) {
      issues.push({
        id: `sg-${phrase}`,
        category: "style_guide",
        severity: "moderate",
        message: `Style guide expression to avoid: "${phrase}"`,
        excerpt: phrase,
      });
    }
  }

  // 2. Corporate buzzwords / filler phrases
  for (const bw of DEFAULT_BUZZWORDS) {
    const regex = new RegExp(`\\b${escapeRegExp(bw)}\\b`, "gi");
    if (regex.test(plain)) {
      issues.push({
        id: `bw-${bw}`,
        category: "buzzword",
        severity: "minor",
        message: `Consider replacing generic phrasing: "${bw}"`,
        excerpt: bw,
      });
    }
  }

  // 3. Long sentences (> 35 words)
  const sentences = plain
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0);

  sentences.forEach((sent, idx) => {
    const words = sent.split(/\s+/).filter(Boolean);
    if (words.length > 35) {
      issues.push({
        id: `ls-${idx}`,
        category: "long_sentence",
        severity: "info",
        message: `Long sentence (${words.length} words) — consider splitting for readability.`,
        excerpt: `${words.slice(0, 12).join(" ")}…`,
      });
    }
  });

  return issues;
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
