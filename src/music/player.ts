import { AppState, NativeModules, Platform } from 'react-native';
import type { MusicTrack, RepeatSetting } from './types';

// Do not load the native package until its module is present. This keeps a Metro
// refresh from crashing when it reaches an app binary built before CocoaPods.
const nativeModuleAvailable = () => Boolean(NativeModules.TrackPlayerModule);
const nativePlayer = () => {
  if (!nativeModuleAvailable()) throw new Error('Native music playback is not linked. Rebuild the iOS app after pod install.');
  return require('react-native-track-player');
};
let setupPromise: Promise<void> | null = null;
const nativeTrack = (track: MusicTrack) => ({ ...track, album: track.album ?? track.collectionTitle ?? 'Mezmur SDA', artwork: track.artwork, contentType: track.mimeType, headers: track.headers });

export const musicPlayer = {
  isAvailable: nativeModuleAvailable,
  async setup() {
    if (!setupPromise) setupPromise = (async () => {
      if (Platform.OS === 'android' && AppState.currentState !== 'active') {
        await new Promise<void>((resolve) => {
          const subscription = AppState.addEventListener('change', (state) => {
            if (state === 'active') { subscription.remove(); resolve(); }
          });
          if (AppState.currentState === 'active') { subscription.remove(); resolve(); }
        });
      }
      const { default: TrackPlayer, AppKilledPlaybackBehavior, Capability, IOSCategory, IOSCategoryMode } = nativePlayer();
      try { await TrackPlayer.setupPlayer({ minBuffer: 15, maxBuffer: 45, playBuffer: 2.5, autoHandleInterruptions: true, iosCategory: IOSCategory.Playback, iosCategoryMode: IOSCategoryMode.Default }); }
      catch (error: any) { if (!String(error?.message ?? error).toLowerCase().includes('already')) throw error; }
      await TrackPlayer.updateOptions({
        capabilities: [Capability.Play, Capability.Pause, Capability.SkipToNext, Capability.SkipToPrevious, Capability.SeekTo, Capability.JumpForward, Capability.JumpBackward, Capability.Stop],
        compactCapabilities: [Capability.Play, Capability.Pause, Capability.SkipToNext], progressUpdateEventInterval: 1, forwardJumpInterval: 15, backwardJumpInterval: 15,
        android: { appKilledPlaybackBehavior: AppKilledPlaybackBehavior.PausePlayback, alwaysPauseOnInterruption: true },
      });
    })().catch((error) => { setupPromise = null; throw error; });
    return setupPromise;
  },
  async playTracks(tracks: MusicTrack[], startIndex = 0, shuffle = false) {
    await this.setup();
    const TrackPlayer = nativePlayer().default;
    const next = [...tracks];
    if (shuffle) {
      for (let index = next.length - 1; index > 0; index -= 1) {
        const randomIndex = Math.floor(Math.random() * (index + 1));
        [next[index], next[randomIndex]] = [next[randomIndex], next[index]];
      }
    }
    await TrackPlayer.reset();
    await TrackPlayer.add(next.map(nativeTrack));
    await TrackPlayer.skip(shuffle ? 0 : Math.max(0, Math.min(startIndex, next.length - 1)));
    await TrackPlayer.play();
    return next;
  },
  async addNext(track: MusicTrack) { await this.setup(); const TrackPlayer = nativePlayer().default; const index = await TrackPlayer.getActiveTrackIndex(); await TrackPlayer.add(nativeTrack(track), typeof index === 'number' ? index + 1 : undefined); },
  async addToQueue(track: MusicTrack) { await this.setup(); await nativePlayer().default.add(nativeTrack(track)); },
  pause: () => nativePlayer().default.pause(), play: () => nativePlayer().default.play(), stop: () => nativePlayer().default.reset(), seek: (seconds: number) => nativePlayer().default.seekTo(Math.max(0, seconds)), next: () => nativePlayer().default.skipToNext(), previous: () => nativePlayer().default.skipToPrevious(), setRate: (rate: number) => nativePlayer().default.setRate(rate), setVolume: (volume: number) => nativePlayer().default.setVolume(volume),
  async setRepeat(repeat: RepeatSetting) { const { default: TrackPlayer, RepeatMode } = nativePlayer(); await TrackPlayer.setRepeatMode(repeat === 'track' ? RepeatMode.Track : repeat === 'queue' ? RepeatMode.Queue : RepeatMode.Off); },
  move: (from: number, to: number) => nativePlayer().default.move(from, to), remove: (index: number) => nativePlayer().default.remove(index), clearUpcoming: () => nativePlayer().default.removeUpcomingTracks(), getQueue: () => nativePlayer().default.getQueue() as Promise<MusicTrack[]>, getActive: () => nativePlayer().default.getActiveTrack() as Promise<MusicTrack | undefined>, getActiveIndex: () => nativePlayer().default.getActiveTrackIndex(), getProgress: () => nativePlayer().default.getProgress(), getState: () => nativePlayer().default.getPlaybackState(), subscribe: (event: string, listener: (event: any) => void) => nativePlayer().default.addEventListener(event, listener),
};
