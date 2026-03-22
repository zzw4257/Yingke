package com.yingke.app.feature.onboarding

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import com.yingke.app.core.ui.FixedPrimaryActionBar
import com.yingke.app.core.ui.SectionTitle
import com.yingke.app.core.ui.YingkeChip
import com.yingke.app.core.ui.YingkeFocusScaffold

@Composable
fun OnboardingScreen(
    onStart: () -> Unit,
) {
    YingkeFocusScaffold(
        title = "开启连接",
        onBack = null,
        fixedBottom = {
            FixedPrimaryActionBar(
                label = "开始我们的记忆",
                onClick = onStart,
            )
        },
    ) { paddingValues: PaddingValues ->
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(paddingValues)
                .padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(24.dp),
        ) {
            SectionTitle(
                title = "每一段关系都有独一无二的纹理",
                subtitle = "先从称呼与关系开始，让映刻以后说出的每一句回应都更像你们之间的那种语气。",
            )
            Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                Text("定义你们的关系", style = MaterialTheme.typography.titleLarge)
                YingkeChip(label = "重要朋友", selected = true)
                YingkeChip(label = "伴侣", selected = false)
                YingkeChip(label = "家人", selected = false)
            }
            Text(
                text = "在这里，我们先定义关系，再让记忆慢慢长出来。你给出的每一个线索，都会成为日后回应里更贴近现实的部分。",
                style = MaterialTheme.typography.bodyLarge,
            )
        }
    }
}
