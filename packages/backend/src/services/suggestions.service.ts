import { ChatGoogleGenerativeAI } from "@langchain/google-genai";
import { z } from "zod";

let suggestionsModel: ChatGoogleGenerativeAI | null = null;

const getSuggestionsModel = () => {
  if (!process.env.GOOGLE_API_KEY) throw new Error("GOOGLE_API_KEY is not set");
  if (!suggestionsModel) {
    suggestionsModel = new ChatGoogleGenerativeAI({
      model: "gemini-2.0-flash",
      temperature: 0,
      apiKey: process.env.GOOGLE_API_KEY,
    });
  }
  return suggestionsModel;
};

const suggestionsSchema = z.object({
  questions: z.array(z.string()).max(3),
});

export const generateFollowUps = async ({
  question,
  answer,
  agentType,
}: {
  question: string;
  answer: string;
  agentType: string;
}): Promise<string[]> => {
  try {
    const model = getSuggestionsModel().withStructuredOutput(suggestionsSchema, {
      name: "follow_up_questions",
    });

    const result = await model.invoke(
      `You are a ${agentType} customer support specialist.\n` +
      `Customer asked: "${question}"\n` +
      `You answered: "${answer}"\n\n` +
      `Generate up to 3 short follow-up questions this customer would naturally ask next (under 10 words each). ` +
      `Return an empty array if the conversation is clearly resolved, escalated, or no follow-up makes sense.`,
    );

    return result.questions;
  } catch (err) {
    console.error("[suggestions] generateFollowUps failed:", err);
    return [];
  }
};
