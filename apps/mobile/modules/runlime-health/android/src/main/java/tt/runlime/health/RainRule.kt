package tt.runlime.health

/**
 * When the morning rain notice is due (owner messages 2026-12-21-16 §2 and 2026-12-21-19, MR7-09). Plain Kotlin with no
 * Android types, so it can be checked against the shared TypeScript rule (packages/shared weather.ts backgroundNotice)
 * with the same cases: scripts/check-rain-rule.sh.
 */
internal class RainHour(val date: String, val hour: Int, val rain: Double?, val code: Int?, val lightning: Double?)

internal class RainLimits(
  val rainPercent: Double, val thunderCodes: List<Int>, val lightning: Double, val dayFrom: Int, val dayTo: Int,
)

internal object RainRule {
  /** "thunder", "afternoon", "later" or null (nothing to say). Hours before [nowHour] are ignored. */
  fun decide(rows: List<RainHour>, date: String, nowHour: Int, trainHour: Int?, l: RainLimits): String? {
    val left = rows.filter { it.date == date && it.hour >= nowHour }
    val day = left.filter { it.hour in l.dayFrom..l.dayTo }
    if (day.any { (it.code != null && it.code in l.thunderCodes) || (it.lightning != null && it.lightning > l.lightning) }) return "thunder"
    val wet = { x: RainHour -> x.rain != null && x.rain >= l.rainPercent }
    val at = (if (trainHour == null) day.firstOrNull(wet) else left.firstOrNull { it.hour == trainHour && wet(it) }) ?: return null
    return if (at.hour >= 12) "afternoon" else "later"
  }

  /** The morning window for the background notice, in Trinidad and Tobago hours. */
  fun inWindow(hour: Int, from: Int, until: Int) = hour in from until until
}
