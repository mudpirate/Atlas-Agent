"use client";

import { useState } from "react";
import { useWorkspaceStore } from "@/store/useWorkspaceStore";
import {
  useCandidates,
  useGaps,
  useApproveCandidate,
  useRejectCandidate,
} from "@/hooks/useLearning";
import { KnowledgeCandidate, ResourceCategory } from "@/lib/api/learning";
import { Button } from "@workspace/ui/components/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@workspace/ui/components/card";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@workspace/ui/components/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@workspace/ui/components/select";
import { Textarea } from "@workspace/ui/components/textarea";
import { CheckCircle, XCircle, BrainCircuit, AlertCircle, BarChart3 } from "lucide-react";

const CATEGORY_COLORS: Record<ResourceCategory, string> = {
  GENERAL: "bg-neutral-100 text-neutral-600 border-neutral-300",
  BILLING: "bg-amber-50 text-amber-700 border-amber-300",
  DOCS: "bg-blue-50 text-blue-700 border-blue-300",
  SALES: "bg-emerald-50 text-emerald-700 border-emerald-300",
};

const SOURCE_LABELS = {
  HUMAN_REPLY: { label: "Human Reply", className: "bg-violet-50 text-violet-700 border-violet-300" },
  GAP_SYNTHESIS: { label: "AI Synthesized", className: "bg-sky-50 text-sky-700 border-sky-300" },
};

function ConfidencePill({ value }: { value: number }) {
  const pct = Math.round(value * 100);
  const color = pct >= 70 ? "text-emerald-700" : pct >= 40 ? "text-amber-700" : "text-red-600";
  return <span className={`text-xs font-semibold ${color}`}>{pct}% confidence</span>;
}

function EditApproveDialog({
  candidate,
  workspaceId,
}: {
  candidate: KnowledgeCandidate;
  workspaceId: string;
}) {
  const [answer, setAnswer] = useState(candidate.draftAnswer);
  const [category, setCategory] = useState<string>(candidate.category);
  const approve = useApproveCandidate(workspaceId);

  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button size="sm" variant="outline" className="text-xs border-emerald-300 text-emerald-700 hover:bg-emerald-50">
          Edit & Approve
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle className="tracking-tight">Edit before approving</DialogTitle>
        </DialogHeader>
        <div className="flex flex-col gap-4 py-2">
          <div className="rounded-lg bg-neutral-50 border p-3">
            <p className="text-xs font-semibold text-neutral-500 mb-1">Question</p>
            <p className="text-sm font-medium tracking-tight">{candidate.question}</p>
          </div>
          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-semibold text-neutral-500">Answer</label>
            <Textarea
              value={answer}
              onChange={(e) => setAnswer(e.target.value)}
              rows={6}
              className="text-sm resize-none"
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-semibold text-neutral-500">Category</label>
            <Select value={category} onValueChange={setCategory}>
              <SelectTrigger className="w-40 text-sm">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {(["GENERAL", "BILLING", "DOCS", "SALES"] as ResourceCategory[]).map((c) => (
                  <SelectItem key={c} value={c}>{c.charAt(0) + c.slice(1).toLowerCase()}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="ghost" size="sm">Cancel</Button>
          </DialogClose>
          <DialogClose asChild>
            <Button
              size="sm"
              className="bg-emerald-700 text-white hover:bg-emerald-800"
              disabled={approve.isPending || !answer.trim()}
              onClick={() =>
                approve.mutate({ candidateId: candidate.id, answer, category })
              }
            >
              Approve
            </Button>
          </DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function CandidateRow({
  candidate,
  workspaceId,
}: {
  candidate: KnowledgeCandidate;
  workspaceId: string;
}) {
  const approve = useApproveCandidate(workspaceId);
  const reject = useRejectCandidate(workspaceId);
  const src = SOURCE_LABELS[candidate.source];

  return (
    <div className="rounded-xl border bg-white p-4 flex flex-col gap-3">
      <div className="flex items-start justify-between gap-4">
        <div className="flex flex-col gap-1 flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className={`text-xs border rounded-full px-2 py-0.5 ${src.className}`}>
              {src.label}
            </span>
            <span className={`text-xs border rounded-full px-2 py-0.5 ${CATEGORY_COLORS[candidate.category]}`}>
              {candidate.category.charAt(0) + candidate.category.slice(1).toLowerCase()}
            </span>
            <ConfidencePill value={candidate.confidence} />
          </div>
          <p className="font-semibold text-sm tracking-tight mt-1">{candidate.question}</p>
        </div>
        <div className="flex gap-2 shrink-0">
          <Button
            size="sm"
            className="bg-emerald-700 text-white hover:bg-emerald-800 text-xs"
            disabled={approve.isPending}
            onClick={() => approve.mutate({ candidateId: candidate.id })}
          >
            <CheckCircle size={13} className="mr-1" />
            Approve
          </Button>
          <EditApproveDialog candidate={candidate} workspaceId={workspaceId} />
          <Button
            size="sm"
            variant="ghost"
            className="text-red-500 hover:text-red-700 hover:bg-red-50 text-xs"
            disabled={reject.isPending}
            onClick={() => reject.mutate(candidate.id)}
          >
            <XCircle size={13} className="mr-1" />
            Reject
          </Button>
        </div>
      </div>
      <div className="rounded-lg bg-neutral-50 border p-3">
        <p className="text-xs font-semibold text-neutral-500 mb-1">Draft answer</p>
        <p className="text-sm text-neutral-700 whitespace-pre-wrap leading-relaxed">
          {candidate.draftAnswer}
        </p>
      </div>
    </div>
  );
}

type Tab = "candidates" | "gaps";

export const LearningReviewView = () => {
  const { workspace } = useWorkspaceStore();
  const workspaceId = workspace?.id ?? "";
  const [tab, setTab] = useState<Tab>("candidates");

  const { data: candidates = [], isLoading: candidatesLoading } = useCandidates(workspaceId, "PENDING");
  const { data: gaps = [], isLoading: gapsLoading } = useGaps(workspaceId, "open");

  return (
    <div className="w-full h-full overflow-y-auto p-8 flex flex-col gap-6 max-w-5xl mx-auto">
      <div className="flex flex-col gap-1">
        <div className="flex items-center gap-2">
          <BrainCircuit size={20} className="text-emerald-700" />
          <h1 className="text-lg font-bold tracking-tight">Self-Learning Review</h1>
        </div>
        <p className="text-sm text-neutral-500">
          Review AI-generated knowledge candidates before they go live in your knowledge base.
        </p>
      </div>

      <div className="flex gap-2 border-b">
        <button
          onClick={() => setTab("candidates")}
          className={`pb-2 text-sm font-medium tracking-tight px-1 border-b-2 transition-colors ${
            tab === "candidates"
              ? "border-emerald-700 text-emerald-700"
              : "border-transparent text-neutral-500 hover:text-neutral-700"
          }`}
        >
          Review Queue
          {candidates.length > 0 && (
            <span className="ml-2 bg-emerald-100 text-emerald-700 text-xs font-bold rounded-full px-1.5 py-0.5">
              {candidates.length}
            </span>
          )}
        </button>
        <button
          onClick={() => setTab("gaps")}
          className={`pb-2 text-sm font-medium tracking-tight px-1 border-b-2 transition-colors ${
            tab === "gaps"
              ? "border-emerald-700 text-emerald-700"
              : "border-transparent text-neutral-500 hover:text-neutral-700"
          }`}
        >
          Knowledge Gaps
          {gaps.length > 0 && (
            <span className="ml-2 bg-amber-100 text-amber-700 text-xs font-bold rounded-full px-1.5 py-0.5">
              {gaps.length}
            </span>
          )}
        </button>
      </div>

      {tab === "candidates" && (
        <div className="flex flex-col gap-3">
          {candidatesLoading ? (
            <div className="text-sm text-neutral-400 py-10 text-center">Loading candidates...</div>
          ) : candidates.length === 0 ? (
            <Card className="border-dashed">
              <CardContent className="flex flex-col items-center gap-2 py-12">
                <CheckCircle size={32} className="text-emerald-300" />
                <p className="text-sm font-medium text-neutral-500">No pending candidates</p>
                <p className="text-xs text-neutral-400">
                  Candidates appear here when the AI encounters questions it can&apos;t answer or a human agent replies in the inbox.
                </p>
              </CardContent>
            </Card>
          ) : (
            candidates.map((c) => (
              <CandidateRow key={c.id} candidate={c} workspaceId={workspaceId} />
            ))
          )}
        </div>
      )}

      {tab === "gaps" && (
        <div className="flex flex-col gap-3">
          {gapsLoading ? (
            <div className="text-sm text-neutral-400 py-10 text-center">Loading gaps...</div>
          ) : gaps.length === 0 ? (
            <Card className="border-dashed">
              <CardContent className="flex flex-col items-center gap-2 py-12">
                <AlertCircle size={32} className="text-neutral-300" />
                <p className="text-sm font-medium text-neutral-500">No open knowledge gaps</p>
                <p className="text-xs text-neutral-400">
                  Gaps are recorded when the AI can&apos;t find an answer in the knowledge base.
                </p>
              </CardContent>
            </Card>
          ) : (
            gaps.map((gap) => (
              <div key={gap.id} className="rounded-xl border bg-white p-4 flex items-center justify-between gap-4">
                <div className="flex flex-col gap-1 flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className={`text-xs border rounded-full px-2 py-0.5 ${CATEGORY_COLORS[gap.category]}`}>
                      {gap.category.charAt(0) + gap.category.slice(1).toLowerCase()}
                    </span>
                    <span className="text-xs text-neutral-400">
                      {gap.type === "ESCALATION" ? "Escalation" : "Search miss"}
                    </span>
                  </div>
                  <p className="text-sm font-medium tracking-tight truncate">{gap.question}</p>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <div className="flex items-center gap-1 text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-full px-2 py-0.5">
                    <BarChart3 size={11} />
                    {gap.occurrences}x
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
};
