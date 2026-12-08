import React from 'react';
import { act, create } from 'react-test-renderer';
import { useDragToDismiss } from '../src/hooks/useDragToDismiss';
jest.mock('react-native-reanimated', () => ({
  useSharedValue: (value: number) => require('react').useRef({ value }).current,
  useAnimatedStyle: (factory: () => unknown) => factory(),
  withSpring: (value: number) => value,
}));
(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
it('claims the handle on touch-down and dismisses only a sufficient downward drag', () => {
  const dismiss = jest.fn();
  let drag!: ReturnType<typeof useDragToDismiss>;
  const Probe = () => { drag = useDragToDismiss(dismiss); return null; };
  let root!: ReturnType<typeof create>;
  act(() => { root = create(<Probe />); });
  const event = (pageY: number) => ({ nativeEvent: { pageY } } as any);
  expect(drag.handlers.onStartShouldSetResponder()).toBe(true);
  act(() => {
    drag.handlers.onResponderGrant(event(100));
    drag.handlers.onResponderMove(event(125));
    drag.handlers.onResponderRelease(event(125));
  });
  expect(dismiss).not.toHaveBeenCalled();
  act(() => {
    drag.handlers.onResponderGrant(event(100));
    drag.handlers.onResponderRelease(event(20));
  });
  expect(dismiss).not.toHaveBeenCalled();
  act(() => {
    drag.handlers.onResponderGrant(event(100));
    drag.handlers.onResponderMove(event(220));
    drag.handlers.onResponderRelease(event(220));
  });
  expect(dismiss).toHaveBeenCalledTimes(1);
  act(() => root.unmount());
});
