import fs from "node:fs/promises";
import path from "node:path";
import type { MemorySourceType } from "../contracts/schemas.js";

export interface MemoryChunk {
  id: string;
  sourceFile: string;
  kind: "user_profile" | "recent_context" | "persona_system";
  sourceType: MemorySourceType;
  displayable: boolean;
  title: string;
  body: string;
  tags: string[];
  date?: string;
  mood?: string;
  importance?: string;
  priority: number;
  recencyScore: number;
  relationWeight: number;
  sceneAffinity: string[];
}

type ParsedFile = {
  mtimeMs: number;
  chunks: MemoryChunk[];
};

function stripMarkdownTitle(content: string): string {
  return content.replace(/^#.+$/m, "").trim();
}

function parseFrontmatter(content: string): {
  metadata: Record<string, string | string[]>;
  body: string;
} {
  const match = content.match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/);
  if (!match) {
    return {
      metadata: {},
      body: content,
    };
  }

  const metadata: Record<string, string | string[]> = {};
  match[1].split(/\r?\n/).forEach((line) => {
    const separatorIndex = line.indexOf(":");
    if (separatorIndex <= 0) {
      return;
    }
    const key = line.slice(0, separatorIndex).trim();
    let value = line.slice(separatorIndex + 1).trim();

    if (value.startsWith("[") && value.endsWith("]")) {
      metadata[key] = value
        .slice(1, -1)
        .split(",")
        .map((item) => item.trim())
        .filter(Boolean);
      return;
    }

    metadata[key] = value;
  });

  return {
    metadata,
    body: match[2],
  };
}

function normalizeText(content: string): string {
  return stripMarkdownTitle(content).replace(/\n{3,}/g, "\n\n").trim();
}

function deriveSceneAffinity(content: string, tags: string[]): string[] {
  const seed = `${content}\n${tags.join(" ")}`.toLowerCase();
  const scenes = new Set<string>();

  if (/焦虑|紧张|失眠|深夜|late-night/.test(seed)) scenes.add("late-night");
  if (/安慰|委屈|难过|comfort/.test(seed)) scenes.add("comfort");
  if (/项目|工作|原型|开发|project/.test(seed)) scenes.add("project");
  if (/冲突|争执|修复|开口|conflict/.test(seed)) scenes.add("conflict");
  if (/建议|怎么办|怎么说|advice/.test(seed)) scenes.add("advice");

  return scenes.size > 0 ? Array.from(scenes) : ["main"];
}

function computeRecencyScore(date?: string): number {
  if (!date) return 0.35;
  const parsed = Date.parse(date);
  if (Number.isNaN(parsed)) return 0.35;
  const diffDays = Math.max(0, (Date.now() - parsed) / 86_400_000);
  if (diffDays <= 3) return 1;
  if (diffDays <= 7) return 0.9;
  if (diffDays <= 30) return 0.7;
  if (diffDays <= 90) return 0.5;
  return 0.3;
}

function makeChunk(input: Omit<MemoryChunk, "sceneAffinity" | "recencyScore">): MemoryChunk {
  return {
    ...input,
    sceneAffinity: deriveSceneAffinity(`${input.title}\n${input.body}`, input.tags),
    recencyScore: computeRecencyScore(input.date),
  };
}

export class MemoryStore {
  private readonly cache = new Map<string, ParsedFile>();

  constructor(private readonly personaDir: string) {}

  async loadAllChunks(): Promise<MemoryChunk[]> {
    const memoryDir = path.join(this.personaDir, "memory");
    const [userProfile, personaSystem, recent] = await Promise.all([
      this.loadUserProfileChunks(),
      this.loadPersonaSystemChunks(),
      this.loadRecentMemoryChunks(memoryDir),
    ]);

    return [...userProfile, ...recent, ...personaSystem].sort((a, b) => b.recencyScore - a.recencyScore);
  }

  private async loadUserProfileChunks(): Promise<MemoryChunk[]> {
    const files: Array<{
      fileName: string;
      title: string;
      relationWeight: number;
      priority: number;
      tags: string[];
    }> = [
      {
        fileName: "USER.md",
        title: "用户画像与偏好",
        relationWeight: 0.72,
        priority: 0.82,
        tags: ["用户画像", "长期偏好"],
      },
      {
        fileName: "MEMORY.md",
        title: "长期关系判断",
        relationWeight: 0.78,
        priority: 0.88,
        tags: ["长期记忆", "关系判断"],
      },
    ];

    const groups = await Promise.all(
      files.map((file) =>
        this.loadSingleDocument({
          filePath: path.join(this.personaDir, file.fileName),
          sourceFile: file.fileName,
          chunkId: `profile-${file.fileName.replace(/\.md$/, "").toLowerCase()}`,
          title: file.title,
          kind: "user_profile",
          sourceType: "user_profile",
          displayable: false,
          relationWeight: file.relationWeight,
          priority: file.priority,
          tags: file.tags,
        }),
      ),
    );

    return groups.flat();
  }

  private async loadPersonaSystemChunks(): Promise<MemoryChunk[]> {
    const files: Array<{
      fileName: string;
      title: string;
      tags: string[];
    }> = [
      { fileName: "SOUL.md", title: "角色底层身份", tags: ["身份", "长期目标"] },
      { fileName: "VOICE.md", title: "表达风格", tags: ["语气", "风格"] },
      { fileName: "SCENES.md", title: "场景策略", tags: ["场景", "策略"] },
      { fileName: "BOUNDARIES.md", title: "边界规则", tags: ["边界", "安全"] },
      { fileName: "INVISIBLE_RUNTIME.md", title: "反穿帮规则", tags: ["反穿帮", "隐形运行时"] },
    ];

    const groups = await Promise.all(
      files.map((file) =>
        this.loadSingleDocument({
          filePath: path.join(this.personaDir, file.fileName),
          sourceFile: file.fileName,
          chunkId: `system-${file.fileName.replace(/\.md$/, "").toLowerCase()}`,
          title: file.title,
          kind: "persona_system",
          sourceType: "persona_system",
          displayable: false,
          relationWeight: 0.25,
          priority: 0.4,
          tags: file.tags,
        }),
      ),
    );

    return groups.flat();
  }

  private async loadSingleDocument(input: {
    filePath: string;
    sourceFile: string;
    chunkId: string;
    title: string;
    kind: MemoryChunk["kind"];
    sourceType: MemorySourceType;
    displayable: boolean;
    relationWeight: number;
    priority: number;
    tags: string[];
  }): Promise<MemoryChunk[]> {
    try {
      const stat = await fs.stat(input.filePath);
      const cached = this.cache.get(input.filePath);
      if (cached && cached.mtimeMs === stat.mtimeMs) {
        return cached.chunks;
      }

      const content = await fs.readFile(input.filePath, "utf8");
      const chunk = makeChunk({
        id: input.chunkId,
        sourceFile: input.sourceFile,
        kind: input.kind,
        sourceType: input.sourceType,
        displayable: input.displayable,
        title: input.title,
        body: normalizeText(content),
        tags: input.tags,
        priority: input.priority,
        relationWeight: input.relationWeight,
      });

      this.cache.set(input.filePath, {
        mtimeMs: stat.mtimeMs,
        chunks: [chunk],
      });
      return [chunk];
    } catch {
      return [];
    }
  }

  private async loadRecentMemoryChunks(memoryDir: string): Promise<MemoryChunk[]> {
    try {
      const files = (await fs.readdir(memoryDir))
        .filter((file) => file.endsWith(".md"))
        .sort()
        .reverse();
      const chunkGroups = await Promise.all(files.map(async (file) => this.loadDailyMemory(path.join(memoryDir, file), file)));
      return chunkGroups.flat();
    } catch {
      return [];
    }
  }

  private async loadDailyMemory(filePath: string, fileName: string): Promise<MemoryChunk[]> {
    try {
      const stat = await fs.stat(filePath);
      const cached = this.cache.get(filePath);
      if (cached && cached.mtimeMs === stat.mtimeMs) {
        return cached.chunks;
      }

      const raw = await fs.readFile(filePath, "utf8");
      const { metadata, body } = parseFrontmatter(raw);
      const sections = body.split(/^##\s+/m).filter(Boolean);
      const tags = Array.isArray(metadata.tags) ? metadata.tags : typeof metadata.tags === "string" ? [metadata.tags] : [];
      const date = typeof metadata.date === "string" ? metadata.date : fileName.replace(/\.md$/, "");
      const chunks = sections.map((section, index) => {
        const [rawTitle, ...rest] = section.split(/\r?\n/);
        const title = rawTitle.trim();
        return makeChunk({
          id: `${fileName}-${index}`,
          sourceFile: path.join("memory", fileName),
          kind: "recent_context",
          sourceType: "recent_context",
          displayable: false,
          title,
          body: rest.join("\n").trim(),
          tags,
          date,
          mood: typeof metadata.mood === "string" ? metadata.mood : undefined,
          importance: typeof metadata.importance === "string" ? metadata.importance : undefined,
          priority: 0.72,
          relationWeight: 0.55,
        });
      });

      this.cache.set(filePath, {
        mtimeMs: stat.mtimeMs,
        chunks,
      });

      return chunks;
    } catch {
      return [];
    }
  }
}
