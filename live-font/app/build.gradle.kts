plugins {
    id("com.android.application")
}

android {
    namespace = "com.nitesh.livefont"
    compileSdk = 34

    defaultConfig {
        applicationId = "com.nitesh.livefont"
        minSdk = 24
        targetSdk = 34
        versionCode = 2
        versionName = "2.0"
    }

    buildTypes {
        release {
            isMinifyEnabled = true
            isShrinkResources = true
            proguardFiles(
                getDefaultProguardFile("proguard-android-optimize.txt"),
                "proguard-rules.pro"
            )
            signingConfig = signingConfigs.getByName("debug")
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
}

dependencies {
    // ZERO external dependencies -> ultra-tiny (~20-30 KB) Play-Protect-safe APK
}
