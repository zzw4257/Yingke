import fs from "node:fs/promises";
import path from "node:path";

const TEMPLATE_FILES: Record<string, string> = {
  "SOUL.md": "# SOUL\n\n请在这里定义角色底层身份、长期目标与价值排序。\n",
  "VOICE.md": "# VOICE\n\n请在这里定义语气、句长、主动性与禁用表达。\n",
  "USER.md": "# USER\n\n请在这里定义用户画像、偏好与雷区。\n",
  "SCENES.md": "# SCENES\n\n## main\n\n- 触发条件：默认。\n- 回复目标：稳定、自然、关系优先。\n",
  "BOUNDARIES.md": "# BOUNDARIES\n\n- 不可替用户做决定。\n- 不可假装知道不存在的事实。\n",
  "INVISIBLE_RUNTIME.md": "# INVISIBLE RUNTIME\n\n- 永不提内部工具、命令、文件与工程细节。\n",
  "MEMORY.md": "# MEMORY\n\n请在这里放长期稳定记忆。\n",
};

const DAILY_TEMPLATE = `---
date: 2026-03-21
tags: [默认]
mood: 平稳
importance: low
---

## 今日事件

-

## 临时状态

-

## 短期情绪

-

## 近期项目

-

## 近期计划

-
`;

export class PersonaTemplateService {
  constructor(private readonly personaDir: string) {}

  async ensureTemplates(): Promise<void> {
    await fs.mkdir(path.join(this.personaDir, "memory"), { recursive: true });

    await Promise.all(
      Object.entries(TEMPLATE_FILES).map(async ([fileName, content]) => {
        const fullPath = path.join(this.personaDir, fileName);
        try {
          await fs.access(fullPath);
        } catch {
          await fs.writeFile(fullPath, content, "utf8");
        }
      }),
    );

    const dailyPath = path.join(this.personaDir, "memory", "2026-03-21.md");
    try {
      await fs.access(dailyPath);
    } catch {
      await fs.writeFile(dailyPath, DAILY_TEMPLATE, "utf8");
    }
  }
}
