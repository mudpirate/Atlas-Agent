import { AIMessage } from "@langchain/core/messages";
import { getChatbot } from "../../config/langgraph";

/**
 * Writes a follow-up message directly into the LangGraph thread checkpoint
 * without invoking the graph. This ensures the conversation stays resolved
 * and the specialist node does not reopen it.
 */
export const appendFollowUpMessage = async ({
  threadId,
  workspaceId,
  conversationId,
  content,
}: {
  threadId: string;
  workspaceId: string;
  conversationId: string;
  content: string;
}) => {
  const chatbot = await getChatbot();

  await chatbot.updateState(
    {
      configurable: {
        thread_id: threadId,
        workspaceId,
        conversationId,
      },
    },
    {
      messages: [
        new AIMessage({
          content,
          additional_kwargs: {
            source: "follow_up",
            timestamp: Date.now(),
          },
        }),
      ],
    },
  );
};
