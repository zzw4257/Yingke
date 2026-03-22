import type { EmbeddingProvider } from "./EmbeddingProvider.js";

export class OllamaEmbeddingProvider implements EmbeddingProvider {
  constructor(
    private readonly baseUrl: string,
    private readonly model: string,
  ) {}

  async embed(text: string): Promise<number[]> {
    const results = await this.embedMany?.([text]);
    const vector = results?.[0];
    if (!vector) {
      throw new Error("Ollama embedding returned an empty vector.");
    }
    return vector;
  }

  async embedMany(texts: string[]): Promise<number[][]> {
    const response = await fetch(`${this.baseUrl}/api/embed`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
      },
      body: JSON.stringify({
        model: this.model,
        input: texts,
      }),
    });

    if (response.status === 404) {
      return Promise.all(texts.map((text) => this.embedLegacy(text)));
    }

    if (!response.ok) {
      throw new Error(`Ollama /api/embed failed with ${response.status}.`);
    }

    const payload = (await response.json()) as {
      embeddings?: number[][];
    };

    if (!Array.isArray(payload.embeddings)) {
      throw new Error("Ollama embedding response is missing embeddings.");
    }

    return payload.embeddings;
  }

  private async embedLegacy(text: string): Promise<number[]> {
    const response = await fetch(`${this.baseUrl}/api/embeddings`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
      },
      body: JSON.stringify({
        model: this.model,
        prompt: text,
      }),
    });

    if (!response.ok) {
      throw new Error(`Ollama legacy /api/embeddings failed with ${response.status}.`);
    }

    const payload = (await response.json()) as {
      embedding?: number[];
    };

    if (!Array.isArray(payload.embedding)) {
      throw new Error("Ollama legacy embeddings response is missing embedding.");
    }

    return payload.embedding;
  }

  async health(): Promise<"configured" | "degraded" | "unavailable"> {
    try {
      const response = await fetch(`${this.baseUrl}/api/tags`);
      if (!response.ok) {
        return "degraded";
      }

      const payload = (await response.json()) as {
        models?: Array<{ name?: string; model?: string }>;
      };
      const hasModel =
        payload.models?.some((model) => {
          const name = model.name ?? model.model ?? "";
          return name === this.model || name.startsWith(`${this.model}:`);
        }) ?? false;

      return hasModel ? "configured" : "degraded";
    } catch {
      return "unavailable";
    }
  }
}
