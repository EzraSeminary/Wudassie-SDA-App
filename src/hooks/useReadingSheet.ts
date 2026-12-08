import { useEffect, useRef } from 'react';
import type { GestureResponderEvent } from 'react-native';
import { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';

export function useReadingSheet(screenHeight: number, onClose: () => void) {
  const compact = screenHeight * .4;
  const expanded = screenHeight * .7;
  const height = useSharedValue(compact);
  const offset = useSharedValue(0);
  const origin = useRef({ y: 0, height: compact });
  useEffect(() => { height.value = compact; offset.value = 0; }, [compact, height, offset]);
  const style = useAnimatedStyle(() => ({ height: height.value, transform: [{ translateY: offset.value }] }));
  const snap = (target: number) => { height.value = withSpring(target, { damping: 24, stiffness: 220 }); offset.value = withSpring(0); };
  return {
    style,
    handlers: {
      onStartShouldSetResponder: () => true,
      onResponderGrant: (event: GestureResponderEvent) => { origin.current = { y: event.nativeEvent.pageY, height: height.value }; },
      onResponderMove: (event: GestureResponderEvent) => {
        const delta = event.nativeEvent.pageY - origin.current.y;
        height.value = Math.max(compact, Math.min(expanded, origin.current.height - delta));
        offset.value = Math.max(0, delta - (origin.current.height - compact));
      },
      onResponderRelease: (event: GestureResponderEvent) => {
        const delta = event.nativeEvent.pageY - origin.current.y;
        if (origin.current.height <= compact + 1 && delta > 60) { onClose(); return; }
        if (Math.abs(delta) > 25) snap(delta < 0 ? expanded : compact);
        else snap(height.value > (compact + expanded) / 2 ? expanded : compact);
      },
      onResponderTerminationRequest: () => false,
      onResponderTerminate: () => snap(origin.current.height > compact + 1 ? expanded : compact),
    },
    expand: () => snap(expanded),
    minimize: () => snap(compact),
  };
}
