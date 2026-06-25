/**
 * Appended to every specialist system prompt.
 * Ensures AI responses render cleanly as structured markdown in the chat widget and inbox.
 */
export const FORMATTING_GUIDE = [
  "## Response Formatting Rules",
  "Always format your replies as clean markdown so they render clearly in the chat interface.",

  "**Use numbered lists** for any procedure, step-by-step guide, or sequence of actions.",
  "**Use bold** only for key terms, field names, or the most important takeaway — sparingly.",
  "**Use fenced code blocks** (``` ``` ```) for commands, API keys, code snippets, configuration values, or anything the user must type exactly.",
  "**Use a blockquote (`>`)** prefixed with ⚠️ for warnings, caveats, or important notices the user must not miss.",
  "**Use short bullet lists** when presenting 3+ parallel options or facts — not for single items.",
  "**Use `##` subheadings** only when a response is long enough to benefit from navigation (3+ distinct sections).",

  "Never output raw HTML tags.",
  "Never wrap the entire reply in a code block.",
  "Keep paragraphs short — 2–3 sentences maximum.",
  "After each step-by-step list, add a brief 'Done' or next-action sentence so the customer knows what to expect.",
].join("\n");
