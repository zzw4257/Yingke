package com.yingke.app.feature.relationship

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import androidx.navigation.NavHostController
import com.yingke.app.core.designsystem.YingkeColors
import com.yingke.app.core.model.AsyncStatus
import com.yingke.app.core.model.YingkeSnapshot
import com.yingke.app.core.navigation.MainDestination
import com.yingke.app.core.navigation.YingkeRoutes
import com.yingke.app.core.navigation.currentMainDestination
import com.yingke.app.core.navigation.navigateToMain
import com.yingke.app.core.ui.FixedPrimaryActionBar
import com.yingke.app.core.ui.InsightCard
import com.yingke.app.core.ui.SectionTitle
import com.yingke.app.core.ui.SimulationScenarioCard
import com.yingke.app.core.ui.YingkeChip
import com.yingke.app.core.ui.YingkeDetailScaffold
import com.yingke.app.core.ui.YingkeMainScaffold

@Composable
fun RelationshipScreen(
    navController: NavHostController,
    snapshot: YingkeSnapshot,
) {
    val selected = currentMainDestination(navController) ?: MainDestination.RELATIONSHIP

    YingkeMainScaffold(
        selectedDestination = selected,
        onNavigate = navController::navigateToMain,
        title = "关系",
        subtitle = "关系画像与修复工具",
    ) { paddingValues: PaddingValues ->
        LazyColumn(
            modifier = Modifier
                .fillMaxSize()
                .padding(paddingValues)
                .padding(horizontal = 16.dp),
            contentPadding = PaddingValues(vertical = 16.dp),
            verticalArrangement = Arrangement.spacedBy(16.dp),
        ) {
            item {
                Card(
                    colors = CardDefaults.cardColors(containerColor = YingkeColors.BrandInk),
                ) {
                    Column(
                        modifier = Modifier.padding(16.dp),
                        verticalArrangement = Arrangement.spacedBy(8.dp),
                    ) {
                        Text(
                            text = snapshot.relationship.summary,
                            style = MaterialTheme.typography.titleLarge,
                            color = YingkeColors.SurfaceCard,
                        )
                        Text(
                            text = "已共同走过 ${snapshot.relationship.daysTogether} 天",
                            style = MaterialTheme.typography.bodyLarge,
                            color = YingkeColors.SurfaceCard,
                        )
                        Text(
                            text = snapshot.relationship.styleSummary,
                            style = MaterialTheme.typography.bodyMedium,
                            color = YingkeColors.AccentApricotSoft,
                        )
                    }
                }
            }
            item {
                SectionTitle(
                    title = "关系洞察",
                    subtitle = "把记忆里稳定重复出现的互动纹理，整理成更可用的关系线索。",
                )
            }
            items(snapshot.insights) { insight ->
                InsightCard(
                    insight = insight,
                    onClick = {
                        if (insight.cta != null) {
                            navController.navigate(YingkeRoutes.Simulation)
                        }
                    },
                )
            }
            item {
                Card(colors = CardDefaults.cardColors(containerColor = YingkeColors.SurfaceCard)) {
                    Column(
                        modifier = Modifier.padding(16.dp),
                        verticalArrangement = Arrangement.spacedBy(12.dp),
                    ) {
                        Text("模拟开口练习", style = MaterialTheme.typography.titleMedium)
                        Text(
                            text = "当你不确定怎么说才更像你们之间的语气时，先在这里练一遍。",
                            style = MaterialTheme.typography.bodyLarge,
                        )
                        Button(onClick = { navController.navigate(YingkeRoutes.Simulation) }) {
                            Text("进入练习")
                        }
                    }
                }
            }
        }
    }
}

@Composable
fun SimulationScreen(
    snapshot: YingkeSnapshot,
    onBack: () -> Unit,
    onDraftChange: (String) -> Unit,
    onSubmit: () -> Unit,
) {
    YingkeDetailScaffold(
        title = "模拟开口",
        onBack = onBack,
        bottomBar = {
            FixedPrimaryActionBar(
                label = if (snapshot.simulationResult.status == AsyncStatus.LOADING) "正在生成..." else "查看模拟反馈",
                enabled = snapshot.simulationResult.status != AsyncStatus.LOADING,
                onClick = onSubmit,
            )
        },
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
                SimulationScenarioCard(snapshot.simulationScenario)
            }
            item {
                OutlinedTextField(
                    modifier = Modifier.fillMaxWidth(),
                    value = snapshot.simulationScenario.draft,
                    onValueChange = onDraftChange,
                    minLines = 5,
                    label = { Text("准备说出口的话") },
                )
            }
            item {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text("建议表达", style = MaterialTheme.typography.titleMedium)
                    snapshot.suggestedPhrases.forEach { phrase ->
                        YingkeChip(label = phrase, selected = false)
                    }
                }
            }
            if (snapshot.simulationResult.status == AsyncStatus.FAILED) {
                item {
                    com.yingke.app.core.ui.StateCard(
                        title = "这次模拟没有顺利完成",
                        body = "草稿已经保留，你可以直接重试，或者先调整一下表达再继续。",
                        primaryLabel = "重新生成",
                        secondaryLabel = "返回修改",
                        isError = true,
                        onPrimaryClick = onSubmit,
                        onSecondaryClick = onBack,
                    )
                }
            }
        }
    }
}

@Composable
fun SimulationResultScreen(
    snapshot: YingkeSnapshot,
    onBack: () -> Unit,
    onRetry: () -> Unit,
) {
    YingkeDetailScaffold(
        title = "模拟反馈",
        onBack = onBack,
    ) { paddingValues ->
        if (snapshot.simulationResult.status == AsyncStatus.LOADING) {
            com.yingke.app.core.ui.LoadingStateCard(
                modifier = Modifier
                    .padding(paddingValues)
                    .padding(16.dp),
                title = "正在生成模拟反馈",
                body = "会结合当前场景、建议表达和相关记忆整理一个更稳的开口方向。",
            )
            return@YingkeDetailScaffold
        }

        if (snapshot.simulationResult.status == AsyncStatus.FAILED) {
            com.yingke.app.core.ui.StateCard(
                modifier = Modifier
                    .padding(paddingValues)
                    .padding(16.dp),
                title = "模拟反馈暂时不可用",
                body = snapshot.simulationResult.cautions.firstOrNull() ?: "这次分析没有顺利完成。",
                primaryLabel = "重新生成",
                secondaryLabel = "返回修改",
                isError = true,
                onPrimaryClick = onRetry,
                onSecondaryClick = onBack,
            )
            return@YingkeDetailScaffold
        }

        LazyColumn(
            modifier = Modifier
                .fillMaxSize()
                .padding(paddingValues)
                .padding(horizontal = 16.dp),
            contentPadding = PaddingValues(vertical = 16.dp),
            verticalArrangement = Arrangement.spacedBy(16.dp),
        ) {
            item {
                Card(colors = CardDefaults.cardColors(containerColor = YingkeColors.BrandInk)) {
                    Column(
                        modifier = Modifier.padding(16.dp),
                        verticalArrangement = Arrangement.spacedBy(8.dp),
                    ) {
                        Text(
                            text = snapshot.simulationResult.sceneLabel,
                            style = MaterialTheme.typography.headlineSmall,
                            color = YingkeColors.SurfaceCard,
                        )
                        Text(
                            text = snapshot.simulationResult.possibleResponse,
                            style = MaterialTheme.typography.bodyLarge,
                            color = YingkeColors.SurfaceCard,
                        )
                    }
                }
            }
            item {
                SectionTitle(title = "建议表达")
                Text(snapshot.simulationResult.suggestedExpression, style = MaterialTheme.typography.bodyLarge)
            }
            items(snapshot.simulationResult.adjustmentDirections + snapshot.simulationResult.cautions) { point ->
                InsightCard(
                    insight = com.yingke.app.core.model.Insight(
                        id = point,
                        title = "反馈",
                        body = point,
                    ),
                )
            }
            items(snapshot.simulationResult.insertedMemoryIds) { memoryId ->
                snapshot.memories.firstOrNull { it.id == memoryId }?.let { memory ->
                    com.yingke.app.core.ui.MemoryCapsuleCard(
                        memory = memory,
                        mode = com.yingke.app.core.model.MemoryCardMode.DETAIL_PREVIEW,
                    )
                }
            }
        }
    }
}
