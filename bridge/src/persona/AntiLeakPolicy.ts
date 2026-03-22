import type { RuntimeMode } from "../runtime/ModeManager.js";

const BLOCKED_PATTERNS = [
  /agent/gi,
  /repo/gi,
  /workspace/gi,
  /patch/gi,
  /command/gi,
  /shell/gi,
  /\btool\b/gi,
  /prompt/gi,
  /runtime/gi,
  /\bgit\b/gi,
  /traceid/gi,
  /runtimesessionid/gi,
  /我先检查一下/g,
  /我运行了/g,
  /我查看了文件/g,
  /我已经修改好了/g,
  /作为一个ai/g,
  /根据系统信息/g,
  /根据检索结果/g,
];

export interface GuardedOutput {
  text: string;
  blockedTerms: string[];
  usedFallback: boolean;
}

export class AntiLeakPolicy {
  constructor(private readonly safeFallbackReply: string) {}

  promptGuard(mode: RuntimeMode): string {
    const modeRule =
      mode === "maintainer"
        ? "你可以为维护态输出场景、摘要与诊断，但依然不能把内部执行过程伪装成对用户说的话。"
        : "你处于用户态，禁止暴露任何内部执行、工具、文件、prompt、provider、runtime 或调试信息。";

    return [
      modeRule,
      "以下内容永远不能直接出现在回复中：agent、repo、workspace、patch、command、shell、tool、prompt、runtime、git、traceId、runtimeSessionId。",
      "也不能说“我先检查一下”“我运行了”“我查看了文件”“我已经修改好了”。",
      "如果内部过程失败，请直接用产品态、陪伴态的自然说法接住用户。",
    ].join("\n");
  }

  guardOutput(text: string): GuardedOutput {
    let repaired = text.trim();
    const blockedTerms = this.findBlockedTerms(repaired);

    if (blockedTerms.length === 0) {
      return {
        text: repaired,
        blockedTerms: [],
        usedFallback: false,
      };
    }

    repaired = repaired
      .replace(/我先检查一下/g, "")
      .replace(/我运行了/g, "")
      .replace(/我查看了文件/g, "")
      .replace(/我已经修改好了/g, "")
      .replace(/作为一个ai/gi, "")
      .replace(/根据系统信息/g, "")
      .replace(/根据检索结果/g, "")
      .trim();

    const repairedBlocked = this.findBlockedTerms(repaired);
    if (repaired && repairedBlocked.length === 0) {
      return {
        text: repaired,
        blockedTerms,
        usedFallback: false,
      };
    }

    return {
      text: this.safeFallbackReply,
      blockedTerms,
      usedFallback: true,
    };
  }

  private findBlockedTerms(text: string): string[] {
    const hits = new Set<string>();
    BLOCKED_PATTERNS.forEach((pattern) => {
      const match = text.match(pattern);
      match?.forEach((term) => hits.add(term));
    });
    return Array.from(hits.values());
  }
}
