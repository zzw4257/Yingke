export interface EmbeddingProvider {
  embed(text: string): Promise<number[]>;
}

export class MockEmbeddingProvider implements EmbeddingProvider {
  async embed(text: string): Promise<number[]> {
    const size = 16;
    const values = Array.from({ length: size }, () => 0);
    Array.from(text).forEach((char, index) => {
      values[index % size] += char.codePointAt(0) ?? 0;
    });

    const norm = Math.sqrt(values.reduce((sum, value) => sum + value * value, 0)) || 1;
    return values.map((value) => value / norm);
  }
}
