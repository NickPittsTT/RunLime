package tt.runlime.health

import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.net.HttpURLConnection
import java.net.URL
import java.util.Calendar
import java.util.Locale
import java.util.TimeZone

/**
 * MR7-09 (owner message 2026-12-21-19): while the 15-minute step reading is on, the same background run checks the
 * forecast once on a training morning, so the rain notice also arrives when the app was not opened the day before.
 *
 * The app writes a small plan file (no-backup folder): the next training DATES only (no sessions, goals or body data),
 * the Open-Meteo address with a rough position (about 5 km), the limits and the notice texts. Nothing else is read or
 * sent. The file goes at sign-out, when alerts are switched off and when Coach data is deleted. At most one notice a
 * day: a date the app already scheduled itself is in `skip`, and a date is checked once.
 */
internal object RainNotice {
  private const val HOST = "https://api.open-meteo.com/"
  private const val CHANNEL = "coach"
  private val lock = Any()
  private fun planFile(context: Context) = File(context.noBackupFilesDir, "rain-plan.json")
  private fun doneFile(context: Context) = File(context.noBackupFilesDir, "rain-checked")

  fun save(context: Context, plan: String?) = synchronized(lock) {
    if (plan == null) {
      planFile(context).delete()
      doneFile(context).delete()
    } else {
      JSONObject(plan) // refuses anything that is not a JSON object
      planFile(context).writeText(plan)
    }
    Unit
  }

  /** Called by every background reading; almost always returns at once. Never throws. */
  fun check(context: Context) {
    try {
      val plan = synchronized(lock) { planFile(context).takeIf { it.exists() }?.readText() }?.let(::JSONObject) ?: return
      // Trinidad and Tobago is UTC−4 all year (java.util, not java.time: the app also runs on Android 7).
      val now = Calendar.getInstance(TimeZone.getTimeZone("GMT-04:00"))
      val today = String.format(Locale.ROOT, "%04d-%02d-%02d", now.get(Calendar.YEAR), now.get(Calendar.MONTH) + 1, now.get(Calendar.DAY_OF_MONTH))
      val hour = now.get(Calendar.HOUR_OF_DAY)
      if (!RainRule.inWindow(hour, plan.getInt("from"), plan.getInt("until"))) return
      if (today !in strings(plan.getJSONArray("dates")) || today in strings(plan.getJSONArray("skip"))) return
      if (synchronized(lock) { doneFile(context).takeIf { it.exists() }?.readText() } == today) return
      val rows = fetch(plan.getString("url")) ?: return // offline: the next reading tries again
      synchronized(lock) { doneFile(context).writeText(today) }
      val codes = plan.getJSONArray("thunderCodes")
      val limits = RainLimits(plan.getDouble("rainPercent"), (0 until codes.length()).map(codes::getInt), plan.getDouble("lightning"), plan.getInt("dayFrom"), plan.getInt("dayTo"))
      val kind = RainRule.decide(rows, today, hour, if (plan.isNull("trainHour")) null else plan.getInt("trainHour"), limits) ?: return
      notify(context, "coach-weather-$today", plan.getString("title"), plan.getString(kind))
    } catch (_: Exception) {
      // A broken plan file or reply only means no notice; the Coach screen still shows the indoor option.
    }
  }

  private fun strings(a: JSONArray) = (0 until a.length()).map(a::getString)

  private fun fetch(address: String): List<RainHour>? {
    if (!address.startsWith(HOST)) return null
    val connection = URL(address).openConnection() as HttpURLConnection
    return try {
      connection.connectTimeout = 8_000
      connection.readTimeout = 8_000
      connection.instanceFollowRedirects = false
      if (connection.responseCode != 200) return null
      val hourly = JSONObject(connection.inputStream.bufferedReader().use { it.readText() }).getJSONObject("hourly")
      val time = hourly.getJSONArray("time")
      fun number(key: String, i: Int): Double? = hourly.optJSONArray(key)?.let { if (i >= it.length() || it.isNull(i)) null else it.getDouble(i) }
      (0 until time.length()).map { i ->
        val t = time.getString(i)
        RainHour(t.take(10), t.substring(11, 13).toInt(), number("precipitation_probability", i), number("weather_code", i)?.toInt(), number("lightning_potential", i))
      }
    } catch (_: Exception) {
      null
    } finally {
      connection.disconnect()
    }
  }

  private fun notify(context: Context, tag: String, title: String, body: String) {
    val manager = NotificationManagerCompat.from(context)
    if (!manager.areNotificationsEnabled()) return
    if (Build.VERSION.SDK_INT >= 26) {
      context.getSystemService(NotificationManager::class.java)
        .createNotificationChannel(NotificationChannel(CHANNEL, "Coach", NotificationManager.IMPORTANCE_DEFAULT))
    }
    val open = PendingIntent.getActivity(
      context, 0, Intent(Intent.ACTION_VIEW, Uri.parse("runlime://coach")).setPackage(context.packageName),
      PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT,
    )
    val icon = context.resources.getIdentifier("notification_icon", "drawable", context.packageName).takeIf { it != 0 } ?: context.applicationInfo.icon
    val notice = NotificationCompat.Builder(context, CHANNEL).setSmallIcon(icon).setContentTitle(title).setContentText(body)
      .setStyle(NotificationCompat.BigTextStyle().bigText(body)).setContentIntent(open).setAutoCancel(true).build()
    try {
      manager.notify(tag, 0, notice)
    } catch (_: SecurityException) {
      // Notification permission was taken away between the check and here.
    }
  }
}
