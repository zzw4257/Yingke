import fs from "node:fs/promises";
import path from "node:path";
import type { EvidenceWorkspace } from "../workspace.js";
import { resolveEvidencePath } from "../workspace.js";
import type {
  EventType,
  ImportPreflightReport,
  MediaType,
  MemoryCandidateType,
  ParserAdapter,
  RawEvidenceAsset,
  RelationTarget,
  SpeakerRole,
  StandardizedEvidenceEvent,
} from "../schemas.js";
import {
  formatCompatibilityReportSchema,
  importPreflightReportSchema,
  standardizedEvidenceEventSchema,
} from "../schemas.js";

export interface NormalizeContext {
  workspace: EvidenceWorkspace;
  relationTarget: RelationTarget;
}

export function readByPath(payload: unknown, pathExpression?: string): unknown {
  if (!pathExpression) return undefined;
  return pathExpression
    .split(".")
    .filter(Boolean)
    .reduce<unknown>((current, key) => {
      if (current && typeof current === "object" && key in (current as Record<string, unknown>)) {
        return (current as Record<string, unknown>)[key];
      }
      return undefined;
    }, payload);
}

export function guessCollection(payload: unknown): unknown[] {
  if (Array.isArray(payload)) {
    return payload;
  }
  if (!payload || typeof payload !== "object") {
    return [];
  }
  const record = payload as Record<string, unknown>;
  const candidates = ["messages", "items", "records", "list", "data"];
  for (const candidate of candidates) {
    if (Array.isArray(record[candidate])) {
      return record[candidate] as unknown[];
    }
  }
  return [];
}

export function toStringValue(value: unknown): string | undefined {
  if (value === undefined || value === null) {
    return undefined;
  }
  if (typeof value === "string") {
    return value.trim();
  }
  if (typeof value === "number" || typeof value === "boolean") {
    return String(value);
  }
  return undefined;
}

export function stripHtml(text: string): string {
  return text.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
}

export function normalizeTimestamp(value: unknown): {
  timestamp: string;
  granularity: StandardizedEvidenceEvent["timestampGranularity"];
  confidence: number;
} {
  if (typeof value === "number") {
    const normalized = value > 9_999_999_999 ? value : value * 1000;
    return {
      timestamp: new Date(normalized).toISOString(),
      granularity: "second",
      confidence: 0.95,
    };
  }

  const text = toStringValue(value);
  if (!text) {
    return {
      timestamp: "",
      granularity: "unknown",
      confidence: 0.2,
    };
  }

  const parsed = Date.parse(text);
  if (!Number.isNaN(parsed)) {
    const granularity =
      /\d{2}:\d{2}:\d{2}/.test(text) ? "second" : /\d{2}:\d{2}/.test(text) ? "minute" : "day";
    return {
      timestamp: new Date(parsed).toISOString(),
      granularity,
      confidence: 0.9,
    };
  }

  return {
    timestamp: text,
    granularity: "unknown",
    confidence: 0.35,
  };
}

export function matchSpeakerRole(
  workspace: EvidenceWorkspace,
  relationTarget: RelationTarget,
  alias?: string,
): { role: SpeakerRole; canonicalId: string } {
  const value = (alias ?? "").trim();
  if (!value || !workspace.identityMap) {
    return { role: "unknown", canonicalId: "" };
  }

  const normalized = value.toLowerCase();
  const meAliases = new Set([
    workspace.identityMap.me.canonicalId,
    workspace.identityMap.me.displayName,
    ...workspace.identityMap.me.aliases,
    ...Object.values(workspace.identityMap.me.platformAliases).flat(),
  ].map((item) => item.toLowerCase()));
  if (meAliases.has(normalized)) {
    return { role: "me", canonicalId: workspace.identityMap.me.canonicalId };
  }

  const target = workspace.identityMap.targets[relationTarget];
  const targetAliases = new Set([
    target.canonicalId,
    target.displayName,
    ...target.aliases,
    ...Object.values(target.platformAliases).flat(),
  ].map((item) => item.toLowerCase()));
  if (targetAliases.has(normalized)) {
    return { role: "ta", canonicalId: target.canonicalId };
  }

  return { role: "third_party", canonicalId: value };
}

export function inferEventType(asset: RawEvidenceAsset, rawType?: string): EventType {
  const normalized = (rawType ?? "").toLowerCase();
  if (asset.eventHint) {
    return asset.eventHint;
  }
  if (asset.sourceType === "social_screenshot") {
    return asset.sourcePlatform === "weibo" || asset.sourcePlatform === "moments"
      ? "social_post"
      : "screenshot_event";
  }
  if (asset.sourceType === "image_file") return "image_message";
  if (asset.sourceType === "sticker_file") return "sticker_message";
  if (asset.sourceType === "manual_note") return "manual_event";
  if (normalized.includes("image")) return "image_message";
  if (normalized.includes("sticker") || normalized.includes("emoji")) return "sticker_message";
  if (normalized.includes("system")) return "system_event";
  return "message";
}

export function inferMediaType(asset: RawEvidenceAsset, eventType: EventType): MediaType {
  if (eventType === "image_message") return "image";
  if (eventType === "sticker_message") return "sticker";
  if (eventType === "screenshot_event") return "screenshot";
  if (asset.sourceType === "social_screenshot") return "screenshot";
  if (asset.sourceType === "text_export" || asset.sourceType === "manual_note" || asset.sourceType === "chat_json") return "none";
  return "document";
}

export function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value));
}

export function makeEventId(asset: RawEvidenceAsset, suffix: string): string {
  return `${asset.evidenceId}::${suffix}`;
}

export function baseConfidence(input: {
  timestampConfidence: number;
  speakerRole: SpeakerRole;
  asset: RawEvidenceAsset;
}): number {
  const speakerScore = input.speakerRole === "unknown" ? 0.3 : input.speakerRole === "third_party" ? 0.55 : 0.9;
  const completenessScore =
    input.asset.completeness === "continuous" ? 0.92 :
      input.asset.completeness === "fragmented" ? 0.7 :
        input.asset.completeness === "excerpted" ? 0.56 : 0.48;
  return clamp01((input.timestampConfidence + speakerScore + completenessScore) / 3);
}

export async function fileExists(filePath: string): Promise<boolean> {
  try {
    await fs.access(filePath);
    return true;
  } catch {
    return false;
  }
}

export async function readJsonFile(workspace: EvidenceWorkspace, asset: RawEvidenceAsset): Promise<unknown> {
  const resolvedPath = resolveEvidencePath(workspace, asset.copiedPath ?? asset.originPath);
  const raw = await fs.readFile(resolvedPath, "utf8");
  return JSON.parse(raw);
}

export async function readTextFile(workspace: EvidenceWorkspace, asset: RawEvidenceAsset): Promise<string> {
  const resolvedPath = resolveEvidencePath(workspace, asset.copiedPath ?? asset.originPath);
  return fs.readFile(resolvedPath, "utf8");
}

export function buildEvent(input: Omit<StandardizedEvidenceEvent, "timestampGranularity" | "timestampConfidence"> & {
  timestampGranularity: StandardizedEvidenceEvent["timestampGranularity"];
  timestampConfidence: number;
}): StandardizedEvidenceEvent {
  return standardizedEvidenceEventSchema.parse(input);
}

export function buildPreflightReport(input: {
  evidenceId: string;
  adapter: ParserAdapter;
  canImport: boolean;
  sourceTool: RawEvidenceAsset["sourceTool"];
  sourceFormat: RawEvidenceAsset["sourceFormat"];
  fileExists: boolean;
  requiredFields?: string[];
  missingFields?: string[];
  warnings?: string[];
}): ImportPreflightReport {
  return importPreflightReportSchema.parse({
    requiredFields: [],
    missingFields: [],
    warnings: [],
    ...input,
  });
}

export function buildFormatCompatibilityReport(input: {
  evidenceId: string;
  sourceTool: RawEvidenceAsset["sourceTool"];
  sourceFormat: RawEvidenceAsset["sourceFormat"];
  adapter: ParserAdapter;
  supported: boolean;
  requiredFields?: string[];
  missingFields?: string[];
  warnings?: string[];
}) {
  return formatCompatibilityReportSchema.parse({
    requiredFields: [],
    missingFields: [],
    warnings: [],
    ...input,
  });
}

export async function normalizeGenericChatJson(
  asset: RawEvidenceAsset,
  context: NormalizeContext,
): Promise<StandardizedEvidenceEvent[]> {
  const payload = await readJsonFile(context.workspace, asset);
  const collection = asset.parser?.collectionPath
    ? (readByPath(payload, asset.parser.collectionPath) as unknown[])
    : guessCollection(payload);

  return collection
    .map((item, index) => {
      const speakerAlias = toStringValue(readByPath(item, asset.parser?.speakerField ?? "speaker"))
        ?? toStringValue((item as Record<string, unknown>).speaker)
        ?? toStringValue((item as Record<string, unknown>).sender)
        ?? toStringValue((item as Record<string, unknown>).from)
        ?? "";
      const role = matchSpeakerRole(context.workspace, context.relationTarget, speakerAlias);
      const timestampInfo = normalizeTimestamp(
        readByPath(item, asset.parser?.timestampField ?? "timestamp")
          ?? (item as Record<string, unknown>).timestamp
          ?? (item as Record<string, unknown>).time
          ?? asset.timestamp,
      );
      const rawContent = toStringValue(readByPath(item, asset.parser?.textField ?? "text"))
        ?? toStringValue((item as Record<string, unknown>).text)
        ?? toStringValue((item as Record<string, unknown>).content)
        ?? toStringValue((item as Record<string, unknown>).message)
        ?? "";
      const rawType = toStringValue(readByPath(item, asset.parser?.typeField ?? "type"))
        ?? toStringValue((item as Record<string, unknown>).type)
        ?? "";
      const eventType = inferEventType(asset, rawType);
      return buildEvent({
        eventId: makeEventId(asset, `${index + 1}`),
        relationTarget: asset.relationTarget,
        sourcePlatform: asset.sourcePlatform,
        sourceTool: asset.sourceTool,
        sourceFormat: asset.sourceFormat,
        eventType,
        speaker: role.role,
        speakerAlias,
        speakerCanonicalId: role.canonicalId,
        timestamp: timestampInfo.timestamp,
        timestampGranularity: timestampInfo.granularity,
        timestampConfidence: timestampInfo.confidence,
        rawContent,
        normalizedText: rawContent,
        mediaType: inferMediaType(asset, eventType),
        mediaPath: toStringValue(readByPath(item, asset.parser?.mediaPathField ?? "mediaPath"))
          ?? toStringValue((item as Record<string, unknown>).mediaPath),
        screenshotPath: toStringValue(readByPath(item, asset.parser?.screenshotPathField ?? "screenshotPath"))
          ?? toStringValue((item as Record<string, unknown>).screenshotPath),
        emojiOrSticker:
          eventType === "sticker_message"
            ? rawContent || asset.title || asset.description || "sticker"
            : undefined,
        replyTo: toStringValue(readByPath(item, asset.parser?.replyToField ?? "replyTo"))
          ?? toStringValue((item as Record<string, unknown>).replyTo),
        threadId:
          toStringValue(readByPath(item, asset.parser?.threadIdField ?? "threadId"))
          ?? toStringValue((item as Record<string, unknown>).threadId)
          ?? asset.threadId
          ?? asset.evidenceId,
        sourceEvidenceIds: [asset.evidenceId],
        confidence: baseConfidence({
          timestampConfidence: timestampInfo.confidence,
          speakerRole: role.role,
          asset,
        }),
        relationRelevance:
          Number(readByPath(item, asset.parser?.relationRelevanceField ?? "")) || asset.relationRelevance,
        memoryCandidateType:
          (toStringValue(readByPath(item, asset.parser?.memoryCandidateTypeField ?? "")) as MemoryCandidateType | undefined)
          ?? asset.memoryCandidateType,
        privacyLevel: asset.privacyLevel,
      });
    })
    .filter((item) => item.rawContent || item.mediaPath || item.emojiOrSticker);
}

export async function normalizeSingleAsset(
  asset: RawEvidenceAsset,
  context: NormalizeContext,
): Promise<StandardizedEvidenceEvent[]> {
  const resolvedPath = resolveEvidencePath(context.workspace, asset.copiedPath ?? asset.originPath);
  const rawText = asset.sourceType === "text_export" || asset.sourceType === "manual_note"
    ? await fs.readFile(resolvedPath, "utf8").catch(() => "")
    : "";
  const role = matchSpeakerRole(context.workspace, context.relationTarget, asset.speakerHints[0]);
  const timestampInfo = normalizeTimestamp(asset.timestamp);
  const eventType = inferEventType(asset);
  const normalizedText = rawText.trim() || asset.description || asset.note || asset.title || path.basename(resolvedPath);

  return [buildEvent({
    eventId: makeEventId(asset, "1"),
    relationTarget: asset.relationTarget,
    sourcePlatform: asset.sourcePlatform,
    sourceTool: asset.sourceTool,
    sourceFormat: asset.sourceFormat,
    eventType,
    speaker: role.role,
    speakerAlias: asset.speakerHints[0] ?? "",
    speakerCanonicalId: role.canonicalId,
    timestamp: timestampInfo.timestamp,
    timestampGranularity: timestampInfo.granularity,
    timestampConfidence: timestampInfo.confidence,
    rawContent: normalizedText,
    normalizedText,
    mediaType: inferMediaType(asset, eventType),
    mediaPath: asset.sourceType === "image_file" || asset.sourceType === "sticker_file" ? resolvedPath : undefined,
    screenshotPath: asset.sourceType === "social_screenshot" ? resolvedPath : undefined,
    emojiOrSticker: asset.sourceType === "sticker_file" ? asset.title ?? path.basename(resolvedPath) : undefined,
    replyTo: undefined,
    threadId: asset.threadId ?? asset.evidenceId,
    sourceEvidenceIds: [asset.evidenceId],
    confidence: baseConfidence({
      timestampConfidence: timestampInfo.confidence,
      speakerRole: role.role,
      asset,
    }),
    relationRelevance: asset.relationRelevance,
    memoryCandidateType: asset.memoryCandidateType,
    privacyLevel: asset.privacyLevel,
  })];
}
