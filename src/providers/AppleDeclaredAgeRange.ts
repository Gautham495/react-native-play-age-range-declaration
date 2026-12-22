// https://developer.apple.com/documentation/declaredagerange/agerangeservice/agerangedeclaration#Determining-the-age-set-method
export type AppleAgeRangeDeclarationUserStatusValues =
  | 'checkedByOtherMethod'
  | 'confirmed'
  | 'governmentIDChecked'
  | 'guardianCheckedByOtherMethod'
  | 'guardianDeclared'
  | 'guardianGovernmentIDChecked'
  | 'guardianPaymentChecked'
  | 'paymentChecked'
  | 'selfDeclared'
  | 'declined'
  | 'unknown';

export interface DeclaredAgeRangeResult {
  /**
   * False when Apple can't share an age and no age law applies to this person,
   * or when iOS is older than 26.2.
   */
  isEligible: boolean;
  status?: AppleAgeRangeDeclarationUserStatusValues;
  parentControls?: string;
  /** Inclusive. Undefined when they are under your lowest threshold. */
  lowerBound?: number;
  /** Inclusive. Undefined when they reach your highest threshold. */
  upperBound?: number;
  /**
   * Why Apple returned no age range: 'notAvailable', 'invalidAccount' or
   * 'network'. Apple also uses 'notAvailable' for some people who say no.
   * Undefined when the request went through.
   */
  error?: string;
}

/**
 * https://developer.apple.com/documentation/declaredagerange/agerangeservice/regulatoryfeature
 */
export type AppleRegulatoryFeature =
  | 'declaredAgeRangeRequired'
  | 'significantAppChangeRequiresAdultNotification'
  | 'significantAppChangeRequiresParentalConsent';
