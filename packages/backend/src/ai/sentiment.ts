import { ChatGoogleGenerativeAI } from "@langchain/google-genai";
import { RunnableConfig } from "@langchain/core/runnables";
import { z } from "zod";
import { prisma } from "@workspace/db";
import { escalateConversation } from "../services/notification.service";
import { GraphState } from "./state";

const sentimentSchema = z.object({
  sentiment: z.enum(["negative", "neutral", "positive"]),
  urgency: z.enum(["low", "normal", "high"]),
});

type SentimentResult = z.infer<typeof sentimentSchema>;

// High-confidence urgency keyword fast-path — same pattern as the router.
const URGENCY_KEYWORDS = [
  "production down", "prod down", "outage", "down", "not working",
  "can't access", "cannot access", "can't login", "cannot login",
  "urgent", "urgently", "asap", "emergency", "critical",
  "losing money", "losing customers", "immediately", "blocked",
  "unacceptable", "this is ridiculous", "terrible", "worst",
  "this is broken", "completely broken", "nothing works",
];

const NEGATIVE_KEYWORDS = [
  "frustrated", "frustrating", "angry", "disgusted", "horrible",
  "awful", "disappointed", "useless", "incompetent", "ridiculous",
  "waste of time", "this is a joke", "scam",
];

function fastPathSentiment(message: string): SentimentResult | null {
  const lower = message.toLowerCase();
  const isUrgent = URGENCY_KEYWORDS.some((kw) => lower.includes(kw));
  if (isUrgent) return { sentiment: "negative", urgency: "high" };
  const isNegative = NEGATIVE_KEYWORDS.some((kw) => lower.includes(kw));
  if (isNegative) return { sentiment: "negative", urgency: "normal" };
  return null;
}

let sentimentModel: ChatGoogleGenerativeAI | null = null;

function getSentimentModel() {
  if (!process.env.GOOGLE_API_KEY) throw new Error("GOOGLE_API_KEY is not set");
  if (!sentimentModel) {
    sentimentModel = new ChatGoogleGenerativeAI({
      model: "gemini-2.0-flash",
      temperature: 0,
      apiKey: process.env.GOOGLE_API_KEY,
    });
  }
  return sentimentModel;
}

async function classifySentiment(message: string): Promise<SentimentResult> {
  try {
    const model = getSentimentModel().withStructuredOutput(sentimentSchema, {
      name: "sentiment_classification",
    });
    return await model.invoke(
      `Classify the customer support message below.\n\n` +
      `sentiment: positive (happy/satisfied), neutral (calm/informational), or negative (upset/angry/frustrated)\n` +
      `urgency: high (production issue, blocking, explicit urgency), normal (needs help but not urgent), low (general question)\n\n` +
      `Message: "${message}"`,
    );
  } catch {
    return { sentiment: "neutral", urgency: "normal" };
  }
}

export async function sentimentNode(
  state: GraphState,
  config?: RunnableConfig,
): Promise<{ sentiment?: string; urgency?: string }> {
  const lastHumanMessage = [...state.messages]
    .reverse()
    .find((m) => m._getType() === "human");

  if (!lastHumanMessage) return {};

  const messageContent =
    typeof lastHumanMessage.content === "string"
      ? lastHumanMessage.content
      : JSON.stringify(lastHumanMessage.content);

  const result =
    fastPathSentiment(messageContent) ?? (await classifySentiment(messageContent));

  const { conversationId, workspaceId } = (config?.configurable as any) ?? {};

  if (conversationId && workspaceId) {
    try {
      await prisma.conversation.update({
        where: { id: conversationId },
        data: { sentiment: result.sentiment, urgency: result.urgency },
      });

      if (result.urgency === "high") {
        void escalateConversation(workspaceId, conversationId).catch((err) =>
          console.error("[sentiment] auto-escalate failed:", err),
        );
      }
    } catch (err) {
      console.error("[sentiment] persist failed:", err);
    }
  }

  return { sentiment: result.sentiment, urgency: result.urgency };
}
