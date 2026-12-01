package app.getmuw.wear

import android.content.Context
import app.getmuw.wear.core.Texts
import java.util.Locale

/**
 * The watch's texts in the watch's language (TASK-527 part A2): the Apple
 * Watch's tables and the Wear OS app's own, copied into the assets by
 * app/build.gradle.kts. English when the app has no table for the language.
 */
object WearTexts {
    @Volatile
    private var texts: Texts? = null

    fun load(context: Context): Texts {
        texts?.let { return it }
        val language = Texts.language(Locale.getDefault().language)
        val assets = context.assets
        fun read(name: String): String =
            runCatching { assets.open("texts/$name").bufferedReader().use { it.readText() } }.getOrDefault("")
        return Texts.of(read("watch-$language.strings"), read("wear-$language.strings")).also { texts = it }
    }
}
