export interface ConversationTurnInput {
  threadId: string;
  relationshipId: string;
  userText: string;
  mode: "default" | "immersive";
  recalledMemories: Array<{
    memoryId: string;
    title: string;
    summary: string;
  }>;
}

export interface ConversationTurnResult {
  assistantText: string;
  citedMemoryIds: string[];
  suggestedRecallIds: string[];
  runtimeSessionId: string;
  traceId: string;
}

export interface ConversationRuntime {
  createTurn(input: ConversationTurnInput): Promise<ConversationTurnResult>;
}

export class MockConversationRuntime implements ConversationRuntime {
  async createTurn(input: ConversationTurnInput): Promise<ConversationTurnResult> {
    const citedMemoryIds = input.recalledMemories.slice(0, 2).map((item) => item.memoryId);
    const anchor = input.recalledMemories[0]?.title;
    const prefix = input.mode === "immersive" ? "我们先把外界放低一点。" : "我先沿着你们共同的线索来回应。";
    const memoryLine = anchor
      ? `它让我先想到「${anchor}」那段记忆，所以这次的回应会更靠近你们当时的语气。`
      : "这次我没有找到很强的记忆锚点，所以会先用更克制、具体的方式回应。";

    return {
      assistantText: `${prefix}${memoryLine} 如果把现在的感受说得再具体一点，也许会更接近你真正想传达的那部分。`,
      citedMemoryIds,
      suggestedRecallIds: citedMemoryIds,
      runtimeSessionId: `runtime-${input.threadId}`,
      traceId: `trace-${Date.now()}`,
    };
  }
}
