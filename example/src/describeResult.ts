import {
  AgeSignalsUserStatus,
  PlayAgeRangeSource,
  PlayAgeSignalsAccessStatus,
  type AgeSignalsResult,
  type DeclaredAgeRangeResult,
  type PlayAgeSignalsResult,
} from 'react-native-play-age-range-declaration';

import type { AgeRange } from './AgeTape';

export type StoreResult = AgeSignalsResult<unknown> | DeclaredAgeRangeResult;

export interface Description {
  title: string;
  detail: string;
  range?: AgeRange;
}

const ANDROID_DETAILS: Record<AgeSignalsUserStatus, string> = {
  [AgeSignalsUserStatus.VERIFIED]: 'The store checked their age.',
  [AgeSignalsUserStatus.DECLARED]:
    'They typed this in themselves, and it may not be confirmed.',
  [AgeSignalsUserStatus.SUPERVISED]: 'A parent or guardian set this age.',
  [AgeSignalsUserStatus.SUPERVISED_APPROVAL_PENDING]:
    'A parent set this age, and still has to approve a change in the app.',
  [AgeSignalsUserStatus.SUPERVISED_APPROVAL_DENIED]:
    'A parent set this age, and refused a change in the app.',
  [AgeSignalsUserStatus.CONSENT_NOT_GRANTED]:
    'Their parent has not agreed to this app, so everything is blocked.',
  [AgeSignalsUserStatus.UNKNOWN]:
    'The law applies to them, but the store does not know their age.',
};

const PLAY_SOURCES: Record<PlayAgeRangeSource, string> = {
  [PlayAgeRangeSource.TIER_A]: 'Tier A, self-declared',
  [PlayAgeRangeSource.TIER_B]: 'Tier B, set by a parent',
  [PlayAgeRangeSource.TIER_C]: 'Tier C, estimated',
  [PlayAgeRangeSource.TIER_D]: 'Tier D, checked with ID',
};

const APPLE_ERRORS: Record<string, string | undefined> = {
  notAvailable: 'Apple shared no age. They may have said no.',
  invalidAccount: 'This Apple Account can’t share an age.',
  network: 'Apple couldn’t be reached.',
};

function rangeTitle({ lower, upper }: AgeRange) {
  return upper == null ? `${lower} or older` : `${lower} to ${upper}`;
}

export function describeResult(result: StoreResult): Description {
  if (result.error != null) {
    const detail = APPLE_ERRORS[result.error] ?? result.error;
    return { title: 'No answer', detail };
  }
  return 'store' in result ? describeAndroid(result) : describeApple(result);
}

function describeAndroid(result: AgeSignalsResult<unknown>): Description {
  const { userStatus, ageLower, ageUpper } = result;

  if (userStatus == null) {
    const { accessStatus } = result.raw as PlayAgeSignalsResult;
    return accessStatus === PlayAgeSignalsAccessStatus.NOT_SHARED
      ? {
          title: 'Age kept private',
          detail: 'Google Play asked, and they said no.',
        }
      : {
          title: 'No age sent',
          detail: 'No age law applies to them.',
        };
  }

  const detail = ANDROID_DETAILS[userStatus];
  if (ageLower == null) {
    return { title: 'Age not known', detail };
  }
  const range = { lower: ageLower, upper: ageUpper };
  return { title: rangeTitle(range), detail, range };
}

function describeApple(result: DeclaredAgeRangeResult): Description {
  const { isEligible, status, lowerBound, upperBound } = result;

  if (!isEligible) {
    return {
      title: 'No age sent',
      detail: 'This needs iOS 26.2 and a signed-in Apple Account.',
    };
  }
  if (status === 'declined') {
    return {
      title: 'Age kept private',
      detail: 'Apple asked, and they said no.',
    };
  }
  if (lowerBound == null && upperBound == null) {
    return { title: 'Age not known', detail: 'Apple sent no age range.' };
  }

  const range = { lower: lowerBound ?? 0, upper: upperBound };
  const detail = status?.startsWith('guardian')
    ? 'A parent or guardian set this age.'
    : status === 'selfDeclared'
    ? 'They typed this in themselves.'
    : status == null || status === 'unknown'
    ? 'Apple didn’t say where this age came from.'
    : 'Apple confirmed their age.';
  return { title: rangeTitle(range), detail, range };
}

/** The fields worth reading at a glance. The rest is in the raw response. */
export function resultFacts(result: StoreResult): [string, string][] {
  const facts: [string, string | undefined][] = [];

  if ('store' in result) {
    const { ageRangeSource } = result.raw as PlayAgeSignalsResult;
    facts.push(
      [
        'Age source',
        ageRangeSource == null ? undefined : PLAY_SOURCES[ageRangeSource],
      ],
      ['Last change a parent approved', result.mostRecentApprovalDate]
    );
  } else {
    facts.push(['Apple status', result.status]);
  }

  return facts.filter((fact): fact is [string, string] => fact[1] != null);
}
