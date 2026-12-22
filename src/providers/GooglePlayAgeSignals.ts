// https://developer.android.com/google/play/age-signals/understand-age-signals-responses
export enum PlayAgeSignalsUserStatus {
  VERIFIED = 0,
  SUPERVISED = 1,
  SUPERVISED_APPROVAL_PENDING = 2,
  SUPERVISED_APPROVAL_DENIED = 3,
  UNKNOWN = 4,
  // The user, or their parent/guardian, declared the age (age-signals 0.0.3+).
  DECLARED = 5,
}

export const PlayAgeSignalsUserStatusString: Record<
  PlayAgeSignalsUserStatus,
  string
> = {
  [PlayAgeSignalsUserStatus.VERIFIED]: 'VERIFIED',
  [PlayAgeSignalsUserStatus.SUPERVISED]: 'SUPERVISED',
  [PlayAgeSignalsUserStatus.SUPERVISED_APPROVAL_PENDING]:
    'SUPERVISED_APPROVAL_PENDING',
  [PlayAgeSignalsUserStatus.SUPERVISED_APPROVAL_DENIED]:
    'SUPERVISED_APPROVAL_DENIED',
  [PlayAgeSignalsUserStatus.UNKNOWN]: 'UNKNOWN',
  [PlayAgeSignalsUserStatus.DECLARED]: 'DECLARED',
};

/** The answer to "may this app see the user's age?" */
export enum PlayAgeSignalsAccessStatus {
  /** The user (or their parent) shares their age range with this app. */
  SHARED = 1,
  /** The user or parent said no, or turned sharing off. */
  NOT_SHARED = 2,
  /**
   * Sharing is mandatory where the user is, but their age is not verified yet.
   * Ask them to verify it in the Play Store.
   */
  VERIFICATION_REQUIRED = 3,
}

/** How Google knows the age. The values match AgeRangeSource in the SDK. */
export enum PlayAgeRangeSource {
  /** Self-declared by an unsupervised user. Google may not have confirmed it. */
  TIER_A = 1,
  /** Set by a parent or guardian. */
  TIER_B = 2,
  /** Assessed from a card, email, selfie, government ID or tax ID. */
  TIER_C = 3,
  /** Verified with a government ID plus selfie, or a digital ID. */
  TIER_D = 4,
}

export enum PlaySignificantChangeStatus {
  APPROVED = 1,
  PENDING = 2,
  DECLINED = 3,
}

export interface PlayAgeSignalsResult {
  installId?: string;
  /**
   * A summary of the fields below. Undefined when no age was shared, UNKNOWN
   * when access is VERIFICATION_REQUIRED.
   */
  userStatus?: PlayAgeSignalsUserStatus;
  error?: string;
  ageLower?: number;
  ageUpper?: number;
  mostRecentApprovalDate?: string; // ISO 8601 format (YYYY-MM-DD)
  accessStatus?: PlayAgeSignalsAccessStatus;
  ageRangeSource?: PlayAgeRangeSource;
  significantChangeStatus?: PlaySignificantChangeStatus;
  /** https://developer.android.com/google/play/age-signals/handle-errors */
  errorCode?: number;
}

export interface PlayAgeSignalsMockConfig {
  userStatus?: PlayAgeSignalsUserStatus;
  ageLower?: number;
  ageUpper?: number;
  installId?: string;
  mostRecentApprovalDate?: string; // ISO 8601 format (YYYY-MM-DD)
  /** Defaults to SHARED. */
  accessStatus?: PlayAgeSignalsAccessStatus;
  /** Overrides the source implied by userStatus. */
  ageRangeSource?: PlayAgeRangeSource;
  /** What isGooglePlayAgeSharingMandatory() resolves to. Defaults to false. */
  mandatorySharing?: boolean;
  /** Fail the request with this Play error code, for example -3. */
  errorCode?: number;
}
