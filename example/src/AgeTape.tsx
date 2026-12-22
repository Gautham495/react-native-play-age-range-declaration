import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  Animated,
  Easing,
  PanResponder,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
  type AccessibilityActionEvent,
} from 'react-native';

import { TAPE_YELLOW, useTheme } from './theme';

/** Both ends are inclusive. No upper end means "or older". */
export interface AgeRange {
  lower: number;
  upper?: number;
}

interface Props {
  range?: AgeRange;
  gate: number;
  onChangeGate: (age: number) => void;
}

const LAST_AGE = 20;
const MIN_GATE = 1;
const MAX_GATE = 18;
const FLAG_WIDTH = 48;
const AGES = Array.from({ length: LAST_AGE - 1 }, (_, i) => i + 1);

const clampGate = (age: number) =>
  Math.min(MAX_GATE, Math.max(MIN_GATE, Math.round(age)));

/**
 * A measuring tape for ages. Yellow is every age the person could be. The line
 * is the age you need, so they pass when all the yellow is to its right.
 */
export function AgeTape({ range, gate, onChangeGate }: Props) {
  const theme = useTheme();
  const { width } = useWindowDimensions();
  const year = width / LAST_AGE;

  const reduceMotion = useReduceMotion();
  const band = useBand(range, width, year, reduceMotion);

  const pan = useMemo(() => {
    const moveTo = (pageX: number) => onChangeGate(clampGate(pageX / year));
    let dragging = false;

    return PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: (_, { dx, dy }) =>
        Math.abs(dx) > Math.abs(dy),
      onPanResponderGrant: () => {
        dragging = false;
      },
      onPanResponderMove: (event, { dx }) => {
        if (Math.abs(dx) > 4) dragging = true;
        if (dragging) moveTo(event.nativeEvent.pageX);
      },
      onPanResponderRelease: (event) => moveTo(event.nativeEvent.pageX),
      // Let the page scroll until the finger clearly moves sideways.
      onPanResponderTerminationRequest: () => !dragging,
    });
  }, [onChangeGate, year]);

  const onAccessibilityAction = ({ nativeEvent }: AccessibilityActionEvent) =>
    onChangeGate(
      clampGate(gate + (nativeEvent.actionName === 'increment' ? 1 : -1))
    );

  const gateX = gate * year;
  const flagX = Math.min(
    width - FLAG_WIDTH - 4,
    Math.max(4, gateX - FLAG_WIDTH / 2)
  );

  return (
    <View
      {...pan.panHandlers}
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel="Age needed"
      accessibilityValue={{ min: MIN_GATE, max: MAX_GATE, now: gate }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={onAccessibilityAction}
      style={styles.container}
    >
      <View style={[styles.tape, { backgroundColor: theme.blankTape }]}>
        <Animated.View style={[styles.band, { width }, band]} />
        {AGES.map((age) => {
          const inRange =
            range != null &&
            age >= range.lower &&
            age <= (range.upper ?? LAST_AGE);
          const color = inRange ? '#000000' : theme.secondary;
          const labelled = age % 2 === 0 && age <= MAX_GATE;
          return (
            <View
              key={age}
              style={[styles.year, { left: age * year, width: year }]}
              pointerEvents="none"
            >
              <View
                style={[
                  labelled ? styles.longTick : styles.shortTick,
                  { backgroundColor: color },
                ]}
              />
              {labelled && (
                <Text
                  allowFontScaling={false}
                  style={[styles.number, { color }]}
                >
                  {age}
                </Text>
              )}
            </View>
          );
        })}
      </View>

      <View
        pointerEvents="none"
        style={[
          styles.line,
          { left: gateX - 1.5, backgroundColor: theme.text },
        ]}
      />
      <View
        pointerEvents="none"
        style={[styles.flag, { left: flagX, backgroundColor: theme.text }]}
      >
        <Text
          allowFontScaling={false}
          style={[styles.flagText, { color: theme.background }]}
        >
          {gate}+
        </Text>
      </View>
    </View>
  );
}

function useReduceMotion() {
  const [reduceMotion, setReduceMotion] = useState(false);

  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(setReduceMotion);
    const subscription = AccessibilityInfo.addEventListener(
      'reduceMotionChanged',
      setReduceMotion
    );
    return () => subscription.remove();
  }, []);

  return reduceMotion;
}

/** Slides and stretches the yellow band from the old range to the new one. */
function useBand(
  range: AgeRange | undefined,
  width: number,
  year: number,
  reduceMotion: boolean
) {
  const [translateX] = useState(() => new Animated.Value(0));
  const [scaleX] = useState(() => new Animated.Value(1));
  const [opacity] = useState(() => new Animated.Value(0));
  const wasVisible = useRef(false);

  const lower = range?.lower;
  const upper = range?.upper;

  useEffect(() => {
    const animate = (value: Animated.Value, toValue: number) =>
      Animated.timing(value, {
        toValue,
        duration: 260,
        easing: Easing.bezier(0.23, 1, 0.32, 1),
        useNativeDriver: true,
      });

    if (lower == null) {
      wasVisible.current = false;
      const fade = animate(opacity, 0);
      fade.start();
      return () => fade.stop();
    }

    const left = lower * year;
    const right = upper == null ? width : (upper + 1) * year;
    const scale = (right - left) / width;

    // With no band on screen there is nothing to slide from, so fade in place.
    if (!wasVisible.current || reduceMotion) {
      translateX.setValue(left);
      scaleX.setValue(scale);
    }
    wasVisible.current = true;

    const move = Animated.parallel([
      animate(translateX, left),
      animate(scaleX, scale),
      animate(opacity, 1),
    ]);
    move.start();
    return () => move.stop();
  }, [lower, upper, width, year, reduceMotion, translateX, scaleX, opacity]);

  return { opacity, transform: [{ translateX }, { scaleX }] };
}

const styles = StyleSheet.create({
  container: {
    height: 128,
  },
  tape: {
    position: 'absolute',
    top: 40,
    left: 0,
    right: 0,
    height: 80,
    overflow: 'hidden',
  },
  band: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    backgroundColor: TAPE_YELLOW,
    transformOrigin: 'left',
  },
  year: {
    position: 'absolute',
    top: 0,
  },
  shortTick: {
    width: 1,
    height: 14,
  },
  longTick: {
    width: 1,
    height: 24,
  },
  number: {
    // Numbers sit inside their year, clear of the line on its left edge.
    marginTop: 8,
    fontSize: 13,
    textAlign: 'center',
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  line: {
    position: 'absolute',
    top: 24,
    bottom: 0,
    width: 3,
  },
  flag: {
    position: 'absolute',
    top: 0,
    width: FLAG_WIDTH,
    height: 30,
    borderRadius: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  flagText: {
    fontSize: 16,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
});
