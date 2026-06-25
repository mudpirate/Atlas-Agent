import { getQdrantClient } from "../../config/qdrant";
const EMBEDDING_DIM = 768;

export const createCollection = async (workspaceId: string) => {
  try {
    const client = await getQdrantClient();

    const { collections } = await client.getCollections();
    const existing = collections.find((c) => c.name === workspaceId);

    if (existing) {
      const info = await client.getCollection(workspaceId);
      const currentDim =
        typeof info.config.params.vectors === "object" &&
        !Array.isArray(info.config.params.vectors)
          ? (info.config.params.vectors as any).size
          : null;

      if (currentDim === EMBEDDING_DIM) return; // already correct
      await client.deleteCollection(workspaceId);
    }

    await client.createCollection(workspaceId, {
      vectors: { size: EMBEDDING_DIM, distance: "Cosine" },
    });
    await client.createPayloadIndex(workspaceId, {
      field_name: "metadata.resourceId",
      field_schema: "uuid",
    });
    await client.createPayloadIndex(workspaceId, {
      field_name: "metadata.workspaceId",
      field_schema: "uuid",
    });
    await client.createPayloadIndex(workspaceId, {
      field_name: "metadata.category",
      field_schema: "keyword",
    });
  } catch (error) {
    console.error("Error creating collection:", error);
  }
};
