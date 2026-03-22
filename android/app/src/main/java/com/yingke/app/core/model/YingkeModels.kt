package com.yingke.app.core.model

enum class MessageRole {
    USER,
    ASSISTANT,
}

enum class MessageStatus {
    NORMAL,
    LOADING,
    FAILED,
}

enum class MemoryCardMode {
    TIMELINE,
    CHAT_INLINE,
    DETAIL_PREVIEW,
    SELECTABLE,
}

enum class AsyncStatus {
    IDLE,
    LOADING,
    FAILED,
}

data class Relationship(
    val id: String,
    val displayName: String,
    val relationLabel: String,
    val daysTogether: Int,
    val summary: String,
    val styleSummary: String,
)

data class MemoryCapsule(
    val id: String,
    val title: String,
    val dateLabel: String,
    val summary: String,
    val quote: String,
    val emotionTags: List<String>,
    val location: String,
    val recallCue: String,
    val mediaLabel: String,
)

data class ChatMessage(
    val id: String,
    val role: MessageRole,
    val text: String,
    val timeLabel: String,
    val status: MessageStatus = MessageStatus.NORMAL,
    val attachedMemoryId: String? = null,
)

data class Insight(
    val id: String,
    val title: String,
    val body: String,
    val cta: String? = null,
)

data class SimulationScenario(
    val id: String,
    val title: String,
    val context: String,
    val goal: String,
    val draft: String,
    val suggestionTags: List<String>,
)

data class SimulationResult(
    val sceneLabel: String,
    val possibleResponse: String,
    val suggestedExpression: String,
    val adjustmentDirections: List<String>,
    val cautions: List<String>,
    val insertedMemoryIds: List<String> = emptyList(),
    val status: AsyncStatus = AsyncStatus.IDLE,
)

data class SettingsSection(
    val title: String,
    val items: List<SettingsItem>,
)

data class SettingsItem(
    val title: String,
    val subtitle: String,
)

data class PermissionItem(
    val title: String,
    val subtitle: String,
)

data class YingkeSnapshot(
    val relationship: Relationship,
    val chatMessages: List<ChatMessage>,
    val memories: List<MemoryCapsule>,
    val recallCandidates: List<MemoryCapsule>,
    val insights: List<Insight>,
    val simulationScenario: SimulationScenario,
    val simulationResult: SimulationResult,
    val suggestedPhrases: List<String>,
    val settingsSections: List<SettingsSection>,
    val permissionItems: List<PermissionItem>,
)
