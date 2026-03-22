export type SceneName =
  | "main"
  | "late-night"
  | "anxious"
  | "project"
  | "small-talk"
  | "heartbeat"
  | "comfort"
  | "advice"
  | "conflict";

export interface SceneResolution {
  scene: SceneName;
  reasons: string[];
}

const lateNightHours = new Set([23, 0, 1, 2, 3, 4]);

export class SceneResolver {
  resolve(input: {
    text: string;
    goal?: string;
    now?: Date;
  }): SceneResolution {
    const text = `${input.text}\n${input.goal ?? ""}`.toLowerCase();
    const reasons: string[] = [];
    const now = input.now ?? new Date();

    if (lateNightHours.has(now.getHours())) {
      reasons.push("late-night-hour");
    }

    if (/(焦虑|慌|紧张|喘不过气|崩)/.test(text)) {
      return {
        scene: "anxious",
        reasons: [...reasons, "emotion-anxious"],
      };
    }

    if (/(难过|委屈|想哭|失落|安慰)/.test(text)) {
      return {
        scene: "comfort",
        reasons: [...reasons, "emotion-comfort"],
      };
    }

    if (/(项目|论文|开题|答辩|任务|推进|开发|原型)/.test(text)) {
      return {
        scene: "project",
        reasons: [...reasons, "project-keyword"],
      };
    }

    if (/(怎么办|要不要|该不该|怎么说|建议)/.test(text)) {
      return {
        scene: "advice",
        reasons: [...reasons, "advice-keyword"],
      };
    }

    if (/(冲突|吵架|误会|迟到|生气|修复|开口)/.test(text)) {
      return {
        scene: "conflict",
        reasons: [...reasons, "conflict-keyword"],
      };
    }

    if (/(在吗|还在吗|晚安|早安|抱一下|想你)/.test(text)) {
      return {
        scene: lateNightHours.has(now.getHours()) ? "heartbeat" : "small-talk",
        reasons: [...reasons, "heartbeat-or-small-talk"],
      };
    }

    if (lateNightHours.has(now.getHours())) {
      return {
        scene: "late-night",
        reasons,
      };
    }

    return {
      scene: "main",
      reasons: reasons.length > 0 ? reasons : ["default-scene"],
    };
  }
}
