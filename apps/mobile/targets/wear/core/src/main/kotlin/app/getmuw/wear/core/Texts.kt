package app.getmuw.wear.core

/**
 * The watch's texts by their English (TASK-527 part A2), as the Apple
 * Watch's `tr` reads them (ADR-0172): the files are Apple's
 * Localizable.strings, `"English" = "Translation";` a line, with comments.
 * The Wear OS app reads the Apple Watch's files (written from the app's
 * tables by scripts/watch-texts.sh) and its own texts/<language>.strings.
 */
class Texts(private val table: Map<String, String>) {
    /** `english` in the table's language; English when it has none. */
    fun tr(english: String): String = table[english] ?: english

    /** The English texts the table has. */
    val keys: Set<String> get() = table.keys

    companion object {
        /** The languages of the app's tables, English first. */
        val LANGUAGES = listOf("en", "it", "de", "fr", "es")

        /** The texts of `files`, a later file winning on the same key. */
        fun of(vararg files: String): Texts = Texts(files.fold(emptyMap()) { all, text -> all + parse(text) })

        /** The pairs of a .strings file; throws on a line it cannot read. */
        fun parse(text: String): Map<String, String> {
            val pairs = LinkedHashMap<String, String>()
            val reader = StringsReader(text)
            while (true) {
                reader.skip()
                if (reader.done()) return pairs
                val key = reader.quoted()
                reader.skip()
                reader.expect('=')
                reader.skip()
                val value = reader.quoted()
                reader.skip()
                reader.expect(';')
                pairs[key] = value
            }
        }

        /** The language of the table for `language` (a locale's "it"); English
         * when the app has none. */
        fun language(language: String): String = language.lowercase().takeIf { it in LANGUAGES } ?: "en"
    }
}

private class StringsReader(private val text: String) {
    private var at = 0

    fun done() = at >= text.length

    /** Spaces and comments. */
    fun skip() {
        while (at < text.length) {
            when {
                text[at].isWhitespace() -> at++
                text.startsWith("/*", at) -> {
                    val end = text.indexOf("*/", at + 2)
                    require(end >= 0) { "unfinished comment" }
                    at = end + 2
                }
                text.startsWith("//", at) -> {
                    val end = text.indexOf('\n', at)
                    at = if (end < 0) text.length else end + 1
                }
                else -> return
            }
        }
    }

    fun expect(char: Char) {
        require(at < text.length && text[at] == char) { "expected '$char' at $at" }
        at++
    }

    fun quoted(): String {
        expect('"')
        val out = StringBuilder()
        while (true) {
            require(at < text.length) { "unfinished text" }
            val char = text[at++]
            when (char) {
                '"' -> return out.toString()
                '\\' -> {
                    require(at < text.length) { "unfinished escape" }
                    when (val escaped = text[at++]) {
                        'n' -> out.append('\n')
                        't' -> out.append('\t')
                        else -> out.append(escaped)
                    }
                }
                else -> out.append(char)
            }
        }
    }
}
