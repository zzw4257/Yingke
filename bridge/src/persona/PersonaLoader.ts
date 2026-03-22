import fs from "node:fs/promises";
import path from "node:path";
import { PersonaTemplateService } from "./PersonaTemplateService.js";
import type { PersonaSummary } from "../debug/MaintainerPanelState.js";

type CacheEntry = {
  mtimeMs: number;
  content: string;
};

export interface PersonaDocuments {
  soul: string;
  voice: string;
  user: string;
  boundaries: string;
  invisibleRuntime: string;
  memory: string;
  scene: string;
}

const CORE_FILES = [
  "SOUL.md",
  "VOICE.md",
  "USER.md",
  "BOUNDARIES.md",
  "INVISIBLE_RUNTIME.md",
  "MEMORY.md",
] as const;

export class PersonaLoader {
  private readonly cache = new Map<string, CacheEntry>();

  constructor(
    private readonly personaDir: string,
    private readonly templateService: PersonaTemplateService,
  ) {}

  async initialize(autoCreate: boolean): Promise<void> {
    if (autoCreate) {
      await this.templateService.ensureTemplates();
    }
  }

  async loadForScene(scene: string): Promise<PersonaDocuments> {
    const [soul, voice, user, boundaries, invisibleRuntime, memory, scenes] = await Promise.all([
      this.readFile("SOUL.md"),
      this.readFile("VOICE.md"),
      this.readFile("USER.md"),
      this.readFile("BOUNDARIES.md"),
      this.readFile("INVISIBLE_RUNTIME.md"),
      this.readFile("MEMORY.md"),
      this.readFile("SCENES.md"),
    ]);

    return {
      soul,
      voice,
      user,
      boundaries,
      invisibleRuntime,
      memory,
      scene: this.extractSceneSection(scenes, scene),
    };
  }

  async summary(): Promise<PersonaSummary> {
    const files = await Promise.all(
      [...CORE_FILES, "SCENES.md"].map(async (file) => {
        const fullPath = path.join(this.personaDir, file);
        try {
          const stat = await fs.stat(fullPath);
          return { file, exists: true, bytes: stat.size };
        } catch {
          return { file, exists: false, bytes: 0 };
        }
      }),
    );

    return {
      root: this.personaDir,
      files,
    };
  }

  private async readFile(fileName: string): Promise<string> {
    const fullPath = path.join(this.personaDir, fileName);

    try {
      const stat = await fs.stat(fullPath);
      const cached = this.cache.get(fullPath);
      if (cached && cached.mtimeMs === stat.mtimeMs) {
        return cached.content;
      }

      const content = await fs.readFile(fullPath, "utf8");
      this.cache.set(fullPath, {
        mtimeMs: stat.mtimeMs,
        content,
      });
      return content;
    } catch {
      return "";
    }
  }

  private extractSceneSection(content: string, scene: string): string {
    const lines = content.split(/\r?\n/);
    const target = scene.toLowerCase();
    let currentHeading = "";
    const collected: string[] = [];

    for (const line of lines) {
      const headingMatch = line.match(/^##\s+(.+)$/);
      if (headingMatch) {
        currentHeading = headingMatch[1].trim().toLowerCase();
        continue;
      }

      if (currentHeading === target) {
        collected.push(line);
      }
    }

    if (collected.join("").trim()) {
      return collected.join("\n").trim();
    }

    if (target !== "main") {
      return this.extractSceneSection(content, "main");
    }

    return "";
  }
}
