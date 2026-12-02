package app.getmuw.wearlink

import android.content.Context
import android.net.Uri
import com.google.android.gms.tasks.Tasks
import com.google.android.gms.wearable.DataItem
import com.google.android.gms.wearable.DataMapItem
import com.google.android.gms.wearable.Wearable
import org.json.JSONObject
import java.io.File

/**
 * The files the watch sends (TASK-527 part B3: a finished workout), kept as
 * react-native-watch-connectivity keeps the Apple Watch's: copied into the
 * app's documents (FilesReceived/), queued until the app says it is done
 * with each (getQueuedFiles / dequeueFile), so a file that came with the
 * app closed is still there at its next start. Shared by the module and
 * WearFilesService. Blocking: never on the main thread.
 */
object WearFiles {
    private const val DIR = "FilesReceived"
    private const val QUEUE = "wear-link-files.json"

    /** Told of each file kept while the app runs (the module's event). */
    @Volatile
    var onKept: ((Map<String, Any?>) -> Unit)? = null

    /** Keeps the file of `item`, lets the item go, and tells `onKept`. */
    @Synchronized
    fun keep(context: Context, item: DataItem) {
        val id = item.uri.path?.let { WearLinkProtocol.fileId(it) } ?: return
        val map = DataMapItem.fromDataItem(item).dataMap
        val asset = map.getAsset(WearLinkProtocol.FILE_ASSET) ?: return
        val queue = read(context)
        if (!queue.has(id)) {
            val bytes = Tasks.await(Wearable.getDataClient(context).getFdForAsset(asset))
                .inputStream.use { it.readBytes() }
            val file = File(File(context.filesDir, DIR).apply { mkdirs() }, "$id.json")
            file.writeBytes(bytes)
            val metadata = map.getString(WearLinkProtocol.FILE_METADATA)?.let { runCatching { JSONObject(it) }.getOrNull() } ?: JSONObject()
            val entry = JSONObject()
                .put("id", id)
                .put("timestamp", map.getLong(WearLinkProtocol.TIME_KEY))
                .put("url", Uri.fromFile(file).toString())
                .put("metadata", metadata)
            queue.put(id, entry)
            write(context, queue)
            onKept?.invoke(WearLinkModule.fields(entry.toString()) ?: emptyMap())
        }
        Wearable.getDataClient(context).deleteDataItems(item.uri)
    }

    /** The files not yet done with, by id. */
    @Synchronized
    fun queued(context: Context): Map<String, Any?> = WearLinkModule.fields(read(context).toString()) ?: emptyMap()

    /** Files done with: not given again. */
    @Synchronized
    fun dequeue(context: Context, ids: List<String>) {
        val queue = read(context)
        ids.forEach { queue.remove(it) }
        write(context, queue)
    }

    private fun read(context: Context): JSONObject =
        runCatching { JSONObject(File(context.filesDir, QUEUE).readText()) }.getOrDefault(JSONObject())

    private fun write(context: Context, queue: JSONObject) {
        File(context.filesDir, QUEUE).writeText(queue.toString())
    }
}
