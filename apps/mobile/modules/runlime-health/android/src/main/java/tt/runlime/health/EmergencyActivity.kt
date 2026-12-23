package tt.runlime.health

import android.annotation.SuppressLint
import android.app.Activity
import android.app.KeyguardManager
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.location.Location
import android.location.LocationListener
import android.location.LocationManager
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.view.View
import android.view.ViewGroup
import android.view.WindowInsets
import android.view.WindowManager
import android.widget.Button
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import org.json.JSONObject
import java.io.File
import java.net.HttpURLConnection
import java.net.URL
import java.text.DateFormat
import java.util.Date
import java.util.Locale
import kotlin.concurrent.thread

/** The race's medical tent and emergency contact, written by the app on race day (public details; they expire). */
internal object EmergencyRace {
  private fun file(context: Context) = File(context.noBackupFilesDir, "emergency-race.json")
  @Synchronized fun save(context: Context, json: String?) {
    if (json == null) file(context).delete() else file(context).writeText(JSONObject(json).toString())
  }
  @Synchronized fun load(context: Context): JSONObject? = try {
    val race = file(context).takeIf { it.exists() }?.readText()?.let(::JSONObject)
    if (race != null && System.currentTimeMillis() >= race.getLong("until")) {
      file(context).delete() // past the race's window: gone, not only hidden (FA-14)
      null
    } else race
  } catch (_: Exception) {
    null
  }
}

/**
 * Owner message 2026-12-21-12: the emergency sheet over the lock screen, opened from the run notification. It is its own
 * small native screen, so nothing else of RunLime (runs, profile, chats) can be reached without unlocking, and it works
 * even if the app's own screen is not running. It NEVER calls: a number only opens the phone's dialler, filled in.
 * The numbers are the same as coach_rules.emergency (checked by Emergency.test.tsx).
 */
class EmergencyActivity : Activity() {
  private val main = Handler(Looper.getMainLooper())
  private lateinit var where: TextView
  private lateinit var detail: TextView
  private var address: String? = null
  private var looked: Location? = null
  private var looking = false
  private var nextLook = 0L
  private var shown: Location? = null
  /** An old position must show its age while the sheet stays open (FA-04). */
  private val tick = object : Runnable {
    override fun run() {
      draw()
      main.postDelayed(this, 10_000)
    }
  }
  private val listener = object : LocationListener {
    override fun onLocationChanged(location: Location) = show(location)
    override fun onProviderEnabled(provider: String) = Unit
    override fun onProviderDisabled(provider: String) = Unit
    @Deprecated("Needed on Android 9 and older") override fun onStatusChanged(provider: String?, status: Int, extras: Bundle?) = Unit
  }

  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    if (Build.VERSION.SDK_INT >= 27) setShowWhenLocked(true)
    else @Suppress("DEPRECATION") window.addFlags(WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED)
    window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
    build()
  }

  /** Opened again from the notification: today's race details and the lock state may have changed. */
  override fun onNewIntent(intent: Intent) {
    super.onNewIntent(intent)
    build()
    draw()
  }

  override fun onStart() {
    super.onStart()
    findMe()
    main.postDelayed(tick, 10_000)
  }

  override fun onStop() {
    super.onStop()
    main.removeCallbacks(tick)
    (getSystemService(LOCATION_SERVICE) as LocationManager).removeUpdates(listener)
  }

  // ---------- the sheet ----------
  private fun dp(n: Int) = (n * resources.displayMetrics.density).toInt()
  private fun text(value: String, size: Float, bold: Boolean = false, color: Int = Color.WHITE) = TextView(this).apply {
    text = value
    textSize = size
    setTextColor(color)
    if (bold) typeface = Typeface.DEFAULT_BOLD
    setPadding(0, dp(6), 0, dp(6))
  }
  private fun button(label: String, fill: Int, onTap: () -> Unit) = Button(this).apply {
    text = label
    isAllCaps = false
    textSize = 20f
    typeface = Typeface.DEFAULT_BOLD
    setTextColor(Color.WHITE)
    background = GradientDrawable().apply { setColor(fill); cornerRadius = dp(12).toFloat() }
    minHeight = dp(64)
    setOnClickListener { onTap() }
  }

  private fun build() {
    val dark = Color.parseColor("#0B1210")
    val red = Color.parseColor("#B91C1C")
    val grey = Color.parseColor("#334155")
    val column = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL; setPadding(dp(20), dp(12), dp(20), dp(24)) }
    fun add(v: View, gap: Int = 0) = column.addView(v, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply { topMargin = dp(gap) })
    add(text("Emergency", 28f, true).apply { if (Build.VERSION.SDK_INT >= 28) isAccessibilityHeading = true })
    EmergencyRace.load(this)?.let { race ->
      add(text(race.optString("name"), 18f, true))
      field(race, "medical_tent")?.let { add(text("Medical tent: $it", 20f)) }
      field(race, "contact_phone")?.let { phone ->
        add(button("Race contact${field(race, "contact_name")?.let { ": $it" } ?: ""}  $phone", red) { dial(phone) }, 6)
      }
    }
    add(text("Tap a number to open your phone's dialler, then press call. RunLime never calls for you.", 16f))
    for ((label, number) in NUMBERS) add(button("$label  $number", red) { dial(number) }, 8)
    if (locked()) {
      add(text("Your phone asks you to unlock before it opens the dialler. Without unlocking, use the phone's own emergency call:", 14f), 8)
      add(button("Emergency call without unlocking", grey) { phoneEmergencyDialler() }, 4)
    }
    add(text("Where am I", 20f, true), 12)
    where = text("Finding your position…", 24f, true)
    add(where)
    detail = text("", 14f)
    add(detail)
    add(button("Open this place on the map (unlock first)", grey) { unlocked { openMap() } }, 8)
    add(button("Share my location (unlock first)", grey) { unlocked { openApp() } }, 12)
    add(text("RunLime is not an emergency service and does not contact anyone for you. To find the nearest address, your position is sent to OpenStreetMap; RunLime does not keep it.", 13f), 8)
    add(button("Close", grey) { finish() }, 8)
    val scroll = ScrollView(this).apply { setBackgroundColor(dark); addView(column) }
    // Edge to edge (always from Android 16): keep the content clear of the status and navigation bars.
    scroll.setOnApplyWindowInsetsListener { v, insets ->
      if (Build.VERSION.SDK_INT >= 30) {
        val bars = insets.getInsets(WindowInsets.Type.systemBars() or WindowInsets.Type.displayCutout())
        v.setPadding(bars.left, bars.top, bars.right, bars.bottom)
      } else {
        @Suppress("DEPRECATION")
        v.setPadding(insets.systemWindowInsetLeft, insets.systemWindowInsetTop, insets.systemWindowInsetRight, insets.systemWindowInsetBottom)
      }
      insets
    }
    setContentView(scroll)
  }

  private fun field(o: JSONObject, key: String) = if (o.isNull(key)) null else o.optString(key).takeIf { it.isNotBlank() }

  // ---------- dialler and unlocking ----------
  private fun locked() = (getSystemService(KEYGUARD_SERVICE) as KeyguardManager).isKeyguardLocked

  private fun unlocked(then: () -> Unit) {
    val keyguard = getSystemService(KEYGUARD_SERVICE) as KeyguardManager
    if (!keyguard.isKeyguardLocked || Build.VERSION.SDK_INT < 26) return then()
    keyguard.requestDismissKeyguard(this, object : KeyguardManager.KeyguardDismissCallback() {
      override fun onDismissSucceeded() = then()
    })
  }

  private fun start(intent: Intent): Boolean = try {
    startActivity(intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
    true
  } catch (_: Exception) {
    false
  }

  /** ACTION_DIAL only fills in the number; the person presses call. */
  private fun dial(number: String) = unlocked {
    start(Intent(Intent.ACTION_DIAL, Uri.fromParts("tel", number.filter { it.isDigit() || it == '+' }, null)))
    Unit
  }

  /** The phone's own emergency keypad, which works on a locked phone. */
  private fun phoneEmergencyDialler() {
    if (!start(Intent("com.android.phone.EmergencyDialer.DIAL"))) {
      detail.text = "This phone does not let RunLime open its emergency keypad. Use the word Emergency on the unlock screen."
    }
  }

  private fun openApp() {
    start(Intent(Intent.ACTION_VIEW, Uri.parse("runlime://emergency")).setPackage(packageName))
    finish()
  }

  /** The only place the coordinates go: inside the map link. */
  private fun openMap() {
    val l = shown ?: return
    start(Intent(Intent.ACTION_VIEW, Uri.parse(String.format(Locale.ROOT, "https://www.google.com/maps/search/?api=1&query=%.5f%%2C%.5f", l.latitude, l.longitude))))
  }

  // ---------- where am I ----------
  private fun findMe() {
    if (checkSelfPermissionCompat(android.Manifest.permission.ACCESS_FINE_LOCATION) || checkSelfPermissionCompat(android.Manifest.permission.ACCESS_COARSE_LOCATION)) listen()
    else where.text = "RunLime is not allowed to use your location. Say the street, junction or landmark you can see."
  }

  private fun checkSelfPermissionCompat(p: String) = Build.VERSION.SDK_INT < 23 || checkSelfPermission(p) == PackageManager.PERMISSION_GRANTED

  @SuppressLint("MissingPermission")
  private fun listen() {
    val manager = getSystemService(LOCATION_SERVICE) as LocationManager
    val providers = manager.getProviders(true).filter { it != LocationManager.PASSIVE_PROVIDER }
    if (providers.isEmpty()) {
      where.text = "Your position is not available. Turn on location, or say the street, junction or landmark you can see."
      return
    }
    val recent = providers.mapNotNull { try { manager.getLastKnownLocation(it) } catch (_: Exception) { null } }
      .filter { System.currentTimeMillis() - it.time < 10 * 60_000 }.maxByOrNull { it.time }
    recent?.let(::show)
    // 0 metres: someone lying still must keep getting fresh positions, or theirs would turn "old".
    for (p in providers) try { manager.requestLocationUpdates(p, 5_000L, 0f, listener, Looper.getMainLooper()) } catch (_: Exception) { }
  }

  private fun show(l: Location) {
    val before = shown
    // A rough network position never replaces a recent GPS one.
    if (before != null && (l.time < before.time || l.time - before.time < 30_000 && l.accuracy > before.accuracy * 2)) return
    shown = l
    draw()
    if (looking || System.currentTimeMillis() < nextLook || looked?.let { it.distanceTo(l) <= SAME_STREET_M } == true) return
    looking = true
    nextLook = System.currentTimeMillis() + 15_000 // a failed look-up waits before it asks again
    thread {
      val found = lookUp(l)
      main.post {
        looking = false
        if (found != null) { looked = l; address = found }
        if (!isDestroyed) draw()
      }
    }
  }

  private fun ago(ms: Long): String {
    val min = maxOf(0L, ms) / 60_000
    return if (min < 1) "less than a minute ago" else if (min < 60) "$min min ago" else "${min / 60} h ${min % 60} min ago"
  }

  /** FA-04: the same rules as describeWhere in the shared package. The street leads, and only while it belongs to this
   *  position; coordinates are never written out. */
  private fun draw() {
    val l = shown ?: return
    val now = System.currentTimeMillis()
    val age = now - l.time
    val old = age > OLD_PLACE_MS
    val at = looked
    val street = address?.takeIf { at != null && at.distanceTo(l) <= SAME_STREET_M }
    where.text = if (street == null) "Say the street, junction or landmark you can see."
    else if (old) "Last known place, ${ago(age)}: near $street"
    else "Near $street"
    val time = DateFormat.getTimeInstance(DateFormat.SHORT).format(Date(l.time))
    detail.text = listOfNotNull(
      address?.takeIf { street == null && at != null }?.let { "Last known street, ${ago(now - at!!.time)}: $it" },
      (if (old) "Old position, from $time (${ago(age)})" else "Position at $time") + " · within about ${maxOf(5, Math.round(l.accuracy / 5) * 5)} m",
      if (street == null) (if (looking) "Looking for the street name…" else "No street name found, or no connection.") else null,
      if (address != null) "Address: © OpenStreetMap contributors" else null,
    ).joinToString("\n")
  }

  private fun lookUp(l: Location): String? {
    val url = String.format(Locale.ROOT, "https://nominatim.openstreetmap.org/reverse?lat=%.5f&lon=%.5f&format=jsonv2&zoom=18&addressdetails=0&accept-language=en", l.latitude, l.longitude)
    var connection: HttpURLConnection? = null
    return try {
      connection = (URL(url).openConnection() as HttpURLConnection).apply {
        connectTimeout = 8_000
        readTimeout = 8_000
        setRequestProperty("User-Agent", "RunLime-app")
      }
      if (connection.responseCode != 200) null
      else JSONObject(connection.inputStream.bufferedReader().use { it.readText() }).optString("display_name").split(",").map { it.trim() }
        .filter { it.isNotEmpty() && !it.matches(Regex("\\d{5,6}")) && it != "Trinidad and Tobago" }.take(5).joinToString(", ").take(160).ifEmpty { null }
    } catch (_: Exception) {
      null
    } finally {
      connection?.disconnect()
    }
  }

  companion object {
    // The same numbers as OLD_PLACE_MS and SAME_STREET_M in packages/shared/src/location.
    private const val OLD_PLACE_MS = 120_000L
    private const val SAME_STREET_M = 100f
    private val NUMBERS = listOf("Ambulance" to "811", "Police" to "999", "Fire, or backup ambulance" to "990")
  }
}
