import type { Metadata } from "next";
import { LearningReviewView } from "@/views/dashboard/knowledge-source/learning-review-view";

export const metadata: Metadata = {
  title: "Self-Learning Review",
  description: "Review AI-generated knowledge candidates before they go live.",
};

const LearningReviewPage = () => {
  return <LearningReviewView />;
};

export default LearningReviewPage;
