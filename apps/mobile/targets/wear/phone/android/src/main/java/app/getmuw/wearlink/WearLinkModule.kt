package app.getmuw.wearlink

import android.content.Context
import android.net.Uri
import com.google.android.gms.tasks.Task
import com.google.android.gms.wearable.CapabilityClient
import com.google.android.gms.wearable.DataClient
import com.google.android.gms.wearable.DataEvent
import com.google.android.gms.wearable.DataEventBuffer
import com.google.android.gms.wearable.DataMapItem
import com.google.android.gms.wearable.MessageClient
import com.google.android.gms.wearable.MessageEvent
import com.google.android.gms.wearable.PutDataMapRequest
import com.google.android.gms.wearable.Wearable
import expo.modules.kotlin.Promise
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import org.json.JSONArray
import org.json.JSONObject
import java.util.UUID

/**
 * MuW on the phone talking to MuW on a Wear OS watch (TASK-527 part A3,
 * ADR-0423): the methods and events of react-native-watch-connectivity's
 * `WatchConnectivity`, which src/watch/watchLink.ts already speaks to the
 * Apple Watch, on Google's Data Layer:
 *
 * - sendMessage → MessageClient to the watch nodes with the MuW capability;
 * - replyToMessageWithId → a message on WearLinkProtocol.REPLY + id;
 * - transferUserInfo → a urgent data item, delivered also later;
 * - getApplicationContext → the watch's data item on CONTEXT;
 * - getIsPaired / getIsWatchAppInstalled → connected nodes / the capability;
 * - getQueuedFiles / dequeueFile → WearFiles, kept by WearFilesService
 *   also with the app closed (part B3), event «WatchFileReceived».
 *
 * Messages and user infos heard while the app runs become the same events
 * («WatchReceiveMessage», «WatchUserInfoReceived»,
 * «WatchApplicationContextReceived»). The watch's files are heard with the
 * app closed too (part B3).
 */
class WearLinkModule : Module() {
    private val context: Context
        get() = appContext.reactContext ?: throw IllegalStateException("no React context")

    private val messages = MessageClient.OnMessageReceivedListener { event -> onMessage(event) }
    private val data = DataClient.OnDataChangedListener { events -> onData(events) }

    override fun definition() = ModuleDefinition {
        Name("WearLink")

        Events(EVENT_MESSAGE, EVENT_CONTEXT, EVENT_USER_INFO, EVENT_FILE)

        OnCreate {
            WearFiles.onKept = { entry -> sendEvent(EVENT_FILE, entry) }
            Wearable.getNodeClient(context).localNode.addOnSuccessListener { localNode = it.id }
            Wearable.getMessageClient(context).addListener(messages)
            Wearable.getDataClient(context).addListener(data)
        }

        OnDestroy {
            WearFiles.onKept = null
            appContext.reactContext?.let {
                Wearable.getMessageClient(it).removeListener(messages)
                Wearable.getDataClient(it).removeListener(data)
            }
        }

        AsyncFunction("sendMessage") { message: Map<String, Any?>, promise: Promise ->
            watchNodes { nodes ->
                if (nodes.isEmpty()) {
                    promise.reject("ERR_NO_WATCH", "No MuW watch reachable", null)
                    return@watchNodes
                }
                val bytes = JSONObject(message).toString().toByteArray()
                val client = Wearable.getMessageClient(context)
                var left = nodes.size
                var sent = false
                for (node in nodes) {
                    client.sendMessage(node, WearLinkProtocol.MESSAGE, bytes).addOnCompleteListener { task ->
                        sent = sent || task.isSuccessful
                        left -= 1
                        if (left == 0) {
                            if (sent) promise.resolve(emptyMap<String, Any?>())
                            else promise.reject("ERR_NOT_SENT", "The watch did not take the message", task.exception)
                        }
                    }
                }
            }
        }

        Function("replyToMessageWithId") { id: String, message: Map<String, Any?> ->
            val bytes = JSONObject(message).toString().toByteArray()
            watchNodes { nodes ->
                for (node in nodes) {
                    Wearable.getMessageClient(context).sendMessage(node, WearLinkProtocol.REPLY + id, bytes)
                }
            }
        }

        Function("transferUserInfo") { userInfo: Map<String, Any?> ->
            val request = PutDataMapRequest.create(WearLinkProtocol.USER_INFO + UUID.randomUUID()).apply {
                dataMap.putString(WearLinkProtocol.JSON_KEY, JSONObject(userInfo).toString())
                dataMap.putLong(WearLinkProtocol.TIME_KEY, System.currentTimeMillis())
            }.asPutDataRequest().setUrgent()
            Wearable.getDataClient(context).putDataItem(request)
        }

        AsyncFunction("getApplicationContext") { promise: Promise ->
            val uri = Uri.Builder().scheme("wear").path(WearLinkProtocol.CONTEXT).build()
            Wearable.getDataClient(context).getDataItems(uri, DataClient.FILTER_LITERAL).addOnCompleteListener { task ->
                val buffer = task.result.takeIf { task.isSuccessful }
                var latest: Pair<Long, Map<String, Any?>>? = null
                buffer?.forEach { item ->
                    val map = DataMapItem.fromDataItem(item).dataMap
                    val at = map.getLong(WearLinkProtocol.TIME_KEY)
                    val json = map.getString(WearLinkProtocol.JSON_KEY)?.let { fields(it) }
                    if (json != null && (latest == null || at > latest!!.first)) latest = at to json
                }
                buffer?.release()
                promise.resolve(latest?.second)
            }
        }

        AsyncFunction("getIsPaired") { promise: Promise ->
            Wearable.getNodeClient(context).connectedNodes.addOnCompleteListener { task ->
                promise.resolve(task.isSuccessful && task.result.isNotEmpty())
            }
        }

        AsyncFunction("getIsWatchAppInstalled") { promise: Promise ->
            Wearable.getCapabilityClient(context)
                .getCapability(WearLinkProtocol.WATCH_CAPABILITY, CapabilityClient.FILTER_ALL)
                .addOnCompleteListener { task -> promise.resolve(task.isSuccessful && task.result.nodes.isNotEmpty()) }
        }

        // The watch's files (a finished workout), kept also with the app closed.
        AsyncFunction("getQueuedFiles") { WearFiles.queued(context) }

        AsyncFunction("dequeueFile") { ids: List<String> -> WearFiles.dequeue(context, ids) }
    }

    /** The reachable watch nodes that have MuW. */
    private fun watchNodes(then: (List<String>) -> Unit) {
        val task: Task<com.google.android.gms.wearable.CapabilityInfo> = Wearable.getCapabilityClient(context)
            .getCapability(WearLinkProtocol.WATCH_CAPABILITY, CapabilityClient.FILTER_REACHABLE)
        task.addOnCompleteListener {
            then(if (it.isSuccessful) it.result.nodes.map { node -> node.id } else emptyList())
        }
    }

    private fun onMessage(event: MessageEvent) {
        if (event.path != WearLinkProtocol.MESSAGE) return
        val body = fields(String(event.data)) ?: return
        sendEvent(EVENT_MESSAGE, body)
    }

    private fun onData(events: DataEventBuffer) {
        for (event in events) {
            if (event.type != DataEvent.TYPE_CHANGED) continue
            val item = event.dataItem
            val path = item.uri.path ?: continue
            // Only the watch's: the phone's own items come back here too.
            if (item.uri.host == localNode) continue
            val map = DataMapItem.fromDataItem(item).dataMap
            val json = map.getString(WearLinkProtocol.JSON_KEY)?.let { fields(it) } ?: continue
            when {
                path == WearLinkProtocol.CONTEXT -> sendEvent(EVENT_CONTEXT, json)
                WearLinkProtocol.isUserInfo(path) -> {
                    sendEvent(
                        EVENT_USER_INFO,
                        mapOf("userInfo" to json, "timestamp" to map.getLong(WearLinkProtocol.TIME_KEY), "id" to path),
                    )
                    // Read once: the watch's user info is let go of.
                    Wearable.getDataClient(context).deleteDataItems(item.uri)
                }
            }
        }
        events.release()
    }

    /** This phone's node, to tell its own data items from the watch's. */
    @Volatile
    private var localNode: String? = null

    companion object {
        const val EVENT_MESSAGE = "WatchReceiveMessage"
        const val EVENT_CONTEXT = "WatchApplicationContextReceived"
        const val EVENT_USER_INFO = "WatchUserInfoReceived"
        const val EVENT_FILE = "WatchFileReceived"

        /** The fields of a JSON object; null when it is not one. */
        fun fields(text: String): Map<String, Any?>? = runCatching { toMap(JSONObject(text)) }.getOrNull()

        private fun toMap(json: JSONObject): Map<String, Any?> =
            json.keys().asSequence().associateWith { value(json.get(it)) }

        private fun value(value: Any?): Any? = when (value) {
            JSONObject.NULL -> null
            is JSONObject -> toMap(value)
            is JSONArray -> (0 until value.length()).map { value(value.get(it)) }
            else -> value
        }
    }
}
