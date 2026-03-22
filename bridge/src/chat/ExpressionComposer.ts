import type { Decision } from "./DecisionEngine.js";
import type { Perception } from "./PerceptionEngine.js";

export interface ExpressionPayload {
  userPayload: string;
  styleConstraints: string[];
}

export class ExpressionComposer {
  composeChat(input: {
    userText: string;
    perception: Perception;
    decision: Decision;
    visibleMemorySummaries: string[];
  }): ExpressionPayload {
    return {
      userPayload: [
        "请基于以下信息直接回复用户，不要解释内部过程。",
        `场景：${input.perception.scene}`,
        `任务：${input.perception.taskType}`,
        `用户原话：${input.userText}`,
        input.visibleMemorySummaries.length > 0
          ? `可见共同记忆：\n${input.visibleMemorySummaries.map((item) => `- ${item}`).join("\n")}`
          : "可见共同记忆：暂无显式记忆卡。",
      ].join("\n"),
      styleConstraints: input.decision.responseStrategy,
    };
  }

  composeSimulation(input: {
    scenario: string;
    goal: string;
    userDraft: string;
    visibleMemorySummaries: string[];
  }): ExpressionPayload {
    return {
      userPayload: [
        "请输出严格 JSON，不要使用 Markdown 代码块。",
        `scenario=${input.scenario}`,
        `goal=${input.goal}`,
        `userDraft=${input.userDraft}`,
        input.visibleMemorySummaries.length > 0
          ? `visibleMemories=${input.visibleMemorySummaries.join(" | ")}`
          : "visibleMemories=none",
        'JSON schema={"sceneLabel":"string","suggestedExpression":"string","possibleResponse":"string","adjustmentDirections":["string"],"cautions":["string"]}',
      ].join("\n"),
      styleConstraints: ["结构化输出", "不解释内部过程"],
    };
  }
}
