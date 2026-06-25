import { Router } from "express";
import { verifyAuth } from "../middlewares/auth.middleware";
import { requireWorkspaceAccess } from "../middlewares/requireWorkspace";
import { requireActiveSubscription } from "../middlewares/requireSubscription";
import {
  getCandidates,
  getGaps,
  getLearningStats,
  approveCandidateHandler,
  rejectCandidateHandler,
} from "../controllers/learning.controller";

const router: Router = Router();

router.use(
  "/:workspaceId/learning",
  verifyAuth,
  requireWorkspaceAccess,
  requireActiveSubscription,
);

router.get("/:workspaceId/learning/stats", getLearningStats);
router.get("/:workspaceId/learning/candidates", getCandidates);
router.get("/:workspaceId/learning/gaps", getGaps);
router.post("/:workspaceId/learning/candidates/:candidateId/approve", approveCandidateHandler);
router.post("/:workspaceId/learning/candidates/:candidateId/reject", rejectCandidateHandler);

export default router;
