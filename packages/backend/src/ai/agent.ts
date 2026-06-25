import {
  BaseMessage,
  SystemMessage,
  ToolMessage,
  isAIMessage,
} from "@langchain/core/messages";
import { StateGraph, START, END } from "@langchain/langgraph";
import { RunnableConfig } from "@langchain/core/runnables";
import { getModel } from "../config/model";
import { toolsByName } from "./tools";
import { prisma } from "@workspace/db";
import { getAgentConfig } from "./agents/registry";
import { AgentName } from "./agents/types";
import { AgentState, GraphState } from "./state";
import { routerNode } from "./router";
import { sentimentNode } from "./sentiment";
import { cancelPendingFollowUp } from "../services/followup.service";

type ToolName = keyof typeof toolsByName;

function isToolName(name: string): name is ToolName {
  return Object.prototype.hasOwnProperty.call(toolsByName, name);
}

// Factory: returns a LangGraph node function bound to a named specialist.
// All specialists share the same execution logic; only the system prompt differs.
function makeSpecialistNode(agentName: AgentName) {
  return async function specialistNode(
    state: GraphState,
    config?: RunnableConfig,
  ) {
    const threadId = (config?.configurable as any)?.thread_id;
    if (!threadId) return { messages: [] };

    const conversation = await prisma.conversation.findUnique({
      where: { threadId },
    });

    if (conversation) {
      const update: Record<string, unknown> = { agentType: agentName };
      if (conversation.status === "resolved") {
        update.status = "unresolved";
        void cancelPendingFollowUp(conversation.id).catch((err) =>
          console.error("[followup] cancel failed:", err),
        );
      }
      await prisma.conversation.update({
        where: { id: conversation.id },
        data: update,
      });
    }

    const lastHumanMessage = [...state.messages]
      .reverse()
      .find((m) => m._getType() === "human");

    if (conversation?.status === "escalated" && lastHumanMessage) {
      return { messages: [] };
    }

    const { systemPrompt } = getAgentConfig(agentName);

    const messages: BaseMessage[] = [
      new SystemMessage(systemPrompt),
      ...state.messages,
    ];

    const response = await getModel().invoke(messages);

    response.additional_kwargs = {
      ...(response.additional_kwargs ?? {}),
      timestamp: Date.now(),
      handledBy: agentName,
    };

    return { messages: [response] };
  };
}

// Tool node — injects workspaceId, conversationId, and the active agent's
// knowledge category so vectorSearchTool can scope retrieval automatically.
async function toolNode(state: GraphState, config?: RunnableConfig) {
  const lastMessage = state.messages[state.messages.length - 1];

  if (!lastMessage || !isAIMessage(lastMessage)) {
    return { messages: [] };
  }

  const results: ToolMessage[] = [];

  const { workspaceId, conversationId } = (config?.configurable as any) ?? {};
  const { category } = getAgentConfig(state.activeAgent);

  for (const toolCall of lastMessage.tool_calls ?? []) {
    if (!isToolName(toolCall.name)) continue;
    const tool = toolsByName[toolCall.name];

    const args = {
      ...toolCall.args,
      workspaceId,
      conversationId,
      category,
    };

    const observation = await (tool as any).invoke({
      ...toolCall,
      args,
    } as any);

    if (typeof observation !== "string") {
      results.push(observation);
    }
  }

  return { messages: results };
}

// Maps activeAgent → the LangGraph node name for that specialist.
const AGENT_NODE: Record<AgentName, string> = {
  general: "llmCall",
  billing: "billingCall",
  docs: "docsCall",
  sales: "salesCall",
};

// Used by both the router's outgoing edge and the toolNode's return edge.
function routeToSpecialist(state: GraphState): string {
  return AGENT_NODE[state.activeAgent] ?? "llmCall";
}

// Used by each specialist's outgoing edge: tool calls → toolNode, else END.
function shouldContinue(state: GraphState): string {
  const lastMessage = state.messages[state.messages.length - 1];
  if (!lastMessage || !isAIMessage(lastMessage)) return END;
  return lastMessage.tool_calls?.length ? "toolNode" : END;
}

// Specialist node instances.
const generalNode = makeSpecialistNode("general");
const billingNode = makeSpecialistNode("billing");
const docsNode = makeSpecialistNode("docs");
const salesNode = makeSpecialistNode("sales");

const specialistNodes = ["llmCall", "billingCall", "docsCall", "salesCall"] as const;

export const agent = new StateGraph(AgentState)
  // Nodes
  .addNode("sentiment", sentimentNode)
  .addNode("router", routerNode)
  .addNode("llmCall", generalNode)
  .addNode("billingCall", billingNode)
  .addNode("docsCall", docsNode)
  .addNode("salesCall", salesNode)
  .addNode("toolNode", toolNode)

  // Entry: classify sentiment first, then route to specialist.
  .addEdge(START, "sentiment")
  .addEdge("sentiment", "router")

  // Router → active specialist.
  .addConditionalEdges("router", routeToSpecialist, [...specialistNodes])

  // Each specialist → tool node or end.
  .addConditionalEdges("llmCall", shouldContinue, ["toolNode", END])
  .addConditionalEdges("billingCall", shouldContinue, ["toolNode", END])
  .addConditionalEdges("docsCall", shouldContinue, ["toolNode", END])
  .addConditionalEdges("salesCall", shouldContinue, ["toolNode", END])

  // After tools, route back to whichever specialist is active.
  .addConditionalEdges("toolNode", routeToSpecialist, [...specialistNodes]);
