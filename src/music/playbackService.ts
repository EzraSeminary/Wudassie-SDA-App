// This handler is deliberately independent from React. Android can invoke it while
// the UI is backgrounded, allowing notification, lock-screen and headset controls
// to control the same singleton queue.
export default async function playbackService() {
  const { default: TrackPlayer, Event } = require('react-native-track-player');
  TrackPlayer.addEventListener(Event.RemotePlay, () => TrackPlayer.play());
  TrackPlayer.addEventListener(Event.RemotePause, () => TrackPlayer.pause());
  TrackPlayer.addEventListener(Event.RemoteStop, () => TrackPlayer.stop());
  TrackPlayer.addEventListener(Event.RemoteNext, () => TrackPlayer.skipToNext().catch(() => undefined));
  TrackPlayer.addEventListener(Event.RemotePrevious, () => TrackPlayer.skipToPrevious().catch(() => undefined));
  TrackPlayer.addEventListener(Event.RemoteSeek, (event: { position: number }) => TrackPlayer.seekTo(event.position));
  TrackPlayer.addEventListener(Event.RemoteJumpForward, (event: { interval: number }) => TrackPlayer.seekBy(event.interval));
  TrackPlayer.addEventListener(Event.RemoteJumpBackward, (event: { interval: number }) => TrackPlayer.seekBy(-event.interval));
}
