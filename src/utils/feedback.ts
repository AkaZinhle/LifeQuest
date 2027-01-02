import { AccessibilityInfo, Platform, Vibration } from 'react-native';

/**
 * Shared interaction feedback: haptics and reduced-motion helpers.
 *
 * Haptics use React Native's built-in Vibration API so no native module
 * rebuild is needed. All calls are safe no-ops on unsupported devices.
 * Audio is not wired yet because the project has no audio module installed.
 */

let hapticsEnabled = true;
let reduceMotion = false;

AccessibilityInfo.isReduceMotionEnabled?.()
  .then((v) => { reduceMotion = !!v; })
  .catch(() => {});
AccessibilityInfo.addEventListener?.('reduceMotionChanged', (v) => {
  reduceMotion = !!v;
});

export function setHapticsEnabled(enabled: boolean) {
  hapticsEnabled = enabled;
}
export function isReduceMotionEnabled() {
  return reduceMotion;
}

function buzz(pattern: number | number[]) {
  if (!hapticsEnabled) return;
  try {
    if (Platform.OS === 'android') {
      // Short one-shot pulses. Do not use repeating patterns.
      const ms = Array.isArray(pattern) ? pattern[0] : pattern;
      Vibration.vibrate(Math.min(ms, 30));
    } else {
      Vibration.vibrate(pattern as number);
    }
  } catch {
    // ignore
  }
}

export const feedback = {
  /** Soft click for buttons and tabs. */
  tap:     () => buzz(10),
  /** Crisp tick for checkboxes. */
  tick:    () => buzz(15),
  /** Light selection change. */
  select:  () => buzz(12),
  /** Warm success pulse for quest completion. */
  success: () => buzz(25),
  /** Subtle resonant pulse for opening a folder. */
  open:    () => buzz(18),
};
