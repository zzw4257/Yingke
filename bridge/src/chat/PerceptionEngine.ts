import type { SceneResolver } from "../persona/SceneResolver.js";

export type TaskType = "chat" | "comfort" | "advice" | "simulate" | "organize";

export interface Perception {
  taskType: TaskType;
  scene: string;
  shouldShortReply: boolean;
  needsMemoryRetrieval: boolean;
  suggestionRatio: "low" | "medium" | "high";
  emotionalIntensity: "low" | "medium" | "high";
  privacyLevel: "low" | "medium" | "high";
}

export class PerceptionEngine {
  constructor(private readonly sceneResolver: SceneResolver) {}

  analyse(input: {
    userText: string;
    goal?: string;
    source?: "chat" | "simulate";
  }): Perception {
    const scene = this.sceneResolver.resolve({
      text: input.userText,
      goal: input.goal,
    }).scene;
    const combined = `${input.userText}\n${input.goal ?? ""}`;
    const isQuestion = /怎么办|怎么说|要不要|该不该|建议/.test(combined);
    const isComfort = /难过|委屈|失落|焦虑|紧张|抱抱/.test(combined);
    const shortReply = combined.length < 18 || scene === "late-night" || scene === "heartbeat" || scene === "small-talk";

    let taskType: TaskType = "chat";
    if (input.source === "simulate") {
      taskType = "simulate";
    } else if (isComfort) {
      taskType = "comfort";
    } else if (isQuestion || scene === "advice" || scene === "project" || scene === "conflict") {
      taskType = "advice";
    }

    return {
      taskType,
      scene,
      shouldShortReply: shortReply,
      needsMemoryRetrieval: combined.length >= 6,
      suggestionRatio:
        taskType === "comfort" ? "low" : taskType === "advice" || taskType === "simulate" ? "high" : "medium",
      emotionalIntensity:
        scene === "anxious" || scene === "comfort" || scene === "conflict" ? "medium" : "low",
      privacyLevel: scene === "late-night" || scene === "comfort" || scene === "conflict" ? "high" : "medium",
    };
  }
}
