package com.sipp.hydration.widget

import android.app.PendingIntent
import android.appwidget.*
import android.content.*
import android.graphics.Color
import android.net.Uri
import android.os.Bundle
import android.text.format.DateFormat
import android.widget.RemoteViews
import com.sipp.hydration.MainActivity
import com.sipp.hydration.R
import java.text.NumberFormat
import java.util.*
import kotlin.math.roundToInt

abstract class SippProvider : AppWidgetProvider() {
    override fun onUpdate(context: Context, manager: AppWidgetManager, ids: IntArray) =
        SippWidgetUpdater.refreshAll(context)
    override fun onAppWidgetOptionsChanged(context: Context, manager: AppWidgetManager, id: Int, options: Bundle) =
        SippWidgetUpdater.refreshAll(context)
    override fun onDisabled(context: Context) = SippWidgetUpdater.refreshAll(context)
}
class SippHeroWidgetProvider : SippProvider()
class SippQuickAddWidgetProvider : SippProvider()
class SippRingWidgetProvider : SippProvider()
class SippReminderWidgetProvider : SippProvider()

internal object SippWidgetUpdater {
    private val layouts = mapOf(
        SippHeroWidgetProvider::class.java to R.layout.sipp_hero,
        SippQuickAddWidgetProvider::class.java to R.layout.sipp_quickadd,
        SippRingWidgetProvider::class.java to R.layout.sipp_ring,
        SippReminderWidgetProvider::class.java to R.layout.sipp_reminder
    )

    fun refreshAll(context: Context) {
        val manager = AppWidgetManager.getInstance(context) ?: return
        val s = SippWidgetStorage(context).read()
        var placed = false
        for ((provider, layout) in layouts) {
            for (id in manager.getAppWidgetIds(ComponentName(context, provider))) {
                placed = true
                val views = RemoteViews(context.packageName, layout)
                populate(context, views, id, layout, s)
                manager.updateAppWidget(id, views)
            }
        }
        SippWidgetActionReceiver.scheduleMidnight(context, placed)
    }

    private fun populate(c: Context, v: RemoteViews, id: Int, layout: Int, state: WidgetState) {
        val density = c.resources.displayMetrics.density
        val s = if (state.enabled) state else state.copy(total = 0, streak = 0, next = 0, goal = 3000)
        fun open(view: Int, path: String) {
            val intent = Intent(Intent.ACTION_VIEW, Uri.parse("sipp://$path"), c, MainActivity::class.java)
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP)
            v.setOnClickPendingIntent(view, PendingIntent.getActivity(c, id, intent, FLAGS))
        }
        fun action(view: Int, key: String, value: String = "") {
            val enabled = s.enabled && (key != ACTION_LOG_DRINK || s.progress < 1f) &&
                (key != ACTION_SNOOZE_REMINDER || s.canSnooze)
            v.setBoolean(view, "setEnabled", enabled)
            if (!enabled) v.setTextColor(view, Color.rgb(112, 135, 145))
            val intent = Intent(c, SippWidgetActionReceiver::class.java)
                .setAction(key).setData(Uri.parse("sipp-widget://tap/$id/$view"))
                .putExtra("value", value)
            v.setOnClickPendingIntent(view, PendingIntent.getBroadcast(c, 31 * id + view, intent, FLAGS))
        }
        if (layout != R.layout.sipp_ring) open(R.id.sipp_header, "home")
        when (layout) {
            R.layout.sipp_hero -> {
                v.setImageViewBitmap(R.id.sipp_art, SippWidgetCanvasRenderer.banner(s, density))
                val n = NumberFormat.getIntegerInstance(Locale.US)
                v.setTextViewText(R.id.sipp_volume, if (s.enabled)
                    "${n.format(s.total)} / ${n.format(s.goal)} ml" else "Widgets paused")
                v.setTextViewText(R.id.sipp_percent, "${if (s.progress >= 1f) 100 else (100 * s.progress).roundToInt().coerceAtMost(99)}% Completed")
                val color = if (s.progress >= .25f) Color.WHITE else Color.rgb(22,43,56)
                v.setTextColor(R.id.sipp_volume, color)
                v.setTextColor(R.id.sipp_percent, color)
                v.setTextViewText(R.id.sipp_streak, "🔥 ${s.streak} " +
                    (if (s.streak == 1) "Day" else "Days") + " Streak")
                action(R.id.sipp_ml150, ACTION_LOG_DRINK, "hero150")
                action(R.id.sipp_ml250, ACTION_LOG_DRINK, "hero250")
                action(R.id.sipp_ml500, ACTION_LOG_DRINK, "hero500")
                action(R.id.sipp_ml750, ACTION_LOG_DRINK, "hero750")
                for ((view, drink) in mapOf(R.id.sipp_water to "water",
                    R.id.sipp_electrolytes to "electrolytes", R.id.sipp_tea to "tea")) {
                    action(view, ACTION_SELECT_DRINK, drink)
                    v.setInt(view, "setBackgroundResource",
                        if (s.drink == drink) R.drawable.sipp_active else R.drawable.sipp_pill)
                }
                open(R.id.sipp_add, "custom-log")
            }
            R.layout.sipp_quickadd -> {
                v.setImageViewBitmap(R.id.sipp_art, SippWidgetCanvasRenderer.ring(s, density, true))
                action(R.id.sipp_ml200, ACTION_LOG_DRINK, "200")
                action(R.id.sipp_ml350, ACTION_LOG_DRINK, "350")
                action(R.id.sipp_ml500, ACTION_LOG_DRINK, "500")
                open(R.id.sipp_custom, "custom-log")
            }
            R.layout.sipp_ring -> {
                v.setImageViewBitmap(R.id.sipp_art, SippWidgetCanvasRenderer.ring(s, density, false))
                v.setTextViewText(R.id.sipp_primary, if (s.doubleSip) "+500 ml" else "+250 ml")
                v.setTextViewCompoundDrawables(R.id.sipp_toggle,
                    if (s.doubleSip) R.drawable.sipp_on else R.drawable.sipp_off, 0, 0, 0)
                action(R.id.sipp_primary, ACTION_LOG_DRINK, "ring")
                action(R.id.sipp_toggle, ACTION_TOGGLE_MODE)
            }
            R.layout.sipp_reminder -> {
                v.setTextViewText(R.id.sipp_time, when {
                    s.pausedAtGoal -> "Goal Met"
                    !s.canSnooze -> "Paused"
                    else -> DateFormat.getTimeFormat(c).format(Date(s.next))
                })
                action(R.id.sipp_snooze, ACTION_SNOOZE_REMINDER)
                action(R.id.sipp_primary, ACTION_LOG_DRINK, "250")
            }
        }
        if (layout != R.layout.sipp_reminder)
            v.setContentDescription(R.id.sipp_art, if (s.enabled) "${s.total} of ${s.goal} ml" else "Widgets paused")
    }
}
