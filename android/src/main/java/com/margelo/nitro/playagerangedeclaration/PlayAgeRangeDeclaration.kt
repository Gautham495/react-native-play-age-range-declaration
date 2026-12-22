package com.margelo.nitro.playagerangedeclaration

import com.facebook.proguard.annotations.DoNotStrip
import com.margelo.nitro.NitroModules
import com.margelo.nitro.core.Promise

// https://developer.android.com/google/play/age-signals/use-age-signals-api
// This class is the JS-facing HybridObject. It owns store detection and
// mock state, and delegates each store's age-signals fetch to the
// corresponding StoreAgeSignalsProvider.

@DoNotStrip
class PlayAgeRangeDeclaration : HybridPlayAgeRangeDeclarationSpec() {
  companion object {
    // Mock state read by the individual providers to route to their
    // app-local test ContentProviders / FakeAgeSignalsManager.
    @Volatile internal var googlePlayMock: GooglePlayAgeSignalsMock? = null
    @Volatile var amazonMockScenario: Double? = null
    @Volatile var samsungMockScenario: Double? = null

    // Store detection precedence: most specific stores first. Google Play is
    // last because it is also the fallback when no store matches.
    val providers = listOf(
      AmazonGetUserAgeDataProvider,
      SamsungGetAgeSignalsProvider,
      GooglePlayAgeSignalsProvider,
    )
  }

  private val appContext
    get() = NitroModules.applicationContext
      ?: throw IllegalStateException("Application context not available")

  override fun detectStore(): AppStore {
    val ctx = appContext
    return providers.firstOrNull { it.isAvailable(ctx) }?.store ?: AppStore.GOOGLE_PLAY
  }

  override fun getGooglePlayAgeSignals(): Promise<PlayAgeSignalsResult> {
    return Promise.async {
      GooglePlayAgeSignalsProvider.getAgeSignals(appContext)
    }
  }

  override fun isGooglePlayAgeSharingMandatory(): Promise<Boolean> {
    return Promise.async {
      GooglePlayAgeSignalsProvider.isAgeSharingMandatory(appContext)
    }
  }

  override fun getAmazonUserAgeData(): Promise<AmazonGetUserAgeDataResult> {
    return Promise.async {
      AmazonGetUserAgeDataProvider.getAgeSignals(appContext)
    }
  }

  override fun getSamsungAgeSignals(): Promise<SamsungGetAgeSignalsResult> {
    return Promise.async {
      SamsungGetAgeSignalsProvider.getAgeSignals(appContext)
    }
  }

  override fun setGooglePlayMockUser(config: PlayAgeSignalsMockConfig?) {
    googlePlayMock = config?.let(::GooglePlayAgeSignalsMock)
  }

  override fun setAmazonMockScenario(scenario: Double?) {
    amazonMockScenario = scenario
  }

  override fun setSamsungMockScenario(scenario: Double?) {
    samsungMockScenario = scenario
  }

  // Apple Declared Age Range API is iOS-only. On Android we return an
  // ineligible result so the JS layer's iOS branch is the only caller that
  // sees a real value.
  override fun requestDeclaredAgeRange(
    firstThresholdAge: Double,
    secondThresholdAge: Double?,
    thirdThresholdAge: Double?
  ): Promise<DeclaredAgeRangeResult> {
    return Promise.async {
      DeclaredAgeRangeResult(
        isEligible = false,
        status = null,
        parentControls = null,
        lowerBound = null,
        upperBound = null,
        error = null,
      )
    }
  }

  // Apple's eligibility check is iOS-only; Android is never eligible.
  override fun isEligibleForAgeFeatures(): Promise<Boolean> {
    return Promise.async { false }
  }

  override fun getRequiredRegulatoryFeatures(): Promise<Array<AppleRegulatoryFeature>> {
    return Promise.rejected(UnsupportedOperationException("Apple regulatory features are only available on iOS"))
  }

  override fun showSignificantUpdateAcknowledgment(updateDescription: String): Promise<Unit> {
    return Promise.rejected(UnsupportedOperationException("Apple's update acknowledgment is only available on iOS"))
  }
}