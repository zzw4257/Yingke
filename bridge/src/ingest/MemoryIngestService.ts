import { randomUUID } from "node:crypto";
import path from "node:path";
import OpenAI from "openai";
import { PDFParse } from "pdf-parse";
import type {
  MemoryIngestResponse,
  MemoryIngestTextRequest,
  MemoryProjectionInput,
} from "../contracts/schemas.js";
import type { EmbeddingProvider } from "../embeddings/EmbeddingProvider.js";
import type { MessageMapper } from "../chat/MessageMapper.js";
import type { MemoryProjection, MemoryRetriever } from "../memory/MemoryRetriever.js";

interface ImageIngestInput {
  relationshipId: string;
  fileName: string;
  mimeType: string;
  bytes: Buffer;
  occurredAt?: string;
  tags?: string[];
  note?: string;
}

interface DocumentIngestInput {
  relationshipId: string;
  fileName: string;
  mimeType: string;
  bytes: Buffer;
  occurredAt?: string;
  tags?: string[];
  note?: string;
}

interface StructuredMemoryDraft {
  title: string;
  summary: string;
  quote: string;
  recallCue: string;
  tags: string[];
}

function cleanJsonPayload(text: string): string {
  return text
    .trim()
    .replace(/^```json/, "")
    .replace(/^```/, "")
    .replace(/```$/, "")
    .trim();
}

function stripExtension(fileName: string): string {
  return fileName.replace(/\.[^.]+$/, "");
}

function truncate(text: string, limit: number): string {
  if (text.length <= limit) {
    return text;
  }
  return `${text.slice(0, Math.max(0, limit - 1)).trim()}…`;
}

export class MemoryIngestService {
  private readonly openai?: OpenAI;

  constructor(
    private readonly embeddingProvider: EmbeddingProvider,
    private readonly indexedMemoryRetriever: MemoryRetriever,
    private readonly messageMapper: MessageMapper,
    private readonly modelId: string,
    openAiApiKey?: string,
    openAiBaseUrl?: string,
  ) {
    if (openAiApiKey) {
      this.openai = new OpenAI({
        apiKey: openAiApiKey,
        baseURL: openAiBaseUrl,
      });
    }
  }

  async ingestText(input: MemoryIngestTextRequest): Promise<MemoryIngestResponse> {
    const projection: MemoryProjectionInput = {
      memoryId: this.generateMemoryId(),
      relationshipId: input.relationshipId,
      title: input.title.trim(),
      summary: input.summary.trim(),
      quote: input.quote.trim(),
      recallCue: input.recallCue.trim(),
      tags: this.normalizeTags(input.tags),
      occurredAt: input.occurredAt,
    };

    return this.indexProjection(projection, "text");
  }

  async ingestImage(input: ImageIngestInput): Promise<MemoryIngestResponse> {
    const structured = await this.describeImage(input);
    const projection: MemoryProjectionInput = {
      memoryId: this.generateMemoryId(),
      relationshipId: input.relationshipId,
      title: structured.title,
      summary: structured.summary,
      quote: structured.quote,
      recallCue: structured.recallCue,
      tags: this.normalizeTags([...(input.tags ?? []), ...structured.tags]),
      occurredAt: input.occurredAt ?? this.todayLabel(),
    };

    return this.indexProjection(projection, "image");
  }

  async ingestDocument(input: DocumentIngestInput): Promise<MemoryIngestResponse> {
    const extractedText = await this.extractDocumentText(input.fileName, input.mimeType, input.bytes);
    const structured = await this.describeDocument({
      fileName: input.fileName,
      extractedText,
      note: input.note,
      tags: input.tags ?? [],
    });
    const projection: MemoryProjectionInput = {
      memoryId: this.generateMemoryId(),
      relationshipId: input.relationshipId,
      title: structured.title,
      summary: structured.summary,
      quote: structured.quote,
      recallCue: structured.recallCue,
      tags: this.normalizeTags([...(input.tags ?? []), ...structured.tags]),
      occurredAt: input.occurredAt ?? this.todayLabel(),
    };

    return this.indexProjection(projection, "document");
  }

  private async indexProjection(
    projection: MemoryProjectionInput,
    sourceKind: "text" | "image" | "document",
  ): Promise<MemoryIngestResponse> {
    const embeddingVector = await this.embeddingProvider.embed(
      [projection.title, projection.summary, projection.quote, projection.recallCue, projection.tags.join(" ")]
        .filter(Boolean)
        .join("\n"),
    );

    const storedProjection: MemoryProjection = {
      ...projection,
      embeddingVector,
    };
    await this.indexedMemoryRetriever.upsert([storedProjection]);

    return {
      memoryId: projection.memoryId,
      indexed: true,
      preview: {
        title: projection.title,
        summary: projection.summary,
        recallCue: projection.recallCue,
        sourceKind,
      },
      projection: this.messageMapper.toMemoryCapsuleFromProjection(projection),
    };
  }

  private async describeImage(input: ImageIngestInput): Promise<StructuredMemoryDraft> {
    const fallback = this.fallbackFromBinary({
      fileName: input.fileName,
      note: input.note,
      tags: input.tags ?? [],
      sourceKind: "image",
    });

    if (!this.openai) {
      return fallback;
    }

    try {
      const response = await this.openai.responses.create({
        model: this.modelId,
        input: [
          {
            role: "user",
            content: [
              {
                type: "input_text",
                text: [
                  "请把这张图片整理成适合“共同记忆”入库的 JSON。",
                  "只输出 JSON，不要 Markdown。",
                  'schema={"title":"string","summary":"string","quote":"string","recallCue":"string","tags":["string"]}',
                  "summary 要聚焦人与关系线索，避免描述技术信息。",
                  input.note ? `补充说明：${input.note}` : "",
                ]
                  .filter(Boolean)
                  .join("\n"),
              },
              {
                type: "input_image",
                image_url: `data:${input.mimeType};base64,${input.bytes.toString("base64")}`,
                detail: "auto",
              },
            ],
          },
        ],
      });

      return this.parseStructuredDraft(response.output_text ?? "", fallback);
    } catch {
      return fallback;
    }
  }

  private async describeDocument(input: {
    fileName: string;
    extractedText: string;
    note?: string;
    tags: string[];
  }): Promise<StructuredMemoryDraft> {
    const fallback = this.fallbackFromDocument(input);
    if (!input.extractedText.trim()) {
      return fallback;
    }

    if (!this.openai && input.extractedText.length <= 2000) {
      return fallback;
    }

    if (!this.openai) {
      return fallback;
    }

    try {
      const response = await this.openai.responses.create({
        model: this.modelId,
        input: [
          {
            role: "user",
            content: [
              {
                type: "input_text",
                text: [
                  "请把下面的文档内容整理成适合“共同记忆/关系线索”入库的 JSON。",
                  "只输出 JSON，不要 Markdown。",
                  'schema={"title":"string","summary":"string","quote":"string","recallCue":"string","tags":["string"]}',
                  "summary 要保留人与关系上下文，不要写成抽象报告。",
                  input.note ? `补充说明：${input.note}` : "",
                  `文件名：${input.fileName}`,
                  `文档内容：\n${truncate(input.extractedText, 12000)}`,
                ]
                  .filter(Boolean)
                  .join("\n\n"),
              },
            ],
          },
        ],
      });

      return this.parseStructuredDraft(response.output_text ?? "", fallback);
    } catch {
      return fallback;
    }
  }

  private fallbackFromBinary(input: {
    fileName: string;
    note?: string;
    tags: string[];
    sourceKind: "image" | "document";
  }): StructuredMemoryDraft {
    const title = stripExtension(input.fileName) || (input.sourceKind === "image" ? "新导入的图片记忆" : "新导入的文档记忆");
    const summary =
      input.note?.trim() ||
      (input.sourceKind === "image"
        ? "这张图片记录了一段值得留下的共同片段。"
        : "这份文档里有一段值得整理进关系脉络的内容。");
    return {
      title,
      summary,
      quote: "",
      recallCue: truncate(summary, 28),
      tags: this.normalizeTags(input.tags),
    };
  }

  private fallbackFromDocument(input: {
    fileName: string;
    extractedText: string;
    note?: string;
    tags: string[];
  }): StructuredMemoryDraft {
    const title = stripExtension(input.fileName) || "新导入的文档记忆";
    const body = input.extractedText.trim();
    const summary = input.note?.trim() || truncate(body.replace(/\s+/g, " "), 180) || "这份文档里有一段值得整理的关系内容。";
    return {
      title,
      summary,
      quote: body.split(/\r?\n/).find((line) => line.trim().length > 0)?.trim() ?? "",
      recallCue: truncate(summary, 28),
      tags: this.normalizeTags(input.tags),
    };
  }

  private parseStructuredDraft(rawText: string, fallback: StructuredMemoryDraft): StructuredMemoryDraft {
    try {
      const parsed = JSON.parse(cleanJsonPayload(rawText)) as Partial<StructuredMemoryDraft>;
      return {
        title: parsed.title?.trim() || fallback.title,
        summary: parsed.summary?.trim() || fallback.summary,
        quote: parsed.quote?.trim() || fallback.quote,
        recallCue: parsed.recallCue?.trim() || fallback.recallCue,
        tags: this.normalizeTags(parsed.tags ?? fallback.tags),
      };
    } catch {
      return fallback;
    }
  }

  private async extractDocumentText(
    fileName: string,
    mimeType: string,
    bytes: Buffer,
  ): Promise<string> {
    const lowerFileName = fileName.toLowerCase();
    if (mimeType.includes("pdf") || lowerFileName.endsWith(".pdf")) {
      const parser = new PDFParse({ data: new Uint8Array(bytes) });
      try {
        const result = await parser.getText();
        return result.text?.trim() ?? "";
      } finally {
        await parser.destroy();
      }
    }

    if (
      mimeType.startsWith("text/") ||
      lowerFileName.endsWith(".md") ||
      lowerFileName.endsWith(".txt") ||
      lowerFileName.endsWith(".json") ||
      lowerFileName.endsWith(".csv")
    ) {
      return bytes.toString("utf8").trim();
    }

    throw new Error(`Unsupported document type: ${mimeType || path.extname(fileName)}`);
  }

  private normalizeTags(tags: string[]): string[] {
    return Array.from(
      new Set(
        tags
          .map((tag) => tag.trim())
          .filter(Boolean),
      ),
    ).slice(0, 8);
  }

  private generateMemoryId(): string {
    return `memory-${randomUUID().slice(0, 8)}`;
  }

  private todayLabel(): string {
    return new Date().toISOString().slice(0, 10);
  }
}
