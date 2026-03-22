import type { MemoryProjectionInput } from "../contracts/schemas.js";
import type { EvidenceWorkspace } from "./workspace.js";
import type {
  MemoryCandidate,
  MemoryCandidateType,
  RelationTarget,
  RetrievalDocument,
  StandardizedEvidenceEvent,
} from "./schemas.js";
import {
  memoryCandidateSchema,
  retrievalDocumentSchema,
} from "./schemas.js";

function toCandidateId(relationTarget: RelationTarget, eventId: string): string {
  return `candidate:${relationTarget}:${eventId}`;
}

function summarizeEvent(event: StandardizedEvidenceEvent): string {
  const text = event.normalizedText || event.rawContent || event.emojiOrSticker || "";
  return text.length <= 120 ? text : `${text.slice(0, 119).trim()}…`;
}

function pickCandidateTitle(event: StandardizedEvidenceEvent): string {
  if (event.emojiOrSticker) {
    return `表情线索：${event.emojiOrSticker}`;
  }
  const text = summarizeEvent(event);
  return text.length <= 24 ? text : `${text.slice(0, 23).trim()}…`;
}

function isDisplayable(candidateType: MemoryCandidateType): boolean {
  return candidateType === "shared_moment" || candidateType === "running_joke" || candidateType === "conflict_evidence";
}

function mapSourceKind(candidate: MemoryCandidate, event: StandardizedEvidenceEvent): RetrievalDocument["sourceKind"] {
  if (candidate.candidateType === "running_joke") {
    return "running_joke";
  }
  if (event.sourcePlatform === "weibo" || event.sourcePlatform === "moments") {
    return "social_context";
  }
  if (candidate.candidateType === "background_state" || candidate.candidateType === "relationship_signal") {
    return "background_context";
  }
  return "relationship_memory";
}

export function extractMemoryCandidates(events: StandardizedEvidenceEvent[]): MemoryCandidate[] {
  return events
    .filter((event) => event.memoryCandidateType !== "none" || event.relationRelevance >= 0.72)
    .map((event) => {
      const candidateType = event.memoryCandidateType === "none" ? "relationship_signal" : event.memoryCandidateType;
      return memoryCandidateSchema.parse({
        candidateId: toCandidateId(event.relationTarget, event.eventId),
        relationTarget: event.relationTarget,
        candidateType,
        title: pickCandidateTitle(event),
        summary: summarizeEvent(event),
        supportingEventIds: [event.eventId],
        supportingEvidenceIds: event.sourceEvidenceIds,
        timeRange: {
          start: event.timestamp || undefined,
          end: event.timestamp || undefined,
        },
        relationStrength: event.relationRelevance,
        candidateConfidence: event.confidence,
        displayable: isDisplayable(candidateType),
        notes: event.sourcePlatform === "qq" ? "QQ 零散资料，默认降权使用" : undefined,
      });
    });
}

export function buildRetrievalDocuments(
  candidates: MemoryCandidate[],
  events: StandardizedEvidenceEvent[],
): RetrievalDocument[] {
  const eventsById = new Map(events.map((event) => [event.eventId, event]));

  return candidates.map((candidate) => {
    const event = eventsById.get(candidate.supportingEventIds[0]);
    const sourceKind = event ? mapSourceKind(candidate, event) : "background_context";
    const keywords = [
      candidate.candidateType,
      event?.sourcePlatform,
      event?.speakerAlias,
    ].filter((item): item is string => Boolean(item));

    return retrievalDocumentSchema.parse({
      documentId: `doc:${candidate.candidateId}`,
      relationTarget: candidate.relationTarget,
      retrievalProfile: "chat",
      sourceKind,
      text: [
        candidate.title,
        candidate.summary,
        candidate.notes,
      ].filter(Boolean).join("\n"),
      keywords,
      derivedFromCandidateId: candidate.candidateId,
      derivedFromEventIds: candidate.supportingEventIds,
      embeddingStatus: "pending",
    });
  });
}

export function buildMemoryProjections(
  workspace: EvidenceWorkspace,
  candidates: MemoryCandidate[],
): MemoryProjectionInput[] {
  return candidates
    .filter((candidate) => candidate.displayable)
    .map((candidate) => {
      const relationshipId = workspace.identityMap?.targets[candidate.relationTarget].relationshipId
        ?? `rel-${candidate.relationTarget}`;
      return {
        memoryId: candidate.candidateId,
        relationshipId,
        title: candidate.title,
        summary: candidate.summary,
        quote: "",
        recallCue: candidate.title,
        tags: [candidate.candidateType],
        occurredAt: candidate.timeRange.start ?? new Date().toISOString().slice(0, 10),
      };
    });
}
