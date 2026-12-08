import React from 'react';
import { act, create } from 'react-test-renderer';
import { useReadingSheet } from '../src/hooks/useReadingSheet';
jest.mock('react-native-reanimated', () => ({
  useSharedValue: (value: number) => require('react').useRef({ value }).current,
  useAnimatedStyle: (factory: () => unknown) => factory,
  withSpring: (value: number) => value,
}));
(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
it('opens at 40%, expands, minimizes, and dismisses only from the minimized position', () => {
  const close = jest.fn();
  let sheet!: ReturnType<typeof useReadingSheet>;
  const Probe = () => { sheet = useReadingSheet(1000, close); return null; };
  let root!: ReturnType<typeof create>;
  act(() => { root = create(<Probe />); });
  const height = () => (sheet.style as unknown as () => { height: number })().height;
  const event = (pageY: number) => ({ nativeEvent: { pageY } } as any);
  expect(height()).toBe(400);
  act(() => {
    sheet.handlers.onResponderGrant(event(600));
    sheet.handlers.onResponderMove(event(400));
    sheet.handlers.onResponderRelease(event(400));
  });
  expect(height()).toBe(700);
  act(() => {
    sheet.handlers.onResponderGrant(event(300));
    sheet.handlers.onResponderMove(event(500));
    sheet.handlers.onResponderRelease(event(500));
  });
  expect(height()).toBe(400);
  expect(close).not.toHaveBeenCalled();
  act(() => {
    sheet.handlers.onResponderGrant(event(600));
    sheet.handlers.onResponderRelease(event(700));
  });
  expect(close).toHaveBeenCalledTimes(1);
  act(() => root.unmount());
});
