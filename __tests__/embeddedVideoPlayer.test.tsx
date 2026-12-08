import React from 'react';
import { act, create } from 'react-test-renderer';
import { FlatList, Linking, TouchableOpacity } from 'react-native';
import YoutubePlayer from 'react-native-youtube-iframe';
import MusicVideos from '../src/components/YoutubeLink/YouTubeLinks';
jest.mock('react-native-youtube-iframe', () => ({ __esModule: true, default: jest.fn(() => null) }));
jest.mock('@react-navigation/native', () => ({ useFocusEffect: (callback: () => void) => require('react').useEffect(callback, [callback]) }));
jest.mock('@react-native-community/netinfo', () => ({ __esModule: true, default: { fetch: jest.fn().mockResolvedValue({ isConnected: true }), addEventListener: jest.fn(() => jest.fn()) } }));
jest.mock('react-native-safe-area-context', () => ({ SafeAreaView: require('react-native').View, useSafeAreaInsets: () => ({ top: 0, bottom: 0 }) }));
jest.mock('../src/utils/platformUtils', () => ({ useBottomContentPadding: () => 20 }));
jest.mock('../src/components/glass/GlassBackground', () => ({
  GlassBackground: require('react-native').View, GlassGradientBorder: () => null, glassSurface: () => ({}),
  useGlassTheme: () => ({ text: '#111', mutedText: '#777', accent: '#abc' }),
}));
jest.mock('react-native-heroicons/outline', () => ({ MusicalNoteIcon: () => null, PlayIcon: () => null, PauseIcon: () => null }));
jest.mock('../tailwind', () => ({ __esModule: true, default: Object.assign(() => ({}), { color: () => '#abc' }) }));
jest.mock('../src/services/youtubeService', () => {
  const link = { id: 'video', title: 'Video', videoId: 'abcdefghijk' };
  return { youtubeService: { getCachedLinks: jest.fn().mockResolvedValue([link]), getLinks: jest.fn().mockResolvedValue([link]), getDailyRandomLink: jest.fn().mockResolvedValue(link) } };
});
(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
it('keeps playback inside the app and preserves iframe/control size when compacted', async () => {
  const external = jest.spyOn(Linking, 'openURL');
  let root!: ReturnType<typeof create>;
  await act(async () => { root = create(<MusicVideos />); });
  const props = () => (YoutubePlayer as jest.Mock).mock.calls.slice(-1)[0][0];
  const initial = props();
  expect(initial.width).toBeGreaterThanOrEqual(200);
  expect(initial.height).toBeGreaterThanOrEqual(200);
  act(() => {
    expect(initial.webViewProps.onShouldStartLoadWithRequest({ url: 'https://www.youtube.com/watch?v=abcdefghijk' })).toBe(false);
  });
  expect(props().play).toBe(true);
  expect(external).not.toHaveBeenCalled();
  act(() => { root.root.findByType(FlatList).props.onScroll({ nativeEvent: { contentOffset: { y: 100 } } }); });
  expect(props().width).toBe(initial.width);
  expect(props().height).toBe(initial.height);
  const button = root.root.findAllByType(TouchableOpacity).find((node) => node.props.accessibilityLabel === 'Pause video')!;
  expect(button.props.style.width).toBe(48);
  act(() => button.props.onPress());
  expect(props().play).toBe(false);
  act(() => root.unmount());
  external.mockRestore();
});
