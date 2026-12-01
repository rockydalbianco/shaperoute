// The Wear OS app of MuW (TASK-527, ADR-0423) as a Gradle build of its own:
// `./gradlew :wear-core:test` and `./gradlew :wear-app:assembleDebug` run here with no
// prebuild, no node_modules and no phone app. The versions are the ones of
// React Native 0.86 (AGP 8.12, Kotlin 2.1.20, Gradle 9.3.1), so the same
// modules can later join the phone's Android build (plugins/withWearApp.js).

pluginManagement {
    repositories {
        google()
        mavenCentral()
        gradlePluginPortal()
    }
}

dependencyResolutionManagement {
    repositoriesMode.set(RepositoriesMode.FAIL_ON_PROJECT_REPOS)
    repositories {
        google()
        mavenCentral()
    }
}

rootProject.name = "muw-wear"

// The same project names as in the phone's Android build, where
// plugins/withWearApp.js includes these two folders.
include(":wear-core", ":wear-app")
project(":wear-core").projectDir = file("core")
project(":wear-app").projectDir = file("app")
