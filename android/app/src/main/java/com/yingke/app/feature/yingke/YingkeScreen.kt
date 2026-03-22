package com.yingke.app.feature.yingke

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import androidx.navigation.NavHostController
import com.yingke.app.core.designsystem.YingkeColors
import com.yingke.app.core.model.MemoryCardMode
import com.yingke.app.core.model.YingkeSnapshot
import com.yingke.app.core.navigation.MainDestination
import com.yingke.app.core.navigation.YingkeRoutes
import com.yingke.app.core.navigation.currentMainDestination
import com.yingke.app.core.navigation.navigateToMain
import com.yingke.app.core.ui.ChatMessageBubble
import com.yingke.app.core.ui.MemoryCapsuleCard
import com.yingke.app.core.ui.RecallMemorySheet
import com.yingke.app.core.ui.SectionTitle
import com.yingke.app.core.ui.YingkeDetailScaffold
import com.yingke.app.core.ui.YingkeInputBar
import com.yingke.app.core.ui.YingkeMainScaffold

@Composable
fun YingkeScreen(
    navController: NavHostController,
    snapshot: YingkeSnapshot,
    onSendMessage: (String) -> Unit,
    onInsertMemory: (String) -> Unit,
    onRetryMessage: () -> Unit,
) {
    var draft by rememberSaveable { mutableStateOf("") }
    var showRecallSheet by rememberSaveable { mutableStateOf(false) }
    val selected = currentMainDestination(navController) ?: MainDestination.YINGKE

    YingkeMainScaffold(
        selectedDestination = selected,
        onNavigate = navController::navigateToMain,
        title = "映刻",
        subtitle = "今天也可以慢一点说",
    ) { paddingValues: PaddingValues ->
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(paddingValues),
        ) {
            LazyColumn(
                modifier = Modifier
                    .weight(1f)
                    .fillMaxWidth()
                    .padding(horizontal = 16.dp),
                contentPadding = PaddingValues(vertical = 16.dp),
                verticalArrangement = Arrangement.spacedBy(16.dp),
            ) {
                item {
                    SectionTitle(
                        title = "今日关系",
                        subtitle = snapshot.relationship.styleSummary,
                    )
                }
                items(snapshot.chatMessages) { message ->
                    ChatMessageBubble(
                        message = message,
                        attachedMemory = message.attachedMemoryId?.let { id ->
                            snapshot.memories.firstOrNull { it.id == id }
                        },
                        onRetry = if (message.status == com.yingke.app.core.model.MessageStatus.FAILED) {
                            onRetryMessage
                        } else {
                            null
                        },
                        onMemoryClick = { memoryId ->
                            navController.navigate(YingkeRoutes.memoryDetail(memoryId))
                        },
                    )
                }
                item {
                    Card(
                        colors = CardDefaults.cardColors(containerColor = YingkeColors.SurfaceCard),
                    ) {
                        Column(
                            modifier = Modifier.padding(16.dp),
                            verticalArrangement = Arrangement.spacedBy(12.dp),
                        ) {
                            Text("关系反思", style = MaterialTheme.typography.titleMedium)
                            Text(
                                text = "在关系中寻找回应，是我们对抗走向无温差感的一种方式。",
                                style = MaterialTheme.typography.bodyLarge,
                            )
                            Button(onClick = { navController.navigate(YingkeRoutes.Immersive) }) {
                                Text("开启沉浸模式")
                            }
                        }
                    }
                }
            }
            YingkeInputBar(
                modifier = Modifier.padding(horizontal = 16.dp, vertical = 12.dp),
                value = draft,
                onValueChange = { draft = it },
                onRecallClick = { showRecallSheet = true },
                onSendClick = {
                    if (draft.isNotBlank()) {
                        onSendMessage(draft)
                        draft = ""
                    }
                },
            )
        }
    }

    if (showRecallSheet) {
        RecallMemorySheet(
            memories = snapshot.recallCandidates,
            onDismiss = { showRecallSheet = false },
            onPickMemory = { memory ->
                showRecallSheet = false
                onInsertMemory(memory.id)
            },
        )
    }
}

@Composable
fun ImmersiveScreen(
    snapshot: YingkeSnapshot,
    onBack: () -> Unit,
    onSendMessage: (String) -> Unit,
) {
    var draft by rememberSaveable { mutableStateOf("") }

    YingkeDetailScaffold(
        title = "沉浸模式",
        subtitle = "此刻只保留回应与回忆",
        onBack = onBack,
    ) { paddingValues ->
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(paddingValues)
                .padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(16.dp),
        ) {
            Text(
                text = "慢一点也没关系。你可以先只说今天让你想起 TA 的那一个瞬间。",
                style = MaterialTheme.typography.bodyLarge,
            )
            snapshot.chatMessages.takeLast(2).forEach { message ->
                ChatMessageBubble(message = message)
            }
            snapshot.recallCandidates.firstOrNull()?.let { memory ->
                MemoryCapsuleCard(
                    memory = memory,
                    mode = MemoryCardMode.CHAT_INLINE,
                    onClick = {},
                )
            }
            Spacer(modifier = Modifier.height(8.dp))
            YingkeInputBar(
                value = draft,
                onValueChange = { draft = it },
                onRecallClick = {},
                onSendClick = {
                    if (draft.isNotBlank()) {
                        onSendMessage(draft)
                        draft = ""
                    }
                },
                placeholder = "只留下此刻最想说的一句话",
            )
        }
    }
}
