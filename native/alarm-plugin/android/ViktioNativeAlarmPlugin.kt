package se.vibogruppen.viktio.alarm

import android.Manifest
import android.app.AlarmManager
import android.app.NotificationManager
import android.content.pm.PackageManager
import android.os.Build
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin

@CapacitorPlugin(name = "ViktioNativeAlarm")
class ViktioNativeAlarmPlugin : Plugin() {
    @PluginMethod
    fun getCapabilities(call: PluginCall) {
        val alarms = context.getSystemService(AlarmManager::class.java)
        val notifications = context.getSystemService(NotificationManager::class.java)
        val exact = Build.VERSION.SDK_INT < Build.VERSION_CODES.S || alarms.canScheduleExactAlarms()
        val fullScreen = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
            notifications.canUseFullScreenIntent()
        } else {
            Build.VERSION.SDK_INT < Build.VERSION_CODES.Q ||
                context.checkSelfPermission(Manifest.permission.USE_FULL_SCREEN_INTENT) == PackageManager.PERMISSION_GRANTED
        }

        call.resolve(JSObject().apply {
            put("backend", "alarmManager")
            put("exact", exact)
            put("fullScreen", fullScreen)
            put("notifications", notifications.areNotificationsEnabled())
        })
    }
}
