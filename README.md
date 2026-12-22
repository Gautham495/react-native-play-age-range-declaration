<a href="https://gauthamvijay.com">
  <picture>
    <img alt="react-native-play-age-range-declaration" src="./docs/img/banner.png" />
  </picture>
</a>

# react-native-play-age-range-declaration

Ask the app store how old your user is. You get an age range such as 13 to 15, never a birthday.

One API covers four stores:

| Store                | What it uses                                                                                                         | Works on                   |
| -------------------- | -------------------------------------------------------------------------------------------------------------------- | -------------------------- |
| Google Play          | [Play Age Signals](https://developer.android.com/google/play/age-signals/overview) 0.0.6 (beta)                      | Android 8+ (API 26)        |
| Apple App Store      | [Declared Age Range](https://developer.apple.com/documentation/declaredagerange)                                     | iOS 26.2+                  |
| Amazon Appstore      | [GetUserAgeData](https://developer.amazon.com/docs/app-submission/user-age-information.html)                         | Apps installed from Amazon |
| Samsung Galaxy Store | [Get Age Signals](https://developer.samsung.com/galaxy-store/galaxy-store-content-provider-api/get-age-signals.html) | Galaxy Store 4.6.03.1+     |

It is a [Nitro Module](https://nitro.margelo.com) and works in Expo (with a development build) and bare React Native.

<table>
  <tr>
    <th align="center">iOS</th>
    <th align="center">Android</th>
  </tr>
  <tr>
    <td align="center">
      <img alt="Age range request on iOS" src="https://github.com/user-attachments/assets/5ba78da9-e95c-4a82-a933-558878f21aa9" height="650" width="300" />
    </td>
    <td align="center">
      <img alt="Age signals on Android" src="https://github.com/user-attachments/assets/b764b840-e152-410e-b2a7-b757e6552b66" height="650" width="300" />
    </td>
  </tr>
</table>

## Install

```bash
npm install react-native-play-age-range-declaration react-native-nitro-modules
```

**iOS:** add the Declared Age Range capability in Xcode. It sets the `com.apple.developer.declared-age-range` entitlement. Adding the key by hand isn't enough, because Xcode drops it when your App ID lacks the capability. Without it, Apple's calls fail with `notAvailable` or don't answer. Build with Xcode 26.4 or later to use the iOS 26.4 calls below.

**Android:** nothing to set up.

> [!IMPORTANT]
> If your Android build fails in `AmazonTestContentProvider.kt` with "Type argument for reified type parameter", update this library to 3.1.0 or later. Newer Kotlin versions reject code in 3.0.5. You don't need to change your Kotlin version.

## Check an age

```tsx
import {
  getIsConsideredOlderThan,
  setAgeRangeThresholds,
} from 'react-native-play-age-range-declaration';

// iOS needs to know your age limits before you ask. Call this once at startup.
setAgeRangeThresholds([13, 16, 18]);

const canSeeIt = await getIsConsideredOlderThan(16);
```

This finds the store that installed the app, asks it, and compares the **lowest** age the user could be. Someone in the 13 to 15 range passes a check for 13 and fails one for 14.

### Check several ages

Each `getIsConsideredOlderThan` call asks the store again. To check more than one age, ask once and reuse the result:

```tsx
import {
  getGooglePlayAgeRangeStatus,
  isOlderThan,
} from 'react-native-play-age-range-declaration';

const result = await getGooglePlayAgeRangeStatus();

const showChat = isOlderThan(result, 13);
const showBetting = isOlderThan(result, 18, { whenUnknown: 'block' });
```

### When there is no age

| What happened                                       | Default     | With `whenUnknown: 'block'` |
| --------------------------------------------------- | ----------- | --------------------------- |
| No age law applies to the user                      | Allowed     | Blocked                     |
| The user said no to Google's prompt                 | Allowed     | Blocked                     |
| The store call failed                               | Allowed     | Blocked                     |
| Apple had no age (or iOS is too old)                | Allowed     | Blocked                     |
| Apple had no age, and says an age law applies       | **Blocked** | Blocked                     |
| The user declined Apple's sheet                     | **Blocked** | Blocked                     |
| The law requires a verified age and there isn't one | **Blocked** | Blocked                     |
| A parent withdrew consent (Amazon)                  | **Blocked** | Blocked                     |

The default keeps your app working for people the laws don't cover. Google Play now works worldwide, so a missing age can also mean the user said no. Developers have also seen Apple report that no age law applies for people in Texas and Brazil. Use `'block'` for anything a minor must never see:

```tsx
await getIsConsideredOlderThan(18, { whenUnknown: 'block' });
```

`getIsConsideredOlderThan` rejects if you skip `setAgeRangeThresholds` on iOS, or if Apple calls the request invalid.

### Thresholds on iOS

Pass one to three ages from 1 to 18, in ascending order and at least 2 years apart. Android ignores them. On Google Play you set custom ranges in Play Console, and the default ranges are 0–12, 13–15, 16–17 and 18+.

In some regions the law sets the ranges, and Apple uses those instead of yours.

Keep the thresholds the same between launches. If you change them, iOS asks the user again:

<img alt="iOS asking the user to share their age range again" src="https://github.com/user-attachments/assets/9a455ef5-f31e-4055-a899-155e72dcb4af" height="600" width="375" />

## Read the full result

| Store                               | Call                               |
| ----------------------------------- | ---------------------------------- |
| Google Play, and unknown installers | `getGooglePlayAgeRangeStatus()`    |
| Amazon Appstore                     | `getAmazonAgeRangeStatus()`        |
| Samsung Galaxy Store                | `getSamsungGalaxyAgeRangeStatus()` |
| Apple App Store                     | `getAppleDeclaredAgeRangeStatus()` |

`detectStore()` tells you which one applies. The three Android calls resolve to the same shape:

```ts
interface AgeSignalsResult<Raw> {
  store: AppStore;
  userStatus?: AgeSignalsUserStatus; // undefined when the store sent no age
  ageLower?: number; // inclusive
  ageUpper?: number; // inclusive, undefined for 18+
  mostRecentApprovalDate?: string; // YYYY-MM-DD
  error?: string; // set when the call failed
  raw: Raw; // the store's own response
}
```

### Google Play

`raw` has everything Google sends:

| Field                     | Values                                                                                      |
| ------------------------- | ------------------------------------------------------------------------------------------- |
| `accessStatus`            | `SHARED`, `NOT_SHARED`, `VERIFICATION_REQUIRED`                                             |
| `ageRangeSource`          | `TIER_A` to `TIER_D`, see below                                                             |
| `significantChangeStatus` | `APPROVED`, `PENDING`, `DECLINED`                                                           |
| `errorCode`               | [Google's error codes](https://developer.android.com/google/play/age-signals/handle-errors) |
| `installId`               | Identifies a supervised install when a parent withdraws approval                            |

A higher tier is not always stronger proof of age, so check what each one means:

| Source   | How Google knows the age                                | `userStatus` |
| -------- | ------------------------------------------------------- | ------------ |
| `TIER_A` | The user typed it in. Google may not have confirmed it. | `DECLARED`   |
| `TIER_B` | A parent or guardian set it.                            | `SUPERVISED` |
| `TIER_C` | A card, email, selfie, government ID or tax ID.         | `VERIFIED`   |
| `TIER_D` | A government ID plus a selfie, or a digital ID.         | `VERIFIED`   |

A pending or refused change replaces `userStatus` with `SUPERVISED_APPROVAL_PENDING` or `SUPERVISED_APPROVAL_DENIED`. Age checks don't look at this. Until a parent approves, keep the changed feature hidden yourself.

When `accessStatus` is `VERIFICATION_REQUIRED`, ask the user to verify their age in the Play Store.

Dismissing Google's prompt counts as `NOT_SHARED`. Google shows the prompt a few times, then stops asking for a while.

To find out whether the law makes sharing mandatory for this user, without showing a prompt (this needs a newer Play Store than the other calls):

```ts
const isMandatory = await isGooglePlayAgeSharingMandatory();
```

### Apple

```ts
interface DeclaredAgeRangeResult {
  isEligible: boolean;
  status?: AppleAgeRangeDeclarationUserStatusValues; // 'selfDeclared', 'guardianDeclared', 'confirmed', 'declined'…
  parentControls?: string;
  lowerBound?: number; // undefined below your lowest threshold
  upperBound?: number; // inclusive, undefined at or above your highest threshold
  error?: string; // 'notAvailable', 'invalidAccount' or 'network'
}
```

`getAppleDeclaredAgeRangeStatus()` always tries to show Apple's sheet. To check first, without any UI, call `isEligibleForAppleAgeRange()`. `isEligibleForAppleAgeRangeInAppStore()` does the same and also checks the installer.

On iOS 26.4 and later, you can ask which rules apply to the user and show Apple's notice about a significant change in your app:

```ts
const features = await getAppleRequiredRegulatoryFeatures();

if (features.includes('significantAppChangeRequiresAdultNotification')) {
  await showAppleSignificantUpdateAcknowledgment(
    'You can now message people outside your school.'
  );
}
```

Both calls reject where they aren't available. An empty array doesn't always mean no law applies, because new laws can arrive before Apple lists them. `isEligibleForAppleAgeRange()` covers those.

Apple's eligibility calls sometimes hang, so this library gives up after 10 seconds and rejects.

`significantAppChangeRequiresParentalConsent` means a parent has to agree first. That goes through Apple's PermissionKit, which this library doesn't wrap.

## Test without a store

Every Android store can be faked from JavaScript, on any device or emulator:

```ts
setGooglePlayMockUser({
  userStatus: PlayAgeSignalsUserStatus.SUPERVISED,
  ageLower: 13,
  ageUpper: 15,
});
setAmazonMockScenario(4); // 1 to 11
setSamsungMockScenario(4); // 1 to 9

setGooglePlayMockUser(undefined); // back to the real store
```

Mocks also work in release builds, so keep these calls out of the code you ship.

Fake one store at a time. [TESTING_ANDROID.md](TESTING_ANDROID.md) lists every scenario and the manifest entries that Amazon and Samsung need. For Apple, use a real device with a [Sandbox Apple Account](https://developer.apple.com/documentation/storekit/testing-age-assurance-in-sandbox), which has test cases for each age range.

To call the real Google Play API from a build you installed yourself, add your Google account as a license tester in Play Console. Without that, Play answers with error `-9`.

In Apple's Sandbox, sign in only under Settings > Developer > Sandbox Apple Account, and relaunch the app after you change the test case.

The [example app](example/src/App.tsx) has all of them in a list. Pick a test user, then drag the line to see which ages they pass.

## What you may do with the age

Google's [policy](https://support.google.com/googleplay/android-developer/answer/16585319) lets you use Play's signals only to meet legal duties, such as showing content that suits the user's age. Ads, analytics, profiling and sharing the data with others are not allowed.

## Upgrading from 3.0.5

- **Builds on newer Kotlin versions**, which rejected code in `AmazonTestContentProvider.kt`.
- **Self-declared ages no longer count as verified.** 3.0.5 read Google's tiers the wrong way round, so a self-declared 13-year-old could pass a check for 18.
- **`VERIFICATION_REQUIRED` now blocks.** It used to pass as if no law applied.
- **`VERIFIED` means 18, not any age.** A verified adult no longer passes a check for 21.
- **Apple errors about the user or network now come back as a result** with `error` set, instead of rejecting.
- The Amazon and Samsung mock scenarios work again.

## Not covered

- Telling Google Play about a significant change, or handling a withdrawn approval. You do both in Play Console.
- Legal advice. The stores give you a signal, and what you must do with it depends on your app and where your users live.

## Contributing

- [Development workflow](CONTRIBUTING.md#development-workflow)
- [Sending a pull request](CONTRIBUTING.md#sending-a-pull-request)
- [Code of conduct](CODE_OF_CONDUCT.md)

## License

MIT © [Gautham Vijayan](https://gauthamvijay.com)
