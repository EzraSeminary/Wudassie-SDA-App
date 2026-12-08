import React from 'react';
import { act, create } from 'react-test-renderer';
import { Dimensions, Modal, StyleSheet, Switch, Text } from 'react-native';
import FontSizePopup from '../src/components/CustomBottomSheet';
const mockState = { fontSize: { fontSize: 24 }, display: { keepDisplayOn: true }, theme: { glassPalette: 'graceMercy' } };
jest.mock('react-redux', () => ({ useDispatch: () => jest.fn(), useSelector: (select: any) => select(mockState) }));
jest.mock('../src/store', () => ({ setFontSize: jest.fn(), setFontSizeWithPersistence: jest.fn(), setGlassPaletteWithPersistence: jest.fn(), setKeepDisplayOnWithPersistence: jest.fn(), toggleDarkModeWithPersistence: jest.fn() }));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ bottom: 0 }) }));
jest.mock('@react-native-community/slider', () => 'Slider');
jest.mock('react-native-reanimated', () => ({ __esModule: true, default: { View: require('react-native').View } }));
jest.mock('../src/hooks/useReadingSheet', () => ({ useReadingSheet: () => ({ style: { height: 160 }, handlers: {}, expand: jest.fn(), minimize: jest.fn() }) }));
jest.mock('../src/utils/platformUtils', () => ({ getDefaultFontStyle: () => ({ fontFamily: 'Nokia Pure Headline Bold' }) }));
jest.mock('react-native-heroicons/outline', () => ({ CheckIcon: () => null }));
jest.mock('../src/components/glass/GlassBackground', () => ({
  useGlassTheme: () => ({ accent: '#abc', text: '#111', mutedText: '#777', base: '#fff', border: '#ccc', strongGlass: '#eee', isDarkMode: false }),
  glassSurface: () => ({}), glassPaletteOptions: [{ id: 'graceMercy', name: 'Grace & Mercy', accent: '#abc' }],
}));
(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
it('allows the landscape iOS reader to present reading settings without a portrait-only modal', () => {
  const previous = Dimensions.get('window');
  Dimensions.set({ window: { width: 844, height: 390, scale: 1, fontScale: 1 } });
  let root!: ReturnType<typeof create>;
  act(() => { root = create(<FontSizePopup visible onClose={jest.fn()} />); });
  const modal = root.root.findByType(Modal);
  expect(modal.props.presentationStyle).toBe('overFullScreen');
  expect(modal.props.supportedOrientations).toEqual(['portrait','landscape-left','landscape-right']);
  expect(root.root.findAllByType(Text).every((node) => StyleSheet.flatten(node.props.style).fontFamily === 'Nokia Pure Headline Bold')).toBe(true);
  expect(root.root.findAllByType(Switch).every((node) => node.props.trackColor.true === '#abc')).toBe(true);
  act(() => root.unmount());
  Dimensions.set({ window: previous });
});
