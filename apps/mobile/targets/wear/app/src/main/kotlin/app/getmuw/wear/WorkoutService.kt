package app.getmuw.wear

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Intent
import android.content.pm.ServiceInfo
import android.os.IBinder
import android.os.SystemClock
import androidx.core.app.NotificationCompat
import androidx.wear.ongoing.OngoingActivity
import androidx.wear.ongoing.Status

/**
 * Keeps the workout alive with the screen off and the app in the back
 * (TASK-527 part A2): the foreground service Android asks for, with its
 * notification «Recording your activity» (appendix A), and the Ongoing
 * Activity that puts the running clock on the watch face. Started at the
 * end of the countdown, stopped at «Finish».
 */
class WorkoutService : Service() {
    override fun onBind(intent: Intent?): IBinder? = null

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        val gps = intent?.getBooleanExtra(GPS, true) ?: true
        val texts = WearTexts.load(this)
        val manager = getSystemService(NotificationManager::class.java)
        manager.createNotificationChannel(
            NotificationChannel(CHANNEL, texts.tr("Recording your activity"), NotificationManager.IMPORTANCE_DEFAULT),
        )
        val open = PendingIntent.getActivity(
            this, 0, Intent(this, MainActivity::class.java), PendingIntent.FLAG_IMMUTABLE,
        )
        val builder = NotificationCompat.Builder(this, CHANNEL)
            .setContentTitle(getString(R.string.app_name))
            .setContentText(texts.tr("Recording your activity"))
            .setSmallIcon(R.drawable.ic_workout)
            .setOngoing(true)
            .setCategory(NotificationCompat.CATEGORY_WORKOUT)
            .setContentIntent(open)
            .setForegroundServiceBehavior(NotificationCompat.FOREGROUND_SERVICE_IMMEDIATE)
        // The clock on the face: started when the moving time was zero.
        val base = SystemClock.elapsedRealtime() - WorkoutController.movingMs()
        val ongoing = OngoingActivity.Builder(this, NOTIFICATION_ID, builder)
            .setStaticIcon(R.drawable.ic_workout)
            .setTouchIntent(open)
            .setStatus(
                Status.Builder()
                    .addTemplate("#time#")
                    .addPart("time", Status.StopwatchPart(base))
                    .build(),
            )
            .build()
        ongoing.apply(this)
        val notification: Notification = builder.build()
        val type = ServiceInfo.FOREGROUND_SERVICE_TYPE_HEALTH or
            (if (gps) ServiceInfo.FOREGROUND_SERVICE_TYPE_LOCATION else 0)
        startForeground(NOTIFICATION_ID, notification, type)
        return START_NOT_STICKY
    }

    companion object {
        /** The intent's extra: whether the sport uses the GPS. */
        const val GPS = "gps"
        private const val CHANNEL = "workout"
        private const val NOTIFICATION_ID = 1
    }
}
