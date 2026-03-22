package com.yingke.app.feature.me

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import androidx.navigation.NavHostController
import com.yingke.app.core.designsystem.YingkeColors
import com.yingke.app.core.model.SettingsSection
import com.yingke.app.core.model.YingkeSnapshot
import com.yingke.app.core.navigation.MainDestination
import com.yingke.app.core.navigation.YingkeRoutes
import com.yingke.app.core.navigation.currentMainDestination
import com.yingke.app.core.navigation.navigateToMain
import com.yingke.app.core.ui.AppListItem
import com.yingke.app.core.ui.SectionTitle
import com.yingke.app.core.ui.YingkeMainScaffold

@Composable
fun MeScreen(
    navController: NavHostController,
    snapshot: YingkeSnapshot,
) {
    val selected = currentMainDestination(navController) ?: MainDestination.ME

    YingkeMainScaffold(
        selectedDestination = selected,
        onNavigate = navController::navigateToMain,
        title = "我",
        subtitle = "设置与系统入口",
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
                Card(colors = CardDefaults.cardColors(containerColor = YingkeColors.SurfaceCard)) {
                    androidx.compose.foundation.layout.Column(
                        modifier = Modifier.padding(16.dp),
                        verticalArrangement = Arrangement.spacedBy(8.dp),
                    ) {
                        Text(snapshot.relationship.displayName, style = MaterialTheme.typography.headlineMedium)
                        Text("当前连接：${snapshot.relationship.relationLabel}", style = MaterialTheme.typography.bodyLarge)
                    }
                }
            }
            items(snapshot.settingsSections) { section: SettingsSection ->
                androidx.compose.foundation.layout.Column(
                    verticalArrangement = Arrangement.spacedBy(12.dp),
                ) {
                    SectionTitle(title = section.title)
                    section.items.forEach { item ->
                        AppListItem(
                            title = item.title,
                            subtitle = item.subtitle,
                            onClick = {
                                when (item.title) {
                                    "数据与权限管理" -> navController.navigate(YingkeRoutes.DataPermissions)
                                    "关于模型与数据说明" -> navController.navigate(YingkeRoutes.AboutModelData)
                                    "原型状态页" -> navController.navigate(YingkeRoutes.States)
                                    else -> navController.navigate(YingkeRoutes.Settings)
                                }
                            },
                        )
                    }
                }
            }
        }
    }
}
