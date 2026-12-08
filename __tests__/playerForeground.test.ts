const mockSetup = jest.fn();
const mockOptions = jest.fn().mockResolvedValue(undefined);
const mockAppState: { currentState: string; listener?: (state: string) => void } = { currentState: 'background' };
jest.mock('react-native', () => ({
  NativeModules: { TrackPlayerModule: {} }, Platform: { OS: 'android' },
  AppState: {
    get currentState() { return mockAppState.currentState; },
    addEventListener: jest.fn((_event, listener) => { mockAppState.listener = listener; return { remove: jest.fn() }; }),
  },
}));
jest.mock('react-native-track-player', () => ({
  __esModule: true, default: { setupPlayer: mockSetup, updateOptions: mockOptions },
  AppKilledPlaybackBehavior: { PausePlayback: 'pause' }, Capability: {}, IOSCategory: { Playback: 'playback' }, IOSCategoryMode: { Default: 'default' },
}));
beforeEach(() => { jest.resetModules(); jest.clearAllMocks(); mockAppState.currentState = 'background'; });
it('waits for Android to be foregrounded before starting the playback service', async () => {
  mockSetup.mockResolvedValue(undefined);
  const { musicPlayer } = require('../src/music/player');
  const pending = musicPlayer.setup();
  expect(mockSetup).not.toHaveBeenCalled();
  mockAppState.currentState = 'active'; mockAppState.listener?.('active');
  await pending;
  expect(mockSetup).toHaveBeenCalledTimes(1);
});
it('allows setup to be retried after a native startup failure', async () => {
  mockAppState.currentState = 'active';
  mockSetup.mockRejectedValueOnce(new Error('Temporarily unavailable')).mockResolvedValue(undefined);
  const { musicPlayer } = require('../src/music/player');
  await expect(musicPlayer.setup()).rejects.toThrow('Temporarily unavailable');
  await musicPlayer.setup();
  expect(mockSetup).toHaveBeenCalledTimes(2);
});
