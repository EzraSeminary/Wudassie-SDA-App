import React from 'react';
import { act, create } from 'react-test-renderer';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSearchHistory } from '../src/hooks/useSearchHistory';
jest.mock('@react-native-async-storage/async-storage', () => ({ __esModule: true, default: { getItem: jest.fn().mockResolvedValue('["12","grace"]'), setItem: jest.fn().mockResolvedValue(undefined) } }));
jest.mock('../src/components/glass/GlassBackground', () => ({ useGlassTheme: () => ({}) }));
(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
it('restores searches and saves selected searches without duplicate entries', async () => {
  let state!: ReturnType<typeof useSearchHistory>;
  const Probe = () => { state = useSearchHistory('search.hymnal.v1'); return null; };
  let root!: ReturnType<typeof create>;
  await act(async () => { root = create(<Probe />); });
  expect(state.history).toEqual(['12', 'grace']);
  act(() => state.remember('grace'));
  expect(state.history).toEqual(['grace', '12']);
  expect(AsyncStorage.setItem).toHaveBeenLastCalledWith('search.hymnal.v1', '["grace","12"]');
  act(() => root.unmount());
});
