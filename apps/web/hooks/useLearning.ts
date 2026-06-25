import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  approveCandidate,
  CandidateStatus,
  getCandidates,
  getGaps,
  getLearningStats,
  rejectCandidate,
} from "@/lib/api/learning";

export const useLearningStats = (workspaceId: string) =>
  useQuery({
    queryKey: ["learning-stats", workspaceId],
    queryFn: () => getLearningStats(workspaceId),
    enabled: !!workspaceId,
    refetchInterval: 60_000,
  });

export const useCandidates = (workspaceId: string, status: CandidateStatus = "PENDING") =>
  useQuery({
    queryKey: ["learning-candidates", workspaceId, status],
    queryFn: () => getCandidates(workspaceId, status),
    enabled: !!workspaceId,
  });

export const useGaps = (workspaceId: string, status = "open") =>
  useQuery({
    queryKey: ["learning-gaps", workspaceId, status],
    queryFn: () => getGaps(workspaceId, status),
    enabled: !!workspaceId,
  });

export const useApproveCandidate = (workspaceId: string) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      candidateId,
      answer,
      category,
    }: {
      candidateId: string;
      answer?: string;
      category?: string;
    }) => approveCandidate(workspaceId, candidateId, { answer, category }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["learning-candidates", workspaceId] });
      queryClient.invalidateQueries({ queryKey: ["learning-gaps", workspaceId] });
      queryClient.invalidateQueries({ queryKey: ["learning-stats", workspaceId] });
      queryClient.invalidateQueries({ queryKey: ["resources"] });
      toast.success("Knowledge article approved and added to the knowledge base.");
    },
    onError: (error) => {
      toast.error(
        `Approval failed: ${error instanceof Error ? error.message : String(error)}`,
      );
    },
  });
};

export const useRejectCandidate = (workspaceId: string) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (candidateId: string) => rejectCandidate(workspaceId, candidateId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["learning-candidates", workspaceId] });
      queryClient.invalidateQueries({ queryKey: ["learning-stats", workspaceId] });
      toast.success("Candidate rejected.");
    },
    onError: (error) => {
      toast.error(
        `Rejection failed: ${error instanceof Error ? error.message : String(error)}`,
      );
    },
  });
};
