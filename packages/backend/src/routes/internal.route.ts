import { Router, Request, Response, IRouter } from "express";
import { processDueFollowUps } from "../services/followup.service";

const router: IRouter = Router();

const requireCronSecret = (req: Request, res: Response, next: () => void) => {
  const secret = process.env.CRON_SECRET;
  if (!secret) {
    console.warn("[internal] CRON_SECRET not configured — rejecting request");
    return res.status(401).json({ error: "Unauthorized" });
  }
  if (req.headers["x-cron-secret"] !== secret) {
    return res.status(401).json({ error: "Unauthorized" });
  }
  return next();
};

router.post("/process-followups", requireCronSecret, async (_req, res) => {
  try {
    const result = await processDueFollowUps();
    return res.json({ success: true, ...result });
  } catch (err: any) {
    console.error("[internal] process-followups error:", err);
    return res.status(500).json({ success: false, error: err?.message ?? "Internal error" });
  }
});

export default router;
