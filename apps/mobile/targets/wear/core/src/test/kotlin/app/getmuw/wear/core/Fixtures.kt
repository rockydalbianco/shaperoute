package app.getmuw.wear.core

import java.io.File

/** The JSON in apps/mobile/targets/watch/Core/Fixtures, which XCTest and the
 * phone's jest read too; core/build.gradle.kts gives its folder. */
fun fixture(name: String): Any? {
    val folder = System.getProperty("fixtures") ?: error("no fixtures folder")
    return Json.parse(File(folder, name).readText())
}

/** The cases in a list of a fixture; none when it is not one. */
fun cases(value: Any?): List<Map<*, *>> = (value as? List<*>)?.filterIsInstance<Map<*, *>>() ?: emptyList()

/** Whether two JSON values are the same, a number equal to another whatever
 * its type (250 and 250.0), as NSDictionary compares them in XCTest. */
fun sameJson(a: Any?, b: Any?): Boolean = when {
    a is Number && b is Number -> a.toDouble() == b.toDouble()
    a is Map<*, *> && b is Map<*, *> ->
        a.keys == b.keys && a.keys.all { sameJson(a[it], b[it]) }
    a is List<*> && b is List<*> ->
        a.size == b.size && a.indices.all { sameJson(a[it], b[it]) }
    else -> a == b
}
