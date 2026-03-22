import type { AppRuntime } from "../runtime/AppRuntime.js";
import type { SessionContextStore } from "../runtime/SessionContext.js";
import type { ModelConfig } from "./ModelConfig.js";
import type { GenerateTextInput, GenerateTextResult, LLMProvider } from "./LLMProvider.js";

export class OpenCodeMyProxyProvider implements LLMProvider {
  constructor(
    private readonly runtime: AppRuntime,
    private readonly sessions: SessionContextStore,
    private readonly modelConfig: ModelConfig,
  ) {}

  async generateText(input: GenerateTextInput): Promise<GenerateTextResult> {
    const inspection = await this.runtime.inspectProvider();
    if (!inspection.providerAvailable) {
      throw new Error(`OpenCode provider "${this.modelConfig.providerId}" is unavailable.`);
    }
    if (!inspection.modelAvailable) {
      throw new Error(`Model "${this.modelConfig.modelId}" is unavailable on provider "${this.modelConfig.providerId}".`);
    }

    const client = await this.runtime.getClient();
    const baseUrl = this.runtime.getBaseUrl();
    if (!baseUrl) {
      throw new Error("OpenCode base URL is unavailable.");
    }

    const session = this.sessions.get(input.threadId);
    let resolvedSessionId = session?.sessionId ?? "";
    if (!session?.sessionId) {
      const created = await client.session.create({
        responseStyle: "data",
        throwOnError: true,
        body: {
          title: input.title,
        },
      });
      const createdPayload = created as { data?: { id?: string }; id?: string };
      resolvedSessionId = createdPayload.data?.id ?? createdPayload.id ?? "";
    }

    // OpenCode 1.2.x expects `model: { providerID, modelID }` on session messages.
    // The older SDK surface silently falls back to the default model, which breaks
    // our myproxy + gpt-5.4 routing. Use a direct request until the bridge upgrades.
    const promptResponse = await fetch(`${baseUrl}/session/${resolvedSessionId}/message`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
      },
      body: JSON.stringify({
        model: {
          providerID: this.modelConfig.providerId,
          modelID: this.modelConfig.modelId,
        },
        agent: input.mode === "maintainer" ? "persona_maintainer" : "persona_user",
        system: input.systemPrompt,
        tools: {},
        parts: [
          {
            type: "text",
            text: input.userPayload,
          },
        ],
      }),
    });

    const responseText = await promptResponse.text();
    if (!promptResponse.ok) {
      throw new Error(
        `OpenCode prompt failed (${promptResponse.status}): ${responseText.slice(0, 300)}`,
      );
    }

    const response = JSON.parse(responseText) as {
      info?: { error?: { name: string; data: Record<string, unknown> } };
      parts?: Array<{ type: string; text?: string }>;
    };

    if (response.info?.error) {
      const message =
        "message" in response.info.error.data
          ? String(response.info.error.data.message)
          : response.info.error.name;
      throw new Error(message);
    }

    const parts = response.parts ?? [];
    const text = parts
      .map((part) => (part.type === "text" ? part.text ?? "" : ""))
      .filter((part) => part.trim().length > 0)
      .join("\n")
      .trim();

    if (!text) {
      throw new Error("OpenCode returned an empty assistant message.");
    }

    this.sessions.set({
      threadId: input.threadId,
      sessionId: resolvedSessionId,
      providerId: this.modelConfig.providerId,
      modelId: this.modelConfig.modelId,
      updatedAt: new Date().toISOString(),
    });

    return {
      text,
      sessionId: resolvedSessionId,
      providerId: this.modelConfig.providerId,
      modelId: this.modelConfig.modelId,
    };
  }
}
