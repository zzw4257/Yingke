import type { MemoryCapsuleDto, MemoryProjectionInput } from "../contracts/schemas.js";
import type { MemoryProjection } from "../memory/MemoryRetriever.js";
import type { MemoryChunk } from "../memory/MemoryStore.js";

export class MessageMapper {
  toMemoryCapsuleFromProjection(memory: MemoryProjection | MemoryProjectionInput): MemoryCapsuleDto {
    return {
      id: memory.memoryId,
      title: memory.title,
      dateLabel: memory.occurredAt,
      summary: memory.summary,
      quote: memory.quote,
      emotionTags: memory.tags,
      location: "共同记忆",
      recallCue: memory.recallCue,
      mediaLabel: "文字记忆",
    };
  }

  toMemoryCapsuleFromChunk(chunk: MemoryChunk): MemoryCapsuleDto {
    return {
      id: chunk.id,
      title: chunk.title,
      dateLabel: chunk.date ?? "未标注日期",
      summary: chunk.body.slice(0, 120),
      quote: chunk.body.split(/\r?\n/)[0] ?? "",
      emotionTags: chunk.tags,
      location: "本地记忆",
      recallCue: chunk.tags.join("、") || "近期上下文",
      mediaLabel: chunk.kind === "recent_context" ? "日记片段" : "长期记忆",
    };
  }
}
