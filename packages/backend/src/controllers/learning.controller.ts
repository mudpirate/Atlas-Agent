import { Request, Response } from "express";
import { prisma } from "@workspace/db";
import { approveCandidate, rejectCandidate } from "../services/learning.service";

const CANDIDATE_STATUSES = ["PENDING", "APPROVED", "REJECTED"] as const;

export const getCandidates = async (req: Request, res: Response): Promise<any> => {
  try {
    const { workspaceId } = req.params;
    const statusParam = (req.query.status as string)?.toUpperCase();
    const status = (CANDIDATE_STATUSES as readonly string[]).includes(statusParam)
      ? (statusParam as (typeof CANDIDATE_STATUSES)[number])
      : "PENDING";

    const candidates = await prisma.knowledgeCandidate.findMany({
      where: { workspaceId, status },
      orderBy: [{ confidence: "desc" }, { createdAt: "desc" }],
    });

    return res.json({ success: true, candidates });
  } catch (error) {
    console.error("Error fetching candidates:", error);
    return res.status(500).json({ success: false, message: "Internal server error" });
  }
};

export const getGaps = async (req: Request, res: Response): Promise<any> => {
  try {
    const { workspaceId } = req.params;
    const status = (req.query.status as string) || "open";

    const gaps = await prisma.knowledgeGap.findMany({
      where: { workspaceId, status },
      orderBy: [{ occurrences: "desc" }, { lastSeenAt: "desc" }],
      take: 100,
    });

    return res.json({ success: true, gaps });
  } catch (error) {
    console.error("Error fetching gaps:", error);
    return res.status(500).json({ success: false, message: "Internal server error" });
  }
};

export const approveCandidateHandler = async (
  req: Request,
  res: Response,
): Promise<any> => {
  try {
    const { workspaceId, candidateId } = req.params;
    const { answer, category } = req.body ?? {};

    const candidate = await prisma.knowledgeCandidate.findUnique({
      where: { id: candidateId },
    });
    if (!candidate || candidate.workspaceId !== workspaceId) {
      return res.status(404).json({ success: false, message: "Candidate not found" });
    }

    const result = await approveCandidate(candidateId!, {
      answer: answer ?? undefined,
      category: category ?? undefined,
    });
    return res.json({ success: true, ...result });
  } catch (error: any) {
    console.error("Error approving candidate:", error);
    return res
      .status(400)
      .json({ success: false, message: error?.message || "Failed to approve candidate" });
  }
};

export const getLearningStats = async (req: Request, res: Response): Promise<any> => {
  try {
    const { workspaceId } = req.params;

    const [openGaps, pendingCandidates, approvedCandidates, totalGaps] = await Promise.all([
      prisma.knowledgeGap.count({ where: { workspaceId, status: "open" } }),
      prisma.knowledgeCandidate.count({ where: { workspaceId, status: "PENDING" } }),
      prisma.knowledgeCandidate.count({ where: { workspaceId, status: "APPROVED" } }),
      prisma.knowledgeGap.count({ where: { workspaceId } }),
    ]);

    return res.json({ success: true, openGaps, pendingCandidates, approvedCandidates, totalGaps });
  } catch (error) {
    console.error("Error fetching learning stats:", error);
    return res.status(500).json({ success: false, message: "Internal server error" });
  }
};

export const rejectCandidateHandler = async (
  req: Request,
  res: Response,
): Promise<any> => {
  try {
    const { workspaceId, candidateId } = req.params;

    const candidate = await prisma.knowledgeCandidate.findUnique({
      where: { id: candidateId },
    });
    if (!candidate || candidate.workspaceId !== workspaceId) {
      return res.status(404).json({ success: false, message: "Candidate not found" });
    }

    const updated = await rejectCandidate(candidateId!);
    return res.json({ success: true, candidate: updated });
  } catch (error) {
    console.error("Error rejecting candidate:", error);
    return res.status(500).json({ success: false, message: "Internal server error" });
  }
};
