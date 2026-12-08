import { useCallback, useRef } from 'react';
import type { GestureResponderEvent } from 'react-native';
import { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';

// Claim the handle immediately. Waiting for a move lets Android's native
// containers intercept the drag before a JS responder can take ownership.
export function useDragToDismiss(onDismiss: () => void) {
  const origin = useRef(0);
  const dismiss = useRef(onDismiss);
  dismiss.current = onDismiss;
  const translateY = useSharedValue(0);
  const style = useAnimatedStyle(() => ({ transform: [{ translateY: translateY.value }] }));
  const distance = (event: GestureResponderEvent) => Math.max(0, event.nativeEvent.pageY - origin.current);
  const handlers = {
    onStartShouldSetResponder: () => true,
    onResponderGrant: (event: GestureResponderEvent) => { origin.current = event.nativeEvent.pageY; },
    onResponderMove: (event: GestureResponderEvent) => { translateY.value = distance(event); },
    onResponderRelease: (event: GestureResponderEvent) => {
      if (distance(event) > 60) dismiss.current();
      else translateY.value = withSpring(0);
    },
    onResponderTerminationRequest: () => false,
    onResponderTerminate: () => { translateY.value = withSpring(0); },
  };
  const reset = useCallback(() => { translateY.value = 0; }, [translateY]);
  return { handlers, style, reset };
}
