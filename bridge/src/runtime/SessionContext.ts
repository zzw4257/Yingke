export interface SessionContext {
  threadId: string;
  sessionId: string;
  providerId: string;
  modelId: string;
  updatedAt: string;
}

export class SessionContextStore {
  private readonly sessions = new Map<string, SessionContext>();

  get(threadId: string): SessionContext | undefined {
    return this.sessions.get(threadId);
  }

  set(context: SessionContext): void {
    this.sessions.set(context.threadId, context);
  }

  list(): SessionContext[] {
    return Array.from(this.sessions.values()).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }
}
