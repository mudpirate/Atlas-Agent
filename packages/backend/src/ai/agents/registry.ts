import { AgentConfig, AgentName } from "./types";
import { generalAgent } from "./general";
import { billingAgent } from "./billing";
import { docsAgent } from "./docs";
import { salesAgent } from "./sales";

export const agentRegistry: Record<AgentName, AgentConfig> = {
  general: generalAgent,
  billing: billingAgent,
  docs: docsAgent,
  sales: salesAgent,
};

export function getAgentConfig(agentName: string): AgentConfig {
  return agentRegistry[agentName as AgentName] ?? agentRegistry.general;
}
