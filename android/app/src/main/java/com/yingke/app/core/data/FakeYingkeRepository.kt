package com.yingke.app.core.data

import com.yingke.app.core.model.AsyncStatus
import com.yingke.app.core.model.ChatMessage
import com.yingke.app.core.model.Insight
import com.yingke.app.core.model.MemoryCapsule
import com.yingke.app.core.model.MessageRole
import com.yingke.app.core.model.MessageStatus
import com.yingke.app.core.model.PermissionItem
import com.yingke.app.core.model.Relationship
import com.yingke.app.core.model.SettingsItem
import com.yingke.app.core.model.SettingsSection
import com.yingke.app.core.model.SimulationResult
import com.yingke.app.core.model.SimulationScenario
import com.yingke.app.core.model.YingkeSnapshot
import com.yingke.app.core.network.ChatTurnRequest
import com.yingke.app.core.network.MemoryAttachmentIngestRequest
import com.yingke.app.core.network.MemoryCapsuleDto
import com.yingke.app.core.network.MemoryIngestTextRequest
import com.yingke.app.core.network.MemoryProjectionInput
import com.yingke.app.core.network.SimulationRunRequest
import com.yingke.app.core.network.UserAiGateway
import java.time.LocalDate
import java.time.LocalTime
import java.time.format.DateTimeFormatter
import javax.inject.Inject
import javax.inject.Singleton
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock

private const val MAIN_THREAD_ID = "thread-main"

@Singleton
class FakeYingkeRepository @Inject constructor(
    private val aiGateway: UserAiGateway,
) : YingkeRepository {
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.IO)
    private val ioMutex = Mutex()
    private val pendingInsertedMemoryIds = linkedSetOf<String>()
    private var memoriesIndexed = false
    private var lastFailedRequest: ChatTurnRequest? = null
    private var lastFailedMessageId: String? = null

    private val initialSnapshot = YingkeSnapshot(
        relationship = Relationship(
            id = "rel-su",
            displayName = "苏苏",
            relationLabel = "重要朋友",
            daysTogether = 520,
            summary = "当前关系状态：深厚且稳定",
            styleSummary = "你们的互动更适合温和、具体、带一点共同经历线索的表达。",
        ),
        chatMessages = listOf(
            ChatMessage(
                id = "m1",
                role = MessageRole.USER,
                text = "今天下班的时候突然很想起你，像是雨后那天一起走过旧城墙。",
                timeLabel = "19:42",
            ),
            ChatMessage(
                id = "m2",
                role = MessageRole.ASSISTANT,
                text = "我第一反应也会回到那天。你说风有一点凉，但走得很慢，所以连沉默都没有变得尴尬。",
                timeLabel = "19:42",
                attachedMemoryId = "memory-rain",
            ),
            ChatMessage(
                id = "m3",
                role = MessageRole.ASSISTANT,
                text = "如果你愿意，我们可以从“今天具体让你想起了什么”开始慢慢说。",
                timeLabel = "19:43",
            ),
        ),
        memories = listOf(
            MemoryCapsule(
                id = "memory-rain",
                title = "雨后的旧城墙慢走",
                dateLabel = "2025.10.14",
                summary = "下过雨的傍晚，你们沿着旧城墙外侧慢慢走了一圈，几乎没有刻意找话题。",
                quote = "“风有点凉，但刚好适合慢慢走。”",
                emotionTags = listOf("平静", "靠近"),
                location = "杭州 · 鼓楼附近",
                recallCue = "雨后、风、旧城区、并肩慢走",
                mediaLabel = "照片 + 语音",
            ),
            MemoryCapsule(
                id = "memory-dinner",
                title = "迟到后的和解晚餐",
                dateLabel = "2026.01.08",
                summary = "原本有些不愉快的见面，最后在把话说开后慢慢缓下来。",
                quote = "“其实迟到没关系，但我希望你能提前告诉我。”",
                emotionTags = listOf("修复", "诚实"),
                location = "滨江 · 小餐馆",
                recallCue = "迟到、提前说明、把话说开",
                mediaLabel = "文字记录",
            ),
            MemoryCapsule(
                id = "memory-station",
                title = "地铁站外的短暂停留",
                dateLabel = "2025.11.03",
                summary = "你们在分别前站了很久，像是都不急着结束那天。",
                quote = "“再站一会吧，回去也没有人催。”",
                emotionTags = listOf("不舍", "柔软"),
                location = "地铁站 B 口",
                recallCue = "分别前、站一会、没有人催",
                mediaLabel = "照片",
            ),
        ),
        recallCandidates = listOf(
            MemoryCapsule(
                id = "memory-rain",
                title = "雨后的旧城墙慢走",
                dateLabel = "2025.10.14",
                summary = "风、旧城区和慢走，是这段关系里很稳定的温柔线索。",
                quote = "“风有点凉，但刚好适合慢慢走。”",
                emotionTags = listOf("平静", "靠近"),
                location = "杭州 · 鼓楼附近",
                recallCue = "雨后、风、旧城区、并肩慢走",
                mediaLabel = "照片 + 语音",
            ),
            MemoryCapsule(
                id = "memory-station",
                title = "地铁站外的短暂停留",
                dateLabel = "2025.11.03",
                summary = "适合在需要表达“不想结束”时被唤起。",
                quote = "“再站一会吧，回去也没有人催。”",
                emotionTags = listOf("不舍", "柔软"),
                location = "地铁站 B 口",
                recallCue = "分别前、站一会、没有人催",
                mediaLabel = "照片",
            ),
        ),
        insights = listOf(
            Insight(
                id = "insight-1",
                title = "你们更适合先描述感受，再给出请求",
                body = "直接指责会让关系很快降温，但把具体场景和自己的感受说清楚，会让对方更容易接住。",
                cta = "去模拟开口",
            ),
            Insight(
                id = "insight-2",
                title = "共同记忆是最稳定的缓冲带",
                body = "当你们引用同一段经历时，冲突里的敌意会明显下降，表达也更容易回到“我们”而不是“你/我”。",
            ),
        ),
        simulationScenario = SimulationScenario(
            id = "sim-1",
            title = "想提迟到这件事，但不想让气氛更糟",
            context = "对方今晚迟到了 25 分钟，你一个人在店里等得有点不舒服。",
            goal = "表达不舒服，同时保留继续聊下去的空间。",
            draft = "其实迟到没关系，但我希望能提前知道。刚才一个人坐在这里，感觉有点尴尬。",
            suggestionTags = listOf("先说感受", "避免上来指责", "保留余地"),
        ),
        simulationResult = SimulationResult(
            sceneLabel = "关系修复场景",
            possibleResponse = "对方可能会先解释自己的处境，也可能因为愧疚而短暂停顿。",
            suggestedExpression = "其实迟到本身我可以理解，但如果能提前告诉我一声，我会更安心一点。",
            adjustmentDirections = listOf(
                "先描述自己的感受，减少对方的防御感。",
                "把需求落到“提前告诉我”这样具体的一步。",
            ),
            cautions = listOf(
                "不要一上来就替对方下结论。",
                "如果气氛已经很紧，可以先短一点开口。",
            ),
        ),
        suggestedPhrases = listOf(
            "我不是想怪你，只是刚才确实有点难受。",
            "如果下次能提前说一声，我会安心很多。",
            "我还是想把这顿饭好好吃完。",
        ),
        settingsSections = listOf(
            SettingsSection(
                title = "账号与外观",
                items = listOf(
                    SettingsItem("账号设置", "称呼、头像与连接信息"),
                    SettingsItem("主题设置", "暖墨绿与米灰纸感主题"),
                ),
            ),
            SettingsSection(
                title = "系统与说明",
                items = listOf(
                    SettingsItem("数据与权限管理", "导出数据、缓存与系统权限"),
                    SettingsItem("关于模型与数据说明", "模型边界、隐私与记忆机制"),
                    SettingsItem("原型状态页", "查看空态、失败态、权限态与无结果"),
                ),
            ),
        ),
        permissionItems = listOf(
            PermissionItem("麦克风权限", "仅用于记录记忆素材，不用于 AI 语音主流程"),
            PermissionItem("相册权限", "用于导入照片与截图，补充共同记忆线索"),
            PermissionItem("导出所有数据", "导出记忆、关系画像与本地设置的可读副本"),
        ),
    )

    private val state = MutableStateFlow(initialSnapshot)

    override val snapshot: StateFlow<YingkeSnapshot> = state.asStateFlow()

    init {
        scope.launch {
            ensureSeedMemoriesIndexed()
        }
    }

    override fun memoryById(memoryId: String): MemoryCapsule? {
        return state.value.memories.firstOrNull { it.id == memoryId }
    }

    override fun updateSimulationDraft(draft: String) {
        state.value = state.value.copy(
            simulationScenario = state.value.simulationScenario.copy(draft = draft),
        )
    }

    override fun insertMemoryIntoDraft(memoryId: String) {
        val memory = memoryById(memoryId) ?: return
        if (!pendingInsertedMemoryIds.add(memoryId)) return

        state.value = state.value.copy(
            chatMessages = state.value.chatMessages + ChatMessage(
                id = generateMessageId("memory-insert"),
                role = MessageRole.ASSISTANT,
                text = "这段回忆已经放进当前对话里了。",
                timeLabel = timeLabel(),
                attachedMemoryId = memory.id,
            ),
        )
    }

    override suspend fun saveTextMemory(
        existingMemoryId: String?,
        title: String,
        summary: String,
        recallCue: String,
    ): MemoryCapsule = ioMutex.withLock {
        val cleanedTitle = title.trim()
        val cleanedSummary = summary.trim()
        val cleanedCue = recallCue.trim()
        require(cleanedTitle.isNotEmpty()) { "记忆主题不能为空" }
        require(cleanedSummary.isNotEmpty()) { "记忆内容不能为空" }

        if (existingMemoryId != null) {
            val previous = memoryById(existingMemoryId)
            aiGateway.indexMemory(
                items = listOf(
                    MemoryProjectionInput(
                        memoryId = existingMemoryId,
                        relationshipId = state.value.relationship.id,
                        title = cleanedTitle,
                        summary = cleanedSummary,
                        quote = previous?.quote.orEmpty(),
                        recallCue = cleanedCue,
                        tags = previous?.emotionTags.orEmpty(),
                        occurredAt = previous?.dateLabel ?: todayMemoryDate(),
                    ),
                ),
            )
            val updated = MemoryCapsule(
                id = existingMemoryId,
                title = cleanedTitle,
                dateLabel = previous?.dateLabel ?: todayMemoryDate(),
                summary = cleanedSummary,
                quote = previous?.quote.orEmpty(),
                emotionTags = previous?.emotionTags.orEmpty(),
                location = previous?.location ?: "共同记忆",
                recallCue = cleanedCue,
                mediaLabel = previous?.mediaLabel ?: "文字记忆",
            )
            upsertMemory(updated)
            updated
        } else {
            val result = aiGateway.ingestTextMemory(
                request = MemoryIngestTextRequest(
                    relationshipId = state.value.relationship.id,
                    title = cleanedTitle,
                    summary = cleanedSummary,
                    quote = "",
                    recallCue = cleanedCue,
                    tags = emptyList(),
                    occurredAt = todayMemoryDate(),
                ),
            )
            val memory = toMemoryCapsule(result.projection)
            upsertMemory(memory)
            memory
        }
    }

    override suspend fun ingestImageMemory(
        fileName: String,
        mimeType: String,
        bytes: ByteArray,
        note: String,
    ): MemoryCapsule = ioMutex.withLock {
        val result = aiGateway.ingestImageMemory(
            request = MemoryAttachmentIngestRequest(
                relationshipId = state.value.relationship.id,
                fileName = fileName,
                mimeType = mimeType,
                bytes = bytes,
                occurredAt = todayMemoryDate(),
                note = note.trim(),
            ),
        )
        val memory = toMemoryCapsule(result.projection)
        upsertMemory(memory)
        memory
    }

    override suspend fun ingestDocumentMemory(
        fileName: String,
        mimeType: String,
        bytes: ByteArray,
        note: String,
    ): MemoryCapsule = ioMutex.withLock {
        val result = aiGateway.ingestDocumentMemory(
            request = MemoryAttachmentIngestRequest(
                relationshipId = state.value.relationship.id,
                fileName = fileName,
                mimeType = mimeType,
                bytes = bytes,
                occurredAt = todayMemoryDate(),
                note = note.trim(),
            ),
        )
        val memory = toMemoryCapsule(result.projection)
        upsertMemory(memory)
        memory
    }

    override suspend fun sendChatTurn(text: String, mode: String) {
        val trimmed = text.trim()
        if (trimmed.isEmpty()) return

        ioMutex.withLock {
            ensureSeedMemoriesIndexed()

            val request = ChatTurnRequest(
                threadId = MAIN_THREAD_ID,
                relationshipId = state.value.relationship.id,
                userText = trimmed,
                mode = mode,
                insertedMemoryIds = pendingInsertedMemoryIds.toList(),
            )

            pendingInsertedMemoryIds.clear()
            val loadingMessageId = generateMessageId("assistant-loading")
            val messages = state.value.chatMessages +
                ChatMessage(
                    id = generateMessageId("user"),
                    role = MessageRole.USER,
                    text = trimmed,
                    timeLabel = timeLabel(),
                ) +
                ChatMessage(
                    id = loadingMessageId,
                    role = MessageRole.ASSISTANT,
                    text = "我在整理一段更贴近你们的回应。",
                    timeLabel = timeLabel(),
                    status = MessageStatus.LOADING,
                )

            state.value = state.value.copy(chatMessages = messages)
            executeChatTurn(request = request, loadingMessageId = loadingMessageId)
        }
    }

    override suspend fun retryLastChatTurn() {
        val request = lastFailedRequest ?: return
        val messageId = lastFailedMessageId ?: return

        ioMutex.withLock {
            state.value = state.value.copy(
                chatMessages = state.value.chatMessages.map { message ->
                    if (message.id == messageId) {
                        message.copy(
                            text = "我在重新整理一段更贴近你们的回应。",
                            status = MessageStatus.LOADING,
                        )
                    } else {
                        message
                    }
                },
            )
            executeChatTurn(request = request, loadingMessageId = messageId)
        }
    }

    override suspend fun runSimulation() {
        ioMutex.withLock {
            ensureSeedMemoriesIndexed()

            val current = state.value
            state.value = current.copy(
                simulationResult = current.simulationResult.copy(status = AsyncStatus.LOADING),
            )

            runCatching {
                aiGateway.runSimulation(
                    request = SimulationRunRequest(
                        relationshipId = current.relationship.id,
                        scenario = current.simulationScenario.context,
                        goal = current.simulationScenario.goal,
                        userDraft = current.simulationScenario.draft,
                    ),
                )
            }.onSuccess { result ->
                val inserted = mergeMemories(result.insertedMemories)
                state.value = state.value.copy(
                    simulationResult = SimulationResult(
                        sceneLabel = result.sceneLabel,
                        possibleResponse = result.possibleResponse,
                        suggestedExpression = result.suggestedExpression,
                        adjustmentDirections = result.adjustmentDirections,
                        cautions = result.cautions,
                        insertedMemoryIds = inserted.map { it.id },
                        status = AsyncStatus.IDLE,
                    ),
                )
            }.onFailure {
                state.value = state.value.copy(
                    simulationResult = state.value.simulationResult.copy(
                        status = AsyncStatus.FAILED,
                        cautions = listOf("分析暂时失败了，但草稿已经保留。你可以直接重试。"),
                    ),
                )
            }
        }
    }

    private suspend fun executeChatTurn(
        request: ChatTurnRequest,
        loadingMessageId: String,
    ) {
        runCatching {
            aiGateway.chatTurn(request)
        }.onSuccess { result ->
            val insertedMemories = mergeMemories(result.insertedMemories)
            val primaryMemoryId = insertedMemories.firstOrNull()?.id
            val extraMemoryMessages = insertedMemories.drop(1).map { memory ->
                ChatMessage(
                    id = generateMessageId("memory-recall"),
                    role = MessageRole.ASSISTANT,
                    text = "这段回忆也正在支撑这次回应。",
                    timeLabel = timeLabel(),
                    attachedMemoryId = memory.id,
                )
            }

            state.value = state.value.copy(
                chatMessages = state.value.chatMessages.map { message ->
                    if (message.id == loadingMessageId) {
                        message.copy(
                            text = result.assistantText,
                            status = MessageStatus.NORMAL,
                            timeLabel = timeLabel(),
                            attachedMemoryId = primaryMemoryId,
                        )
                    } else {
                        message
                    }
                } + extraMemoryMessages,
            )
            lastFailedRequest = null
            lastFailedMessageId = null
        }.onFailure {
            lastFailedRequest = request
            lastFailedMessageId = loadingMessageId
            state.value = state.value.copy(
                chatMessages = state.value.chatMessages.map { message ->
                    if (message.id == loadingMessageId) {
                        message.copy(
                            text = "这次回应没有顺利生成。",
                            status = MessageStatus.FAILED,
                        )
                    } else {
                        message
                    }
                },
            )
        }
    }

    private suspend fun ensureSeedMemoriesIndexed() {
        if (memoriesIndexed) return
        runCatching {
            aiGateway.indexMemory(
                items = state.value.memories.map { memory ->
                    MemoryProjectionInput(
                        memoryId = memory.id,
                        relationshipId = state.value.relationship.id,
                        title = memory.title,
                        summary = memory.summary,
                        quote = memory.quote,
                        recallCue = memory.recallCue,
                        tags = memory.emotionTags,
                        occurredAt = memory.dateLabel,
                    )
                },
            )
        }.onSuccess {
            memoriesIndexed = true
        }
    }

    private fun mergeMemories(incoming: List<MemoryCapsuleDto>): List<MemoryCapsule> {
        if (incoming.isEmpty()) return emptyList()
        val mapped = incoming.map(::toMemoryCapsule)
        mapped.forEach(::upsertMemory)
        return mapped
    }

    private fun upsertMemory(memory: MemoryCapsule) {
        val allMemories = listOf(memory) + state.value.memories.filterNot { it.id == memory.id }
        val allRecallCandidates =
            (listOf(memory) + state.value.recallCandidates.filterNot { it.id == memory.id }).take(8)
        state.value = state.value.copy(
            memories = allMemories,
            recallCandidates = allRecallCandidates,
        )
    }

    private fun toMemoryCapsule(dto: MemoryCapsuleDto): MemoryCapsule {
        return MemoryCapsule(
            id = dto.id,
            title = dto.title,
            dateLabel = dto.dateLabel,
            summary = dto.summary,
            quote = dto.quote,
            emotionTags = dto.emotionTags,
            location = dto.location,
            recallCue = dto.recallCue,
            mediaLabel = dto.mediaLabel,
        )
    }

    private fun generateMessageId(prefix: String): String = "$prefix-${System.nanoTime()}"

    private fun timeLabel(): String = LocalTime.now().format(DateTimeFormatter.ofPattern("HH:mm"))

    private fun todayMemoryDate(): String = LocalDate.now().toString()
}
