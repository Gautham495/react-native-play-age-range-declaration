import { useCallback, useState } from 'react';
import {
  Platform,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';

import {
  AppStore,
  detectStore,
  getAmazonAgeRangeStatus,
  getAppleDeclaredAgeRangeStatus,
  getAppleRequiredRegulatoryFeatures,
  getGooglePlayAgeRangeStatus,
  getSamsungGalaxyAgeRangeStatus,
  isGooglePlayAgeSharingMandatory,
  isOlderThan,
  setAgeRangeThresholds,
} from 'react-native-play-age-range-declaration';

import { AgeTape } from './AgeTape';
import {
  describeResult,
  resultFacts,
  type StoreResult,
} from './describeResult';
import { TestUserPicker } from './TestUserPicker';
import { REAL_USER, activateTestUser, type TestUser } from './testUsers';
import { GUTTER, useTheme } from './theme';

// Apple answers in these steps. They match Google Play's default age bands.
setAgeRangeThresholds([13, 16, 18]);

const STORE_NAMES: Record<AppStore, string> = {
  [AppStore.UNKNOWN]: 'Unknown store',
  [AppStore.GOOGLE_PLAY]: 'Google Play',
  [AppStore.AMAZON_APPSTORE]: 'Amazon Appstore',
  [AppStore.SAMSUNG_GALAXY_STORE]: 'Galaxy Store',
  [AppStore.APPLE_APPSTORE]: 'App Store',
};

function askStore(store: AppStore): Promise<StoreResult> {
  switch (store) {
    case AppStore.APPLE_APPSTORE:
      return getAppleDeclaredAgeRangeStatus();
    case AppStore.AMAZON_APPSTORE:
      return getAmazonAgeRangeStatus();
    case AppStore.SAMSUNG_GALAXY_STORE:
      return getSamsungGalaxyAgeRangeStatus();
    default:
      return getGooglePlayAgeRangeStatus();
  }
}

/** Amazon and Samsung have no call for this, so they leave it undefined. */
async function askIfMandatory(store: AppStore): Promise<string | undefined> {
  try {
    if (store === AppStore.APPLE_APPSTORE) {
      const features = await getAppleRequiredRegulatoryFeatures();
      return features.includes('declaredAgeRangeRequired') ? 'Yes' : 'No';
    }
    if (store === AppStore.GOOGLE_PLAY) {
      return (await isGooglePlayAgeSharingMandatory()) ? 'Yes' : 'No';
    }
    return undefined;
  } catch {
    return 'The store can’t say';
  }
}

export default function App() {
  const theme = useTheme();

  const [store, setStore] = useState(detectStore);
  const [testUser, setTestUser] = useState(REAL_USER);
  const [isPicking, setIsPicking] = useState(false);

  const [result, setResult] = useState<StoreResult | null>(null);
  const [mandatory, setMandatory] = useState<string>();
  const [failure, setFailure] = useState<string | null>(null);
  const [isAsking, setIsAsking] = useState(false);

  const [gate, setGate] = useState(16);
  const [blockUnknown, setBlockUnknown] = useState(false);
  const [showRaw, setShowRaw] = useState(false);

  const checkAge = useCallback(async () => {
    const currentStore = detectStore();
    setStore(currentStore);
    setIsAsking(true);
    setFailure(null);
    try {
      setResult(await askStore(currentStore));
      setMandatory(await askIfMandatory(currentStore));
    } catch (error) {
      setResult(null);
      setFailure(error instanceof Error ? error.message : String(error));
    } finally {
      setIsAsking(false);
    }
  }, []);

  const selectTestUser = (user: TestUser) => {
    activateTestUser(user);
    setTestUser(user);
    setIsPicking(false);
    checkAge();
  };

  const { title, detail, range } =
    failure != null
      ? { title: 'The request failed', detail: failure, range: undefined }
      : result != null
      ? describeResult(result)
      : {
          title: 'How old are they?',
          detail: `${STORE_NAMES[store]} answers with a range, never a birthday.`,
          range: undefined,
        };

  const isAllowed =
    result != null &&
    isOlderThan(result, gate, {
      whenUnknown: blockUnknown ? 'block' : 'allow',
    });

  const facts = result != null ? resultFacts(result) : [];
  if (result != null && mandatory != null) {
    facts.push(['Sharing is required by law', mandatory]);
  }

  return (
    <ScrollView
      style={{ backgroundColor: theme.background }}
      contentContainerStyle={styles.content}
      contentInsetAdjustmentBehavior="automatic"
    >
      <StatusBar barStyle="default" />

      {Platform.OS === 'android' && (
        <Pressable
          accessibilityRole="button"
          accessibilityHint="Opens the list of test users"
          onPress={() => setIsPicking(true)}
          style={({ pressed }) => [
            styles.testUser,
            { borderBottomColor: theme.line },
            pressed && { backgroundColor: theme.blankTape },
          ]}
        >
          <View style={styles.testUserText}>
            <Text style={[styles.small, { color: theme.secondary }]}>
              {STORE_NAMES[store]}
            </Text>
            <Text style={[styles.body, { color: theme.text }]}>
              {testUser.name}
            </Text>
          </View>
          <Text style={[styles.change, { color: theme.text }]}>Change</Text>
        </Pressable>
      )}

      <View style={styles.answer} accessibilityLiveRegion="polite">
        <Text
          accessibilityRole="header"
          style={[styles.title, { color: theme.text }]}
        >
          {title}
        </Text>
        <Text style={[styles.body, { color: theme.secondary }]}>{detail}</Text>
      </View>

      <AgeTape range={range} gate={gate} onChangeGate={setGate} />

      <View style={styles.section}>
        {result == null ? (
          <Text style={[styles.verdict, { color: theme.text }]}>
            Drag the line to the age you need.
          </Text>
        ) : (
          <Text
            style={[
              styles.verdict,
              { color: isAllowed ? theme.allowed : theme.blocked },
            ]}
          >
            {isAllowed
              ? `Let them see ${gate}+ content`
              : `Keep ${gate}+ content hidden`}
          </Text>
        )}

        <Pressable
          accessibilityRole="button"
          accessibilityState={{ busy: isAsking, disabled: isAsking }}
          disabled={isAsking}
          onPress={checkAge}
          style={({ pressed }) => [
            styles.button,
            { backgroundColor: theme.text },
            pressed && styles.buttonPressed,
          ]}
        >
          <Text style={[styles.buttonText, { color: theme.buttonText }]}>
            {isAsking ? 'Asking the store…' : 'Check their age'}
          </Text>
        </Pressable>
      </View>

      <View style={[styles.row, { borderTopColor: theme.line }]}>
        <Text style={[styles.rowLabel, { color: theme.text }]}>
          Block people whose age is missing
        </Text>
        <Switch
          accessibilityLabel="Block people whose age is missing"
          value={blockUnknown}
          onValueChange={setBlockUnknown}
        />
      </View>

      {facts.map(([label, value]) => (
        <View key={label} style={[styles.row, { borderTopColor: theme.line }]}>
          <Text style={[styles.rowLabel, { color: theme.text }]}>{label}</Text>
          <Text style={[styles.rowValue, { color: theme.secondary }]}>
            {value}
          </Text>
        </View>
      ))}

      {result != null && (
        <>
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ expanded: showRaw }}
            onPress={() => setShowRaw((shown) => !shown)}
            style={[styles.row, { borderTopColor: theme.line }]}
          >
            <Text style={[styles.rowLabel, { color: theme.text }]}>
              {showRaw ? 'Hide the raw response' : 'Show the raw response'}
            </Text>
          </Pressable>
          {showRaw && (
            <Text selectable style={[styles.raw, { color: theme.text }]}>
              {JSON.stringify('store' in result ? result.raw : result, null, 2)}
            </Text>
          )}
        </>
      )}

      <TestUserPicker
        visible={isPicking}
        selected={testUser}
        onSelect={selectTestUser}
        onClose={() => setIsPicking(false)}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingTop: Platform.OS === 'android' ? StatusBar.currentHeight : 0,
    paddingBottom: 56,
  },
  testUser: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: GUTTER,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  testUserText: {
    flex: 1,
    gap: 2,
  },
  change: {
    fontSize: 16,
    fontWeight: '600',
    marginLeft: 16,
  },
  small: {
    fontSize: 14,
  },
  body: {
    fontSize: 17,
    lineHeight: 24,
  },
  answer: {
    // Two lines of detail fit, so the tape stays put between results.
    minHeight: 148,
    paddingHorizontal: GUTTER,
    paddingTop: 32,
    paddingBottom: 20,
    gap: 6,
  },
  title: {
    fontSize: 34,
    lineHeight: 40,
    fontWeight: '700',
    letterSpacing: -0.6,
  },
  section: {
    paddingHorizontal: GUTTER,
    paddingTop: 16,
    paddingBottom: 32,
    gap: 20,
  },
  verdict: {
    fontSize: 20,
    lineHeight: 26,
    fontWeight: '600',
  },
  button: {
    minHeight: 52,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonPressed: {
    transform: [{ scale: 0.98 }],
  },
  buttonText: {
    fontSize: 17,
    fontWeight: '600',
  },
  row: {
    minHeight: 54,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    marginLeft: GUTTER,
    paddingRight: GUTTER,
    paddingVertical: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  rowLabel: {
    flex: 1,
    fontSize: 16,
  },
  rowValue: {
    flexShrink: 1,
    maxWidth: '55%',
    fontSize: 16,
    textAlign: 'right',
  },
  raw: {
    paddingHorizontal: GUTTER,
    fontFamily: Platform.select({ ios: 'Menlo', default: 'monospace' }),
    fontSize: 13,
    lineHeight: 19,
  },
});
