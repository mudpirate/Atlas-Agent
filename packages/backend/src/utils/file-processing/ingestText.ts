import { RecursiveCharacterTextSplitter } from "@langchain/textsplitters";
import { Document } from "langchain";
import { getWorkspaceVectorStore } from "./workspaceVectorStore";

interface IngestTextArgs {
  workspaceId: string;
  resourceId: string;
  text: string;
  category?: string;
  source?: string;
}

/**
 * Chunk raw text and add it to the workspace's Qdrant collection with the same
 * metadata shape used everywhere else (workspaceId / resourceId / category).
 * Shared by file-resource ingestion and the self-learning approval flow so the
 * chunking and payload stay identical.
 */
export const ingestText = async ({
  workspaceId,
  resourceId,
  text,
  category = "GENERAL",
  source,
}: IngestTextArgs) => {
  const doc = new Document({
    pageContent: text,
    metadata: {
      workspaceId,
      resourceId,
      category,
      ...(source ? { source } : {}),
    },
  });

  const splitter = new RecursiveCharacterTextSplitter({
    chunkSize: 700,
    chunkOverlap: 200,
  });

  const splitDocs = await splitter.splitDocuments([doc]);

  const vectorStore = await getWorkspaceVectorStore(workspaceId);
  if (!vectorStore) {
    throw new Error("Failed to access vector store");
  }

  await vectorStore.addDocuments(splitDocs);
};
