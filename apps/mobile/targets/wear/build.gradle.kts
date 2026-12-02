// The plugins of both modules, with their versions in one place. The
// Compose compiler is not here: app/build.gradle.kts puts it on its own
// classpath at `kotlinVersion`, as expo-modules-core does, so the same file
// works in the phone's build, where Expo's root plugin sets that version.

plugins {
    id("com.android.application") version "8.12.0" apply false
    id("org.jetbrains.kotlin.jvm") version "2.1.20" apply false
    id("org.jetbrains.kotlin.android") version "2.1.20" apply false
}

// React Native 0.86's Kotlin, as `expo-root-project` sets it in the phone's
// build.
extra["kotlinVersion"] = "2.1.20"
