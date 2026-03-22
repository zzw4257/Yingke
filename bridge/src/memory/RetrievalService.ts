import type { MemorySourceType, RetrievalProfile } from "../contracts/schemas.js";
import type { EmbeddingProvider } from "../embeddings/EmbeddingProvider.js";
import type { RetrievalMatch, MemoryIndex } from "./MemoryIndex.js";
import type { MemoryProjection, MemoryRetriever } from "./MemoryRetriever.js";
import type { MemoryChunk, MemoryStore } from "./MemoryStore.js";

export interface RankedRetrievalItem {
  id: string;
  sourceType: MemorySourceType;
  displayable: boolean;
  score: number;
  semanticScore: number;
  priority: number;
  recencyScore: number;
  relationWeight: number;
  sourceFile: string;
  projection?: MemoryProjection;
  chunk?: MemoryChunk;
}

export interface RetrievalResult {
  profile: RetrievalProfile;
  querySummary: string;
  selectedSources: MemorySourceType[];
  displayableMemories: MemoryProjection[];
  hiddenChunks: MemoryChunk[];
  retrievedFiles: string[];
  indexedMemoryIds: string[];
  displayedMemoryIds: string[];
  hiddenContextFiles: string[];
  topMatches: Array<{
    id: string;
    sourceType: MemorySourceType;
    score: number;
    displayable: boolean;
    sourceFile: string;
  }>;
}

function computeRecencyScore(date?: string): number {
  if (!date) return 0.35;
  const parsed = Date.parse(date);
  if (Number.isNaN(parsed)) return 0.35;
  const diffDays = Math.max(0, (Date.now() - parsed) / 86_400_000);
  if (diffDays <= 3) return 1;
  if (diffDays <= 7) return 0.9;
  if (diffDays <= 30) return 0.75;
  if (diffDays <= 90) return 0.55;
  return 0.35;
}

function scoreForProfile(
  profile: RetrievalProfile,
  input: {
    semanticScore: number;
    relationWeight: number;
    recencyScore: number;
    priority: number;
  },
): number {
  if (profile === "simulation") {
    return (
      input.semanticScore * 0.4 +
      input.relationWeight * 0.35 +
      input.priority * 0.2 +
      input.recencyScore * 0.05
    );
  }

  return (
    input.semanticScore * 0.45 +
    input.relationWeight * 0.3 +
    input.recencyScore * 0.15 +
    input.priority * 0.1
  );
}

function autoDisplayLimit(profile: RetrievalProfile): number {
  return profile === "simulation" ? 1 : 1;
}

function autoDisplayFloor(profile: RetrievalProfile): number {
  return profile === "simulation" ? 0.74 : 0.78;
}

export class RetrievalService {
  constructor(
    private readonly memoryStore: MemoryStore,
    private readonly memoryIndex: MemoryIndex,
    private readonly indexedMemoryRetriever: MemoryRetriever,
    private readonly embeddingProvider: EmbeddingProvider,
  ) {}

  async retrieve(input: {
    profile: RetrievalProfile;
    relationshipId: string;
    query: string;
    manualMemoryIds?: string[];
    limit?: number;
  }): Promise<RetrievalResult> {
    const limit = input.limit ?? 6;
    const queryVector = await this.embeddingProvider.embed(input.query);

    const [chunks, indexedMatches, manualMemories] = await Promise.all([
      this.memoryStore.loadAllChunks(),
      this.indexedMemoryRetriever.search({
        relationshipId: input.relationshipId,
        queryVector,
        limit: Math.max(6, limit),
      }),
      this.indexedMemoryRetriever.getByIds(input.manualMemoryIds ?? []),
    ]);

    await this.memoryIndex.ensureIndexed(chunks);
    const chunkMatches = this.memoryIndex.searchByVector(queryVector, Math.max(6, limit));
    const indexedMemories = await this.indexedMemoryRetriever.getByIds(indexedMatches.map((match) => match.memoryId));
    const indexedById = new Map(indexedMemories.map((memory) => [memory.memoryId, memory]));

    const rankedRelationship = indexedMatches
      .map((match) => {
        const projection = indexedById.get(match.memoryId);
        if (!projection) return undefined;
        return {
          id: projection.memoryId,
          sourceType: "relationship_memory" as const,
          displayable: true,
          semanticScore: match.score,
          relationWeight: 1,
          recencyScore: computeRecencyScore(projection.occurredAt),
          priority: 1,
          sourceFile: `indexed:${projection.memoryId}`,
          projection,
        };
      })
      .filter((item): item is NonNullable<typeof item> => Boolean(item))
      .map((item) => ({
        ...item,
        score: scoreForProfile(input.profile, item),
      }));

    const rankedContext = chunkMatches.map((match) => ({
      id: match.chunk.id,
      sourceType: match.chunk.sourceType,
      displayable: match.chunk.displayable,
      score: scoreForProfile(input.profile, {
        semanticScore: match.score,
        relationWeight: match.chunk.relationWeight,
        recencyScore: match.chunk.recencyScore,
        priority: match.chunk.priority,
      }),
      semanticScore: match.score,
      priority: match.chunk.priority,
      recencyScore: match.chunk.recencyScore,
      relationWeight: match.chunk.relationWeight,
      sourceFile: match.chunk.sourceFile,
      chunk: match.chunk,
    }));

    const rankedItems: RankedRetrievalItem[] = [...rankedRelationship, ...rankedContext]
      .sort((a, b) => b.score - a.score)
      .slice(0, Math.max(8, limit));

    const selectedSources = Array.from(
      new Set(rankedItems.map((item) => item.sourceType)),
    );

    const autoDisplayable = rankedItems
      .filter((item) => item.displayable)
      .filter((item): item is RankedRetrievalItem & { projection: MemoryProjection } => Boolean(item.projection))
      .sort((a, b) => b.score - a.score);
    const anchorScore = autoDisplayable[0]?.score ?? 0;
    const displayThreshold = Math.max(autoDisplayFloor(input.profile), anchorScore - 0.02);
    const displayableMemories = manualMemories.length > 0
      ? manualMemories
      : autoDisplayable
        .filter((item) => item.score >= displayThreshold)
        .slice(0, autoDisplayLimit(input.profile))
        .map((item) => item.projection);

    const hiddenChunks = rankedItems
      .filter((item) => !item.displayable)
      .map((item) => item.chunk)
      .filter((item): item is MemoryChunk => Boolean(item))
      .slice(0, 4);

    return {
      profile: input.profile,
      querySummary: input.query.slice(0, 160),
      selectedSources,
      displayableMemories,
      hiddenChunks,
      retrievedFiles: Array.from(new Set(rankedItems.map((item) => item.sourceFile))),
      indexedMemoryIds: indexedMemories.map((memory) => memory.memoryId),
      displayedMemoryIds: displayableMemories.map((memory) => memory.memoryId),
      hiddenContextFiles: Array.from(new Set(hiddenChunks.map((chunk) => chunk.sourceFile))),
      topMatches: rankedItems.slice(0, 5).map((item) => ({
        id: item.id,
        sourceType: item.sourceType,
        score: Number(item.score.toFixed(4)),
        displayable: item.displayable,
        sourceFile: item.sourceFile,
      })),
    };
  }

  summarizeChunks(chunks: MemoryChunk[]): string[] {
    return chunks.map((chunk) => `${chunk.title}: ${chunk.body.slice(0, 120)}`);
  }

  chunks(matches: RetrievalMatch[]): MemoryChunk[] {
    return matches.map((match) => match.chunk);
  }
}
