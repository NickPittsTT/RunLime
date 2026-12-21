#!/usr/bin/env bash
# MR7-09: compiles the app's RainRule.kt with the Kotlin compiler that ships with Gradle and runs it on the shared
# cases (packages/shared/test/training/fixtures/rain-rule.txt, written by rainRule.test.ts from the TypeScript rule).
set -euo pipefail
root=$(cd "$(dirname "$0")/.." && pwd)
lib=${KOTLIN_LIB:-$(ls -d /opt/gradle*/lib /usr/share/gradle*/lib 2>/dev/null | head -1 || true)}
cp=$(ls "$lib"/kotlin-compiler-embeddable-*.jar "$lib"/kotlin-stdlib-2*.jar "$lib"/kotlin-script-runtime-*.jar "$lib"/kotlin-reflect-*.jar "$lib"/kotlinx-coroutines-core-jvm-*.jar "$lib"/annotations-*.jar "$lib"/trove4j-*.jar 2>/dev/null | paste -sd: || true)
work=$(mktemp -d); trap 'rm -rf "$work"' EXIT
cat > "$work/Check.kt" <<'KT'
package tt.runlime.health
import java.io.File
fun main(a: Array<String>) {
  val limits = RainLimits(60.0, listOf(95, 96, 99), 0.0, 5, 19)
  val lines = File(a[0]).readLines().filter { it.isNotBlank() }
  val wrong = lines.count { line ->
    val (date, now, train, want, hours) = line.split(" ")
    val rows = hours.split(",").map { it.split(":") }.map { RainHour(date, it[0].toInt(), it[1].toDoubleOrNull(), it[2].toIntOrNull(), it[3].toDoubleOrNull()) }
    (RainRule.decide(rows, date, now.toInt(), train.toIntOrNull(), limits) ?: "-") != want
  }
  val window = listOf(5 to false, 6 to true, 10 to true, 11 to false).all { (h, ok) -> RainRule.inWindow(h, 6, 11) == ok }
  println("RainRule.kt: ${lines.size - wrong} of ${lines.size} cases match; morning window ${if (window) "ok" else "WRONG"}")
  if (wrong > 0 || !window || lines.isEmpty()) kotlin.system.exitProcess(1)
}
KT
java -cp "$cp" org.jetbrains.kotlin.cli.jvm.K2JVMCompiler -no-stdlib -no-reflect -cp "$(ls "$lib"/kotlin-stdlib-2*.jar)" -d "$work/out" \
  "$root/apps/mobile/modules/runlime-health/android/src/main/java/tt/runlime/health/RainRule.kt" "$work/Check.kt"
java -cp "$work/out:$cp" tt.runlime.health.CheckKt "$root/packages/shared/test/training/fixtures/rain-rule.txt"
