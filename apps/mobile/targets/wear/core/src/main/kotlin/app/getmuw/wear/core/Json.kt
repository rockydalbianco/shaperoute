package app.getmuw.wear.core

/**
 * JSON for the messages of the Data Layer (TASK-527 part A1, ADR-0423):
 * the phone sends a message as the bytes of a JSON object, and the watch
 * answers the same way. No library: a message is small, and the core runs
 * on any JVM.
 *
 * Values are what WatchConnectivity gives the Apple Watch: an object is a
 * `Map<String, Any?>` (a key with JSON null is there, with the value null),
 * a list is a `List<Any?>`, a number is a `Long` when written without a
 * fraction or an exponent and a `Double` otherwise, then `String` and
 * `Boolean`.
 */
object Json {
    /** The value in `text`; throws [JsonException] when it is not JSON. */
    fun parse(text: String): Any? {
        val reader = Reader(text)
        reader.space()
        val value = reader.value()
        reader.space()
        if (!reader.done()) {
            throw JsonException("text after the value at ${reader.at}")
        }
        return value
    }

    /** `value` as JSON text, the keys in the order of the map. */
    fun write(value: Any?): String = StringBuilder().also { write(value, it) }.toString()

    private fun write(value: Any?, out: StringBuilder) {
        when (value) {
            null -> out.append("null")
            is Boolean -> out.append(value)
            is Int, is Long -> out.append(value)
            is Number -> {
                val real = value.toDouble()
                require(real.isFinite()) { "JSON has no $real" }
                if (real == Math.rint(real) && Math.abs(real) < 1e15) {
                    out.append(real.toLong())
                } else {
                    out.append(real)
                }
            }
            is String -> string(value, out)
            is Map<*, *> -> {
                out.append('{')
                var first = true
                for ((key, item) in value) {
                    if (!first) out.append(',')
                    first = false
                    string(key as String, out)
                    out.append(':')
                    write(item, out)
                }
                out.append('}')
            }
            is List<*> -> {
                out.append('[')
                value.forEachIndexed { index, item ->
                    if (index > 0) out.append(',')
                    write(item, out)
                }
                out.append(']')
            }
            else -> throw IllegalArgumentException("not a JSON value: ${value::class}")
        }
    }

    private fun string(text: String, out: StringBuilder) {
        out.append('"')
        for (char in text) {
            when {
                char == '"' -> out.append("\\\"")
                char == '\\' -> out.append("\\\\")
                char == '\n' -> out.append("\\n")
                char == '\r' -> out.append("\\r")
                char == '\t' -> out.append("\\t")
                char < ' ' -> out.append("\\u%04x".format(char.code))
                else -> out.append(char)
            }
        }
        out.append('"')
    }

    private class Reader(private val text: String) {
        var at = 0

        fun done() = at >= text.length

        fun space() {
            while (at < text.length && text[at] in " \t\n\r") at++
        }

        fun value(): Any? {
            if (done()) throw JsonException("no value at $at")
            return when (val char = text[at]) {
                '{' -> objectValue()
                '[' -> listValue()
                '"' -> stringValue()
                't' -> word("true", true)
                'f' -> word("false", false)
                'n' -> word("null", null)
                else -> if (char == '-' || char in '0'..'9') {
                    numberValue()
                } else {
                    throw JsonException("unexpected '$char' at $at")
                }
            }
        }

        private fun word(word: String, value: Any?): Any? {
            if (!text.startsWith(word, at)) throw JsonException("unexpected text at $at")
            at += word.length
            return value
        }

        private fun objectValue(): Map<String, Any?> {
            at++
            val fields = LinkedHashMap<String, Any?>()
            space()
            if (!done() && text[at] == '}') {
                at++
                return fields
            }
            while (true) {
                space()
                if (done() || text[at] != '"') throw JsonException("no key at $at")
                val key = stringValue()
                space()
                expect(':')
                space()
                fields[key] = value()
                space()
                if (done()) throw JsonException("unfinished object")
                when (text[at]) {
                    ',' -> at++
                    '}' -> {
                        at++
                        return fields
                    }
                    else -> throw JsonException("unexpected '${text[at]}' at $at")
                }
            }
        }

        private fun listValue(): List<Any?> {
            at++
            val items = ArrayList<Any?>()
            space()
            if (!done() && text[at] == ']') {
                at++
                return items
            }
            while (true) {
                space()
                items.add(value())
                space()
                if (done()) throw JsonException("unfinished list")
                when (text[at]) {
                    ',' -> at++
                    ']' -> {
                        at++
                        return items
                    }
                    else -> throw JsonException("unexpected '${text[at]}' at $at")
                }
            }
        }

        private fun stringValue(): String {
            at++
            val out = StringBuilder()
            while (true) {
                if (done()) throw JsonException("unfinished string")
                val char = text[at++]
                when {
                    char == '"' -> return out.toString()
                    char == '\\' -> {
                        if (done()) throw JsonException("unfinished escape")
                        when (val escaped = text[at++]) {
                            '"', '\\', '/' -> out.append(escaped)
                            'b' -> out.append('\b')
                            'f' -> out.append('\u000C')
                            'n' -> out.append('\n')
                            'r' -> out.append('\r')
                            't' -> out.append('\t')
                            'u' -> {
                                if (at + 4 > text.length) throw JsonException("short \\u at $at")
                                val code = text.substring(at, at + 4).toIntOrNull(16)
                                    ?: throw JsonException("bad \\u at $at")
                                out.append(code.toChar())
                                at += 4
                            }
                            else -> throw JsonException("bad escape at $at")
                        }
                    }
                    char < ' ' -> throw JsonException("control character in a string at $at")
                    else -> out.append(char)
                }
            }
        }

        private fun numberValue(): Number {
            val start = at
            if (text[at] == '-') at++
            digits()
            var whole = true
            if (!done() && text[at] == '.') {
                whole = false
                at++
                digits()
            }
            if (!done() && (text[at] == 'e' || text[at] == 'E')) {
                whole = false
                at++
                if (!done() && (text[at] == '+' || text[at] == '-')) at++
                digits()
            }
            val written = text.substring(start, at)
            if (whole) {
                written.toLongOrNull()?.let { return it }
            }
            return written.toDoubleOrNull() ?: throw JsonException("bad number at $start")
        }

        private fun digits() {
            val start = at
            while (!done() && text[at] in '0'..'9') at++
            if (at == start) throw JsonException("no digits at $start")
        }

        private fun expect(char: Char) {
            if (done() || text[at] != char) throw JsonException("expected '$char' at $at")
            at++
        }
    }
}

/** Text that is not JSON. */
class JsonException(message: String) : Exception(message)
