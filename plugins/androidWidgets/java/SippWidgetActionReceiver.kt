package com.sipp.hydration.widget

import android.app.AlarmManager
import android.app.PendingIntent
import android.content.*
import android.os.*
import com.facebook.react.ReactApplication
import com.facebook.react.ReactHost
import com.facebook.react.ReactInstanceEventListener
import com.facebook.react.bridge.ReactContext
import com.facebook.react.jstasks.HeadlessJsTaskContext
import com.facebook.react.jstasks.HeadlessJsTaskEventListener
import com.facebook.react.bridge.Arguments
import com.facebook.react.jstasks.HeadlessJsTaskConfig
import java.util.Calendar

private const val NS = "com.sipp.hydration."
internal const val ACTION_LOG_DRINK = NS + "LOG_DRINK"
internal const val ACTION_SELECT_DRINK = NS + "SELECT_DRINK"
internal const val ACTION_SNOOZE_REMINDER = NS + "SNOOZE_REMINDER"
internal const val ACTION_TOGGLE_MODE = NS + "TOGGLE_MODE"
internal const val ACTION_MIDNIGHT_RESET = NS + "MIDNIGHT_RESET"
internal const val FLAGS = PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE

// The receiver owns a short, bounded React task. Background service starts are
// restricted on recent Android releases, even for a widget button broadcast.
private class WidgetRefresh(
    private val host: ReactHost,
    private val pending: BroadcastReceiver.PendingResult
) : ReactInstanceEventListener, HeadlessJsTaskEventListener {
    private val main = Handler(Looper.getMainLooper())
    private val timeout = Runnable { finish() }
    private var tasks: HeadlessJsTaskContext? = null
    private var taskId = -1
    private var finished = false

    fun start() {
        main.postDelayed(timeout, 8000)
        runCatching {
            host.addReactInstanceEventListener(this)
            val context = host.currentReactContext
            if (context == null) host.start() else onReactContextInitialized(context)
        }.onFailure { finish() }
    }

    override fun onReactContextInitialized(context: ReactContext) {
        if (finished || tasks != null) return
        host.removeReactInstanceEventListener(this)
        runCatching {
            val manager = HeadlessJsTaskContext.getInstance(context)
            tasks = manager
            manager.addTaskEventListener(this)
            taskId = manager.startTask(HeadlessJsTaskConfig("SippWidgetRefresh", Arguments.createMap(), 7500L, true))
        }.onFailure { finish() }
    }

    override fun onHeadlessJsTaskStart(taskId: Int) = Unit
    override fun onHeadlessJsTaskFinish(taskId: Int) {
        if (taskId == this.taskId) finish()
    }

    private fun finish() {
        if (finished) return
        finished = true
        main.removeCallbacks(timeout)
        host.removeReactInstanceEventListener(this)
        tasks?.removeTaskEventListener(this)
        pending.finish()
    }
}

class SippWidgetActionReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        val action = intent.action ?: return
        val storage = SippWidgetStorage(context)
        val changed = storage.act(action, intent.getStringExtra("value").orEmpty())
        if (changed && action == ACTION_LOG_DRINK && storage.read().haptics) {
            runCatching {
                val vibrator = context.getSystemService(Vibrator::class.java)
                if (Build.VERSION.SDK_INT >= 29)
                    vibrator.vibrate(VibrationEffect.createPredefined(VibrationEffect.EFFECT_CLICK))
                else if (Build.VERSION.SDK_INT >= 26)
                    vibrator.vibrate(VibrationEffect.createOneShot(18, VibrationEffect.DEFAULT_AMPLITUDE))
                else vibrator.vibrate(18)
            }
        }
        SippWidgetUpdater.refreshAll(context)
        if (changed && (action == ACTION_LOG_DRINK || action == ACTION_SNOOZE_REMINDER)) {
            val host = (context.applicationContext as ReactApplication).reactHost ?: return
            WidgetRefresh(host, goAsync()).start()
        }
    }

    companion object {
        fun scheduleMidnight(context: Context, placed: Boolean) {
            val alarm = context.getSystemService(AlarmManager::class.java)
            val intent = Intent(context, SippWidgetActionReceiver::class.java).setAction(ACTION_MIDNIGHT_RESET)
            val reset = PendingIntent.getBroadcast(context, 0, intent, FLAGS)
            if (!placed) return alarm.cancel(reset)
            val next = Calendar.getInstance().apply {
                add(Calendar.DATE, 1)
                set(Calendar.HOUR_OF_DAY, 0)
                set(Calendar.MINUTE, 0)
                set(Calendar.SECOND, 0)
                set(Calendar.MILLISECOND, 0)
            }
            alarm.setAndAllowWhileIdle(AlarmManager.RTC, next.timeInMillis, reset)
        }
    }
}
