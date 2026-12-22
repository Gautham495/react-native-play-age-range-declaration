package com.margelo.nitro.playagerangedeclaration

import com.google.android.gms.tasks.Task
import kotlinx.coroutines.suspendCancellableCoroutine
import kotlin.coroutines.resume
import kotlin.coroutines.resumeWithException

/** Play cancelled the task, which it does when the user dismisses its prompt. */
internal class TaskCanceledException : Exception("Google Play canceled the request")

/**
 * Suspends until the Play [Task] completes. Throws its exception if it fails,
 * or [TaskCanceledException] if Play cancels it.
 */
internal suspend fun <T> Task<T>.await(): T = suspendCancellableCoroutine { cont ->
  addOnCompleteListener { task ->
    val exception = task.exception
    when {
      exception != null -> cont.resumeWithException(exception)
      task.isCanceled -> cont.resumeWithException(TaskCanceledException())
      else -> cont.resume(task.result)
    }
  }
}