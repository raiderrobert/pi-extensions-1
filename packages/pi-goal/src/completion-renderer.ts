import { getMarkdownTheme } from "@earendil-works/pi-coding-agent";
import { Markdown } from "@earendil-works/pi-tui";
import { safeTerminalText } from "./errors.js";

interface GoalCompletionRenderResult {
  content: Array<{ type: string; text?: string }>;
  details?: unknown;
}

export function goalCompletionMarkdown(result: GoalCompletionRenderResult) {
  const content = result.content
    .filter((block) => block.type === "text" && typeof block.text === "string")
    .map((block) => block.text)
    .join("\n")
    .trim();
  const completionPrefix = "Goal complete:";
  if (!content.startsWith(completionPrefix)) return content;

  const details = result.details;
  const summary =
    details && typeof details === "object" && "summary" in details && typeof details.summary === "string"
      ? details.summary
      : content.slice(completionPrefix.length);
  const safeSummary = safeTerminalText(summary);
  return safeSummary ? `**Goal complete**\n\n${safeSummary}` : "**Goal complete**";
}

export function renderGoalCompletion(result: GoalCompletionRenderResult) {
  return new Markdown(goalCompletionMarkdown(result), 0, 0, getMarkdownTheme());
}
