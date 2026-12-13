package com.sipp.hydration.widget

import android.appwidget.AppWidgetManager
import android.content.ComponentName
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
      val ids = manager.getAppWidgetIds(ComponentName(context, SippHydrationWidgetProvider::class.java))
      SippHydrationWidgetProvider().onUpdate(context, manager, ids)
    }
  }
}
