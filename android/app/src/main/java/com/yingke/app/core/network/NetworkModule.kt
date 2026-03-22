package com.yingke.app.core.network

import com.yingke.app.BuildConfig
import dagger.Binds
import dagger.Module
import dagger.Provides
import dagger.hilt.InstallIn
import dagger.hilt.components.SingletonComponent
import javax.inject.Singleton
import okhttp3.OkHttpClient
import okhttp3.logging.HttpLoggingInterceptor
import retrofit2.Retrofit
import retrofit2.converter.gson.GsonConverterFactory

@Module
@InstallIn(SingletonComponent::class)
object NetworkModule {
    @Provides
    @Singleton
    fun provideOkHttpClient(): OkHttpClient {
        val logging = HttpLoggingInterceptor().apply {
            level = if (BuildConfig.DEBUG) {
                HttpLoggingInterceptor.Level.BASIC
            } else {
                HttpLoggingInterceptor.Level.NONE
            }
        }

        return OkHttpClient.Builder()
            .addInterceptor(logging)
            .build()
    }

    @Provides
    @Singleton
    fun provideRetrofit(okHttpClient: OkHttpClient): Retrofit {
        return Retrofit.Builder()
            .baseUrl(BuildConfig.BRIDGE_BASE_URL)
            .client(okHttpClient)
            .addConverterFactory(GsonConverterFactory.create())
            .build()
    }

    @Provides
    @Singleton
    fun provideBridgeApiService(retrofit: Retrofit): BridgeApiService {
        return retrofit.create(BridgeApiService::class.java)
    }
}

@Module
@InstallIn(SingletonComponent::class)
abstract class GatewayBindingModule {
    @Binds
    @Singleton
    abstract fun bindUserAiGateway(gateway: BridgeAiGateway): UserAiGateway

    @Binds
    @Singleton
    abstract fun bindMaintainerGateway(gateway: BridgeAiGateway): MaintainerGateway
}
