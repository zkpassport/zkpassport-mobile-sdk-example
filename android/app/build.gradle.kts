plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
    id("org.jetbrains.kotlin.plugin.compose")
}

android {
    namespace = "app.zkpassport.sdkhost"
    compileSdk = 36

    defaultConfig {
        applicationId = "app.zkpassport.sdkhost"
        minSdk = 26
        targetSdk = 36
        versionCode = 1
        versionName = "1.0"
        // The SDK's Rust library is built for 64-bit ARM only
        ndk { abiFilters += "arm64-v8a" }
    }

    buildFeatures {
        compose = true
    }

    buildTypes {
        release {
            isMinifyEnabled = true
            proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"))
            // So that it installs without a key of your own
            signingConfig = signingConfigs.getByName("debug")
        }
    }
}

kotlin {
    jvmToolchain(17)
}

dependencies {
    implementation("com.github.zkpassport.zkpassport-packages:zkpassport-sdk:mobile-sdk-v0.1.4")
    implementation(platform("androidx.compose:compose-bom:2025.05.00"))
    implementation("androidx.compose.material3:material3")
    implementation("androidx.activity:activity-compose:1.10.1")
}
