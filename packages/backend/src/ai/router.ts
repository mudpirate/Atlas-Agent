import { ChatGoogleGenerativeAI } from "@langchain/google-genai";
import { z } from "zod";
import { GraphState } from "./state";
import { AgentName } from "./agents/types";
import dotenv from "dotenv";

dotenv.config();

const routingSchema = z.object({
  agent: z.enum(["billing", "docs", "sales", "general"]),
});

// Descriptions used in the LLM classification prompt.
const AGENT_DESCRIPTIONS: Record<AgentName, string> = {
  billing: "invoice, payment, refund, subscription, plan billing, charge, receipt, pricing dispute",
  docs: "technical setup, how-to guide, integration, troubleshooting, API usage, configuration, feature documentation",
  sales: "pricing question, plan comparison, upgrade decision, trial enquiry, purchase, cost",
  general: "greeting, small talk, unclear request, or anything that doesn't fit the other categories",
};

// High-precision keyword sets per agent. Prefer specificity over coverage —
// false positives are worse than falling through to the LLM.
const KEYWORD_MAP: Partial<Record<AgentName, string[]>> = {
  billing: [
    "invoice", "invoices", "refund", "refunds", "payment", "payments",
    "charge", "charged", "overcharged", "billing", "receipt", "receipts",
    "subscription fee", "credit card", "bank transfer", "paid", "unpaid",
    "payment failed", "payment method",
  ],
  docs: [
    "how do i", "how to", "set up", "setup guide", "getting started",
    "install", "configure", "configuration", "integration", "api key",
    "troubleshoot", "not working", "error message", "step by step",
    "documentation", "tutorial", "connect to", "enable the",
  ],
  sales: [
    "how much does", "what does it cost", "pricing", "price list",
    "compare plans", "which plan", "upgrade my plan", "free trial",
    "trial period", "cancel my subscription", "downgrade", "annual plan",
    "monthly plan", "cost per seat", "enterprise pricing",
  ],
};

/**
 * Fast-path classification using keyword matching.
 * Returns a confident agent name, or null to fall through to the LLM.
 *
 * Rules:
 * - Only fires when the message clearly belongs to one category (single match).
 * - On a cross-agent switch (e.g. currently billing, message looks like docs),
 *   returns null so the LLM decides — topic shifts need confirmation.
 * - On a same-agent reinforcement, returns immediately without an LLM call.
 */
function fastPathClassify(
  message: string,
  currentAgent: AgentName,
): AgentName | null {
  const lower = message.toLowerCase();

  const matches = (Object.entries(KEYWORD_MAP) as [AgentName, string[]][])
    .filter(([, keywords]) => keywords.some((kw) => lower.includes(kw)))
    .map(([agent]) => agent);

  // Ambiguous (multiple categories matched) → let the LLM decide.
  if (matches.length !== 1) return null;

  const matched = matches[0]!;

  // Same agent or starting fresh from general → safe fast-path.
  if (matched === currentAgent || currentAgent === "general") return matched;

  // Different agent from current → LLM should confirm the topic shift.
  return null;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
let classifierInstance: any = null;

function getClassifier() {
  if (!process.env.GOOGLE_API_KEY) {
    throw new Error("GOOGLE_API_KEY is not set");
  }
  if (!classifierInstance) {
    classifierInstance = new ChatGoogleGenerativeAI({
      model: "gemini-2.0-flash",
      temperature: 0,
      apiKey: process.env.GOOGLE_API_KEY,
    }).withStructuredOutput(routingSchema);
  }
  return classifierInstance;
}

function buildClassificationPrompt(
  messageContent: string,
  currentAgent: AgentName,
): string {
  const agentLines = (Object.entries(AGENT_DESCRIPTIONS) as [AgentName, string][])
    .map(([name, desc]) => `- ${name}: ${desc}`)
    .join("\n");

  const stickyHint =
    currentAgent !== "general"
      ? `\nThe customer was already being helped by the "${currentAgent}" specialist. Only switch if the new message is clearly about a different category. When in doubt, keep "${currentAgent}".`
      : "";

  return [
    "You are a routing agent for customer support.",
    "Classify the customer message into exactly one specialist category:",
    "",
    agentLines,
    stickyHint,
    "",
    `Customer message: "${messageContent}"`,
    "",
    "Return only the specialist name.",
  ].join("\n");
}

export async function routerNode(
  state: GraphState,
): Promise<{ activeAgent: AgentName }> {
  const lastHumanMessage = [...state.messages]
    .reverse()
    .find((m) => m._getType() === "human");

  // No message to classify — keep current agent or default to general.
  if (!lastHumanMessage) {
    return { activeAgent: state.activeAgent ?? "general" };
  }

  const messageContent =
    typeof lastHumanMessage.content === "string"
      ? lastHumanMessage.content
      : JSON.stringify(lastHumanMessage.content);

  const currentAgent = state.activeAgent ?? "general";

  // Fast-path: skip the LLM for high-confidence keyword matches.
  const fastResult = fastPathClassify(messageContent, currentAgent);
  if (fastResult) {
    return { activeAgent: fastResult };
  }

  try {
    const classifier = getClassifier();
    const prompt = buildClassificationPrompt(messageContent, currentAgent);
    const result = await (classifier as any).invoke(prompt);
    return { activeAgent: result.agent as AgentName };
  } catch {
    // On classifier failure, keep the current agent rather than resetting.
    return { activeAgent: currentAgent };
  }
}
