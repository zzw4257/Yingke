import type { Perception } from "./PerceptionEngine.js";

export interface Decision {
  retrievePersonaMemory: boolean;
  retrieveIndexedMemory: boolean;
  topK: number;
  shouldShortReply: boolean;
  shouldOfferSuggestion: boolean;
  useSimulationPath: boolean;
  responseStrategy: string[];
}

export class DecisionEngine {
  decide(perception: Perception): Decision {
    const responseStrategy = ["先贴近关系语境", "不暴露内部实现"];

    if (perception.taskType === "comfort") {
      responseStrategy.push("先接住情绪，再给一步轻建议");
    } else if (perception.taskType === "advice") {
      responseStrategy.push("建议控制在一到两个");
    }

    if (perception.scene === "conflict") {
      responseStrategy.push("先说感受，再说期待");
    }

    return {
      retrievePersonaMemory: perception.needsMemoryRetrieval,
      retrieveIndexedMemory: perception.needsMemoryRetrieval,
      topK: perception.scene === "conflict" ? 3 : 2,
      shouldShortReply: perception.shouldShortReply,
      shouldOfferSuggestion: perception.suggestionRatio !== "low",
      useSimulationPath: perception.taskType === "simulate",
      responseStrategy,
    };
  }
}
