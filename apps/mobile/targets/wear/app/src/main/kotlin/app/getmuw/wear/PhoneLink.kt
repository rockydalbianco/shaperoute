package app.getmuw.wear

import android.content.Context
import app.getmuw.wear.core.Json
import app.getmuw.wear.core.WatchMessage
import app.getmuw.wear.core.WatchMessageException
import app.getmuw.wear.core.WatchSide
import app.getmuw.wear.core.WorkoutPhase
import app.getmuw.wearlink.WearLinkProtocol
import com.google.android.gms.wearable.CapabilityClient
import com.google.android.gms.wearable.DataClient
import com.google.android.gms.wearable.DataEvent
import com.google.android.gms.wearable.DataMapItem
import com.google.android.gms.wearable.MessageClient
import com.google.android.gms.wearable.PutDataMapRequest
import com.google.android.gms.wearable.Wearable
import kotlinx.coroutines.MainScope
import kotlinx.coroutines.launch

/**
 * The watch's side of the link to MuW on the phone (TASK-527 part A3), the
 * Apple Watch's PhoneLink on the Data Layer. From the phone: a start (with
 * its sport), pause, resume, end, and the settings, by message while the
 * app is open or as a user info kept for later. To the phone: the state at
 * each change and every [STATE_EVERY_MS] while running, also kept as the
 * context for a phone that was away, and the heart rate every
 * [HEART_EVERY_MS]. The messages are WearCore's, the Apple Watch's.
 */
object PhoneLink {
    const val STATE_EVERY_MS = 10_000L
    const val HEART_EVERY_MS = 5_000L

    private var started = false
    private val scope = MainScope()

    /** Listens to the phone and tells it the workout, once per process. */
    fun start(context: Context) {
        if (started) return
        started = true
        val app = context.applicationContext
        Wearable.getMessageClient(app).addListener(MessageClient.OnMessageReceivedListener { event ->
            if (event.path == WearLinkProtocol.MESSAGE) receive(app, event.data)
        })
        Wearable.getDataClient(app).addListener(DataClient.OnDataChangedListener { events ->
            for (event in events) {
                val item = event.dataItem
                val path = item.uri.path ?: continue
                if (event.type != DataEvent.TYPE_CHANGED || !WearLinkProtocol.isUserInfo(path)) continue
                val json = DataMapItem.fromDataItem(item).dataMap.getString(WearLinkProtocol.JSON_KEY) ?: continue
                // The phone's user infos only: ours are for the phone.
                if (item.uri.host == localNode) continue
                receive(app, json.toByteArray())
                Wearable.getDataClient(app).deleteDataItems(item.uri)
            }
            events.release()
        })
        Wearable.getNodeClient(app).localNode.addOnSuccessListener { localNode = it.id }
        var lastPhase: WorkoutPhase? = null
        var lastStateMs = 0L
        var lastHeartMs = 0L
        scope.launch {
            WorkoutController.ui.collect { ui ->
                val now = System.currentTimeMillis()
                val sport = ui.sport
                if (sport != null && (ui.phase != lastPhase || (ui.phase == WorkoutPhase.RUNNING && now - lastStateMs >= STATE_EVERY_MS))) {
                    lastPhase = ui.phase
                    lastStateMs = now
                    val state = WatchMessage.State(ui.phase, sport.activity, WatchSide.WATCH, now, WorkoutController.movingMs(), ui.distanceM)
                    send(app, state)
                    keepContext(app, state)
                }
                val bpm = ui.heartRate
                if (bpm != null && ui.phase == WorkoutPhase.RUNNING && now - lastHeartMs >= HEART_EVERY_MS) {
                    lastHeartMs = now
                    send(app, WatchMessage.HeartRate(bpm, now))
                }
                if (sport == null) lastPhase = null
            }
        }
    }

    @Volatile
    private var localNode: String? = null

    /** A message of the phone, read with the messages' rules: one this
     * watch cannot read (a newer version) is left out. */
    internal fun receive(context: Context, bytes: ByteArray) {
        val message = try {
            WatchMessage.fromJson(bytes)
        } catch (_: WatchMessageException) {
            return
        }
        apply(context, message)
    }

    internal fun apply(context: Context, message: WatchMessage) {
        when (message) {
            is WatchMessage.Start -> {
                // A sport this watch does not offer (a phone newer than it) starts nothing.
                val sport = WorkoutController.sports(context).firstOrNull { it.activity == message.activity } ?: return
                WorkoutController.start(context, sport)
            }
            is WatchMessage.Command -> WorkoutController.command(message.command)
            is WatchMessage.Settings -> WorkoutController.setUnits(message.units)
            // Routes and favorites from the phone: part B3.
            is WatchMessage.Route, is WatchMessage.Routes -> Unit
            // The phone's own state and a heart rate are not for the watch.
            is WatchMessage.State, is WatchMessage.HeartRate -> Unit
        }
    }

    /** Now, to the phone if it is near and MuW is open there. */
    private fun send(context: Context, message: WatchMessage) {
        val bytes = message.toJson()
        Wearable.getCapabilityClient(context)
            .getCapability(WearLinkProtocol.PHONE_CAPABILITY, CapabilityClient.FILTER_REACHABLE)
            .addOnSuccessListener { info ->
                for (node in info.nodes) Wearable.getMessageClient(context).sendMessage(node.id, WearLinkProtocol.MESSAGE, bytes)
            }
    }

    /** The state kept for a phone that was away (its application context). */
    private fun keepContext(context: Context, state: WatchMessage) {
        val request = PutDataMapRequest.create(WearLinkProtocol.CONTEXT).apply {
            dataMap.putString(WearLinkProtocol.JSON_KEY, Json.write(state.encoded()))
            dataMap.putLong(WearLinkProtocol.TIME_KEY, System.currentTimeMillis())
        }.asPutDataRequest()
        Wearable.getDataClient(context).putDataItem(request)
    }
}
