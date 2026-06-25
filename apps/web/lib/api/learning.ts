import { axiosInstance } from "../axios";

export type CandidateStatus = "PENDING" | "APPROVED" | "REJECTED";
export type CandidateSource = "GAP_SYNTHESIS" | "HUMAN_REPLY";
export type ResourceCategory = "GENERAL" | "BILLING" | "DOCS" | "SALES";

export interface KnowledgeCandidate {
  id: string;
  workspaceId: string;
  gapId?: string;
  conversationId?: string;
  source: CandidateSource;
  question: string;
  draftAnswer: string;
  category: ResourceCategory;
  confidence: number;
  status: CandidateStatus;
  resourceId?: string;
  createdAt: string;
  reviewedAt?: string;
}

export interface KnowledgeGap {
  id: string;
  workspaceId: string;
  conversationId?: string;
  question: string;
  normalized: string;
  category: ResourceCategory;
  type: "SEARCH_MISS" | "ESCALATION";
  occurrences: number;
  status: string;
  createdAt: string;
  lastSeenAt: string;
}

export interface LearningStats {
  openGaps: number;
  pendingCandidates: number;
  approvedCandidates: number;
  totalGaps: number;
}

export const getLearningStats = async (workspaceId: string): Promise<LearningStats> => {
  const { data } = await axiosInstance.get(`workspace/${workspaceId}/learning/stats`);
  return data;
};

export const getCandidates = async (
  workspaceId: string,
  status: CandidateStatus = "PENDING",
): Promise<KnowledgeCandidate[]> => {
  const { data } = await axiosInstance.get(
    `workspace/${workspaceId}/learning/candidates?status=${status}`,
  );
  return data.candidates;
};

export const getGaps = async (
  workspaceId: string,
  status = "open",
): Promise<KnowledgeGap[]> => {
  const { data } = await axiosInstance.get(
    `workspace/${workspaceId}/learning/gaps?status=${status}`,
  );
  return data.gaps;
};

export const approveCandidate = async (
  workspaceId: string,
  candidateId: string,
  edits?: { answer?: string; category?: string },
) => {
  const { data } = await axiosInstance.post(
    `workspace/${workspaceId}/learning/candidates/${candidateId}/approve`,
    edits ?? {},
  );
  return data;
};

export const rejectCandidate = async (workspaceId: string, candidateId: string) => {
  const { data } = await axiosInstance.post(
    `workspace/${workspaceId}/learning/candidates/${candidateId}/reject`,
  );
  return data;
};
