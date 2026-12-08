import React from 'react';
import { Alert, Image, Pressable, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { PauseIcon, PlayIcon, MusicalNoteIcon } from 'react-native-heroicons/solid';
import { XMarkIcon } from 'react-native-heroicons/outline';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useMusic } from '../../music/MusicProvider';
import { useGlassTheme } from '../glass/GlassBackground';
import { PlaybackLoadingRing } from './PlaybackLoadingRing';

export const MiniPlayer = () => {
  const glass = useGlassTheme();
  const insets = useSafeAreaInsets();
  const { currentTrack, isPlaying, buffering, position, duration, toggle, dismissPlayer, openPlayer, isPlayerOpen } = useMusic();
  if (!currentTrack || isPlayerOpen) return null;
  const progress = duration > 0 ? Math.min(position / duration, 1) : 0;
  return (
    <View pointerEvents="box-none" style={[styles.wrap, { bottom: Math.max(insets.bottom, 8) + 82 }]}>
      <View style={[styles.card, { backgroundColor: glass.base, borderColor: glass.border }]}>
        <Pressable accessibilityRole="button" accessibilityLabel={`Open player for ${currentTrack.title}`} onPress={openPlayer} style={styles.details}>
          <View style={[styles.artworkRing, { borderColor: glass.accent }]}>{currentTrack.artwork ? <Image source={{ uri: currentTrack.artwork }} style={styles.artwork} /> : <View style={[styles.artwork, styles.fallback, { backgroundColor: glass.accent }]}><MusicalNoteIcon size={20} color="#fff" /></View>}</View>
          <View style={styles.text}>
            <Text numberOfLines={1} style={[styles.title, { color: glass.text }]}>{currentTrack.title}</Text>
            <Text numberOfLines={1} style={[styles.artist, { color: glass.mutedText }]}>{currentTrack.artist}</Text>
          </View>
        </Pressable>
        <TouchableOpacity accessibilityRole="button" accessibilityLabel="Close mini player" onPress={() => dismissPlayer().catch(() => Alert.alert('Could not close player', 'Please try again.'))} style={styles.close}><XMarkIcon size={20} color={glass.mutedText} /></TouchableOpacity>
        <TouchableOpacity accessibilityRole="button" accessibilityLabel={isPlaying ? 'Pause' : 'Play'} onPress={() => toggle().catch(() => undefined)} style={[styles.action, { backgroundColor: glass.accent }]}>
          <PlaybackLoadingRing buttonSize={42} visible={buffering} />
          {isPlaying ? <PauseIcon size={22} color="#fff" /> : <PlayIcon size={22} color="#fff" />}
        </TouchableOpacity>
        <View pointerEvents="none" style={[styles.progressTrack, { backgroundColor: glass.border }]}>
          <View style={[styles.progress, { width: `${progress * 100}%`, backgroundColor: glass.accent }]} />
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 16, right: 16, zIndex: 20 },
  card: { height: 66, borderRadius: 33, borderWidth: 1, flexDirection: 'row', alignItems: 'center', overflow: 'hidden' },
  details: { flex: 1, minWidth: 0, height: '100%', flexDirection: 'row', alignItems: 'center', paddingLeft: 8 },
  close: { width: 38, height: '100%', alignItems: 'center', justifyContent: 'center' },
  artworkRing: { width: 54, height: 54, borderRadius: 27, borderWidth: 2, padding: 2 },
  artwork: { width: 46, height: 46, borderRadius: 23 },
  fallback: { alignItems: 'center', justifyContent: 'center' },
  text: { flex: 1, minWidth: 0, marginLeft: 10 },
  title: { fontSize: 14, fontFamily: 'NokiaPureHeadline-Bold', fontWeight: '700' },
  artist: { fontSize: 12, marginTop: 2, fontFamily: 'NokiaPureHeadline-Regular' },
  action: { width: 42, height: 42, borderRadius: 21, marginRight: 12, alignItems: 'center', justifyContent: 'center' },
  progressTrack: { position: 'absolute', height: 2, left: 0, bottom: 0, right: 0 },
  progress: { height: 2, borderRadius: 2 },
});
