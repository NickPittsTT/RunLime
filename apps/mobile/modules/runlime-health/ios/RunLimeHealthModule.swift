import ExpoModulesCore
import HealthKit

public class RunLimeHealthModule: Module {
  private let store = HKHealthStore()
  private let steps = HKQuantityType(.stepCount)
  private let heart = HKQuantityType(.heartRate)
  private let distance = HKQuantityType(.distanceWalkingRunning)

  public func definition() -> ModuleDefinition {
    Name("RunLimeHealth")
    AsyncFunction("authorise") { (activity: String) async throws -> Bool in
      guard HKHealthStore.isHealthDataAvailable() else { return false }
      let types: Set<HKObjectType> = activity == "steps" ? [self.steps] :
        (activity == "withHeart" ? [HKObjectType.workoutType(), self.distance, self.heart] : [HKObjectType.workoutType(), self.distance])
      try await self.store.requestAuthorization(toShare: [], read: types)
      // HealthKit deliberately does not reveal whether read access was denied.
      return true
    }
    AsyncFunction("steps") { (dates: [String]) async throws -> [[String: Any]] in
      try await self.daily(dates)
    }
    AsyncFunction("readWorkouts") { (days: Int, includeHeart: Bool) async throws -> [[String: Any]] in
      try await self.workouts(days, includeHeart)
    }
  }

  private func daily(_ dates: [String]) async throws -> [[String: Any]] {
    guard (1...30).contains(dates.count), let first = dates.last else { return [] }
    let format = DateFormatter()
    format.locale = Locale(identifier: "en_US_POSIX")
    format.timeZone = TimeZone(identifier: "America/Port_of_Spain")
    format.dateFormat = "yyyy-MM-dd"
    guard let start = format.date(from: first) else { return [] }
    // Absolute 24-hour buckets anchored at TT midnight, independent of travel.
    let predicate = HKQuery.predicateForSamples(withStart: start, end: Date())
    let query = HKStatisticsCollectionQueryDescriptor(
      predicate: .quantitySample(type: steps, predicate: predicate),
      options: .cumulativeSum, anchorDate: start, intervalComponents: DateComponents(hour: 24))
    let series = try await query.result(for: store)
    return dates.compactMap { date -> [String: Any]? in
      guard let day = format.date(from: date),
            let sum = series.statistics(for: day)?.sumQuantity() else { return nil }
      return ["date": date, "count": sum.doubleValue(for: .count()).rounded()]
    }
  }

  private func workouts(_ days: Int, _ includeHeart: Bool) async throws -> [[String: Any]] {
    guard (1...30).contains(days) else { return [] }
    let now = Date()
    let period = HKQuery.predicateForSamples(withStart: now.addingTimeInterval(-Double(days)*86400),
                                              end: now, options: [.strictStartDate, .strictEndDate])
    let kind = NSCompoundPredicate(orPredicateWithSubpredicates: [
      HKQuery.predicateForWorkouts(with: .walking), HKQuery.predicateForWorkouts(with: .running)])
    let match = NSCompoundPredicate(andPredicateWithSubpredicates: [period, kind])
    let request = HKSampleQueryDescriptor(predicates: [.workout(match)], sortDescriptors: [])
    var rows = [[String: Any]]()
    for workout in try await request.result(for: store) {
      var bpm = [Int]()
      if includeHeart {
        let associated = HKQuery.predicateForObjects(from: workout)
        let samples = HKSampleQueryDescriptor(predicates: [.quantitySample(type: heart, predicate: associated)],
                                            sortDescriptors: [])
        let readings = try await samples.result(for: store)
        let unit = HKUnit.count().unitDivided(by: .minute())
        bpm = readings.map { Int($0.quantity.doubleValue(for: unit).rounded()) }
      }
      let metres = workout.statistics(for: distance)?.sumQuantity()?.doubleValue(for: .meter()) ?? 0
      rows.append(["start": workout.startDate.timeIntervalSince1970*1000,
                   "end": workout.endDate.timeIntervalSince1970*1000, "metres": metres,
                   "type": workout.workoutActivityType == .running ? "run" : "walk", "samples": bpm])
    }
    return rows
  }
}
