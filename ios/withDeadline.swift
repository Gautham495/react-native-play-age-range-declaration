import Foundation

struct DeadlineExceededError: LocalizedError {
  let seconds: Double

  var errorDescription: String? {
    "Apple did not answer within \(Int(seconds)) seconds"
  }
}

/// Runs `operation`, but stops waiting after `seconds`.
///
/// Apple's age eligibility calls can hang and ignore cancellation, for example
/// when the entitlement is missing. A task group would wait for the hung call
/// before it returned, so this resumes on whichever side finishes first.
func withDeadline<T: Sendable>(
  seconds: Double,
  _ operation: @escaping @Sendable () async throws -> T
) async throws -> T {
  try await withCheckedThrowingContinuation { continuation in
    let once = ResumeOnce<T>(continuation)

    Task {
      do {
        once.resume(with: .success(try await operation()))
      } catch {
        once.resume(with: .failure(error))
      }
    }
    Task {
      try? await Task.sleep(nanoseconds: UInt64(seconds * 1_000_000_000))
      once.resume(with: .failure(DeadlineExceededError(seconds: seconds)))
    }
  }
}

/// A continuation that ignores every resume after the first.
private final class ResumeOnce<T: Sendable>: @unchecked Sendable {
  private let lock = NSLock()
  private var continuation: CheckedContinuation<T, Error>?

  init(_ continuation: CheckedContinuation<T, Error>) {
    self.continuation = continuation
  }

  func resume(with result: Result<T, Error>) {
    lock.lock()
    let pending = continuation
    continuation = nil
    lock.unlock()
    pending?.resume(with: result)
  }
}
