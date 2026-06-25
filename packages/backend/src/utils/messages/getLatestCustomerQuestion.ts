import { BaseMessage, HumanMessage } from "@langchain/core/messages";
import { getChatbot } from "../../config/langgraph";

const toText = (content: BaseMessage["content"]): string => {
  if (typeof content === "string") return content;
  if (Array.isArray(content)) {
    return content
      .filter((c: any) => c.type === "text")
      .map((c: any) => c.text)
      .join("\n");
  }
  return "";
};

/**
 * Return the most recent customer (human) message text for a conversation
 * thread, used to attribute escalation gaps and human replies to a question.
 * Best-effort: returns "" on any failure.
 */
export const getLatestCustomerQuestion = async ({
  threadId,
  workspaceId,
  conversationId,
}: {
  threadId: string;
  workspaceId: string;
  conversationId: string;
}): Promise<string> => {
  try {
    const chatbot = await getChatbot();
    const snapshot = await chatbot.getState({
      configurable: { thread_id: threadId, workspaceId, conversationId },
    });
    const messages = (snapshot.values as { messages: BaseMessage[] }).messages ?? [];
    for (let i = messages.length - 1; i >= 0; i--) {
      const msg = messages[i];
      if (msg instanceof HumanMessage) {
        return toText(msg.content).trim();
      }
    }
    return "";
  } catch (err) {
    console.error("[learning] getLatestCustomerQuestion failed:", err);
    return "";
  }
};
