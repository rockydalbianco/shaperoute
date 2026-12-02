package app.getmuw.wear.core

import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertFailsWith

class JsonTest {
    @Test
    fun valuesAreReadWithTheirTypes() {
        val value = Json.parse("""{"a":1,"b":1.5,"c":-2e3,"d":true,"e":null,"f":["x",{}],"g":"é\nè"}""")
        assertEquals(
            mapOf("a" to 1L, "b" to 1.5, "c" to -2000.0, "d" to true, "e" to null, "f" to listOf("x", emptyMap<String, Any?>()), "g" to "é\nè"),
            value,
        )
    }

    @Test
    fun whatIsWrittenIsReadBack() {
        val value = mapOf("t" to "a\"b\\c\u0001", "n" to 250.0, "r" to 0.25, "l" to listOf(1L, null, false))
        val text = Json.write(value)
        assertEquals("""{"t":"a\"b\\c\u0001","n":250,"r":0.25,"l":[1,null,false]}""", text)
        assertEquals(mapOf("t" to "a\"b\\c\u0001", "n" to 250L, "r" to 0.25, "l" to listOf(1L, null, false)), Json.parse(text))
    }

    @Test
    fun brokenTextIsRefused() {
        for (text in listOf("", "{", "[1,]", "{\"a\" 1}", "01x", "\"open", "tru", "{} {}")) {
            assertFailsWith<JsonException>(text) { Json.parse(text) }
        }
    }
}
