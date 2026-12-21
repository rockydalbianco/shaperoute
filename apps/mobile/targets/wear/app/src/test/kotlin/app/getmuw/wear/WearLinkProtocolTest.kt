package app.getmuw.wear

import app.getmuw.wear.core.WatchMessage
import app.getmuw.wear.core.WatchSide
import app.getmuw.wear.core.WorkoutPhase
import app.getmuw.wearlink.WearLinkProtocol
import java.io.File
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertFalse
import kotlin.test.assertNull
import kotlin.test.assertTrue

/** The Data Layer paths and capabilities both sides compile (TASK-527 A3). */
class WearLinkProtocolTest {
    private val wearDir = File(System.getProperty("watchDir")).resolve("../wear").canonicalFile

    @Test
    fun aReplyPathCarriesItsId() {
        assertEquals("abc", WearLinkProtocol.replyId(WearLinkProtocol.REPLY + "abc"))
        assertNull(WearLinkProtocol.replyId(WearLinkProtocol.REPLY))
        assertNull(WearLinkProtocol.replyId(WearLinkProtocol.MESSAGE))
    }

    @Test
    fun aUserInfoPathHasItsOwnPart() {
        assertTrue(WearLinkProtocol.isUserInfo(WearLinkProtocol.USER_INFO + "1"))
        assertFalse(WearLinkProtocol.isUserInfo(WearLinkProtocol.USER_INFO))
        assertFalse(WearLinkProtocol.isUserInfo(WearLinkProtocol.CONTEXT))
    }

    @Test
    fun aFilePathCarriesItsIdAndNothingElse() {
        assertEquals("track-1", WearLinkProtocol.fileId(WearLinkProtocol.FILE + "track-1"))
        assertNull(WearLinkProtocol.fileId(WearLinkProtocol.FILE))
        assertNull(WearLinkProtocol.fileId(WearLinkProtocol.FILE + "a/b"))
        assertNull(WearLinkProtocol.fileId(WearLinkProtocol.USER_INFO + "x"))
    }

    @Test
    fun eachSideListensWithTheAppClosedOnItsOwnPaths() {
        val watch = wearDir.resolve("app/src/main/AndroidManifest.xml").readText()
        val phone = wearDir.resolve("phone/android/src/main/AndroidManifest.xml").readText()
        assertTrue("android:pathPrefix=\"${WearLinkProtocol.USER_INFO}\"" in watch)
        assertTrue("android:pathPrefix=\"${WearLinkProtocol.FILE}\"" in phone)
    }

    @Test
    fun eachSideDeclaresTheCapabilityTheOtherLooksFor() {
        val watch = wearDir.resolve("app/src/main/res/values/wear.xml").readText()
        val phone = wearDir.resolve("phone/android/src/main/res/values/wear.xml").readText()
        assertTrue("<item>${WearLinkProtocol.WATCH_CAPABILITY}</item>" in watch)
        assertTrue("<item>${WearLinkProtocol.PHONE_CAPABILITY}</item>" in phone)
    }

    @Test
    fun theStateGoesAsTheBytesTheAppleWatchSends() {
        val state = WatchMessage.State(WorkoutPhase.RUNNING, "running", WatchSide.WATCH, 9, 1000, 4.5)
        assertEquals(state, WatchMessage.fromJson(state.toJson()))
    }

    @Test
    fun thePhoneModuleHasTheEventsWatchLinkListensTo() {
        val module = wearDir.resolve("phone/android/src/main/java/app/getmuw/wearlink/WearLinkModule.kt").readText()
        val link = wearDir.resolve("../../src/watch/watchLink.ts").readText()
        for (event in listOf("WatchReceiveMessage", "WatchApplicationContextReceived", "WatchUserInfoReceived", "WatchFileReceived")) {
            assertTrue("\"$event\"" in module, "$event in the module")
            assertTrue("\"$event\"" in link, "$event in watchLink.ts")
        }
        for (method in listOf("sendMessage", "replyToMessageWithId", "transferUserInfo", "getApplicationContext", "getIsPaired", "getIsWatchAppInstalled", "getQueuedFiles", "dequeueFile")) {
            assertTrue("(\"$method\")" in module, "$method in the module")
        }
        assertTrue("Name(\"WearLink\")" in module)
        assertTrue("\"WearLink\"" in link)
    }
}
