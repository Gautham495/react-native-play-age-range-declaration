import {
  AppStore,
  PlayAgeRangeSource,
  PlayAgeSignalsAccessStatus,
  PlayAgeSignalsUserStatus,
  setAmazonMockScenario,
  setGooglePlayMockUser,
  setSamsungMockScenario,
  type PlayAgeSignalsMockConfig,
} from 'react-native-play-age-range-declaration';

export interface TestUser {
  id: string;
  name: string;
  /** Undefined means whichever store installed this build. */
  store?: AppStore;
  activate?: () => void;
}

const { DECLARED, SUPERVISED, SUPERVISED_APPROVAL_PENDING, VERIFIED } =
  PlayAgeSignalsUserStatus;

const PLAY_USERS: [string, PlayAgeSignalsMockConfig][] = [
  ['Adult, checked with ID', { userStatus: VERIFIED, ageLower: 18 }],
  [
    'Adult, estimated from a selfie',
    { ageRangeSource: PlayAgeRangeSource.TIER_C, ageLower: 18 },
  ],
  ['Adult, typed in their own age', { userStatus: DECLARED, ageLower: 18 }],
  [
    'Teen, typed in their own age',
    { userStatus: DECLARED, ageLower: 13, ageUpper: 15 },
  ],
  [
    'Teen with a parent, 16 to 17',
    {
      userStatus: SUPERVISED,
      ageLower: 16,
      ageUpper: 17,
      mandatorySharing: true,
      mostRecentApprovalDate: '2026-01-15',
    },
  ],
  [
    'Child, parent has yet to approve a change',
    {
      userStatus: SUPERVISED_APPROVAL_PENDING,
      ageLower: 0,
      ageUpper: 12,
      mandatorySharing: true,
    },
  ],
  [
    'Said no to sharing',
    { accessStatus: PlayAgeSignalsAccessStatus.NOT_SHARED },
  ],
  [
    'Has to verify their age first',
    {
      accessStatus: PlayAgeSignalsAccessStatus.VERIFICATION_REQUIRED,
      mandatorySharing: true,
    },
  ],
  ['No network', { errorCode: -3 }],
];

// In the order of AmazonTestContentProvider's options, which start at 1.
const AMAZON_USERS = [
  'Verified adult',
  'Age unknown',
  'Child, 0 to 12',
  'Teen, 13 to 15',
  'Teen, 16 to 17',
  'Parent took back consent',
  'Lives where no law applies',
  'App not from this store',
  'Error that may clear on retry',
  'Error that will not clear',
  'Not enabled by Amazon',
];

// In the order of SamsungTestContentProvider's options, which start at 1.
const SAMSUNG_USERS = [
  'Verified adult',
  'Age unknown',
  'Child, 0 to 12',
  'Teen, 13 to 15',
  'Teen, 16 to 17',
  'Parent has yet to approve a change',
  'Parent refused a change',
  'Method not supported',
  'No Samsung account',
];

export const REAL_USER: TestUser = {
  id: 'real',
  name: 'The person using this phone',
};

export const TEST_USERS: { store: string; users: TestUser[] }[] = [
  { store: 'No test data', users: [REAL_USER] },
  {
    store: 'Google Play',
    users: PLAY_USERS.map(([name, config]) => ({
      id: `play ${name}`,
      name,
      store: AppStore.GOOGLE_PLAY,
      activate: () => setGooglePlayMockUser(config),
    })),
  },
  {
    store: 'Amazon Appstore',
    users: AMAZON_USERS.map((name, index) => ({
      id: `amazon ${name}`,
      name,
      store: AppStore.AMAZON_APPSTORE,
      activate: () => setAmazonMockScenario(index + 1),
    })),
  },
  {
    store: 'Galaxy Store',
    users: SAMSUNG_USERS.map((name, index) => ({
      id: `samsung ${name}`,
      name,
      store: AppStore.SAMSUNG_GALAXY_STORE,
      activate: () => setSamsungMockScenario(index + 1),
    })),
  },
];

/** Only one store can be mocked at a time, so clear all of them first. */
export function activateTestUser(user: TestUser) {
  setGooglePlayMockUser(undefined);
  setAmazonMockScenario(undefined);
  setSamsungMockScenario(undefined);
  user.activate?.();
}
