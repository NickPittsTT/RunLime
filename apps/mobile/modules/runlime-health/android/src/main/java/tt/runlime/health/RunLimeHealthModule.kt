package tt.runlime.health

import android.app.Activity
import android.health.connect.*
import android.health.connect.datatypes.*
import android.health.connect.datatypes.Record
import android.os.Build
import android.os.Bundle
import android.os.OutcomeReceiver
import android.widget.TextView
import expo.modules.kotlin.Promise
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.time.Instant
import java.time.LocalDate
import java.time.ZoneId
import java.time.temporal.ChronoUnit
import java.util.concurrent.Executor

class Explanation : Activity() {
  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    setContentView(TextView(this).apply {
      setPadding(48, 96, 48, 48)
      textSize = 18f
      text = "RunLime separately reads daily step totals for personal history and goals, or exercise, distance and optional heart rate on request to show recent walks, runs and heart-rate bands on this phone. No routes or uploads. Close the import screen to clear the results. Manage access in Health Connect."
    })
  }
}

class RunLimeHealthModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("RunLimeHealth")
    AsyncFunction("steps") { dates: List<String>, promise: Promise ->
      if (Build.VERSION.SDK_INT < 34 || dates.size !in 1..30) {
        promise.reject("E_UNAVAILABLE", "Health Connect unavailable", null)
      } else {
        val context = requireNotNull(appContext.reactContext)
        val manager = requireNotNull(context.getSystemService(HealthConnectManager::class.java))
        Reader(manager, context.mainExecutor, promise).steps(dates)
      }
    }
    AsyncFunction("readWorkouts") { days: Int, includeHeart: Boolean, promise: Promise ->
      if (Build.VERSION.SDK_INT < 34 || days !in 1..30) {
        promise.reject("E_UNAVAILABLE", "Health Connect unavailable", null)
      } else {
        val context = requireNotNull(appContext.reactContext)
        val manager = requireNotNull(context.getSystemService(HealthConnectManager::class.java))
        Reader(manager, context.mainExecutor, promise).load(days, includeHeart)
      }
    }
  }
}

@android.annotation.TargetApi(34)
private class Reader(val manager: HealthConnectManager, val executor: Executor, val promise: Promise) {
  private fun range(start: Instant, end: Instant) = TimeInstantRangeFilter.Builder()
    .setStartTime(start).setEndTime(end).build()

  // One platform aggregate per civil day. Never add individual data origins together.
  fun steps(dates: List<String>) {
    val zone = ZoneId.of("America/Port_of_Spain")
    val totals = mutableListOf<Map<String, Any?>>()
    fun next(i: Int) {
      if (i == dates.size) {
        promise.resolve(totals)
        return
      }
      try {
        val day = LocalDate.parse(dates[i])
        val window = range(day.atStartOfDay(zone).toInstant(), day.plusDays(1).atStartOfDay(zone).toInstant())
        val request = AggregateRecordsRequest.Builder<Long>(window)
          .addAggregationType(StepsRecord.STEPS_COUNT_TOTAL).build()
        manager.aggregate(request, executor, object : OutcomeReceiver<AggregateRecordsResponse<Long>, HealthConnectException> {
          override fun onResult(result: AggregateRecordsResponse<Long>) {
            totals.add(mapOf("date" to dates[i], "count" to result.get(StepsRecord.STEPS_COUNT_TOTAL)?.toDouble()))
            next(i + 1)
          }
          override fun onError(error: HealthConnectException) {
            promise.reject("E_READ", "Check Health Connect access", null)
          }
        })
      } catch (_: Exception) {
        promise.reject("E_READ", "Check Health Connect access", null)
      }
    }
    next(0)
  }

  private fun <T : Record> page(type: Class<T>, range: TimeRangeFilter, rows: MutableList<T> = mutableListOf(),
                               token: Long = -1, done: (List<T>) -> Unit) {
    try {
      val builder = ReadRecordsRequestUsingFilters.Builder(type).setTimeRangeFilter(range)
      if (token != -1L) builder.setPageToken(token)
      manager.readRecords(builder.build(), executor, object : OutcomeReceiver<ReadRecordsResponse<T>, HealthConnectException> {
        override fun onResult(response: ReadRecordsResponse<T>) {
          rows.addAll(response.records)
          if (response.nextPageToken == -1L) done(rows)
          else page(type, range, rows, response.nextPageToken, done)
        }
        override fun onError(error: HealthConnectException) {
          promise.reject("E_READ", "Could not read Health Connect", null)
        }
      })
    } catch (_: Exception) {
      promise.reject("E_ACCESS", "Check Health Connect permissions", null)
    }
  }

  fun load(days: Int, includeHeart: Boolean) {
    val now = Instant.now()
    val window = range(now.minus(days.toLong(), ChronoUnit.DAYS), now)
    page(ExerciseSessionRecord::class.java, window) { sessions ->
      val activities = sessions.filter { it.exerciseType == ExerciseSessionType.EXERCISE_SESSION_TYPE_RUNNING ||
        it.exerciseType == ExerciseSessionType.EXERCISE_SESSION_TYPE_WALKING }
      page(DistanceRecord::class.java, window) { distances ->
        val results = mutableListOf<Map<String, Any>>()
        fun readSession(index: Int) {
          if (index == activities.size) {
            promise.resolve(results)
            return
          }
          val s = activities[index]
          val origin = s.metadata.dataOrigin.packageName
          val metres = distances.filter { it.metadata.dataOrigin.packageName == origin &&
            it.startTime >= s.startTime && it.endTime <= s.endTime }.sumOf { it.distance.inMeters }
          fun append(samples: List<Int>) {
            results.add(mapOf("start" to s.startTime.toEpochMilli().toDouble(), "end" to s.endTime.toEpochMilli().toDouble(),
              "metres" to metres, "samples" to samples,
              "type" to if (s.exerciseType == ExerciseSessionType.EXERCISE_SESSION_TYPE_RUNNING) "run" else "walk"))
            executor.execute { readSession(index + 1) }
          }
          if (!includeHeart) {
            append(emptyList())
          } else {
            page(HeartRateRecord::class.java, range(s.startTime, s.endTime)) { heart ->
              append(heart.filter { it.metadata.dataOrigin.packageName == origin }.flatMap { it.samples }
                .filter { it.time >= s.startTime && it.time < s.endTime }.map { it.beatsPerMinute.toInt() })
            }
          }
        }
        readSession(0)
      }
    }
  }
}
