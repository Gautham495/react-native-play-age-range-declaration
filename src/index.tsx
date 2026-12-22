import { NitroModules } from 'react-native-nitro-modules';
import { Platform } from 'react-native';

import {
  type PlayAgeRangeDeclaration,
  AppStore,
} from './PlayAgeRangeDeclaration.nitro';
import {
  type AgeSignalsResult,
  AgeSignalsUserStatus,
  AgeSignalsUserStatusString,
  AppStoreString,
  normalizeAmazonResult,
  normalizeGooglePlayResult,
  normalizeSamsungResult,
} from './AgeSignals';
import {
  type AmazonGetUserAgeDataResult,
  AmazonGetUserAgeDataResponseStatus,
  AmazonGetUserAgeDataResponseStatusString,
  AmazonGetUserAgeDataUserStatus,
  AmazonGetUserAgeDataUserStatusString,
} from './providers/AmazonGetUserAgeData';
import type {
  AppleAgeRangeDeclarationUserStatusValues,
  AppleRegulatoryFeature,
  DeclaredAgeRangeResult,
} from './providers/AppleDeclaredAgeRange';
import {
  type PlayAgeSignalsResult,
  type PlayAgeSignalsMockConfig,
  PlayAgeRangeSource,
  PlayAgeSignalsAccessStatus,
  PlayAgeSignalsUserStatus,
  PlayAgeSignalsUserStatusString,
  PlaySignificantChangeStatus,
} from './providers/GooglePlayAgeSignals';
import {
  type SamsungGetAgeSignalsResult,
  SamsungGetAgeSignalsUserStatus,
  SamsungGetAgeSignalsUserStatusString,
} from './providers/SamsungGetAgeSignals';

import { ageRangeThresholdManager } from './AgeRangeThresholdManager';

import {
  type AgeCheckOptions,
  getIsConsideredOlderThaniOS,
  getIsConsideredOlderThanAgeSignals,
  isOlderThan,
} from './isConsideredOlderThan';

const PlayAgeRangeDeclarationHybridObject =
  NitroModules.createHybridObject<PlayAgeRangeDeclaration>(
    'PlayAgeRangeDeclaration'
  );

/** The store this app was installed from, detected natively. */
export const detectStore = (): AppStore =>
  PlayAgeRangeDeclarationHybridObject.detectStore();

/**
 * Whether the current user/device is eligible for Apple's Declared Age
 * Range API (iOS 26.2+, applicable region, Apple Account signed in, etc.).
 * Always false on Android.
 *
 * This is a pre-flight check — calling it does NOT present any UI. It rejects
 * if Apple can't answer, or doesn't within 10 seconds.
 * getAppleDeclaredAgeRangeStatus does not run this internally, so if you
 * want to skip the request on ineligible devices, gate on this first.
 */
export async function isEligibleForAppleAgeRange(): Promise<boolean> {
  if (Platform.OS !== 'ios') return false;
  return await PlayAgeRangeDeclarationHybridObject.isEligibleForAgeFeatures();
}

/**
 * Same as isEligibleForAppleAgeRange but also gates on the app being
 * installed from the Apple App Store (matches getIsConsideredOlderThan's
 * store gate). Use this if you want the same conditions
 * getIsConsideredOlderThan uses before hitting the sheet.
 */
export async function isEligibleForAppleAgeRangeInAppStore(): Promise<boolean> {
  if (Platform.OS !== 'ios') return false;
  if (detectStore() !== AppStore.APPLE_APPSTORE) return false;
  return await PlayAgeRangeDeclarationHybridObject.isEligibleForAgeFeatures();
}

/**
 * Presents Apple's Declared Age Range sheet. Does NOT pre-check eligibility
 * — call isEligibleForAppleAgeRange() first if you want that gate. On
 * ineligible devices (iOS < 26.2, wrong region, no Apple Account) this
 * resolves to { isEligible: false, ... } rather than throwing. It rejects when
 * Apple calls the request itself invalid.
 */
export async function getAppleDeclaredAgeRangeStatus(): Promise<DeclaredAgeRangeResult> {
  const thresholds = ageRangeThresholdManager.getThresholds();

  return await PlayAgeRangeDeclarationHybridObject.requestDeclaredAgeRange(
    thresholds[0],
    thresholds[1],
    thresholds[2]
  );
}

/**
 * iOS 26.4+. The rules that apply to this person, without showing any UI.
 * Rejects on Android, on older iOS versions and when Apple can't answer.
 */
export const getAppleRequiredRegulatoryFeatures = (): Promise<
  AppleRegulatoryFeature[]
> => PlayAgeRangeDeclarationHybridObject.getRequiredRegulatoryFeatures();

/**
 * iOS 26.4+. Shows Apple's sheet about a significant change in your app. Call
 * it when getAppleRequiredRegulatoryFeatures() includes
 * 'significantAppChangeRequiresAdultNotification'.
 */
export const showAppleSignificantUpdateAcknowledgment = (
  updateDescription: string
): Promise<void> =>
  PlayAgeRangeDeclarationHybridObject.showSignificantUpdateAcknowledgment(
    updateDescription
  );

/**
 * Google Play. Whether the law where this user lives makes age sharing
 * mandatory. Shows no UI. Rejects on iOS and when Play can't answer.
 */
export const isGooglePlayAgeSharingMandatory = (): Promise<boolean> =>
  PlayAgeRangeDeclarationHybridObject.isGooglePlayAgeSharingMandatory();

export async function getGooglePlayAgeRangeStatus(): Promise<
  AgeSignalsResult<PlayAgeSignalsResult>
> {
  return normalizeGooglePlayResult(
    await PlayAgeRangeDeclarationHybridObject.getGooglePlayAgeSignals()
  );
}

// Amazon advises at most two retries for INTERNAL_TRANSIENT_ERROR:
// https://developer.amazon.com/docs/app-submission/user-age-information.html
const AMAZON_MAX_TRANSIENT_RETRIES = 2;

export async function getAmazonAgeRangeStatus(): Promise<
  AgeSignalsResult<AmazonGetUserAgeDataResult>
> {
  let raw = await PlayAgeRangeDeclarationHybridObject.getAmazonUserAgeData();

  for (
    let retry = 0;
    retry < AMAZON_MAX_TRANSIENT_RETRIES &&
    raw.responseStatus ===
      AmazonGetUserAgeDataResponseStatus.INTERNAL_TRANSIENT_ERROR;
    retry++
  ) {
    raw = await PlayAgeRangeDeclarationHybridObject.getAmazonUserAgeData();
  }

  return normalizeAmazonResult(raw);
}

export async function getSamsungGalaxyAgeRangeStatus(): Promise<
  AgeSignalsResult<SamsungGetAgeSignalsResult>
> {
  return normalizeSamsungResult(
    await PlayAgeRangeDeclarationHybridObject.getSamsungAgeSignals()
  );
}

export const setAgeRangeThresholds = (
  thresholds: [number, number?, number?]
): void => {
  ageRangeThresholdManager.setAgeRangeThresholds(thresholds);
};

export const setGooglePlayMockUser = (
  config?: PlayAgeSignalsMockConfig
): void => {
  PlayAgeRangeDeclarationHybridObject.setGooglePlayMockUser(config);
};

export const setAmazonMockScenario = (scenario?: number): void => {
  PlayAgeRangeDeclarationHybridObject.setAmazonMockScenario(scenario);
};

export const setSamsungMockScenario = (scenario?: number): void => {
  PlayAgeRangeDeclarationHybridObject.setSamsungMockScenario(scenario);
};

/**
 * How each Android store's age signals are fetched. UNKNOWN falls back to
 * Google Play — by far the most common installer — so behavior doesn't
 * regress when the installer can't be determined (sideloads, emulators).
 */
const ageSignalsFetchersByStore: Partial<
  Record<AppStore, () => Promise<AgeSignalsResult<unknown>>>
> = {
  [AppStore.GOOGLE_PLAY]: getGooglePlayAgeRangeStatus,
  [AppStore.AMAZON_APPSTORE]: getAmazonAgeRangeStatus,
  [AppStore.SAMSUNG_GALAXY_STORE]: getSamsungGalaxyAgeRangeStatus,
  [AppStore.UNKNOWN]: getGooglePlayAgeRangeStatus,
};

/**
 * Asks the store for the user's age and checks it against `age`. To check
 * several ages, call the store once and pass its result to isOlderThan().
 */
export const getIsConsideredOlderThan = async (
  age: number,
  options?: AgeCheckOptions
): Promise<boolean> => {
  const appStore = detectStore();

  if (Platform.OS === 'ios') {
    if (appStore === AppStore.APPLE_APPSTORE) {
      const ageData = await getAppleDeclaredAgeRangeStatus();
      return getIsConsideredOlderThaniOS(ageData, age, options);
    }
    return options?.whenUnknown !== 'block';
  }

  const fetchAgeSignals =
    ageSignalsFetchersByStore[appStore] ?? getGooglePlayAgeRangeStatus;
  const ageData = await fetchAgeSignals();
  return getIsConsideredOlderThanAgeSignals(ageData, age, options);
};

export type {
  AgeCheckOptions,
  AgeSignalsResult,
  AppleAgeRangeDeclarationUserStatusValues,
  AppleRegulatoryFeature,
  PlayAgeSignalsMockConfig,
  DeclaredAgeRangeResult,
  PlayAgeSignalsResult,
  AmazonGetUserAgeDataResult,
  SamsungGetAgeSignalsResult,
};

export {
  isOlderThan,
  PlayAgeRangeSource,
  PlayAgeSignalsAccessStatus,
  PlaySignificantChangeStatus,
  AppStore,
  AppStoreString,
  AgeSignalsUserStatus,
  AgeSignalsUserStatusString,
  PlayAgeSignalsUserStatus,
  PlayAgeSignalsUserStatusString,
  AmazonGetUserAgeDataResponseStatus,
  AmazonGetUserAgeDataResponseStatusString,
  AmazonGetUserAgeDataUserStatus,
  AmazonGetUserAgeDataUserStatusString,
  SamsungGetAgeSignalsUserStatus,
  SamsungGetAgeSignalsUserStatusString,
};
