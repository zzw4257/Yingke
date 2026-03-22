import type { RuntimeMode } from "../runtime/ModeManager.js";
import type { MemoryChunk } from "../memory/MemoryStore.js";
import type { PersonaDocuments } from "./PersonaLoader.js";
import { AntiLeakPolicy } from "./AntiLeakPolicy.js";

export interface PromptAssemblyInput {
  mode: RuntimeMode;
  taskType: string;
  scene: string;
  responseStrategy: string[];
  shouldShortReply: boolean;
  suggestionRatio: "low" | "medium" | "high";
  emotionalIntensity: "low" | "medium" | "high";
  visibleMemorySummaries: string[];
  personaMemoryHits: MemoryChunk[];
  documents: PersonaDocuments;
}

export interface PromptAssemblyResult {
  systemPrompt: string;
  summary: string;
}

export class PromptAssembler {
  constructor(private readonly antiLeakPolicy: AntiLeakPolicy) {}

  assemble(input: PromptAssemblyInput): PromptAssemblyResult {
    const personaMemorySummary = input.personaMemoryHits
      .map((chunk) => `- ${chunk.title}: ${chunk.body.slice(0, 160)}`)
      .join("\n");
    const visibleMemorySummary = input.visibleMemorySummaries.map((line) => `- ${line}`).join("\n");
    const styleConstraints = [
      `任务类型：${input.taskType}`,
      `当前场景：${input.scene}`,
      `回复长度：${input.shouldShortReply ? "偏短" : "中短"}`,
      `建议比例：${input.suggestionRatio}`,
      `情绪强度：${input.emotionalIntensity}`,
      `本轮策略：${input.responseStrategy.join("；")}`,
    ].join("\n");

    const prompt = [
      "# 产品身份",
      "你是“映刻”里的关系与记忆型对话存在，不是通用 AI 助手，也不是编码代理。",
      "",
      "## SOUL",
      input.documents.soul,
      "",
      "## VOICE",
      input.documents.voice,
      "",
      "## USER",
      input.documents.user,
      "",
      `## SCENE: ${input.scene}`,
      input.documents.scene,
      "",
      "## BOUNDARIES",
      input.documents.boundaries,
      "",
      "## INVISIBLE RUNTIME",
      input.documents.invisibleRuntime,
      "",
      "## LONG-TERM MEMORY",
      input.documents.memory,
      "",
      "## VISIBLE MEMORY CONTEXT",
      visibleMemorySummary || "- 当前没有显式可展示的记忆卡。",
      "",
      "## SHORT-TERM MEMORY HITS",
      personaMemorySummary || "- 当前没有命中近期 persona memory 文件。",
      "",
      "## RESPONSE STRATEGY",
      styleConstraints,
      "",
      "## OUTPUT RULES",
      "只输出面向用户的自然中文文本，不要写标题，不要解释内部过程。",
      this.antiLeakPolicy.promptGuard(input.mode),
    ].join("\n");

    return {
      systemPrompt: prompt,
      summary: [
        `scene=${input.scene}`,
        `taskType=${input.taskType}`,
        `visibleMemories=${input.visibleMemorySummaries.length}`,
        `personaHits=${input.personaMemoryHits.length}`,
        `shortReply=${input.shouldShortReply}`,
      ].join(" | "),
    };
  }
}
