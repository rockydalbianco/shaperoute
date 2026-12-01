// The Wear OS app of MuW (TASK-527, ADR-0423). Part A1 is only the shell:
// one screen that says the app runs, built with Compose for Wear OS on top
// of WearCore. Health Services, the Data Layer and Ongoing Activity come
// with parts A2 and A3.
//
// The application id is the phone app's (app.getmuw.android): the Data
// Layer only joins apps with the same package and the same signing key.

buildscript {
    // The Compose compiler at the build's Kotlin version: the root project
    // sets `kotlinVersion` (targets/wear/build.gradle.kts here, Expo's
    // `expo-root-project` in the phone's build).
    val kotlinVersion = rootProject.extra["kotlinVersion"] as String
    repositories {
        mavenCentral()
    }
    dependencies {
        classpath(
            "org.jetbrains.kotlin.plugin.compose:" +
                "org.jetbrains.kotlin.plugin.compose.gradle.plugin:$kotlinVersion",
        )
    }
}

plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

apply(plugin = "org.jetbrains.kotlin.plugin.compose")

android {
    namespace = "app.getmuw.wear"
    compileSdk = 36

    defaultConfig {
        applicationId = "app.getmuw.android"
        // Wear OS 4 and later (ADR-0423).
        minSdk = 33
        targetSdk = 36
        versionCode = 1
        versionName = "0.1.0"
    }

    buildFeatures {
        compose = true
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
}

kotlin {
    jvmToolchain(17)
}

dependencies {
    implementation(project(":wear-core"))
    implementation("androidx.activity:activity-compose:1.10.1")
    implementation("androidx.wear.compose:compose-material3:1.5.0")
}
