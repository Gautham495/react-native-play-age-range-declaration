package com.margelo.nitro.playagerangedeclaration

import android.util.Log
import com.google.android.play.agesignals.AgeSignalsAccessResult
import com.google.android.play.agesignals.AgeSignalsException
import com.google.android.play.agesignals.AgeSignalsManager
import com.google.android.play.agesignals.AgeSignalsResult
import com.google.android.play.agesignals.ApplicableAgeFeaturesResult
import com.google.android.play.agesignals.model.AgeRangeSource
import com.google.android.play.agesignals.model.AgeSignalsStatus
import com.google.android.play.agesignals.model.ApplicableAgeFeature
import com.google.android.play.agesignals.model.SignificantChangeStatus
import com.google.android.play.agesignals.testing.FakeAgeSignalsManager
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

/**
 * Turns a JS mock config into Google's FakeAgeSignalsManager, so a mocked user
 * goes through the same steps as a real one.
 */
internal class GooglePlayAgeSignalsMock(private val config: PlayAgeSignalsMockConfig) {
  fun createManager(): AgeSignalsManager {
    val manager = FakeAgeSignalsManager()

    val features =
      if (config.mandatorySharing == true) setOf(ApplicableAgeFeature.MANDATORY_SHARING) else emptySet()
    manager.setNextApplicableAgeFeaturesResult(
      ApplicableAgeFeaturesResult.builder().setFeatures(features).build()
    )
    manager.setNextAgeSignalsAccessResult(
      AgeSignalsAccessResult.builder().setAgeSignalsStatus(accessStatus()).build()
    )

    val errorCode = config.errorCode
    if (errorCode != null) {
      manager.setNextAgeSignalsException(AgeSignalsException(errorCode.toInt()))
    } else {
      manager.setNextAgeSignalsResult(ageSignals())
    }
    return manager
  }

  private fun accessStatus(): Int = when (config.accessStatus) {
    PlayAgeSignalsAccessStatus.NOT_SHARED -> AgeSignalsStatus.NOT_SHARED
    PlayAgeSignalsAccessStatus.VERIFICATION_REQUIRED -> AgeSignalsStatus.VERIFICATION_REQUIRED
    PlayAgeSignalsAccessStatus.SHARED, null -> AgeSignalsStatus.SHARED
  }

  private fun ageSignals(): AgeSignalsResult {
    val approvalDate = config.mostRecentApprovalDate?.let(::parseDate)
    val builder = AgeSignalsResult.builder()
      .setInstallId(config.installId ?: "fake_install_id_12345")
      .setAgeRangeSource(ageRangeSource())
      .setSignificantChangeStatus(significantChangeStatus(approvalDate))

    config.ageLower?.let { builder.setAgeLower(it.toInt()) }
    config.ageUpper?.let { builder.setAgeUpper(it.toInt()) }
    approvalDate?.let { builder.setSignificantChangeApprovalDate(it) }
    return builder.build()
  }

  private fun ageRangeSource(): Int = when (config.ageRangeSource) {
    PlayAgeRangeSource.TIER_A -> AgeRangeSource.TIER_A
    PlayAgeRangeSource.TIER_B -> AgeRangeSource.TIER_B
    PlayAgeRangeSource.TIER_C -> AgeRangeSource.TIER_C
    PlayAgeRangeSource.TIER_D -> AgeRangeSource.TIER_D
    null -> when (config.userStatus) {
      PlayAgeSignalsUserStatus.VERIFIED -> AgeRangeSource.TIER_D
      PlayAgeSignalsUserStatus.DECLARED -> AgeRangeSource.TIER_A
      PlayAgeSignalsUserStatus.SUPERVISED,
      PlayAgeSignalsUserStatus.SUPERVISED_APPROVAL_PENDING,
      PlayAgeSignalsUserStatus.SUPERVISED_APPROVAL_DENIED -> AgeRangeSource.TIER_B
      PlayAgeSignalsUserStatus.UNKNOWN, null -> AgeRangeSource.UNSPECIFIED
    }
  }

  private fun significantChangeStatus(approvalDate: Date?): Int = when {
    config.userStatus == PlayAgeSignalsUserStatus.SUPERVISED_APPROVAL_PENDING -> SignificantChangeStatus.PENDING
    config.userStatus == PlayAgeSignalsUserStatus.SUPERVISED_APPROVAL_DENIED -> SignificantChangeStatus.DECLINED
    approvalDate != null -> SignificantChangeStatus.APPROVED
    else -> SignificantChangeStatus.UNSPECIFIED
  }

  private fun parseDate(date: String): Date? =
    runCatching { SimpleDateFormat("yyyy-MM-dd", Locale.US).parse(date) }
      .onFailure { Log.w("PlayAgeRangeDeclaration", "Mock approval date is not YYYY-MM-DD: $date") }
      .getOrNull()
}
