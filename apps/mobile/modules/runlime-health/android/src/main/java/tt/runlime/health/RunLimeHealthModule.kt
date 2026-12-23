package tt.runlime.health

import android.Manifest
import android.app.Activity
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.hardware.Sensor
import android.hardware.SensorEvent
import android.hardware.SensorEventListener
import android.hardware.SensorManager
import android.os.Build
import android.os.Bundle
import android.os.SystemClock
import android.widget.TextView
import androidx.health.connect.client.HealthConnectClient
import androidx.health.connect.client.PermissionController
import androidx.health.connect.client.permission.HealthPermission
import androidx.health.connect.client.records.DistanceRecord
import androidx.health.connect.client.records.ExerciseSessionRecord
import androidx.health.connect.client.records.HeartRateRecord
import androidx.health.connect.client.records.Record
import androidx.health.connect.client.records.StepsRecord
import androidx.health.connect.client.request.AggregateRequest
import androidx.health.connect.client.request.ReadRecordsRequest
import androidx.health.connect.client.time.TimeRangeFilter
import androidx.work.CoroutineWorker
import androidx.work.ExistingPeriodicWorkPolicy
import androidx.work.PeriodicWorkRequestBuilder
import androidx.work.WorkManager
import androidx.work.WorkerParameters
import expo.modules.kotlin.activityresult.AppContextActivityResultContract
import expo.modules.kotlin.activityresult.AppContextActivityResultLauncher
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.functions.Coroutine
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import kotlinx.coroutines.suspendCancellableCoroutine
import kotlinx.coroutines.withTimeoutOrNull
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.io.Serializable
import java.security.MessageDigest
import java.time.Instant
import java.time.LocalDate
import java.time.ZoneId
import java.time.temporal.ChronoUnit
import java.util.concurrent.TimeUnit
import kotlin.coroutines.resume
import kotlin.reflect.KClass

/** Shown by Health Connect (Android 9–13) and the system permission screen (Android 14+). */
class Explanation : Activity() {
  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    setContentView(TextView(this).apply {
      setPadding(48, 96, 48, 48)
      textSize = 18f
      text = "RunLime reads your daily step totals to show them, your goal and your history on this phone. On request it " +
        "also reads walks and runs with their distance, and heart rate only if you choose, to show them on one screen. " +
        "Nothing is uploaded, and steps never count on leaderboards or badges. You can turn steps off in RunLime and " +
        "remove access in Health Connect at any time."
    })
  }
}

private const val PROVIDER = "com.google.android.apps.healthdata"
private val TT: ZoneId = ZoneId.of("America/Port_of_Spain")
private val KINDS: Map<String, KClass<out Record>> = mapOf(
  "STEPS" to StepsRecord::class,
  "EXERCISE" to ExerciseSessionRecord::class,
  "DISTANCE" to DistanceRecord::class,
  "HEART_RATE" to HeartRateRecord::class,
)
private fun permissionOf(kind: String) = HealthPermission.getReadPermission(KINDS.getValue(kind))

/** The Health Connect permission screen, wrapped so Expo can launch it from the current activity. */
data class PermissionRequest(val permissions: ArrayList<String>) : Serializable
private class HealthPermissionContract : AppContextActivityResultContract<PermissionRequest, Set<String>> {
  private val inner = PermissionController.createRequestPermissionResultContract(PROVIDER)
  override fun createIntent(context: Context, input: PermissionRequest): Intent = inner.createIntent(context, input.permissions.toSet())
  override fun parseResult(input: PermissionRequest, resultCode: Int, intent: Intent?): Set<String> = inner.parseResult(resultCode, intent)
}

private class HealthException(message: String) : CodedException("E_HEALTH", message, null)

class RunLimeHealthModule : Module() {
  private lateinit var permissionLauncher: AppContextActivityResultLauncher<PermissionRequest, Set<String>>
  private val context: Context get() = requireNotNull(appContext.reactContext).applicationContext

  /** Health Connect needs Android 9 (API 28) or later. */
  private fun status(): String = when {
    Build.VERSION.SDK_INT < 28 -> "unsupported"
    else -> when (HealthConnectClient.getSdkStatus(context, PROVIDER)) {
      HealthConnectClient.SDK_AVAILABLE -> "available"
      HealthConnectClient.SDK_UNAVAILABLE_PROVIDER_UPDATE_REQUIRED -> "update_required"
      else -> "unavailable"
    }
  }
  private fun client(): HealthConnectClient {
    if (status() != "available") throw HealthException("Health Connect unavailable")
    return HealthConnectClient.getOrCreate(context, PROVIDER)
  }
  private suspend fun granted(): List<String> {
    val have = client().permissionController.getGrantedPermissions()
    return KINDS.keys.filter { permissionOf(it) in have }
  }

  override fun definition() = ModuleDefinition {
    Name("RunLimeHealth")

    RegisterActivityContracts {
      permissionLauncher = registerForActivityResult(HealthPermissionContract())
    }

    // ---------- Health Connect ----------
    AsyncFunction("sdkStatus") { -> status() }

    AsyncFunction("grantedHealth") Coroutine { -> granted() }

    AsyncFunction("requestHealth") Coroutine { kinds: List<String> ->
      val wanted = kinds.filter { it in KINDS }
      if (wanted.isEmpty()) throw HealthException("Nothing to request")
      client()
      permissionLauncher.launch(PermissionRequest(ArrayList(wanted.map(::permissionOf))))
      granted()
    }

    // One Health Connect aggregate per TT day. Health Connect removes phone and watch duplicates itself; data origins
    // are never added together here.
    AsyncFunction("steps") Coroutine { dates: List<String> ->
      if (dates.size !in 1..30) throw HealthException("Choose 1 to 30 days")
      val hc = client()
      dates.map { date ->
        val d = LocalDate.parse(date)
        val response = hc.aggregate(AggregateRequest(
          metrics = setOf(StepsRecord.COUNT_TOTAL),
          timeRangeFilter = TimeRangeFilter.between(d.atStartOfDay(TT).toInstant(), d.plusDays(1).atStartOfDay(TT).toInstant()),
        ))
        mapOf("date" to date, "count" to response[StepsRecord.COUNT_TOTAL]?.toDouble())
      }
    }

    AsyncFunction("readWorkouts") Coroutine { days: Int, includeHeart: Boolean ->
      if (days !in 1..30) throw HealthException("Choose 1 to 30 days")
      val hc = client()
      val now = Instant.now()
      val window = TimeRangeFilter.between(now.minus(days.toLong(), ChronoUnit.DAYS), now)
      val sessions = readAll(hc, ExerciseSessionRecord::class, window).filter {
        it.exerciseType == ExerciseSessionRecord.EXERCISE_TYPE_RUNNING || it.exerciseType == ExerciseSessionRecord.EXERCISE_TYPE_WALKING
      }
      val distances = readAll(hc, DistanceRecord::class, window)
      sessions.map { s ->
        val origin = s.metadata.dataOrigin.packageName
        val metres = distances.filter { it.metadata.dataOrigin.packageName == origin && it.startTime >= s.startTime && it.endTime <= s.endTime }
          .sumOf { it.distance.inMeters }
        val samples = if (!includeHeart) emptyList() else readAll(hc, HeartRateRecord::class, TimeRangeFilter.between(s.startTime, s.endTime))
          .filter { it.metadata.dataOrigin.packageName == origin }
          .flatMap { it.samples }
          .filter { it.time >= s.startTime && it.time < s.endTime }
          .map { it.beatsPerMinute.toInt() }
        mapOf(
          "start" to s.startTime.toEpochMilli().toDouble(), "end" to s.endTime.toEpochMilli().toDouble(),
          "metres" to metres, "samples" to samples,
          "type" to if (s.exerciseType == ExerciseSessionRecord.EXERCISE_TYPE_RUNNING) "run" else "walk",
        )
      }
    }

    // ---------- Phone step sensor (fallback) ----------
    AsyncFunction("hasStepSensor") { -> StepSensor.available(context) }

    AsyncFunction("sampleSteps") Coroutine { owner: String ->
      val sample = StepSensor.read(context) ?: return@Coroutine null
      if (!SampleStore.append(context, owner, sample)) return@Coroutine null
      sample.toMap()
    }

    AsyncFunction("stepSamples") { owner: String -> SampleStore.load(context, owner).map { it.toMap() } }

    // Every 15 minutes while the runner's steps switch is on (owner message 2026-12-20-04 §2). No location.
    AsyncFunction("startStepSampling") { owner: String ->
      SampleStore.setOwner(context, owner)
      val request = PeriodicWorkRequestBuilder<StepSampleWorker>(15, TimeUnit.MINUTES).build()
      WorkManager.getInstance(context).enqueueUniquePeriodicWork(WORK, ExistingPeriodicWorkPolicy.UPDATE, request)
      // Lets the app notice a phone that never runs the reading (HyperOS and similar battery savers).
      SampleStore.record(context, "started")
    }

    // The off switch stops the work at once; clear=true also deletes this account's readings. Taking the owner away
    // comes first: from then on no reading that is still under way can be stored (FA-10). Another account's readings
    // on this phone go on (FA-09: an earlier account's removal may be finished later).
    AsyncFunction("stopStepSampling") { owner: String, clear: Boolean ->
      if (SampleStore.release(context, owner)) WorkManager.getInstance(context).cancelUniqueWork(WORK)
      if (clear) SampleStore.clear(context, owner)
    }

    /** MR7-09: the next training dates and rain limits for the background check, or null to forget them. */
    AsyncFunction("setRainPlan") { plan: String? -> RainNotice.save(context, plan) }

    /** 21-12: today's race medical tent and emergency contact for the lock-screen emergency sheet; null removes them. */
    AsyncFunction("setEmergencyRace") { json: String? -> EmergencyRace.save(context, json) }

    /** What the 15-minute job last did (for the emulator check and the report; no step counts). */
    AsyncFunction("samplingStatus") { -> SampleStore.status(context) }
  }
}

private suspend fun <T : Record> readAll(hc: HealthConnectClient, type: KClass<T>, range: TimeRangeFilter): List<T> {
  val rows = mutableListOf<T>()
  var token: String? = null
  do {
    val response = hc.readRecords(ReadRecordsRequest(recordType = type, timeRangeFilter = range, pageToken = token))
    rows.addAll(response.records)
    token = response.pageToken
  } while (token != null)
  return rows
}

private const val WORK = "runlime-step-sample"

internal data class Sample(val at: Long, val counter: Double, val boot: Long) {
  fun toMap() = mapOf("at" to at.toDouble(), "counter" to counter, "boot" to boot.toDouble())
}

internal object StepSensor {
  fun available(context: Context) =
    context.getSystemService(SensorManager::class.java)?.getDefaultSensor(Sensor.TYPE_STEP_COUNTER) != null

  private fun allowed(context: Context) = Build.VERSION.SDK_INT < 29 ||
    context.checkSelfPermission(Manifest.permission.ACTIVITY_RECOGNITION) == PackageManager.PERMISSION_GRANTED

  /** One reading of the counter (steps since the phone started), or null if none arrives within 8 s. */
  suspend fun read(context: Context): Sample? {
    if (!allowed(context)) return null
    val manager = context.getSystemService(SensorManager::class.java) ?: return null
    val sensor = manager.getDefaultSensor(Sensor.TYPE_STEP_COUNTER) ?: return null
    val counter = withTimeoutOrNull(8_000) {
      suspendCancellableCoroutine<Double> { continuation ->
        val listener = object : SensorEventListener {
          override fun onSensorChanged(event: SensorEvent) {
            manager.unregisterListener(this)
            if (continuation.isActive) continuation.resume(event.values[0].toDouble())
          }
          override fun onAccuracyChanged(sensor: Sensor?, accuracy: Int) = Unit
        }
        manager.registerListener(listener, sensor, SensorManager.SENSOR_DELAY_NORMAL)
        continuation.invokeOnCancellation { manager.unregisterListener(listener) }
      }
    } ?: return null
    val now = System.currentTimeMillis()
    return Sample(now, counter, now - SystemClock.elapsedRealtime())
  }

  fun reason(context: Context) = when {
    !available(context) -> "no-sensor"
    !allowed(context) -> "no-permission"
    else -> "no-event"
  }
}

/**
 * Readings live only on this phone, in the app's no-backup folder (never in Android backups), one file per account
 * (named by a hash of the account id), at most 31 days. Nothing here is uploaded.
 */
internal object SampleStore {
  private const val MAX_AGE_MS = 31L * 86_400_000
  private const val MAX_ROWS = 31 * 96 + 50
  private val lock = Any()

  private fun hash(value: String) = MessageDigest.getInstance("SHA-256").digest(value.toByteArray())
    .joinToString("") { "%02x".format(it) }.take(32)
  private fun file(context: Context, owner: String) = File(context.noBackupFilesDir, "steps-${hash(owner)}.json")
  private fun ownerFile(context: Context) = File(context.noBackupFilesDir, "steps-owner")
  private fun statusFile(context: Context) = File(context.noBackupFilesDir, "steps-status.json")

  fun setOwner(context: Context, owner: String?) {
    synchronized(lock) { if (owner == null) ownerFile(context).delete() else ownerFile(context).writeText(owner) }
  }
  fun owner(context: Context): String? = synchronized(lock) {
    ownerFile(context).takeIf { it.exists() }?.readText()?.takeIf { it.isNotBlank() }
  }

  fun load(context: Context, owner: String): List<Sample> = synchronized(lock) {
    val f = file(context, owner)
    if (!f.exists()) return emptyList()
    return try {
      val array = JSONArray(f.readText())
      (0 until array.length()).map { array.getJSONObject(it) }
        .map { Sample(it.getLong("at"), it.getDouble("counter"), it.getLong("boot")) }
    } catch (_: Exception) {
      f.delete()
      emptyList()
    }
  }

  private fun ownerNow(context: Context) = owner(context)

  /** Steps off for this account: true when nobody's readings go on. */
  fun release(context: Context, owner: String): Boolean = synchronized(lock) {
    val now = ownerNow(context)
    if (now != null && now != owner) return false
    if (ownerFile(context).exists() && !ownerFile(context).delete()) throw HealthException("Could not turn step readings off")
    true
  }

  /** Stored only while this account has steps on: a reading takes up to 8 seconds and may end after the off switch. */
  fun append(context: Context, owner: String, sample: Sample): Boolean {
    synchronized(lock) {
      if (ownerNow(context) != owner) return false
      val kept = (load(context, owner) + sample).filter { sample.at - it.at <= MAX_AGE_MS }.takeLast(MAX_ROWS)
      val array = JSONArray()
      kept.forEach { array.put(JSONObject().put("at", it.at).put("counter", it.counter).put("boot", it.boot)) }
      file(context, owner).writeText(array.toString())
      return true
    }
  }

  fun clear(context: Context, owner: String) {
    synchronized(lock) {
      val f = file(context, owner)
      if (f.exists() && !f.delete()) throw HealthException("Could not delete step readings")
      if (ownerNow(context) == null) statusFile(context).delete()
    }
  }

  fun record(context: Context, result: String) {
    synchronized(lock) {
      statusFile(context).writeText(JSONObject().put("at", System.currentTimeMillis()).put("result", result).toString())
    }
  }
  fun status(context: Context): Map<String, Any?> = synchronized(lock) {
    val f = statusFile(context)
    if (!f.exists()) return mapOf("at" to null, "result" to null)
    return try {
      val o = JSONObject(f.readText())
      mapOf("at" to o.getLong("at").toDouble(), "result" to o.getString("result"))
    } catch (_: Exception) {
      mapOf("at" to null, "result" to null)
    }
  }
}

/** The 15-minute reading. Runs only while an account has the steps switch on; otherwise it cancels itself. */
class StepSampleWorker(context: Context, params: WorkerParameters) : CoroutineWorker(context, params) {
  override suspend fun doWork(): Result {
    val owner = SampleStore.owner(applicationContext)
    if (owner == null) {
      WorkManager.getInstance(applicationContext).cancelUniqueWork(WORK)
      return Result.success()
    }
    val sample = StepSensor.read(applicationContext)
    if (sample == null) {
      // Android can withhold sensor events from apps in the background; record that honestly, never a made-up value.
      SampleStore.record(applicationContext, StepSensor.reason(applicationContext))
    } else {
      if (!SampleStore.append(applicationContext, owner, sample)) return Result.success() // turned off meanwhile
      SampleStore.record(applicationContext, "sample")
    }
    RainNotice.check(applicationContext)
    return Result.success()
  }
}
