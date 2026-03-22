import type { EvidenceImporter } from "./types.js";
import type { EvidenceWorkspace } from "../workspace.js";
import type {
  ImportPreflightReport,
  RawEvidenceAsset,
  StandardizedEvidenceEvent,
} from "../schemas.js";
import {
  buildEvent,
  buildFormatCompatibilityReport,
  buildPreflightReport,
  makeEventId,
  matchSpeakerRole,
  normalizeTimestamp,
  readTextFile,
  toStringValue,
} from "./helpers.js";

interface ChatLabMember {
  id?: string;
  platformId?: string;
  name?: string;
  nickname?: string;
  accountName?: string;
}

interface ChatLabMessage {
  id?: string;
  sender?: string;
  senderId?: string;
  memberId?: string;
  accountName?: string;
  groupNickname?: string;
  timestamp?: string | number;
  time?: string | number;
  type?: number | string;
  messageType?: number | string;
  content?: string;
  text?: string;
  filePath?: string;
  mediaPath?: string;
  replyTo?: string;
}

function parseJsonl(content: string): {
  meta: Record<string, unknown>;
  members: ChatLabMember[];
  messages: ChatLabMessage[];
} {
  const meta: Record<string, unknown> = {};
  const members: ChatLabMember[] = [];
  const messages: ChatLabMessage[] = [];

  content
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .forEach((line) => {
      const item = JSON.parse(line) as Record<string, unknown>;
      const kind = toStringValue(item.kind) ?? toStringValue(item.type) ?? "";
      if (kind === "meta" || kind === "header") {
        Object.assign(meta, item.payload ?? item.meta ?? item);
      } else if (kind === "member") {
        members.push((item.payload ?? item.member ?? item) as ChatLabMember);
      } else if (kind === "message") {
        messages.push((item.payload ?? item.message ?? item) as ChatLabMessage);
      }
    });

  return { meta, members, messages };
}

function parseChatLabPayload(content: string, format: RawEvidenceAsset["sourceFormat"]) {
  if (format === "weflow_chatlab_jsonl" || format === "chatlab_jsonl") {
    return parseJsonl(content);
  }

  const payload = JSON.parse(content) as Record<string, unknown>;
  return {
    meta: (payload.meta ?? payload.session ?? payload.chat ?? {}) as Record<string, unknown>,
    members: ((payload.members ?? payload.participants ?? []) as ChatLabMember[]),
    messages: ((payload.messages ?? payload.items ?? []) as ChatLabMessage[]),
  };
}

function mapChatLabType(rawType: unknown): StandardizedEvidenceEvent["eventType"] {
  const numeric = typeof rawType === "number" ? rawType : Number(rawType);
  if (numeric === 1 || numeric === 2) return "image_message";
  if (numeric === 5 || numeric === 6) return "sticker_message";
  if (numeric === 80 || numeric === 81 || numeric === 99) return "system_event";
  return "message";
}

function mapChatLabMediaType(eventType: StandardizedEvidenceEvent["eventType"]): StandardizedEvidenceEvent["mediaType"] {
  if (eventType === "image_message") return "image";
  if (eventType === "sticker_message") return "sticker";
  return "none";
}

export class ChatLabImportAdapter implements EvidenceImporter {
  readonly name = "chatlab_importer" as const;

  canHandle(
    sourceTool: RawEvidenceAsset["sourceTool"],
    sourceFormat: RawEvidenceAsset["sourceFormat"],
  ): boolean {
    return (
      sourceFormat === "weflow_chatlab_json" ||
      sourceFormat === "weflow_chatlab_jsonl" ||
      sourceFormat === "chatlab_json" ||
      sourceFormat === "chatlab_jsonl" ||
      sourceTool === "chatlab"
    );
  }

  async preflight(workspace: EvidenceWorkspace, asset: RawEvidenceAsset): Promise<ImportPreflightReport> {
    const warnings: string[] = [];
    const missingFields: string[] = [];
    let fileExists = false;

    try {
      const content = await readTextFile(workspace, asset);
      fileExists = true;
      const parsed = parseChatLabPayload(content, asset.sourceFormat);
      if (parsed.members.length === 0) missingFields.push("members");
      if (parsed.messages.length === 0) missingFields.push("messages");
      if (!toStringValue(parsed.meta.platform)) {
        warnings.push("未发现 ChatLab meta.platform，后续将回退到 asset.sourcePlatform");
      }
    } catch (error) {
      missingFields.push("readable_payload");
      warnings.push(error instanceof Error ? error.message : String(error));
    }

    return buildPreflightReport({
      evidenceId: asset.evidenceId,
      adapter: this.name,
      canImport: fileExists && missingFields.length === 0,
      sourceTool: asset.sourceTool,
      sourceFormat: asset.sourceFormat,
      fileExists,
      requiredFields: ["members", "messages"],
      missingFields,
      warnings,
    });
  }

  async normalize(workspace: EvidenceWorkspace, asset: RawEvidenceAsset): Promise<StandardizedEvidenceEvent[]> {
    const content = await readTextFile(workspace, asset);
    const parsed = parseChatLabPayload(content, asset.sourceFormat);
    const memberById = new Map(
      parsed.members.map((member, index) => [
        member.id ?? member.platformId ?? `${index}`,
        member,
      ]),
    );
    const threadId =
      toStringValue(parsed.meta.groupId) ??
      toStringValue(parsed.meta.chatId) ??
      toStringValue(parsed.meta.conversationId) ??
      asset.threadId ??
      asset.evidenceId;

    return parsed.messages.map((message, index) => {
      const member = memberById.get(
        message.senderId ?? message.memberId ?? message.sender ?? "",
      );
      const speakerAlias =
        message.accountName ??
        message.groupNickname ??
        member?.accountName ??
        member?.nickname ??
        member?.name ??
        member?.platformId ??
        message.sender ??
        "";
      const speaker = matchSpeakerRole(workspace, asset.relationTarget, speakerAlias);
      const timestampInfo = normalizeTimestamp(message.timestamp ?? message.time ?? asset.timestamp);
      const eventType = mapChatLabType(message.type ?? message.messageType);
      const rawContent = message.content ?? message.text ?? "";

      return buildEvent({
        eventId: makeEventId(asset, `${message.id ?? index + 1}`),
        relationTarget: asset.relationTarget,
        sourcePlatform: asset.sourcePlatform,
        sourceTool: asset.sourceTool,
        sourceFormat: asset.sourceFormat,
        eventType,
        speaker: speaker.role,
        speakerAlias,
        speakerCanonicalId: speaker.canonicalId,
        timestamp: timestampInfo.timestamp,
        timestampGranularity: timestampInfo.granularity,
        timestampConfidence: timestampInfo.confidence,
        rawContent,
        normalizedText: rawContent,
        mediaType: mapChatLabMediaType(eventType),
        mediaPath: message.filePath ?? message.mediaPath,
        screenshotPath: undefined,
        emojiOrSticker: eventType === "sticker_message" ? rawContent || speakerAlias : undefined,
        replyTo: message.replyTo,
        threadId,
        sourceEvidenceIds: [asset.evidenceId],
        confidence: 0.9,
        relationRelevance: asset.relationRelevance,
        memoryCandidateType: asset.memoryCandidateType,
        privacyLevel: asset.privacyLevel,
      });
    });
  }
}

export function chatLabCompatibility(asset: RawEvidenceAsset) {
  return buildFormatCompatibilityReport({
    evidenceId: asset.evidenceId,
    sourceTool: asset.sourceTool,
    sourceFormat: asset.sourceFormat,
    adapter: "chatlab_importer",
    supported: true,
    requiredFields: ["members", "messages"],
    warnings: [],
  });
}
