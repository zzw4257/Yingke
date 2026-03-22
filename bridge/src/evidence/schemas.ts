import { z } from "zod";

export const relationTargetSchema = z.enum(["ta_a", "ta_b"]);
export const sourcePlatformSchema = z.enum(["wechat", "qq", "weibo", "moments", "other"]);
export const sourceToolSchema = z.enum(["weflow", "qq_chat_exporter", "chatlab", "manual"]);
export const sourceFormatSchema = z.enum([
  "weflow_chatlab_json",
  "weflow_chatlab_jsonl",
  "weflow_raw_json",
  "qce_json",
  "qce_txt",
  "qce_html",
  "chatlab_json",
  "chatlab_jsonl",
  "screenshot_bundle",
  "plain_text",
]);
export const sourceTypeSchema = z.enum([
  "chat_json",
  "social_screenshot",
  "image_file",
  "sticker_file",
  "text_export",
  "manual_note",
]);
export const timestampGranularitySchema = z.enum(["day", "minute", "second", "unknown"]);
export const timestampSourceSchema = z.enum(["embedded", "filename", "filesystem", "manual", "unknown"]);
export const privacyLevelSchema = z.enum(["private", "sensitive", "restricted"]);
export const availabilitySchema = z.enum(["original", "screenshot", "excerpt", "missing"]);
export const completenessSchema = z.enum(["continuous", "fragmented", "screenshot_only", "excerpted"]);
export const speakerRoleSchema = z.enum(["me", "ta", "third_party", "system", "unknown"]);
export const eventTypeSchema = z.enum([
  "message",
  "image_message",
  "sticker_message",
  "social_post",
  "social_comment",
  "screenshot_event",
  "system_event",
  "manual_event",
]);
export const mediaTypeSchema = z.enum(["none", "image", "screenshot", "sticker", "mixed", "document"]);
export const memoryCandidateTypeSchema = z.enum([
  "none",
  "shared_moment",
  "relationship_signal",
  "background_state",
  "running_joke",
  "conflict_evidence",
]);
export const retrievalDocumentSourceKindSchema = z.enum([
  "relationship_memory",
  "background_context",
  "social_context",
  "running_joke",
]);
export const parserAdapterSchema = z.enum([
  "chatlab_importer",
  "weflow_raw_importer",
  "qce_importer",
  "manual_asset_importer",
]);

const stageSchema = z.object({
  label: z.string().min(1),
  start: z.string().optional(),
  end: z.string().optional(),
  notes: z.string().optional(),
});

const keyEventSchema = z.object({
  label: z.string().min(1),
  date: z.string().optional(),
  notes: z.string().optional(),
});

const identityEntrySchema = z.object({
  canonicalId: z.string().min(1),
  relationshipId: z.string().min(1),
  displayName: z.string().min(1),
  aliases: z.array(z.string()).default([]),
  platformAliases: z.record(z.array(z.string())).default({}),
  stages: z.array(stageSchema).default([]),
  keyEvents: z.array(keyEventSchema).default([]),
});

export const identityMapSchema = z.object({
  version: z.literal(1).default(1),
  me: z.object({
    canonicalId: z.string().min(1),
    displayName: z.string().min(1),
    aliases: z.array(z.string()).default([]),
    platformAliases: z.record(z.array(z.string())).default({}),
  }),
  targets: z.object({
    ta_a: identityEntrySchema,
    ta_b: identityEntrySchema,
  }),
});

export const parserFieldMappingSchema = z.object({
  collectionPath: z.string().optional(),
  messageIdField: z.string().optional(),
  speakerField: z.string().optional(),
  speakerRoleField: z.string().optional(),
  timestampField: z.string().optional(),
  textField: z.string().optional(),
  typeField: z.string().optional(),
  mediaPathField: z.string().optional(),
  screenshotPathField: z.string().optional(),
  replyToField: z.string().optional(),
  threadIdField: z.string().optional(),
  relationRelevanceField: z.string().optional(),
  memoryCandidateTypeField: z.string().optional(),
}).default({});

export const rawEvidenceAssetSchema = z.object({
  evidenceId: z.string().min(1),
  relationTarget: relationTargetSchema,
  sourcePlatform: sourcePlatformSchema,
  sourceTool: sourceToolSchema.default("manual"),
  sourceFormat: sourceFormatSchema.default("plain_text"),
  sourceType: sourceTypeSchema,
  originPath: z.string().min(1),
  copiedPath: z.string().optional(),
  checksum: z.string().optional(),
  ingestBatchId: z.string().optional(),
  toolVersion: z.string().optional(),
  exportedAt: z.string().optional(),
  exportMeta: z.record(z.unknown()).default({}),
  privacyLevel: privacyLevelSchema.default("private"),
  availability: availabilitySchema.default("original"),
  completeness: completenessSchema.default("fragmented"),
  title: z.string().optional(),
  description: z.string().optional(),
  timestamp: z.string().optional(),
  timestampGranularity: timestampGranularitySchema.default("unknown"),
  timestampSource: timestampSourceSchema.default("unknown"),
  threadId: z.string().optional(),
  speakerHints: z.array(z.string()).default([]),
  relationRelevance: z.number().min(0).max(1).default(0.5),
  memoryCandidateType: memoryCandidateTypeSchema.default("none"),
  sampleEligible: z.boolean().default(false),
  parser: parserFieldMappingSchema.optional(),
  parserAdapter: parserAdapterSchema.optional(),
  eventHint: eventTypeSchema.optional(),
  note: z.string().optional(),
  tags: z.array(z.string()).default([]),
});

export const rawEvidenceManifestSchema = z.object({
  version: z.literal(1).default(1),
  assets: z.array(rawEvidenceAssetSchema).default([]),
});

export const sampleBatchSchema = z.object({
  batchId: z.string().min(1),
  relationTarget: relationTargetSchema,
  label: z.string().min(1),
  evidenceIds: z.array(z.string()).min(1),
  notes: z.string().optional(),
});

export const sampleBatchManifestSchema = z.object({
  version: z.literal(1).default(1),
  batches: z.array(sampleBatchSchema).default([]),
});

export const standardizedEvidenceEventSchema = z.object({
  eventId: z.string().min(1),
  relationTarget: relationTargetSchema,
  sourcePlatform: sourcePlatformSchema,
  sourceTool: sourceToolSchema,
  sourceFormat: sourceFormatSchema,
  eventType: eventTypeSchema,
  speaker: speakerRoleSchema,
  speakerAlias: z.string().default(""),
  speakerCanonicalId: z.string().default(""),
  timestamp: z.string().default(""),
  timestampGranularity: timestampGranularitySchema,
  timestampConfidence: z.number().min(0).max(1),
  rawContent: z.string().default(""),
  normalizedText: z.string().default(""),
  mediaType: mediaTypeSchema,
  mediaPath: z.string().optional(),
  screenshotPath: z.string().optional(),
  emojiOrSticker: z.string().optional(),
  replyTo: z.string().optional(),
  threadId: z.string().default(""),
  sourceEvidenceIds: z.array(z.string()).min(1),
  confidence: z.number().min(0).max(1),
  relationRelevance: z.number().min(0).max(1),
  memoryCandidateType: memoryCandidateTypeSchema,
  privacyLevel: privacyLevelSchema,
});

export const memoryCandidateSchema = z.object({
  candidateId: z.string().min(1),
  relationTarget: relationTargetSchema,
  candidateType: memoryCandidateTypeSchema.exclude(["none"]),
  title: z.string().min(1),
  summary: z.string().min(1),
  supportingEventIds: z.array(z.string()).min(1),
  supportingEvidenceIds: z.array(z.string()).min(1),
  timeRange: z.object({
    start: z.string().optional(),
    end: z.string().optional(),
  }),
  relationStrength: z.number().min(0).max(1),
  candidateConfidence: z.number().min(0).max(1),
  displayable: z.boolean(),
  notes: z.string().optional(),
});

export const retrievalDocumentSchema = z.object({
  documentId: z.string().min(1),
  relationTarget: relationTargetSchema,
  retrievalProfile: z.enum(["chat", "simulation", "timeline"]),
  sourceKind: retrievalDocumentSourceKindSchema,
  text: z.string().min(1),
  keywords: z.array(z.string()).default([]),
  derivedFromCandidateId: z.string().min(1),
  derivedFromEventIds: z.array(z.string()).min(1),
  embeddingStatus: z.enum(["pending", "ready"]).default("pending"),
});

export const acquisitionProbeResultSchema = z.object({
  sourceTool: sourceToolSchema,
  hostPlatform: z.string().min(1),
  hostArch: z.string().min(1),
  supportedOnHost: z.boolean(),
  installed: z.boolean(),
  status: z.enum(["ready", "needs_install", "unsupported", "blocked"]),
  pathHint: z.string().optional(),
  notes: z.array(z.string()).default([]),
});

export const formatCompatibilityReportSchema = z.object({
  evidenceId: z.string().min(1),
  sourceTool: sourceToolSchema,
  sourceFormat: sourceFormatSchema,
  adapter: parserAdapterSchema,
  supported: z.boolean(),
  requiredFields: z.array(z.string()).default([]),
  missingFields: z.array(z.string()).default([]),
  warnings: z.array(z.string()).default([]),
});

export const importPreflightReportSchema = z.object({
  evidenceId: z.string().min(1),
  adapter: parserAdapterSchema,
  canImport: z.boolean(),
  sourceTool: sourceToolSchema,
  sourceFormat: sourceFormatSchema,
  fileExists: z.boolean(),
  requiredFields: z.array(z.string()).default([]),
  missingFields: z.array(z.string()).default([]),
  warnings: z.array(z.string()).default([]),
});

export type RelationTarget = z.output<typeof relationTargetSchema>;
export type SourcePlatform = z.output<typeof sourcePlatformSchema>;
export type SourceTool = z.output<typeof sourceToolSchema>;
export type SourceFormat = z.output<typeof sourceFormatSchema>;
export type SourceType = z.output<typeof sourceTypeSchema>;
export type TimestampGranularity = z.output<typeof timestampGranularitySchema>;
export type TimestampSource = z.output<typeof timestampSourceSchema>;
export type PrivacyLevel = z.output<typeof privacyLevelSchema>;
export type Availability = z.output<typeof availabilitySchema>;
export type Completeness = z.output<typeof completenessSchema>;
export type SpeakerRole = z.output<typeof speakerRoleSchema>;
export type EventType = z.output<typeof eventTypeSchema>;
export type MediaType = z.output<typeof mediaTypeSchema>;
export type MemoryCandidateType = z.output<typeof memoryCandidateTypeSchema>;
export type RetrievalDocumentSourceKind = z.output<typeof retrievalDocumentSourceKindSchema>;
export type ParserAdapter = z.output<typeof parserAdapterSchema>;
export type IdentityMap = z.output<typeof identityMapSchema>;
export type RawEvidenceAsset = z.output<typeof rawEvidenceAssetSchema>;
export type RawEvidenceManifest = z.output<typeof rawEvidenceManifestSchema>;
export type SampleBatch = z.output<typeof sampleBatchSchema>;
export type SampleBatchManifest = z.output<typeof sampleBatchManifestSchema>;
export type StandardizedEvidenceEvent = z.output<typeof standardizedEvidenceEventSchema>;
export type MemoryCandidate = z.output<typeof memoryCandidateSchema>;
export type RetrievalDocument = z.output<typeof retrievalDocumentSchema>;
export type AcquisitionProbeResult = z.output<typeof acquisitionProbeResultSchema>;
export type FormatCompatibilityReport = z.output<typeof formatCompatibilityReportSchema>;
export type ImportPreflightReport = z.output<typeof importPreflightReportSchema>;
