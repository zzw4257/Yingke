import type { EmbeddingProvider } from "../embeddings/EmbeddingProvider.js";
import type { MemoryChunk } from "./MemoryStore.js";

export interface IndexedChunk extends MemoryChunk {
  embedding: number[];
}

export interface RetrievalMatch {
  chunk: MemoryChunk;
  score: number;
}

function cosineSimilarity(a: number[], b: number[]): number {
  const size = Math.min(a.length, b.length);
  let dot = 0;
  let aNorm = 0;
  let bNorm = 0;

  for (let index = 0; index < size; index += 1) {
    dot += a[index] * b[index];
    aNorm += a[index] * a[index];
    bNorm += b[index] * b[index];
  }

  if (!aNorm || !bNorm) {
    return 0;
  }

  return dot / (Math.sqrt(aNorm) * Math.sqrt(bNorm));
}

export class MemoryIndex {
  private readonly items = new Map<string, IndexedChunk>();

  constructor(private readonly embeddingProvider: EmbeddingProvider) {}

  async ensureIndexed(chunks: MemoryChunk[]): Promise<void> {
    const missing = chunks.filter((chunk) => !this.items.has(chunk.id));
    if (missing.length === 0) {
      return;
    }

    const vectors = this.embeddingProvider.embedMany
      ? await this.embeddingProvider.embedMany(missing.map((chunk) => `${chunk.title}\n${chunk.body}`))
      : await Promise.all(missing.map((chunk) => this.embeddingProvider.embed(`${chunk.title}\n${chunk.body}`)));

    missing.forEach((chunk, index) => {
      this.items.set(chunk.id, {
        ...chunk,
        embedding: vectors[index],
      });
    });
  }

  async search(query: string, limit: number, threshold = 0.18): Promise<RetrievalMatch[]> {
    const queryVector = await this.embeddingProvider.embed(query);
    return this.searchByVector(queryVector, limit, threshold);
  }

  searchByVector(queryVector: number[], limit: number, threshold = 0.18): RetrievalMatch[] {
    return Array.from(this.items.values())
      .map((item) => ({
        chunk: item,
        score: cosineSimilarity(item.embedding, queryVector),
      }))
      .filter((item) => item.score >= threshold)
      .sort((a, b) => b.score - a.score)
      .slice(0, limit)
      .map((item) => ({
        chunk: {
          id: item.chunk.id,
          sourceFile: item.chunk.sourceFile,
          kind: item.chunk.kind,
          title: item.chunk.title,
          body: item.chunk.body,
          tags: item.chunk.tags,
          date: item.chunk.date,
          mood: item.chunk.mood,
          importance: item.chunk.importance,
          sourceType: item.chunk.sourceType,
          displayable: item.chunk.displayable,
          priority: item.chunk.priority,
          recencyScore: item.chunk.recencyScore,
          relationWeight: item.chunk.relationWeight,
          sceneAffinity: item.chunk.sceneAffinity,
        },
        score: item.score,
      }));
  }
}
