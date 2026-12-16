package com.sipp.hydration.widget

import android.content.Context
import android.content.Intent
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import org.json.JSONArray
import org.json.JSONObject

// Inline Expo modules compile in :expo, independently of the app's resources.
class SippWidget : Module() {
  private val context: Context get() = requireNotNull(appContext.reactContext)
  private val prefs get() = context.getSharedPreferences("sipp_widget_state", Context.MODE_PRIVATE)
  private fun redraw() {
    context.sendBroadcast(Intent("com.sipp.hydration.REFRESH_WIDGETS")
      .setClassName(context, "com.sipp.hydration.widget.SippWidgetActionReceiver"))
  }

  override fun definition() = ModuleDefinition {
    Name("SippWidget")
    Function("openPayment") { pkg: String, query: String ->
      require(pkg in setOf("com.google.android.apps.nbu.paisa.user", "com.phonepe.app", "net.one97.paytm"))
      val payment = Intent(Intent.ACTION_VIEW, android.net.Uri.parse("upi://pay?$query"))
        .setPackage(pkg).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      try {
        context.startActivity(payment)
        true
      } catch (_: android.content.ActivityNotFoundException) {
        false
      } catch (_: SecurityException) {
        false
      }
    }
    Function("pending") { prefs.getString("pendingWidgetLogs", "[]") ?: "[]" }
    Function("snooze") { prefs.getLong("pendingSnooze", 0L).toDouble() }
    Function("nextReminder") { prefs.getLong("nextReminderEpochMs", 0L).toDouble() }
    Function("clear") {
      synchronized(prefs) { prefs.edit().clear().apply() }
      redraw()
    }
    Function("syncStateToWidgets") { payload: String ->
      val state = JSONObject(payload)
      val reminders = state.getJSONObject("reminders")
      synchronized(prefs) {
        val queue = JSONArray(prefs.getString("pendingWidgetLogs", "[]") ?: "[]")
        val ack = state.getJSONArray("acknowledged")
        val ids = (0 until ack.length()).map { ack.getString(it) }.toSet()
        val remaining = JSONArray()
        for (i in 0 until queue.length()) {
          val item = queue.getJSONObject(i)
          if (!ids.contains(item.getString("id"))) remaining.put(item)
        }
        val edit = prefs.edit()
        // Do not overwrite a newer tap with an older JS snapshot.
        if (remaining.length() == 0) {
          edit.putString("todayDate", state.getString("todayDate"))
          for (key in listOf("totalIntakeMl","pureWaterMl","dailyGoalMl","baseGoal","streakDays"))
            edit.putInt(key, state.getInt(key))
        }
        edit.putString("pendingWidgetLogs", remaining.toString())
        for (key in listOf("enabled","smart","haptics")) edit.putBoolean(key, state.getBoolean(key))
        edit.putString("reminders", reminders.toString())
        val snooze = prefs.getLong("pendingSnooze", 0L)
        if (state.has("nextReminderEpochMs") && remaining.length() == 0 &&
            (snooze == 0L || state.optLong("handledSnooze") == snooze)) {
          edit.putLong("nextReminderEpochMs", state.getLong("nextReminderEpochMs"))
          edit.remove("pendingSnooze")
        }
        edit.apply()
      }
      redraw()
    }
  }
}
