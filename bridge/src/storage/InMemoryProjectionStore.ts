export interface RuntimeSessionState {
  threadId: string;
  runtimeSessionId: string;
  providerName: string;
  modelSnapshot: string;
  updatedAt: string;
}

export class InMemoryProjectionStore {
  private readonly sessions = new Map<string, RuntimeSessionState>();

  setSession(session: RuntimeSessionState): void {
    this.sessions.set(session.threadId, session);
  }

  getSession(threadId: string): RuntimeSessionState | undefined {
    return this.sessions.get(threadId);
  }
}
