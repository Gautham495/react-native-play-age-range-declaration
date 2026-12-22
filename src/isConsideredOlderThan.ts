import { AgeSignalsUserStatus, type AgeSignalsResult } from './AgeSignals';
import type { DeclaredAgeRangeResult } from './providers/AppleDeclaredAgeRange';

export interface AgeCheckOptions {
  /**
   * What to answer when the store gave no age: the user chose not to share it
   * on Google Play, no law applies to them, or the call failed.
   *
   * Defaults to 'allow', so the app keeps working for people the laws don't
   * cover. Use 'block' for content that must never reach a minor.
   */
  whenUnknown?: 'allow' | 'block';
}

const getIsConsideredOlderThanAgeSignals = (
  ageData: AgeSignalsResult<unknown>,
  age: number,
  { whenUnknown = 'allow' }: AgeCheckOptions = {}
): boolean => {
  if (ageData.error != null || ageData.userStatus == null) {
    return whenUnknown === 'allow';
  }

  switch (ageData.userStatus) {
    // The law applies here, and there is no usable age or consent.
    case AgeSignalsUserStatus.CONSENT_NOT_GRANTED:
    case AgeSignalsUserStatus.UNKNOWN:
      return false;

    // Stores only call someone VERIFIED at 18+, and may leave out the age.
    case AgeSignalsUserStatus.VERIFIED:
      return (ageData.ageLower ?? 18) >= age;

    // TODO: For SUPERVISED_APPROVAL_PENDING / DENIED we should also check
    // mostRecentApprovalDate; we do not yet support notification of a
    // significant change that would require the user to be re-verified.
    default:
      return ageData.ageLower != null && ageData.ageLower >= age;
  }
};

const getIsConsideredOlderThaniOS = (
  ageData: DeclaredAgeRangeResult,
  age: number,
  { whenUnknown = 'allow' }: AgeCheckOptions = {}
): boolean => {
  if (ageData.error === 'network' || !ageData.isEligible) {
    return whenUnknown === 'allow';
  }

  // lowerBound is empty when they are under the lowest threshold, when they
  // declined, and when Apple had no age for someone an age law covers.
  return ageData.lowerBound != null && ageData.lowerBound >= age;
};

/**
 * Checks a result you already have against an age. Use this to test several
 * ages after one store call, instead of calling the store once per age.
 */
const isOlderThan = (
  result: AgeSignalsResult<unknown> | DeclaredAgeRangeResult,
  age: number,
  options?: AgeCheckOptions
): boolean =>
  'store' in result
    ? getIsConsideredOlderThanAgeSignals(result, age, options)
    : getIsConsideredOlderThaniOS(result, age, options);

export {
  getIsConsideredOlderThaniOS,
  getIsConsideredOlderThanAgeSignals,
  isOlderThan,
};
