// WearCore (TASK-527 part A1, ADR-0423): the pure Kotlin core of the Wear OS
// app, as WatchCore is the Apple Watch's (ADR-0314 A1). No Android, no
// Health Services, no Data Layer: it runs on any JVM, and its tests read
// the fixtures of apps/mobile/targets/watch/Core/Fixtures, which XCTest and
// jest read too.

plugins {
    id("org.jetbrains.kotlin.jvm")
}

kotlin {
    jvmToolchain(17)
}

dependencies {
    testImplementation(kotlin("test"))
}

tasks.test {
    useJUnitPlatform()
    systemProperty(
        "fixtures",
        rootDir.resolve("../watch/Core/Fixtures").canonicalPath,
    )
    inputs.dir(rootDir.resolve("../watch/Core/Fixtures"))
    // The sport table and the texts the Wear OS app shares with the Apple
    // Watch (part A2), and its own texts.
    systemProperty("watchDir", rootDir.resolve("../watch").canonicalPath)
    systemProperty("wearTexts", rootDir.resolve("texts").canonicalPath)
    inputs.dir(rootDir.resolve("../watch/Core/Sources/WatchCore/Resources"))
    inputs.dir(rootDir.resolve("texts"))
}
