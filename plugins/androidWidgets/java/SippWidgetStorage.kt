package com.sipp.hydration.widget

import android.content.Context
import java.text.SimpleDateFormat
import java.util.*
import kotlin.math.roundToInt
import org.json.JSONArray
import org.json.JSONObject

internal data class WidgetState(
    val total: Int, val goal: Int, val streak: Int, val drink: String,
    val doubleSip: Boolean, val next: Long, val autoPause: Boolean,
    val reminders: Boolean, val enabled: Boolean, val haptics: Boolean
) {
    val progress get() = (total.toFloat() / goal).coerceIn(0f, 1f)
    val pausedAtGoal get() = autoPause && total >= goal
    val canSnooze get() = reminders && !pausedAtGoal && next > 0L
}

internal class SippWidgetStorage(context: Context) {
    private val prefs = context.getSharedPreferences("sipp_widget_state", Context.MODE_PRIVATE)
    private val date = SimpleDateFormat("yyyy-MM-dd", Locale.US)

    private fun rollover(now: Long) {
        val today = date.format(Date(now))
        val last = prefs.getString("todayDate", "")
        if (last == today) return
        val yesterday = Calendar.getInstance().apply { timeInMillis = now; add(Calendar.DATE, -1) }
        val keep = last == date.format(yesterday.time) &&
            prefs.getInt("totalIntakeMl", 0) >= prefs.getInt("dailyGoalMl", 3000)
        prefs.edit().putString("todayDate", today).putInt("totalIntakeMl", 0)
            .putInt("pureWaterMl", 0).putInt("dailyGoalMl", prefs.getInt("baseGoal", 3000))
            .putInt("streakDays", if (keep) prefs.getInt("streakDays", 0) else 0).apply()
    }

    private fun settings() = JSONObject(prefs.getString("reminders", "{}") ?: "{}")

    fun read(): WidgetState = synchronized(prefs) {
        rollover(System.currentTimeMillis())
        val r = settings()
        WidgetState(prefs.getInt("totalIntakeMl", 0), prefs.getInt("dailyGoalMl", 3000).coerceAtLeast(1),
            prefs.getInt("streakDays", 0), prefs.getString("selectedDrinkType", "water") ?: "water",
            prefs.getBoolean("doubleSip", false), prefs.getLong("nextReminderEpochMs", 0L),
            r.optBoolean("autoPauseAtGoal", true), r.optBoolean("enabled", false),
            prefs.getBoolean("enabled", true), prefs.getBoolean("haptics", true))
    }

    private fun outsideQuietHours(time: Long): Long {
        val r = settings()
        if (!r.optBoolean("quietHoursEnabled")) return time
        fun minutes(key: String): Int {
            val parts = r.getString(key).split(":")
            return parts.first().toInt() * 60 + parts.last().toInt()
        }
        val start = minutes("quietHoursStart")
        val end = minutes("quietHoursEnd")
        val clock = Calendar.getInstance().apply { timeInMillis = time }
        repeat(1440) {
            val m = clock.get(Calendar.HOUR_OF_DAY) * 60 + clock.get(Calendar.MINUTE)
            if (if (start <= end) m !in start until end else m in end until start) return clock.timeInMillis
            clock.add(Calendar.MINUTE, 1)
        }
        return time
    }

    fun act(action: String, value: String): Boolean = synchronized(prefs) {
        val s = read()
        if (!s.enabled) return false
        val now = System.currentTimeMillis()
        val edit = prefs.edit()
        when (action) {
            ACTION_SELECT_DRINK -> {
                if (value !in listOf("water", "electrolytes", "tea")) return false
                edit.putString("selectedDrinkType", value)
            }
            ACTION_TOGGLE_MODE -> edit.putBoolean("doubleSip", !s.doubleSip)
            ACTION_SNOOZE_REMINDER -> {
                if (!s.canSnooze) return false
                val time = outsideQuietHours(maxOf(s.next, now) + 3600000L)
                edit.putLong("nextReminderEpochMs", time).putLong("pendingSnooze", time)
                    .putLong("snoozeUpdatedAt", now)
            }
            ACTION_LOG_DRINK -> {
                if (s.total >= s.goal) return false
                val drink = if (value.startsWith("hero")) s.drink else "water"
                val amount = if (value == "ring") (if (s.doubleSip) 500 else 250)
                    else value.removePrefix("hero").toIntOrNull() ?: return false
                if (amount !in listOf(150, 200, 250, 350, 500, 750)) return false
                val factor = when (drink) { "electrolytes" -> 1.2; "tea" -> 0.9; else -> 1.0 }
                val total = s.total + (amount * factor).roundToInt()
                val logs = JSONArray(prefs.getString("pendingWidgetLogs", "[]") ?: "[]")
                logs.put(JSONObject().put("id", "widget-" + UUID.randomUUID()).put("amountMl", amount)
                    .put("drinkType", drink).put("timestamp", now))
                edit.putString("pendingWidgetLogs", logs.toString()).putInt("totalIntakeMl", total)
                if (drink == "water") edit.putInt("pureWaterMl", prefs.getInt("pureWaterMl", 0) + amount)
                if (total >= s.goal) edit.putInt("streakDays", s.streak + 1)
                if (s.reminders && s.next > 0 && prefs.getBoolean("smart", true)) {
                    edit.putLong("nextReminderEpochMs", outsideQuietHours(now +
                        settings().optInt("intervalMinutes", 60) * 60000L)).remove("pendingSnooze")
                }
            }
            else -> return false
        }
        edit.apply()
        true
    }
}
