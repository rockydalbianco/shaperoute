package app.getmuw.wear

import android.content.Context
import app.getmuw.wear.core.Json
import app.getmuw.wear.core.WatchMessage
import app.getmuw.wear.core.WatchMessageException
import app.getmuw.wear.core.WatchSide
import app.getmuw.wear.core.WatchTrack
import app.getmuw.wear.core.WorkoutPhase
import java.util.UUID
import app.getmuw.wearlink.WearLinkProtocol
import com.google.android.gms.wearable.Asset
import com.google.android.gms.wearable.CapabilityClient
import com.google.android.gms.wearable.MessageClient
import com.google.android.gms.wearable.PutDataMapRequest
import com.google.android.gms.wearable.Wearable
import kotlinx.coroutines.MainScope
import kotlinx.coroutines.launch

/**
 * The watch's side of the link to MuW on the phone (TASK-527 part A3), the
 * Apple Watch's PhoneLink on the Data Layer. From the phone: a start (with
 * its sport), pause, resume, end, the settings, the routes and favorites,
 * by message while the app is open or as a user info kept for later
 * (PhoneListenerService). The finished workout goes back as a file. To the phone: the state at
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
        // The phone's user infos (routes, favorites, settings) come through
        // PhoneListenerService, also with the app closed (part B3).
        RouteStore.load(app)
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
            // «Send to watch» and the favorites (part B3).
            is WatchMessage.Route, is WatchMessage.Routes -> RouteStore.receive(context, message)
            // The match on the phone (TASK-552 part F3).
            is WatchMessage.Match -> WorkoutController.matchCard(message.card)
            // The phone's own state, a heart rate and the wrist's own taps
            // are not for the watch.
            is WatchMessage.State, is WatchMessage.HeartRate,
            is WatchMessage.MatchTap, is WatchMessage.MatchUndo -> Unit
        }
    }

    /**
     * A finished workout to the phone (part B3), the Apple Watch's file: a
     * data item with the track as an asset and its metadata. The Data Layer
     * keeps it until the phone is near; the phone deletes it once kept.
     */
    fun sendTrack(context: Context, track: WatchTrack) {
        val id = "track-${track.startedAtMs}"
        val request = PutDataMapRequest.create(WearLinkProtocol.FILE + id).apply {
            dataMap.putAsset(WearLinkProtocol.FILE_ASSET, Asset.createFromBytes(track.toJson()))
            dataMap.putString(
                WearLinkProtocol.FILE_METADATA,
                Json.write(linkedMapOf("type" to "track", "v" to WatchTrack.VERSION.toLong())),
            )
            dataMap.putLong(WearLinkProtocol.TIME_KEY, System.currentTimeMillis())
        }.asPutDataRequest().setUrgent()
        Wearable.getDataClient(context).putDataItem(request)
        android.util.Log.i("MuW", "Track $id to the phone: ${track.fixes.size} fixes, ${track.pauses.size} pauses, ${track.status.raw}")
    }

    /**
     * A tap of the match or its «Undo» (TASK-552 part F3), as the Apple
     * Watch's sendMatch: now when the phone is near, else as a user info the
     * Data Layer keeps until it is (the user's choice of 2026-12-16: the
     * taps wait for the phone, with their minute). The phone counts a tap
     * once by its id, so one sent both ways is not counted twice.
     */
    fun sendMatch(context: Context, message: WatchMessage) {
        val bytes = message.toJson()
        val later = { keepUserInfo(context, message) }
        Wearable.getCapabilityClient(context)
            .getCapability(WearLinkProtocol.PHONE_CAPABILITY, CapabilityClient.FILTER_REACHABLE)
            .addOnSuccessListener { info ->
                if (info.nodes.isEmpty()) later()
                for (node in info.nodes) {
                    Wearable.getMessageClient(context).sendMessage(node.id, WearLinkProtocol.MESSAGE, bytes)
                        .addOnFailureListener { later() }
                }
            }
            .addOnFailureListener { later() }
    }

    /** Kept and delivered later, as the phone's transferUserInfo. */
    private fun keepUserInfo(context: Context, message: WatchMessage) {
        val request = PutDataMapRequest.create(WearLinkProtocol.USER_INFO + UUID.randomUUID()).apply {
            dataMap.putString(WearLinkProtocol.JSON_KEY, Json.write(message.encoded()))
            dataMap.putLong(WearLinkProtocol.TIME_KEY, System.currentTimeMillis())
        }.asPutDataRequest().setUrgent()
        Wearable.getDataClient(context).putDataItem(request)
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
