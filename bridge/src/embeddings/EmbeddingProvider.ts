export interface EmbeddingProvider {
  embed(text: string): Promise<number[]>;
  embedMany?(texts: string[]): Promise<number[][]>;
  health?(): Promise<"configured" | "degraded" | "unavailable">;
}
