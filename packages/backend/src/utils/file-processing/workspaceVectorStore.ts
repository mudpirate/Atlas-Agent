import { QdrantVectorStore } from "@langchain/qdrant";
import { getEmbedding } from "../../config/embedding";
import { getQdrantClient } from "../../config/qdrant";
import { createCollection } from "./createCollection";
import dotenv from "dotenv";

dotenv.config();

const storeCache = new Map<string, QdrantVectorStore>();

export const getWorkspaceVectorStore = async (workspaceId: string) => {
  if (!workspaceId) {
    throw new Error("workspaceId is required");
  }

  // Ensure collection exists with the correct dimension (recreates if stale)
  await createCollection(workspaceId);

  // Invalidate cache so a fresh store is built after any collection recreation
  storeCache.delete(workspaceId);

  const vectorStore = await QdrantVectorStore.fromExistingCollection(getEmbedding(), {
    client: await getQdrantClient(),
    collectionName: workspaceId,
  });

  storeCache.set(workspaceId, vectorStore);
  return vectorStore;
};
