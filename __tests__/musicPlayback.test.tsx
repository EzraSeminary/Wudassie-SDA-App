import React from 'react';
import { act, create } from 'react-test-renderer';
import { MusicProvider, useMusic } from '../src/music/MusicProvider';
import { musicPlayer } from '../src/music/player';
const mockEvents: Record<string, (event: any) => void> = {};
jest.mock('../src/music/player', () => ({ musicPlayer: {
  setup: jest.fn().mockResolvedValue(undefined),
  getActive: jest.fn().mockResolvedValue({ id: 'song', title: 'Song' }),
  getQueue: jest.fn().mockResolvedValue([]), getActiveIndex: jest.fn().mockResolvedValue(0),
  getProgress: jest.fn().mockResolvedValue({ position: 20, duration: 240 }),
  getState: jest.fn().mockResolvedValue({ state: 'playing' }),
  subscribe: jest.fn((event, listener) => { mockEvents[event] = listener; return { remove: jest.fn() }; }),
  pause: jest.fn(), seek: jest.fn(),
} }));
jest.mock('../src/music/downloads', () => ({ musicDownloads: { getAll: jest.fn().mockResolvedValue([]) } }));
jest.mock('../src/music/musicApi', () => ({ musicApi: {
  getFavorites: jest.fn().mockResolvedValue([]), getHistory: jest.fn().mockResolvedValue([]), getPlaylists: jest.fn().mockResolvedValue([]),
} }));
(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
let current: ReturnType<typeof useMusic>;
const Probe = () => { current = useMusic(); return null; };

it('changes the pause icon state before native pause finishes and ignores late buffering', async () => {
  let root: ReturnType<typeof create>;
  await act(async () => { root = create(<MusicProvider><Probe /></MusicProvider>); });
  let finish!: () => void;
  (musicPlayer.pause as jest.Mock).mockImplementation(() => new Promise<void>((resolve) => { finish = resolve; }));
  let command!: Promise<void>;
  act(() => { command = current.toggle(); });
  expect(current.isPlaying).toBe(false);
  expect(current.buffering).toBe(false);
  act(() => { mockEvents['playback-state']({ state: 'buffering' }); });
  expect(current.isPlaying).toBe(false);
  await act(async () => { finish(); await command; });
  act(() => root!.unmount());
});

it('keeps the seek timestamp at the target while native playback catches up', async () => {
  let root: ReturnType<typeof create>;
  await act(async () => { root = create(<MusicProvider><Probe /></MusicProvider>); });
  let finish!: () => void;
  (musicPlayer.seek as jest.Mock).mockImplementation(() => new Promise<void>((resolve) => { finish = resolve; }));
  let command!: Promise<void>;
  act(() => { command = current.seek(120); });
  expect(current.position).toBe(120);
  expect(current.buffering).toBe(true);
  act(() => { mockEvents['playback-progress-updated']({ position: 21, duration: 240 }); });
  expect(current.position).toBe(120);
  await act(async () => { finish(); await command; });
  act(() => { mockEvents['playback-progress-updated']({ position: 121, duration: 240 }); });
  expect(current.position).toBe(121);
  act(() => root!.unmount());
});
