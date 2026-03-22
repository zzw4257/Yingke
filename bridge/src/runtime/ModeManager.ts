export type RuntimeMode = "user" | "maintainer";

export interface RuntimeModeConfig {
  mode: RuntimeMode;
  agentName: string;
  allowDebug: boolean;
  allowTools: boolean;
}

export class ModeManager {
  constructor(private readonly maintainerEnabled: boolean) {}

  user(): RuntimeModeConfig {
    return {
      mode: "user",
      agentName: "persona_user",
      allowDebug: false,
      allowTools: false,
    };
  }

  maintainer(): RuntimeModeConfig {
    if (!this.maintainerEnabled) {
      throw new Error("Maintainer mode is disabled.");
    }

    return {
      mode: "maintainer",
      agentName: "persona_maintainer",
      allowDebug: true,
      allowTools: false,
    };
  }

  isMaintainerEnabled(): boolean {
    return this.maintainerEnabled;
  }
}
