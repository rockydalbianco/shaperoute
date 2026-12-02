// The Wear OS app of MuW (TASK-527, ADR-0423). Part A2: the sports, the
// countdown, the workout with Health Services (GPS, heart rate, calories)
// kept alive by a foreground service with an Ongoing Activity, the numbers
// and the summary. The Data Layer to the phone comes with part A3.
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

    sourceSets["main"].java.srcDir(rootDir.resolve("phone/protocol"))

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
    implementation("androidx.health:health-services-client:1.1.0")
    implementation("androidx.wear:wear-ongoing:1.1.0")
    // The Data Layer to MuW on the phone (part A3; approved 2026-12-01).
    implementation("com.google.android.gms:play-services-wearable:19.0.0")
    testImplementation(kotlin("test"))
}

// The files the app shares with the Apple Watch, copied into its assets at
// each build: the sport table and the texts (TASK-527 part A2), so the two
// watches cannot drift apart. Its own texts are in targets/wear/texts.
val watchDir = rootDir.resolve("../watch")
val sharedAssets = layout.buildDirectory.dir("generated/sharedAssets")
val copySharedAssets by tasks.registering(Sync::class) {
    from(watchDir.resolve("Core/Sources/WatchCore/Resources/sports.json"))
    from(watchDir) {
        include("*.lproj/Localizable.strings")
        eachFile { path = "texts/watch-${relativePath.segments.first().removeSuffix(".lproj")}.strings" }
        includeEmptyDirs = false
    }
    from(rootDir.resolve("texts")) {
        include("*.strings")
        eachFile { path = "texts/wear-$name" }
    }
    into(sharedAssets)
}
android.sourceSets["main"].assets.srcDir(sharedAssets)

// The routes to try the guide with (part B2): the phone's routes of the
// Apple Watch's routes.json, in the debug build only. The release build has
// none: its routes come from the phone.
val tryAssets = layout.buildDirectory.dir("generated/tryAssets")
val copyTryRoutes by tasks.registering(Sync::class) {
    from(watchDir.resolve("Core/Fixtures/routes.json")) { rename { "try-routes.json" } }
    into(tryAssets)
}
android.sourceSets["debug"].assets.srcDir(tryAssets)

// The brand yellow, the route's colour, read from the app's tokens
// (src/theme/tokens.ts, `accent`) at each build: no colour by hand here.
val brandRes = layout.buildDirectory.dir("generated/brandRes")
val brandColors by tasks.registering {
    val tokens = rootDir.resolve("../../src/theme/tokens.ts")
    inputs.file(tokens)
    outputs.dir(brandRes)
    doLast {
        val accent = Regex("""accent:\s*"(#[0-9A-Fa-f]{6})"""").find(tokens.readText())?.groupValues?.get(1)
            ?: error("no accent in ${tokens.path}")
        val file = brandRes.get().file("values/brand.xml").asFile
        file.parentFile.mkdirs()
        file.writeText(
            "<?xml version=\"1.0\" encoding=\"utf-8\"?>\n" +
                "<!-- Generated from src/theme/tokens.ts by app/build.gradle.kts. -->\n" +
                "<resources>\n    <color name=\"route\">$accent</color>\n</resources>\n",
        )
    }
}
android.sourceSets["main"].res.srcDir(brandRes)
tasks.named("preBuild") { dependsOn(copySharedAssets, copyTryRoutes, brandColors) }

tasks.withType<Test>().configureEach {
    useJUnitPlatform()
    systemProperty("watchDir", watchDir.canonicalPath)
}
