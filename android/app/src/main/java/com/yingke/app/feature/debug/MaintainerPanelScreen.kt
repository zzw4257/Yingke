package com.yingke.app.feature.debug

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import androidx.hilt.navigation.compose.hiltViewModel
import androidx.lifecycle.ViewModel
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewModelScope
import com.yingke.app.core.network.DebugHealthStatus
import com.yingke.app.core.network.DebugPromptSummary
import com.yingke.app.core.network.DebugRetrievalSummary
import com.yingke.app.core.network.DebugSessionSummary
import com.yingke.app.core.network.MaintainerGateway
import com.yingke.app.core.network.PersonaDebugSummary
import com.yingke.app.core.ui.LoadingStateCard
import com.yingke.app.core.ui.SectionTitle
import com.yingke.app.core.ui.StateCard
import com.yingke.app.core.ui.YingkeDetailScaffold
import dagger.hilt.android.lifecycle.HiltViewModel
import javax.inject.Inject
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch

private const val DEBUG_THREAD_ID = "thread-main"

data class MaintainerPanelUiState(
    val loading: Boolean = true,
    val error: String? = null,
    val health: DebugHealthStatus? = null,
    val session: DebugSessionSummary? = null,
    val prompt: DebugPromptSummary? = null,
    val retrieval: DebugRetrievalSummary? = null,
    val persona: PersonaDebugSummary? = null,
)

@HiltViewModel
class MaintainerViewModel @Inject constructor(
    private val maintainerGateway: MaintainerGateway,
) : ViewModel() {
    private val mutableState = MutableStateFlow(MaintainerPanelUiState())
    val state: StateFlow<MaintainerPanelUiState> = mutableState.asStateFlow()

    init {
        refresh()
    }

    fun refresh() {
        viewModelScope.launch {
            mutableState.value = mutableState.value.copy(loading = true, error = null)
            runCatching {
                MaintainerPanelUiState(
                    loading = false,
                    health = maintainerGateway.debugHealth(),
                    session = maintainerGateway.debugSession(DEBUG_THREAD_ID),
                    prompt = maintainerGateway.debugPrompt(DEBUG_THREAD_ID),
                    retrieval = maintainerGateway.debugRetrieval(DEBUG_THREAD_ID),
                    persona = maintainerGateway.debugPersona(),
                )
            }.onSuccess {
                mutableState.value = it
            }.onFailure {
                mutableState.value = MaintainerPanelUiState(
                    loading = false,
                    error = it.message ?: "维护态信息暂时不可用",
                )
            }
        }
    }
}

@Composable
fun MaintainerPanelScreen(
    onBack: () -> Unit,
    viewModel: MaintainerViewModel = hiltViewModel(),
) {
    val state by viewModel.state.collectAsStateWithLifecycle()

    YingkeDetailScaffold(
        title = "维护态面板",
        onBack = onBack,
    ) { paddingValues ->
        LazyColumn(
            modifier = Modifier
                .fillMaxSize()
                .padding(paddingValues)
                .padding(horizontal = 16.dp),
            contentPadding = PaddingValues(vertical = 16.dp),
            verticalArrangement = Arrangement.spacedBy(16.dp),
        ) {
            item {
                SectionTitle(
                    title = "运行摘要",
                    subtitle = "这里只展示 debug build 下的 prompt、scene、retrieval 与 provider 摘要。",
                )
            }
            if (state.loading) {
                item {
                    LoadingStateCard(
                        title = "正在读取维护态信息",
                        body = "会同时检查 provider、prompt、retrieval 与 persona 文件状态。",
                    )
                }
            }
            state.error?.let { error ->
                item {
                    StateCard(
                        title = "维护态暂时不可用",
                        body = error,
                        primaryLabel = "重新加载",
                        isError = true,
                        onPrimaryClick = viewModel::refresh,
                    )
                }
            }
            state.health?.let { health ->
                item {
                    StateCard(
                        title = "健康状态",
                        body = "runtime=${health.runtime} · provider=${health.provider} · model=${health.model} · ollama=${health.ollama}",
                        primaryLabel = "刷新",
                        onPrimaryClick = viewModel::refresh,
                    )
                }
                if (health.warnings.isNotEmpty()) {
                    items(health.warnings) { warning ->
                        StateCard(
                            title = "告警",
                            body = warning,
                            isError = true,
                        )
                    }
                }
            }
            state.prompt?.let { prompt ->
                item {
                    SectionTitle(title = "Prompt 摘要")
                    Text("scene=${prompt.scene} · task=${prompt.taskType} · mode=${prompt.mode}")
                    prompt.requestId?.let { Text("requestId=$it") }
                    Text(prompt.promptExcerpt)
                }
            }
            state.retrieval?.let { retrieval ->
                item {
                    SectionTitle(title = "检索摘要")
                    Text("profile=${retrieval.profile} · query=${retrieval.querySummary}")
                    retrieval.requestId?.let { Text("requestId=$it") }
                    Text("source=${retrieval.selectedSources.joinToString()}")
                    Text("显示记忆=${retrieval.displayedMemoryIds.joinToString().ifBlank { "无" }}")
                    Text("隐藏上下文=${retrieval.hiddenContextFiles.joinToString().ifBlank { "无" }}")
                    Text("命中文件=${retrieval.retrievedFiles.joinToString().ifBlank { "无" }}")
                }
                items(retrieval.topMatches) { match ->
                    Text(
                        "${match.sourceType} · ${match.id} · score=${"%.3f".format(match.score)} · displayable=${match.displayable}",
                    )
                }
            }
            state.session?.let { session ->
                item {
                    SectionTitle(title = "会话摘要")
                    Text("provider=${session.providerId} · model=${session.modelId}")
                    session.requestId?.let { Text("requestId=$it") }
                    Text("sessionId=${session.sessionId ?: "未建立"}")
                    if (session.lastError != null) {
                        Text("lastError=${session.lastError}")
                    }
                }
            }
            state.persona?.let { persona ->
                item {
                    SectionTitle(title = "Persona 文件")
                    Text("目录：${persona.root}")
                }
                items(persona.files) { file ->
                    Text("${file.file} · exists=${file.exists} · bytes=${file.bytes}")
                }
            }
        }
    }
}
