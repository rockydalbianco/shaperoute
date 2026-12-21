package app.getmuw.wearlink

import com.google.android.gms.wearable.DataEvent
import com.google.android.gms.wearable.DataEventBuffer
import com.google.android.gms.wearable.WearableListenerService

/**
 * The watch's files heard on the phone also with the app closed (TASK-527
 * part B3): each is kept in the queue the module hands to the app.
 * Google Play services calls it on a background thread.
 */
class WearFilesService : WearableListenerService() {
    override fun onDataChanged(events: DataEventBuffer) {
        for (event in events) {
            val path = event.dataItem.uri.path ?: continue
            if (event.type == DataEvent.TYPE_CHANGED && WearLinkProtocol.fileId(path) != null) {
                runCatching { WearFiles.keep(this, event.dataItem) }
            }
        }
    }
}
