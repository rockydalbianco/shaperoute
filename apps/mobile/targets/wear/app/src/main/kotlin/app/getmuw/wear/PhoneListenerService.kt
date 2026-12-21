package app.getmuw.wear

import app.getmuw.wearlink.WearLinkProtocol
import com.google.android.gms.wearable.DataEvent
import com.google.android.gms.wearable.DataEventBuffer
import com.google.android.gms.wearable.DataMapItem
import com.google.android.gms.wearable.Wearable
import com.google.android.gms.wearable.WearableListenerService

/**
 * What the phone keeps for the watch, heard also with the app closed
 * (TASK-527 part B3): the user infos (a route sent, the favorites, the
 * settings), as the Apple Watch gets them with transferUserInfo. Each is
 * read once and let go of.
 */
class PhoneListenerService : WearableListenerService() {
    override fun onDataChanged(events: DataEventBuffer) {
        val local = runCatching { com.google.android.gms.tasks.Tasks.await(Wearable.getNodeClient(this).localNode).id }.getOrNull()
        for (event in events) {
            val item = event.dataItem
            val path = item.uri.path ?: continue
            if (event.type != DataEvent.TYPE_CHANGED || !WearLinkProtocol.isUserInfo(path)) continue
            // Our own user infos are for the phone.
            if (item.uri.host == local) continue
            val json = DataMapItem.fromDataItem(item).dataMap.getString(WearLinkProtocol.JSON_KEY) ?: continue
            PhoneLink.receive(this, json.toByteArray())
            Wearable.getDataClient(this).deleteDataItems(item.uri)
        }
    }
}
