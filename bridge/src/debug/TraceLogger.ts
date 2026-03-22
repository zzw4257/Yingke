import type { MaintainerTrace, PromptSummary, RetrievalSummary, SessionSummary } from "./MaintainerPanelState.js";

export class TraceLogger {
  private readonly traces = new Map<string, MaintainerTrace>();

  writePrompt(summary: PromptSummary): void {
    const current = this.traces.get(summary.threadId) ?? {};
    current.prompt = summary;
    this.traces.set(summary.threadId, current);
  }

  writeRetrieval(summary: RetrievalSummary): void {
    const current = this.traces.get(summary.threadId) ?? {};
    current.retrieval = summary;
    this.traces.set(summary.threadId, current);
  }

  writeSession(summary: SessionSummary): void {
    const current = this.traces.get(summary.threadId) ?? {};
    current.session = summary;
    this.traces.set(summary.threadId, current);
  }

  noteError(
    threadId: string,
    error: unknown,
    providerId: string,
    modelId: string,
    requestId?: string,
  ): void {
    const current = this.traces.get(threadId) ?? {};
    current.session = {
      ...(current.session ?? {
        threadId,
        requestId,
        providerId,
        modelId,
        updatedAt: new Date().toISOString(),
      }),
      requestId,
      providerId,
      modelId,
      updatedAt: new Date().toISOString(),
      lastError: error instanceof Error ? error.message : String(error),
    };
    this.traces.set(threadId, current);
  }

  get(threadId: string): MaintainerTrace | undefined {
    return this.traces.get(threadId);
  }
}
