package com.yingke.app.feature.states

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import androidx.navigation.NavHostController
import com.yingke.app.core.model.YingkeSnapshot
import com.yingke.app.core.navigation.YingkeRoutes
import com.yingke.app.core.ui.LoadingStateCard
import com.yingke.app.core.ui.PermissionPromptPanel
import com.yingke.app.core.ui.StateCard
import com.yingke.app.core.ui.YingkeDetailScaffold

@Composable
fun StatesGalleryScreen(
    navController: NavHostController,
    snapshot: YingkeSnapshot,
) {
    YingkeDetailScaffold(
        title = "原型状态页",
        onBack = navController::navigateUp,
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
                StateCard(
                    title = "映刻空态",
                    body = "当你还没有和这段关系建立新的聊天线时，映刻会保持安静，只在你准备好的时候接住你。",
                    primaryLabel = "开始第一段映刻",
                    onPrimaryClick = { navController.navigate(YingkeRoutes.MainYingke) },
                )
            }
            item {
                LoadingStateCard(
                    title = "映刻加载态",
                    body = "打字与记忆检索并行出现。",
                )
            }
            item {
                StateCard(
                    title = "映刻失败 / 无结果",
                    body = "这可能是因为当前输入过于抽象，或者本地记忆里没有足够相近的线索。",
                    primaryLabel = "重试",
                    secondaryLabel = "换一种说法",
                    isError = true,
                    onPrimaryClick = {},
                    onSecondaryClick = {},
                )
            }
            item {
                StateCard(
                    title = "记忆空态",
                    body = "暂时还没有共同记忆被整理成胶囊。开始记录的第一段关系动作，也许就发生在此刻。",
                    primaryLabel = "开始记录",
                    onPrimaryClick = { navController.navigate(YingkeRoutes.MemoryNew) },
                )
            }
            item {
                PermissionPromptPanel(
                    title = "记忆权限态",
                    body = "为了更好地保存这段记忆，映刻需要访问相册与麦克风。音频只作为记忆素材，不会被用作语音人格主流程。",
                    items = snapshot.permissionItems.take(2),
                    primaryLabel = "前往设置开启",
                    onPrimaryClick = {},
                )
            }
            item {
                StateCard(
                    title = "关系空态",
                    body = "目前关于这段关系的记忆还不够丰富，继续聊天或补充记忆，会让画像慢慢长出来。",
                    primaryLabel = "去补充记忆",
                    onPrimaryClick = { navController.navigate(YingkeRoutes.MainMemory) },
                )
            }
            item {
                StateCard(
                    title = "关系失败态",
                    body = "这次的关系画像没有成功整理出来，可能是记忆线索太少，或分析过程被打断。",
                    primaryLabel = "重新分析",
                    isError = true,
                    onPrimaryClick = {},
                )
            }
            item {
                StateCard(
                    title = "模拟开口失败态",
                    body = "分析失败时需要保留草稿，避免重新输入。",
                    primaryLabel = "再次生成",
                    secondaryLabel = "返回修改",
                    isError = true,
                    onPrimaryClick = {},
                    onSecondaryClick = { navController.navigateUp() },
                )
            }
        }
    }
}
