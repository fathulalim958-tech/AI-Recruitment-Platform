const PATTERNS = {
  tap: 8,
  confirm: 12,
  success: [10, 30, 15],
  warning: [20, 40, 20],
};

function canVibrate() {
  return typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function';
}

// No-op where the Vibration API is missing (desktop browsers, iOS Safari).
function vibrate(pattern) {
  if (!canVibrate()) return;
  try {
    navigator.vibrate(pattern);
  } catch {
    // Some browsers throw when called without a prior user gesture.
  }
}

export const haptics = {
  tap: () => vibrate(PATTERNS.tap),
  confirm: () => vibrate(PATTERNS.confirm),
  success: () => vibrate(PATTERNS.success),
  warning: () => vibrate(PATTERNS.warning),
};

export default haptics;
