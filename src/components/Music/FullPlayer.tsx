import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, Alert, Animated, Easing, Image, Modal, Pressable, StyleSheet, Text, TouchableOpacity, useWindowDimensions, View } from 'react-native';
import DraggableFlatList from 'react-native-draggable-flatlist';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import Reanimated from 'react-native-reanimated';
import { useDragToDismiss } from '../../hooks/useDragToDismiss';
import Slider from '@react-native-community/slider';
import Svg, { Circle, Line } from 'react-native-svg';
import { Bars3Icon, ArrowDownIcon, ArrowDownTrayIcon, ArrowPathIcon, BackwardIcon, ForwardIcon, HeartIcon, MusicalNoteIcon, QueueListIcon, SpeakerWaveIcon, SpeakerXMarkIcon, XMarkIcon } from 'react-native-heroicons/outline';
import { HeartIcon as HeartSolidIcon, PauseIcon as PauseSolidIcon, PlayIcon as PlaySolidIcon } from 'react-native-heroicons/solid';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { useMusic } from '../../music/MusicProvider';
import { musicPlayer } from '../../music/player';
import { GlassBackground, useGlassTheme } from '../glass/GlassBackground';
import { circularButtonShadow } from '../../utils/platformUtils';
import { PlaybackLoadingRing } from './PlaybackLoadingRing';

const formatTime = (seconds: number) => {
  const safe = Number.isFinite(seconds) ? Math.max(0, seconds) : 0;
  return `${Math.floor(safe / 60)}:${String(Math.floor(safe % 60)).padStart(2, '0')}`;
};

// One native-driver transform animates the complete ring. The bars themselves are
// static SVG geometry, so playback never schedules a JS update for each bar.
const ArtworkRing = React.memo(({ artwork, size, playing, accent }: { artwork?: string; size: number; playing: boolean; accent: string }) => {
  const motion = useRef(new Animated.Value(0)).current;
  const [reduceMotion, setReduceMotion] = useState(false);
  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(setReduceMotion).catch(() => undefined);
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduceMotion);
    return () => subscription.remove();
  }, []);
  useEffect(() => {
    motion.stopAnimation();
    if (!playing || reduceMotion) {
      motion.setValue(0);
      return undefined;
    }
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(motion, { toValue: 1, duration: 1400, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      Animated.timing(motion, { toValue: 0, duration: 1400, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
    ]));
    loop.start();
    return () => loop.stop();
  }, [motion, playing, reduceMotion]);
  const bars = useMemo(() => Array.from({ length: 64 }, (_, index) => {
    const angle = (index * Math.PI * 2) / 64 - Math.PI / 2;
    const radius = size * .445;
    const length = 3 + ((index * 17 + index * index * 3) % 13);
    const center = size / 2;
    return { x1: center + Math.cos(angle) * radius, y1: center + Math.sin(angle) * radius, x2: center + Math.cos(angle) * (radius + length), y2: center + Math.sin(angle) * (radius + length) };
  }), [size]);
  return <View style={[styles.ringFrame, { width: size, height: size }]}>
    <Animated.View style={[StyleSheet.absoluteFill, { opacity: motion.interpolate({ inputRange: [0, 1], outputRange: [.5, 1] }), transform: [{ scale: motion.interpolate({ inputRange: [0, 1], outputRange: [.985, 1.02] }) }] }]}>
      <Svg width={size} height={size}>{bars.map((bar, index) => <Line key={index} {...bar} stroke={accent} strokeWidth={index % 4 === 0 ? 2.5 : 2} strokeLinecap="round" />)}</Svg>
    </Animated.View>
    <View style={[styles.ringArt, { width: size * .83, height: size * .83, borderRadius: size * .415, borderColor: accent }]}>
      {artwork ? <Image source={{ uri: artwork }} style={styles.art} resizeMode="cover" /> : <View style={[styles.art, styles.artFallback, { backgroundColor: accent }]}><MusicalNoteIcon size={size * .24} color="#fff" /></View>}
    </View>
  </View>;
});

export const FullPlayer = () => {
  const glass = useGlassTheme();
  const music = useMusic();
  const { width, height } = useWindowDimensions();
  const [showQueue, setShowQueue] = useState(false);
  const [isSeeking, setSeeking] = useState(false);
  const [seekValue, setSeekValue] = useState(0);
  const [muted, setMuted] = useState(false);
  const collapse = () => { setShowQueue(false); music.closePlayer(); };
  const { handlers: dragHandlers, style: dragStyle, reset: resetDrag } = useDragToDismiss(collapse);
  useEffect(() => { if (music.isPlayerOpen) resetDrag(); }, [music.isPlayerOpen, resetDrag]);
  const track = music.currentTrack;
  if (!track) return null;
  const displayPosition = isSeeking ? seekValue : music.position;
  const favorite = music.favoriteIds.includes(track.id);
  const downloaded = music.downloads.some((item) => item.trackId === track.id);
  const downloadState = music.downloadStates[track.id];
  const artSize = Math.min(width - 54, height * .37, 342);
  const speedOptions = [0.75, 1, 1.25, 1.5, 2];
  const cycleSpeed = () => music.setRate(speedOptions[(speedOptions.indexOf(music.rate) + 1) % speedOptions.length]).catch(() => undefined);
  const toggleVolume = () => { musicPlayer.setVolume(muted ? 1 : 0).then(() => setMuted(!muted)).catch(() => undefined); };
  const download = () => {
    if (downloadState) { music.cancelDownload(track.id); return; }
    if (downloaded) return;
    music.download(track).catch((error) => { if (error.message !== 'Download cancelled') Alert.alert('Download failed', 'Please try again.'); });
  };
  return <Modal visible={music.isPlayerOpen} animationType="slide" presentationStyle="fullScreen" statusBarTranslucent onRequestClose={collapse}>
    <GestureHandlerRootView style={{ flex: 1 }}><Reanimated.View style={[{ flex: 1 }, dragStyle]}><SafeAreaProvider><GlassBackground><SafeAreaView style={styles.safe} edges={['top', 'bottom', 'left', 'right']}>
      <View {...dragHandlers} collapsable={false} style={styles.header}>
        <TouchableOpacity accessibilityLabel="Collapse player" accessibilityRole="button" onPress={collapse} style={styles.headerButton}><ArrowDownIcon size={24} color={glass.text} /></TouchableOpacity>
        <View accessible accessibilityRole="button" accessibilityLabel="Drag down to minimize player" style={{ width: 120, height: 48, alignItems: 'center', justifyContent: 'center' }}><View style={[styles.handle, { backgroundColor: glass.mutedText }]} /></View>
        <TouchableOpacity accessibilityLabel={`Playback speed ${music.rate}x`} accessibilityRole="button" onPress={cycleSpeed} style={styles.headerButton}><Text style={[styles.speed, { color: glass.text }]}>{music.rate}×</Text></TouchableOpacity>
      </View>
      <View style={styles.body}>
        <View style={styles.artArea}><ArtworkRing artwork={track.artwork} size={artSize} playing={music.isPlaying && music.isPlayerOpen} accent={glass.accent} /></View>
        <View style={styles.metadata}>
          <Text numberOfLines={2} style={[styles.trackTitle, { color: glass.text }]}>{track.title}</Text>
          <Text numberOfLines={1} style={[styles.trackArtist, { color: glass.mutedText }]}>{track.artist}{track.album ? ` · ${track.album}` : ''}</Text>
        </View>
        <View style={styles.timeline}>
          <Slider accessibilityLabel="Playback position" minimumValue={0} maximumValue={Math.max(music.duration || track.duration || 1, 1)} value={displayPosition} minimumTrackTintColor={glass.accent} maximumTrackTintColor={glass.border} thumbTintColor={glass.accent} onSlidingStart={() => { setSeeking(true); setSeekValue(music.position); }} onValueChange={setSeekValue} onSlidingComplete={(value) => { setSeekValue(value); music.seek(value).catch(() => undefined); setSeeking(false); }} style={styles.slider} />
          <View style={styles.timeRow}><Text style={[styles.time, { color: glass.mutedText }]}>{formatTime(displayPosition)}</Text><Text style={[styles.time, { color: glass.mutedText }]}>{formatTime(music.duration || track.duration || 0)}</Text></View>
        </View>
        <View style={styles.controls}>
          <TouchableOpacity accessibilityLabel={`Repeat ${music.repeat}`} accessibilityRole="button" onPress={() => music.cycleRepeat().catch(() => undefined)} style={styles.smallControl}><ArrowPathIcon size={22} color={music.repeat === 'off' ? glass.mutedText : glass.accent} />{music.repeat === 'track' ? <Text style={[styles.repeatOne, { color: glass.accent }]}>1</Text> : null}</TouchableOpacity>
          <TouchableOpacity accessibilityLabel="Previous song" accessibilityRole="button" onPress={() => music.previous().catch(() => undefined)} style={styles.largeControl}><BackwardIcon size={27} color={glass.text} /></TouchableOpacity>
          <TouchableOpacity accessibilityLabel={music.isPlaying ? 'Pause' : 'Play'} accessibilityRole="button" onPress={() => music.toggle().catch(() => undefined)} style={[styles.playControl, { backgroundColor: glass.accent }]}><PlaybackLoadingRing buttonSize={70} visible={music.buffering} />{music.isPlaying ? <PauseSolidIcon size={31} color="#fff" /> : <PlaySolidIcon size={31} color="#fff" />}</TouchableOpacity>
          <TouchableOpacity accessibilityLabel="Next song" accessibilityRole="button" onPress={() => music.next().catch(() => undefined)} style={styles.largeControl}><ForwardIcon size={27} color={glass.text} /></TouchableOpacity>
          <TouchableOpacity accessibilityLabel={muted ? 'Unmute' : 'Mute'} accessibilityRole="button" onPress={toggleVolume} style={styles.smallControl}>{muted ? <SpeakerXMarkIcon size={22} color={glass.mutedText} /> : <SpeakerWaveIcon size={22} color={glass.text} />}</TouchableOpacity>
        </View>
        <View style={[styles.actionBar, { backgroundColor: glass.strongGlass }]}>
          <TouchableOpacity accessibilityRole="button" accessibilityLabel={downloadState ? 'Cancel download' : downloaded ? 'Downloaded' : 'Download song'} onPress={download} style={styles.barAction}><View style={styles.downloadIcon}>{downloadState ? <XMarkIcon size={23} color={glass.accent} /> : <ArrowDownTrayIcon size={23} color={downloaded ? glass.accent : glass.text} />}{downloadState ? <Svg width={42} height={42} style={styles.downloadRing}><Circle cx={21} cy={21} r={17} stroke={glass.border} strokeWidth={3.5} fill="none" /><Circle cx={21} cy={21} r={17} stroke={glass.accent} strokeWidth={3.5} fill="none" strokeLinecap="round" strokeDasharray={`${2 * Math.PI * 17}`} strokeDashoffset={2 * Math.PI * 17 * (1 - Math.min(1, Math.max(0, downloadState.progress)))} rotation={-90} origin="21, 21" /></Svg> : null}</View></TouchableOpacity>
          <TouchableOpacity accessibilityRole="button" accessibilityLabel="Show queue" onPress={() => setShowQueue(true)} style={styles.barAction}><QueueListIcon size={24} color={glass.text} /></TouchableOpacity>
          <TouchableOpacity accessibilityRole="button" accessibilityLabel={favorite ? 'Remove from favorites' : 'Add to favorites'} onPress={() => music.toggleFavorite(track.id).catch(() => undefined)} style={styles.barAction}>{favorite ? <HeartSolidIcon size={25} color={glass.accent} /> : <HeartIcon size={25} color={glass.text} />}</TouchableOpacity>
        </View>
        {downloadState ? <Text style={[styles.status, { color: glass.mutedText }]}>{downloadState.status === 'queued' ? 'Waiting to download' : `Downloading ${Math.round(downloadState.progress * 100)}%`}</Text> : null}
        {music.error ? <Text style={styles.error}>{music.error}</Text> : null}
      </View>
    </SafeAreaView></GlassBackground></SafeAreaProvider></Reanimated.View>
    <Modal transparent visible={showQueue} animationType="fade" onRequestClose={() => setShowQueue(false)}>
      <GestureHandlerRootView style={{ flex: 1 }}><Pressable style={styles.sheetBackdrop} onPress={() => setShowQueue(false)}><Pressable style={[styles.queueSheet, { backgroundColor: glass.base }]} onPress={() => undefined}>
        <View style={styles.queueHeader}><Text style={[styles.queueTitle, { color: glass.text }]}>Up next</Text><TouchableOpacity accessibilityRole="button" accessibilityLabel="Shuffle queue" onPress={() => music.shuffleQueue().catch(() => Alert.alert('Could not shuffle queue'))}><Text style={{ color: glass.accent, fontWeight: '700' }}>Shuffle</Text></TouchableOpacity><TouchableOpacity accessibilityLabel="Close queue" onPress={() => setShowQueue(false)}><XMarkIcon size={24} color={glass.text} /></TouchableOpacity></View>
        <DraggableFlatList
          data={music.queue}
          keyExtractor={(item) => item.id}
          style={{ maxHeight: height * .55 }}
          activationDistance={5}
          autoscrollThreshold={60}
          onDragEnd={({ from, to }) => { if (from !== to) music.moveQueueItem(from, to).catch(() => Alert.alert('Could not reorder queue')); }}
          renderItem={({ item, getIndex, drag, isActive }) => {
            const index = getIndex() ?? 0;
            return <View style={[styles.queueItem, { height: 68, backgroundColor: isActive || index === music.activeIndex ? glass.strongGlass : glass.base }]}>
              <TouchableOpacity style={[styles.queueText, { flexDirection: 'row', alignItems: 'center' }]} disabled={isActive} onPress={() => music.playTracks(music.queue, index).catch(() => undefined)}>
                <Text style={[styles.queueNumber, { color: glass.mutedText }]}>{index + 1}</Text>
                <View style={styles.queueText}><Text numberOfLines={1} style={[styles.queueTrack, { color: glass.text }]}>{item.title}</Text><Text numberOfLines={1} style={[styles.queueArtist, { color: glass.mutedText }]}>{item.artist}</Text></View>
              </TouchableOpacity>
              <TouchableOpacity accessibilityLabel={`Remove ${item.title} from queue`} onPress={() => music.removeFromQueue(index).catch(() => undefined)} style={styles.removeButton}><XMarkIcon size={18} color={glass.mutedText} /></TouchableOpacity>
              <TouchableOpacity accessibilityRole="button" accessibilityLabel={`Drag to reorder ${item.title}`} onLongPress={drag} delayLongPress={120} disabled={isActive} style={styles.removeButton} accessibilityActions={[{ name: 'increment', label: 'Move down' }, { name: 'decrement', label: 'Move up' }]} onAccessibilityAction={({ nativeEvent }) => { const to = nativeEvent.actionName === 'increment' ? index + 1 : index - 1; if (to >= 0 && to < music.queue.length) music.moveQueueItem(index, to).catch(() => undefined); }}><Bars3Icon size={23} color={glass.mutedText} /></TouchableOpacity>
            </View>;
          }}
        />
      </Pressable></Pressable></GestureHandlerRootView>
    </Modal>
    </GestureHandlerRootView>
  </Modal>;
};

const styles = StyleSheet.create({
  safe: { flex: 1 }, header: { height: 54, paddingHorizontal: 18, alignItems: 'center', justifyContent: 'space-between', flexDirection: 'row' }, headerButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }, handle: { width: 32, height: 4, borderRadius: 2, opacity: .45 }, speed: { fontSize: 14, fontWeight: '700' }, body: { flex: 1, paddingHorizontal: 28, paddingBottom: 16, justifyContent: 'space-around' }, artArea: { flex: 1, minHeight: 220, alignItems: 'center', justifyContent: 'center' }, ringFrame: { alignItems: 'center', justifyContent: 'center' }, ringArt: { overflow: 'hidden', borderWidth: 2 }, art: { width: '100%', height: '100%' }, artFallback: { alignItems: 'center', justifyContent: 'center' }, metadata: { alignItems: 'center', paddingTop: 10, paddingBottom: 12 }, trackTitle: { fontSize: 26, lineHeight: 32, fontWeight: '700', textAlign: 'center' }, trackArtist: { fontSize: 14, marginTop: 5, textAlign: 'center' }, timeline: { marginTop: 10 }, slider: { marginHorizontal: -14, height: 38 }, timeRow: { flexDirection: 'row', justifyContent: 'space-between' }, time: { fontSize: 12 }, controls: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 22, marginBottom: 26 }, smallControl: { width: 42, height: 48, alignItems: 'center', justifyContent: 'center' }, largeControl: { width: 48, height: 56, alignItems: 'center', justifyContent: 'center' }, playControl: { width: 70, height: 70, borderRadius: 35, alignItems: 'center', justifyContent: 'center', ...circularButtonShadow('#000', .18, 10, 0) }, repeatOne: { position: 'absolute', fontSize: 9, fontWeight: '800', right: 5, bottom: 10 }, actionBar: { flexDirection: 'row', alignItems: 'center', height: 60, borderRadius: 30 }, barAction: { flex: 1, height: 60, alignItems: 'center', justifyContent: 'center' }, downloadIcon: { width: 42, height: 42, alignItems: 'center', justifyContent: 'center' }, downloadRing: { position: 'absolute' }, status: { fontSize: 12, textAlign: 'center', marginTop: 7 }, error: { color: '#D84A4A', textAlign: 'center', fontSize: 12, marginTop: 5 }, sheetBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.46)', justifyContent: 'flex-end' }, queueSheet: { maxHeight: '72%', borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 20 }, queueHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }, queueTitle: { fontSize: 20, fontWeight: '700' }, queueItem: { flexDirection: 'row', alignItems: 'center', minHeight: 60, borderRadius: 12, paddingHorizontal: 8 }, queueNumber: { width: 28, fontSize: 12 }, queueText: { flex: 1, minWidth: 0 }, queueTrack: { fontSize: 14, fontWeight: '700' }, queueArtist: { fontSize: 12, marginTop: 2 }, removeButton: { padding: 10 },
});
