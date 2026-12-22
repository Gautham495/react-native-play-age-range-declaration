package com.margelo.nitro.playagerangedeclaration

import android.app.Activity
import android.content.Context
import android.util.Log
import com.facebook.react.bridge.ReactApplicationContext
import com.google.android.play.agesignals.AgeSignalsAccessRequest
import com.google.android.play.agesignals.AgeSignalsException
import com.google.android.play.agesignals.AgeSignalsManager
import com.google.android.play.agesignals.AgeSignalsManagerFactory
import com.google.android.play.agesignals.AgeSignalsRequest
import com.google.android.play.agesignals.AgeSignalsResult
import com.google.android.play.agesignals.ApplicableAgeFeaturesRequest
import com.google.android.play.agesignals.model.AgeRangeSource
import com.google.android.play.agesignals.model.AgeSignalsStatus
import com.google.android.play.agesignals.model.ApplicableAgeFeature
import com.google.android.play.agesignals.model.SignificantChangeStatus
import com.margelo.nitro.NitroModules
import kotlinx.coroutines.CancellationException
import java.text.SimpleDateFormat
import java.util.Locale

// https://developer.android.com/google/play/age-signals/request-age-signals
// Two steps: requestAgeSignalsAccess(), then checkAgeSignals() if SHARED.
object GooglePlayAgeSignalsProvider : StoreAgeSignalsProvider {
  private const val TAG = "PlayAgeRangeDeclaration"
  private const val PLAYSTORE = "com.android.vending"

  override val store = AppStore.GOOGLE_PLAY

  override fun isAvailable(context: Context): Boolean {
    if (PlayAgeRangeDeclaration.googlePlayMock != null) return true
    return getInstallerPackageName(context) == PLAYSTORE
  }

  suspend fun isAgeSharingMandatory(context: Context): Boolean {
    val request = ApplicableAgeFeaturesRequest.builder().build()
    val result = getManager(context).getApplicableAgeFeatures(request).await()
    return result.features().contains(ApplicableAgeFeature.MANDATORY_SHARING)
  }

  suspend fun getAgeSignals(context: Context): PlayAgeSignalsResult {
    return try {
      val activity = currentActivity
        ?: return emptyResult(error = "AGE_SIGNALS_NO_ACTIVITY: No current Activity available")
      val manager = getManager(context)

      val accessRequest = AgeSignalsAccessRequest.builder().setActivity(activity).build()
      val accessStatus = try {
        mapAccessStatus(manager.requestAgeSignalsAccess(accessRequest).await().ageSignalsStatus())
      } catch (e: TaskCanceledException) {
        PlayAgeSignalsAccessStatus.NOT_SHARED
      }

      when (accessStatus) {
        PlayAgeSignalsAccessStatus.SHARED ->
          mapToResult(manager.checkAgeSignals(AgeSignalsRequest.builder().build()).await())
        // Only returned where the law makes an age mandatory, so this user must
        // not look like someone the law doesn't cover.
        PlayAgeSignalsAccessStatus.VERIFICATION_REQUIRED ->
          emptyResult(accessStatus = accessStatus, userStatus = PlayAgeSignalsUserStatus.UNKNOWN)
        PlayAgeSignalsAccessStatus.NOT_SHARED, null ->
          emptyResult(accessStatus = accessStatus)
      }
    } catch (e: CancellationException) {
      throw e
    } catch (e: AgeSignalsException) {
      Log.e(TAG, "Play Age Signals failed with code ${e.errorCode}", e)
      emptyResult(error = "[${e.errorCode}] ${e.message}", errorCode = e.errorCode)
    } catch (e: Exception) {
      Log.e(TAG, "Play Age Signals failed", e)
      emptyResult(error = "AGE_SIGNALS_INIT_ERROR: ${e.message}")
    }
  }

  private fun getManager(context: Context): AgeSignalsManager =
    PlayAgeRangeDeclaration.googlePlayMock?.createManager()
      ?: AgeSignalsManagerFactory.create(context)

  private val currentActivity: Activity?
    get() = (NitroModules.applicationContext as? ReactApplicationContext)?.currentActivity

  private fun mapToResult(r: AgeSignalsResult): PlayAgeSignalsResult {
    val ageRangeSource = mapAgeRangeSource(r.ageRangeSource())
    val significantChangeStatus = mapSignificantChangeStatus(r.significantChangeStatus())
    val approvalDate = r.significantChangeApprovalDate()
      ?.let { SimpleDateFormat("yyyy-MM-dd", Locale.US).format(it) }

    return PlayAgeSignalsResult(
      installId = r.installId(),
      userStatus = deriveUserStatus(ageRangeSource, significantChangeStatus),
      error = null,
      ageLower = r.ageLower()?.toDouble(),
      ageUpper = r.ageUpper()?.toDouble(),
      mostRecentApprovalDate = approvalDate,
      accessStatus = PlayAgeSignalsAccessStatus.SHARED,
      ageRangeSource = ageRangeSource,
      significantChangeStatus = significantChangeStatus,
      errorCode = null,
    )
  }

  private fun emptyResult(
    accessStatus: PlayAgeSignalsAccessStatus? = null,
    userStatus: PlayAgeSignalsUserStatus? = null,
    error: String? = null,
    errorCode: Int? = null,
  ) = PlayAgeSignalsResult(
    installId = null,
    userStatus = userStatus,
    error = error,
    ageLower = null,
    ageUpper = null,
    mostRecentApprovalDate = null,
    accessStatus = accessStatus,
    ageRangeSource = null,
    significantChangeStatus = null,
    errorCode = errorCode?.toDouble(),
  )

  // Google dropped userStatus in 0.0.4. This rebuilds it from the new fields.
  private fun deriveUserStatus(
    source: PlayAgeRangeSource?,
    change: PlaySignificantChangeStatus?,
  ): PlayAgeSignalsUserStatus = when {
    change == PlaySignificantChangeStatus.PENDING -> PlayAgeSignalsUserStatus.SUPERVISED_APPROVAL_PENDING
    change == PlaySignificantChangeStatus.DECLINED -> PlayAgeSignalsUserStatus.SUPERVISED_APPROVAL_DENIED
    source == PlayAgeRangeSource.TIER_A -> PlayAgeSignalsUserStatus.DECLARED
    source == PlayAgeRangeSource.TIER_B -> PlayAgeSignalsUserStatus.SUPERVISED
    source == PlayAgeRangeSource.TIER_C -> PlayAgeSignalsUserStatus.VERIFIED
    source == PlayAgeRangeSource.TIER_D -> PlayAgeSignalsUserStatus.VERIFIED
    else -> PlayAgeSignalsUserStatus.UNKNOWN
  }

  private fun mapAccessStatus(status: Int?): PlayAgeSignalsAccessStatus? = when (status) {
    AgeSignalsStatus.SHARED -> PlayAgeSignalsAccessStatus.SHARED
    AgeSignalsStatus.NOT_SHARED -> PlayAgeSignalsAccessStatus.NOT_SHARED
    AgeSignalsStatus.VERIFICATION_REQUIRED -> PlayAgeSignalsAccessStatus.VERIFICATION_REQUIRED
    else -> null
  }

  private fun mapAgeRangeSource(source: Int?): PlayAgeRangeSource? = when (source) {
    AgeRangeSource.TIER_A -> PlayAgeRangeSource.TIER_A
    AgeRangeSource.TIER_B -> PlayAgeRangeSource.TIER_B
    AgeRangeSource.TIER_C -> PlayAgeRangeSource.TIER_C
    AgeRangeSource.TIER_D -> PlayAgeRangeSource.TIER_D
    else -> null
  }

  private fun mapSignificantChangeStatus(status: Int?): PlaySignificantChangeStatus? = when (status) {
    SignificantChangeStatus.APPROVED -> PlaySignificantChangeStatus.APPROVED
    SignificantChangeStatus.PENDING -> PlaySignificantChangeStatus.PENDING
    SignificantChangeStatus.DECLINED -> PlaySignificantChangeStatus.DECLINED
    else -> null
  }
}