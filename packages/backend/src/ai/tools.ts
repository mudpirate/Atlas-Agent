import { tool } from "@langchain/core/tools";
import * as z from "zod";
import { getWorkspaceVectorStore } from "../utils/file-processing/workspaceVectorStore";
import { prisma } from "@workspace/db";
import { escalateConversation } from "../services/notification.service";
import { recordGap } from "../services/learning.service";
import { scheduleFollowUp } from "../services/followup.service";
import { getLatestCustomerQuestion } from "../utils/messages/getLatestCustomerQuestion";

export const vectorSearchTool = tool(
  async ({
    query,
    workspaceId,
    conversationId,
    category,
  }: {
    query: string;
    workspaceId: string;
    conversationId?: string;
    category?: string;
  }) => {
    const vectorStore = await getWorkspaceVectorStore(workspaceId);
    if (!vectorStore) {
      return "Vector store not found for the specified workspace.";
    }

    const activeResources = await prisma.resource.findMany({
      where: { workspaceId, active: true },
      select: { id: true },
    });

    const activeIds = new Set(activeResources.map((r) => r.id));

    const applyActiveFilter = (docs: typeof results) =>
      docs.filter((d) => d.metadata?.resourceId && activeIds.has(d.metadata.resourceId));

    // For a specific agent category, try a scoped search first.
    const useScope = category && category !== "GENERAL";

    let results = useScope
      ? await vectorStore.similaritySearch(query, 6, {
          must: [{ key: "metadata.category", match: { value: category } }],
        } as any)
      : await vectorStore.similaritySearch(query, 6);

    let filtered = applyActiveFilter(results);

    // If scoped search found nothing, fall back to the full corpus so the
    // specialist can still answer from untagged (GENERAL) documents.
    if (filtered.length === 0 && useScope) {
      results = await vectorStore.similaritySearch(query, 6);
      filtered = applyActiveFilter(results);
    }

    if (filtered.length === 0) {
      // Self-learning: record the unanswered question as a knowledge gap.
      void recordGap({
        workspaceId,
        conversationId,
        question: query,
        category,
        type: "SEARCH_MISS",
      });
      return "No relevant information found in the knowledge base.";
    }

    return filtered
      .map((doc, idx) => `Result ${idx + 1}:\n${doc.pageContent}`)
      .join("\n\n");
  },
  {
    name: "vector_search",
    description: "Search company knowledge base for relevant information",
    schema: z.object({
      query: z.string().describe("Search query text"),
      workspaceId: z.string().describe("Workspace identifier"),
      conversationId: z.string().optional().describe("Conversation identifier"),
      category: z.string().optional().describe("Knowledge category to scope the search"),
    }),
  }
);

export const escalateConversationTool = tool(
  async ({
    conversationId,
    workspaceId,
  }: {
    conversationId: string;
    workspaceId: string;
  }) => {
    await escalateConversation(workspaceId, conversationId);

    // Self-learning: record what the AI couldn't handle as a knowledge gap.
    try {
      const conversation = await prisma.conversation.findUnique({
        where: { id: conversationId },
        select: { threadId: true, agentType: true },
      });
      if (conversation) {
        const question = await getLatestCustomerQuestion({
          threadId: conversation.threadId,
          workspaceId,
          conversationId,
        });
        if (question) {
          void recordGap({
            workspaceId,
            conversationId,
            question,
            category: conversation.agentType?.toUpperCase(),
            type: "ESCALATION",
          });
        }
      }
    } catch (err) {
      console.error("[learning] escalation gap capture failed:", err);
    }

    return "Conversation has been escalated to a human agent.";
  },
  {
    name: "escalate_conversation",
    description:
      "Escalate the conversation to a human agent when the user asks for human help or is unhappy.",
    schema: z.object({
      conversationId: z.string(),
      workspaceId: z.string(),
    }),
  }
);

export const resolveConversationTool = tool(
  async ({ conversationId }: { conversationId: string }) => {
    await prisma.conversation.update({
      where: { id: conversationId },
      data: { status: "resolved" },
    });

    void scheduleFollowUp(conversationId).catch((err) =>
      console.error("[followup] schedule failed:", err),
    );

    return "Conversation has been marked as resolved.";
  },
  {
    name: "resolve_conversation",
    description:
      "Mark the conversation as resolved when the user confirms their issue is solved.",
    schema: z.object({
      conversationId: z.string(),
    }),
  }
);

export const toolsByName = {
  vector_search: vectorSearchTool,
  escalate_conversation: escalateConversationTool,
  resolve_conversation: resolveConversationTool,
};
