import { useEffect, useState } from 'react';
import { AccessibilityInfo } from 'react-native';

/**
 * Tracks the OS reduced-motion preference and updates when it changes.
 *
 * DESIGN §5: `prefers-reduced-motion` collapses every animation to its
 * final frame — the app loses drama and nothing else. Every animated
 * surface must gate on this. Defaults to `false` until the first read
 * resolves; that first read is synchronous enough on both platforms
 * that no one sees a flash of animation.
 */
export function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    let cancelled = false;
    AccessibilityInfo.isReduceMotionEnabled().then((value) => {
      if (!cancelled) setReduced(value);
    });
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduced);
    return () => {
      cancelled = true;
      sub.remove();
    };
  }, []);

  return reduced;
}
