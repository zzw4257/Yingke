package com.yingke.app

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.material3.Surface
import androidx.compose.ui.Modifier
import com.yingke.app.core.designsystem.YingkeTheme
import com.yingke.app.core.navigation.YingkeApp
import dagger.hilt.android.AndroidEntryPoint

@AndroidEntryPoint
class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContent {
            YingkeTheme {
                Surface(modifier = Modifier.fillMaxSize()) {
                    YingkeApp()
                }
            }
        }
    }
}
