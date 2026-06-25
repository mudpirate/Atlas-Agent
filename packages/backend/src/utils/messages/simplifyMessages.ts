import { BaseMessage } from "@langchain/core/messages";
import { randomUUID } from "crypto";

type SimplifiedMessage = {
  id: string;
  from: string;
  content: string;
  handledBy?: string;
};

export const simplifyMessage = (
  msg: BaseMessage,
): SimplifiedMessage | null => {
  const type = (msg as any)._getType?.();
  const id = randomUUID();

  if (type === "human") {
    return {
      id,
      from: "user",
      content: msg.content as string,
    };
  }

  if (type === "ai") {
    // Human-agent replies are stored as AIMessage with source="human_agent".
    // They should not carry a handledBy badge.
    const source = (msg as any).additional_kwargs?.source;
    const handledBy =
      source === "human_agent"
        ? undefined
        : ((msg as any).additional_kwargs?.handledBy as string | undefined);

    const content = msg.content as any;

    if (typeof content === "string") {
      return { id, from: "assistant", content, handledBy };
    }

    if (Array.isArray(content)) {
      const hasOnlyFunctionCall =
        content.length &&
        content.every((c) => c.type === "functionCall" || c.type === "tool");
      if (hasOnlyFunctionCall) return null;

      const textParts = content
        .filter((c: any) => c.type === "text")
        .map((c: any) => c.text);
      if (textParts.length) {
        return { id, from: "assistant", content: textParts.join("\n"), handledBy };
      }
      return null;
    }
  }

  return null;
};
