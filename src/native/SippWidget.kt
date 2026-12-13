package com.sipp.hydration.widget

import android.appwidget.AppWidgetManager
import android.content.ComponentName
import android.content.Intent
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class SippWidget : Module() {
  override fun definition() = ModuleDefinition {
    Name("SippWidget")
    Function("sync") { day: String, intake: Int, goal: Int ->
      val context = requireNotNull(appContext.reactContext)
      val prefs = context.getSharedPreferences("sipp_widget", 0).edit().clear()
      if (day.isNotEmpty()) prefs.putString("day", day).putInt("ml", intake).putInt("goal", goal)
      prefs.apply()
      val manager = AppWidgetManager.getInstance(context)
      // The provider belongs to :app, while inline modules compile inside :expo.
      val provider = ComponentName(context, "com.sipp.hydration.widget.SippHydrationWidgetProvider")
      val ids = manager.getAppWidgetIds(provider)
      if (ids.isNotEmpty()) {
        val update = Intent(AppWidgetManager.ACTION_APPWIDGET_UPDATE)
          .setComponent(provider)
          .putExtra(AppWidgetManager.EXTRA_APPWIDGET_IDS, ids)
        context.sendBroadcast(update)
      }
      Unit
    }
  }
}
