import { ChatGoogleGenerativeAI } from "@langchain/google-genai";
import * as z from "zod";
import { prisma } from "@workspace/db";
import { getWorkspaceVectorStore } from "../utils/file-processing/workspaceVectorStore";
import { ingestText } from "../utils/file-processing/ingestText";

type GapType = "SEARCH_MISS" | "ESCALATION";
type CandidateSource = "GAP_SYNTHESIS" | "HUMAN_REPLY";
const CATEGORIES = ["GENERAL", "BILLING", "DOCS", "SALES"] as const;
type Category = (typeof CATEGORIES)[number];

const normalizeQuestion = (q: string): string =>
  q
    .toLowerCase()
    .replace(/[^\w\s]/g, "")
    .replace(/\s+/g, " ")
    .trim();

const normalizeCategory = (c?: string): Category => {
  const upper = (c || "GENERAL").toUpperCase();
  return (CATEGORIES as readonly string[]).includes(upper)
    ? (upper as Category)
    : "GENERAL";
};

// Dedicated synthesis model — NOT the tool-bound agent model in config/model.ts.
let synthesisModel: ChatGoogleGenerativeAI | null = null;
const getSynthesisModel = () => {
  if (!process.env.GOOGLE_API_KEY) {
    throw new Error("GOOGLE_API_KEY is not set in environment");
  }
  if (!synthesisModel) {
    synthesisModel = new ChatGoogleGenerativeAI({
      model: "gemini-2.0-flash",
      temperature: 0,
      apiKey: process.env.GOOGLE_API_KEY,
    });
  }
  return synthesisModel;
};

const candidateSchema = z.object({
  question: z.string().describe("A clear, reusable canonical version of the customer's question"),
  answer: z.string().describe("A concise, accurate knowledge-base article answering the question"),
  category: z.enum(CATEGORIES).describe("The knowledge category this belongs to"),
  confidence: z
    .number()
    .min(0)
    .max(1)
    .describe("0-1 confidence that the answer is correct and ready to publish"),
});

/**
 * Record a knowledge gap (failed search or escalation) and kick off async
 * synthesis. Best-effort: never throws to the caller.
 */
export const recordGap = async ({
  workspaceId,
  conversationId,
  question,
  category,
  type,
}: {
  workspaceId: string;
  conversationId?: string;
  question: string;
  category?: string;
  type: GapType;
}): Promise<void> => {
  try {
    if (!workspaceId || !question?.trim()) return;
    const normalized = normalizeQuestion(question);
    const cat = normalizeCategory(category);

    const existing = await prisma.knowledgeGap.findFirst({
      where: { workspaceId, normalized, status: "open" },
    });

    let gapId: string;
    if (existing) {
      const updated = await prisma.knowledgeGap.update({
        where: { id: existing.id },
        data: { occurrences: { increment: 1 }, lastSeenAt: new Date() },
      });
      gapId = updated.id;
    } else {
      const created = await prisma.knowledgeGap.create({
        data: {
          workspaceId,
          conversationId,
          question,
          normalized,
          category: cat,
          type,
        },
      });
      gapId = created.id;
    }

    // Fire-and-forget synthesis; do not block the caller / customer reply.
    void synthesizeCandidate({
      workspaceId,
      conversationId,
      question,
      normalized,
      category: cat,
      source: "GAP_SYNTHESIS",
      gapId,
    });
  } catch (err) {
    console.error("[learning] recordGap failed:", err);
  }
};

/**
 * Capture a human agent's reply as a candidate knowledge article.
 * Best-effort: never throws to the caller.
 */
export const recordHumanReply = async ({
  workspaceId,
  conversationId,
  question,
  answer,
}: {
  workspaceId: string;
  conversationId?: string;
  question: string;
  answer: string;
}): Promise<void> => {
  try {
    if (!workspaceId || !question?.trim() || !answer?.trim()) return;
    const normalized = normalizeQuestion(question);
    void synthesizeCandidate({
      workspaceId,
      conversationId,
      question,
      normalized,
      source: "HUMAN_REPLY",
      humanAnswer: answer,
    });
  } catch (err) {
    console.error("[learning] recordHumanReply failed:", err);
  }
};

/**
 * Draft a PENDING KnowledgeCandidate from a gap or a human reply. Deduped
 * against any open PENDING candidate covering the same normalized question.
 */
export const synthesizeCandidate = async ({
  workspaceId,
  conversationId,
  question,
  normalized,
  category,
  source,
  gapId,
  humanAnswer,
}: {
  workspaceId: string;
  conversationId?: string;
  question: string;
  normalized: string;
  category?: Category;
  source: CandidateSource;
  gapId?: string;
  humanAnswer?: string;
}): Promise<void> => {
  try {
    // Dedupe: skip if a pending candidate already covers this question.
    const dupe = await prisma.knowledgeCandidate.findFirst({
      where: {
        workspaceId,
        status: "PENDING",
        question: { equals: question, mode: "insensitive" },
      },
    });
    if (dupe) return;

    const model = getSynthesisModel().withStructuredOutput(candidateSchema, {
      name: "knowledge_candidate",
    });

    let prompt: string;
    if (source === "HUMAN_REPLY") {
      prompt = [
        "You convert a human support agent's reply into a clean, reusable knowledge-base article.",
        "Rewrite the answer so it is self-contained and not tied to one conversation.",
        "Keep only factual, generally-applicable information. Suggest the best category.",
        "",
        `Customer question: ${question}`,
        `Human agent answer: ${humanAnswer}`,
      ].join("\n");
    } else {
      // GAP_SYNTHESIS — only draft from existing KB context, never invent facts.
      let context = "";
      try {
        const vectorStore = await getWorkspaceVectorStore(workspaceId);
        if (vectorStore) {
          const docs = await vectorStore.similaritySearch(question, 6);
          context = docs.map((d) => d.pageContent).join("\n\n");
        }
      } catch (e) {
        console.error("[learning] gap context retrieval failed:", e);
      }

      prompt = [
        "A customer asked a question the AI could not answer from its knowledge base.",
        "Using ONLY the supporting context below, draft a knowledge-base answer.",
        "If the context does not actually answer the question, return a short note that",
        "the team must supply this answer and set confidence to 0.1 or lower.",
        "Never invent facts that are not in the context.",
        "",
        `Customer question: ${question}`,
        "",
        `Supporting context:\n${context || "(no relevant context found)"}`,
      ].join("\n");
    }

    const result = await model.invoke(prompt);

    await prisma.knowledgeCandidate.create({
      data: {
        workspaceId,
        conversationId,
        gapId,
        source,
        question: result.question || question,
        draftAnswer: result.answer,
        category: result.category || category || "GENERAL",
        confidence: result.confidence ?? (source === "HUMAN_REPLY" ? 0.8 : 0.3),
      },
    });
  } catch (err) {
    console.error("[learning] synthesizeCandidate failed:", err);
  }
};

/**
 * Approve a candidate: create a LEARNED Resource, ingest it into Qdrant, mark
 * the candidate APPROVED and resolve any linked gap. Closes the loop.
 */
export const approveCandidate = async (
  candidateId: string,
  edits?: { answer?: string; category?: string },
) => {
  const candidate = await prisma.knowledgeCandidate.findUnique({
    where: { id: candidateId },
  });
  if (!candidate) throw new Error("Candidate not found");
  if (candidate.status !== "PENDING") throw new Error("Candidate already reviewed");

  const finalAnswer = edits?.answer?.trim() || candidate.draftAnswer;
  const finalCategory = normalizeCategory(edits?.category || candidate.category);
  const articleText = `Q: ${candidate.question}\nA: ${finalAnswer}`;

  const resource = await prisma.resource.create({
    data: {
      workspaceId: candidate.workspaceId,
      sourceType: "LEARNED",
      filename: `Learned: ${candidate.question}`.slice(0, 200),
      fileText: articleText,
      category: finalCategory,
    },
  });

  await ingestText({
    workspaceId: candidate.workspaceId,
    resourceId: resource.id,
    text: articleText,
    category: finalCategory,
    source: "learned",
  });

  const updated = await prisma.knowledgeCandidate.update({
    where: { id: candidateId },
    data: {
      status: "APPROVED",
      resourceId: resource.id,
      reviewedAt: new Date(),
      draftAnswer: finalAnswer,
      category: finalCategory,
    },
  });

  if (candidate.gapId) {
    await prisma.knowledgeGap.update({
      where: { id: candidate.gapId },
      data: { status: "resolved" },
    });
  }

  return { candidate: updated, resource };
};

export const rejectCandidate = async (candidateId: string) => {
  return prisma.knowledgeCandidate.update({
    where: { id: candidateId },
    data: { status: "REJECTED", reviewedAt: new Date() },
  });
};
