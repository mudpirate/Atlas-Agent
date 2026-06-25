export type AgentName = "general" | "billing" | "docs" | "sales";
export type AgentCategory = "GENERAL" | "BILLING" | "DOCS" | "SALES";

export interface AgentConfig {
  name: AgentName;
  category: AgentCategory;
  systemPrompt: string;
}
