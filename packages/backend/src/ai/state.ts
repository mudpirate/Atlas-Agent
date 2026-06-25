import { Annotation, MessagesAnnotation } from "@langchain/langgraph";
import { AgentName } from "./agents/types";

export const AgentState = Annotation.Root({
  ...MessagesAnnotation.spec,
  activeAgent: Annotation<AgentName>({
    reducer: (_, next) => next,
    default: () => "general",
  }),
  sentiment: Annotation<string | undefined>({
    reducer: (_, next) => next,
    default: () => undefined,
  }),
  urgency: Annotation<string | undefined>({
    reducer: (_, next) => next,
    default: () => undefined,
  }),
});

export type GraphState = typeof AgentState.State;
