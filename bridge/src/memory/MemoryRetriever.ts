import type { MemoryProjectionInput } from "../contracts/schemas.js";

export interface MemoryProjection extends MemoryProjectionInput {
  embeddingVector: number[];
}

export interface SearchMatch {
  memoryId: string;
  relationshipId: string;
  score: number;
}

export interface MemoryRetriever {
  upsert(projections: MemoryProjection[]): Promise<void>;
  getByIds(memoryIds: string[]): Promise<MemoryProjection[]>;
  search(input: {
    relationshipId: string;
    queryVector: number[];
    limit: number;
  }): Promise<SearchMatch[]>;
}

function cosineSimilarity(a: number[], b: number[]): number {
  const size = Math.min(a.length, b.length);
  let dot = 0;
  let aNorm = 0;
  let bNorm = 0;

  for (let i = 0; i < size; i += 1) {
    dot += a[i] * b[i];
    aNorm += a[i] * a[i];
    bNorm += b[i] * b[i];
  }

  if (!aNorm || !bNorm) {
    return 0;
  }

  return dot / (Math.sqrt(aNorm) * Math.sqrt(bNorm));
}

export class InMemoryMemoryRetriever implements MemoryRetriever {
  private readonly store = new Map<string, MemoryProjection>();

  async upsert(projections: MemoryProjection[]): Promise<void> {
    projections.forEach((projection) => {
      this.store.set(projection.memoryId, projection);
    });
  }

  async getByIds(memoryIds: string[]): Promise<MemoryProjection[]> {
    return memoryIds
      .map((memoryId) => this.store.get(memoryId))
      .filter((item): item is MemoryProjection => Boolean(item));
  }

  async search(input: {
    relationshipId: string;
    queryVector: number[];
    limit: number;
  }): Promise<SearchMatch[]> {
    return Array.from(this.store.values())
      .filter((item) => item.relationshipId === input.relationshipId)
      .map((item) => ({
        memoryId: item.memoryId,
        relationshipId: item.relationshipId,
        score: cosineSimilarity(item.embeddingVector, input.queryVector),
      }))
      .sort((a, b) => b.score - a.score)
      .slice(0, input.limit);
  }
}
