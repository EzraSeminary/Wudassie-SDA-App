import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Animated, FlatList, Image, Modal, RefreshControl, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useFocusEffect, useNavigation, useRoute } from '@react-navigation/native';
import { HeartIcon, MagnifyingGlassIcon, MusicalNoteIcon, ArrowPathIcon, QueueListIcon, PlusIcon, ArrowDownTrayIcon, XMarkIcon } from 'react-native-heroicons/outline';
import Svg, { Path } from 'react-native-svg';
import { HeartIcon as HeartSolidIcon, PlayIcon as PlaySolidIcon } from 'react-native-heroicons/solid';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNetInfo } from '@react-native-community/netinfo';
import { useMusic } from '../../music/MusicProvider';
import { collectionDisplayTitle, musicApi, orderAlbumTracks } from '../../music/musicApi';
import type { MusicCollection, MusicHome, MusicTrack } from '../../music/types';
import { GlassBackground, GlassGradientBorder, glassSurface, useGlassTheme } from '../glass/GlassBackground';
import { GlassSegmentedControl } from '../glass/GlassSegmentedControl';
import MusicVideos from '../YoutubeLink/YouTubeLinks';
import { circularButtonShadow } from '../../utils/platformUtils';

type LibrarySegment = 'Songs' | 'Albums' | 'Singers' | 'Playlists' | 'Favorites' | 'Downloads';
type MusicStackParams = { MusicHome: undefined; MusicLibrary: { segment?: LibrarySegment } | undefined; MusicSearch: undefined; MusicCollection: { collection: MusicCollection }; };
const Stack = createNativeStackNavigator<MusicStackParams>();
const formatDuration = (seconds?: number) => seconds ? `${Math.floor(seconds / 60)} min` : '';

const Art = ({ uri, size = 54 }: { uri?: string; size?: number }) => {
  const glass = useGlassTheme();
  return uri ? <Image source={{ uri }} style={{ width: size, height: size, borderRadius: Math.max(10, size * .19) }} /> : <View style={[styles.artFallback, { width: size, height: size, borderRadius: Math.max(10, size * .19), backgroundColor: glass.accent }]}><MusicalNoteIcon size={size * .42} color="#fff" /></View>;
};

const TrackRow = ({ track, onPress, showDownload = false }: { track: MusicTrack; onPress?: () => void; showDownload?: boolean }) => {
  const glass = useGlassTheme();
  const music = useMusic();
  const [choosingPlaylist, setChoosingPlaylist] = useState(false);
  const favorite = music.favoriteIds.includes(track.id);
  const downloadState = music.downloadStates[track.id];
  const downloaded = music.downloads.some((item) => item.trackId === track.id);
  const addToPlaylist = (playlist: typeof music.playlists[number]) => {
    setChoosingPlaylist(false);
    music.updatePlaylist({ ...playlist, trackIds: [...new Set([...playlist.trackIds, track.id])] }).catch(() => Alert.alert('Could not update playlist'));
  };
  return <View style={styles.trackRow}>
    <TouchableOpacity accessibilityRole="button" accessibilityLabel={`Play ${track.title}`} onPress={onPress ?? (() => music.playTracks([track]))} style={styles.trackMain} activeOpacity={.75}>
    <Art uri={track.artwork} size={50} />
    <View style={styles.trackInfo}><Text numberOfLines={1} style={[styles.trackTitle, { color: glass.text }]}>{track.title}</Text><Text numberOfLines={1} style={[styles.trackSubtitle, { color: glass.mutedText }]}>{track.artist}{track.album ? ` · ${track.album}` : ''}</Text>{showDownload && (downloadState || downloaded) ? <Text style={[styles.trackSubtitle, { color: glass.accent }]}>{downloadState?.status === 'queued' ? 'Waiting to download' : downloadState ? `Downloading ${Math.round(downloadState.progress * 100)}%` : 'Downloaded'}</Text> : null}</View>
    </TouchableOpacity>
    <TouchableOpacity accessibilityRole="button" accessibilityLabel={favorite ? 'Remove favorite' : 'Add favorite'} onPress={() => music.toggleFavorite(track.id).catch(() => undefined)} style={styles.heart}>{favorite ? <HeartSolidIcon size={22} color={glass.accent} /> : <HeartIcon size={22} color={glass.mutedText} />}</TouchableOpacity>
    {music.playlists.length ? <TouchableOpacity accessibilityRole="button" accessibilityLabel={`Add ${track.title} to playlist`} onPress={() => setChoosingPlaylist(true)} style={styles.heart}><PlusIcon size={21} color={glass.mutedText} /></TouchableOpacity> : null}
    {showDownload && track.downloadable !== false ? <TouchableOpacity accessibilityRole="button" accessibilityLabel={downloadState ? `Cancel download of ${track.title}` : downloaded ? `${track.title} downloaded` : `Download ${track.title}`} disabled={downloaded && !downloadState} onPress={() => downloadState ? music.cancelDownload(track.id) : music.download(track).catch((error) => { if (error.message !== 'Download cancelled') Alert.alert('Download failed', 'Please try again.'); })} style={styles.heart}>{downloadState ? <XMarkIcon size={22} color={glass.accent} /> : <ArrowDownTrayIcon size={22} color={downloaded ? glass.accent : glass.text} />}</TouchableOpacity> : null}
    <Modal transparent visible={choosingPlaylist} animationType="fade" onRequestClose={() => setChoosingPlaylist(false)}><View style={styles.dialogBackdrop}><View style={[styles.dialog, { backgroundColor: glass.base }]}><Text style={[styles.sectionTitle, { color: glass.text }]}>Add to playlist</Text><ScrollView style={styles.playlistChoices}>{music.playlists.map((playlist) => <TouchableOpacity key={playlist.id} onPress={() => addToPlaylist(playlist)} style={styles.playlistChoice}><Text numberOfLines={1} style={{ color: glass.text }}>{playlist.title}</Text></TouchableOpacity>)}</ScrollView><TouchableOpacity onPress={() => setChoosingPlaylist(false)} style={styles.dialogActions}><Text style={{ color: glass.mutedText }}>Cancel</Text></TouchableOpacity></View></View></Modal>
  </View>;
};

const Section = ({ title, action, children }: { title: string; action?: () => void; children?: React.ReactNode }) => {
  const glass = useGlassTheme();
  return <View style={styles.section}><View style={styles.sectionHeader}><Text style={[styles.sectionTitle, { color: glass.text }]}>{title}</Text>{action ? <TouchableOpacity onPress={action}><Text style={[styles.seeAll, { color: glass.accent }]}>See all</Text></TouchableOpacity> : null}</View>{children}</View>;
};

const CollectionCard = ({ collection, onPress }: { collection: MusicCollection; onPress: () => void }) => {
  const glass = useGlassTheme();
  return <TouchableOpacity onPress={onPress} style={[styles.collectionCard, { width: 150 }]} activeOpacity={.78}><View style={[styles.collectionArt, { width: 150, height: 150 }, glassSurface(glass, true)]}><GlassGradientBorder radius={18} /><Art uri={collection.artwork} size={150} /></View><Text numberOfLines={2} style={[styles.collectionTitle, { color: glass.text }]}>{collection.title}</Text><Text numberOfLines={1} style={[styles.collectionMeta, { color: glass.mutedText }]}>{collection.subtitle || `${collection.trackCount ?? 0} songs`}</Text></TouchableOpacity>;
};

const ShuffleButton = ({ tracks }: { tracks: MusicTrack[] }) => {
  const glass = useGlassTheme();
  const music = useMusic();
  const insets = useSafeAreaInsets();
  if (tracks.length < 2) return null;
  return <TouchableOpacity accessibilityRole="button" accessibilityLabel="Shuffle songs" onPress={() => music.playTracks(tracks, 0, true).catch(() => Alert.alert('Could not shuffle songs'))} style={[styles.floatingShuffle, { bottom: Math.max(insets.bottom, 8) + (music.currentTrack ? 158 : 82), backgroundColor: glass.accent }]}><Svg width={25} height={25} viewBox="0 0 24 24" fill="none"><Path d="M4 7h2c5 0 7 10 12 10h2m-4-3 4 3-4 3M4 17h2c2.5 0 4.3-2.5 6-5m2-3c1.2-1.3 2.4-2 4-2h2m-4-3 4 3-4 3" stroke="#fff" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" /></Svg></TouchableOpacity>;
};

const MusicHome = () => {
  const glass = useGlassTheme();
  const netInfo = useNetInfo();
  const offline = netInfo.isConnected === false || netInfo.isInternetReachable === false;
  const navigation = useNavigation<any>();
  const music = useMusic();
  const [mode, setMode] = useState<'Music' | 'Video'>('Music');
  const [home, setHome] = useState<MusicHome>({ allTracks: [], featured: [], recentlyAdded: [], popular: [], folders: [], recommended: [] });
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const refresh = useCallback(async (manual = false) => {
    if (manual) setRefreshing(true);
    try {
      const cached = await musicApi.getCachedHome();
      if (cached.allTracks.length) { setHome(cached); setLoading(false); }
      if (offline) setHome(cached);
      else setHome(await musicApi.getHome(manual));
    } finally { setLoading(false); setRefreshing(false); }
  }, [offline]);
  useFocusEffect(useCallback(() => { refresh().catch(() => setLoading(false)); }, [refresh]));
  const downloadedTracks = useMemo(() => music.downloads.map((item) => item.track ?? home.allTracks.find((track) => track.id === item.trackId) ?? music.history.find((track) => track.id === item.trackId)).filter((item): item is MusicTrack => Boolean(item)), [home.allTracks, music.downloads, music.history]);
  const catalogTracks = home.allTracks.length ? home.allTracks : downloadedTracks;
  const singers = useMemo(() => groupArtists(catalogTracks), [catalogTracks]);
  const favorites = useMemo(() => [...catalogTracks, ...music.history].filter((track, index, all) => music.favoriteIds.includes(track.id) && all.findIndex((candidate) => candidate.id === track.id) === index), [catalogTracks, music.favoriteIds, music.history]);
  const playlistCards = useMemo(() => {
    const local = music.playlists.map((playlist): MusicCollection => {
      const tracks = playlist.trackIds.map((id) => catalogTracks.find((track) => track.id === id)).filter((track): track is MusicTrack => Boolean(track));
      return { id: playlist.id, title: playlist.title, type: 'playlist', trackCount: playlist.trackIds.length, tracks, artwork: tracks[0]?.artwork };
    });
    return local;
  }, [catalogTracks, music.playlists]);
  if (mode === 'Video') return <GlassBackground><SafeAreaView style={styles.fill} edges={['top', 'left', 'right']}><TopSwitch mode={mode} setMode={setMode} /><View style={styles.videoFill}><MusicVideos embedded /></View></SafeAreaView></GlassBackground>;
  return <GlassBackground><SafeAreaView style={styles.fill} edges={['top', 'left', 'right']}><TopSwitch mode={mode} setMode={setMode} /><FlatList
    data={catalogTracks}
    keyExtractor={(item) => item.id}
    renderItem={({ item, index }) => <TrackRow track={item} onPress={() => music.playTracks(catalogTracks, index).catch(() => undefined)} />}
    contentContainerStyle={styles.homeContent}
    refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => refresh(true)} tintColor={glass.accent} />}
    ListHeaderComponent={<>
      <View style={styles.homeHeader}><Text style={[styles.homeTitle, { color: glass.text }]}>Library</Text><TouchableOpacity accessibilityRole="button" accessibilityLabel="Browse all music" onPress={() => navigation.navigate('MusicLibrary')} style={[styles.roundButton, glassSurface(glass, true)]}><QueueListIcon size={22} color={glass.text} /></TouchableOpacity></View>
      <TouchableOpacity accessibilityRole="button" accessibilityLabel="Search music" onPress={() => navigation.navigate('MusicSearch')} style={[styles.homeSearch, { backgroundColor: glass.strongGlass }]}><MagnifyingGlassIcon size={20} color={glass.mutedText} /><Text style={[styles.homeSearchText, { color: glass.mutedText }]}>Song or artist...</Text></TouchableOpacity>
      {singers.length ? <Section title="Singers" action={() => navigation.navigate('MusicLibrary', { segment: 'Singers' })}><FlatList horizontal data={singers} keyExtractor={(item) => item.id} showsHorizontalScrollIndicator={false} renderItem={({ item }) => <CollectionCard collection={item} onPress={() => navigation.navigate('MusicCollection', { collection: item })} />} contentContainerStyle={styles.horizontalList} /></Section> : null}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.categoryScroller} contentContainerStyle={styles.homeCategories}>{(['Singers', 'Songs', 'Favorites', 'Playlists'] as const).map((item) => <TouchableOpacity key={item} onPress={() => navigation.navigate('MusicLibrary', { segment: item })} style={[styles.segment, { backgroundColor: glass.strongGlass }]}><Text style={[styles.segmentText, { color: glass.text }]}>{item}</Text></TouchableOpacity>)}</ScrollView>
      {offline ? <Section title="Saved song list" /> : null}
      {!offline && home.folders.length ? <Section title="Albums" action={() => navigation.navigate('MusicLibrary', { segment: 'Albums' })}><FlatList horizontal data={home.folders} keyExtractor={(item) => item.id} showsHorizontalScrollIndicator={false} renderItem={({ item }) => <CollectionCard collection={item} onPress={() => navigation.navigate('MusicCollection', { collection: item })} />} contentContainerStyle={styles.horizontalList} /></Section> : null}
      {!offline && playlistCards.length ? <Section title="Playlists" action={() => navigation.navigate('MusicLibrary', { segment: 'Playlists' })}><FlatList horizontal data={playlistCards} keyExtractor={(item) => item.id} showsHorizontalScrollIndicator={false} renderItem={({ item }) => <CollectionCard collection={item} onPress={() => navigation.navigate('MusicCollection', { collection: item })} />} contentContainerStyle={styles.horizontalList} /></Section> : null}
      {!offline && favorites.length ? <Section title="Favorite" action={() => navigation.navigate('MusicLibrary', { segment: 'Favorites' })}>{favorites.slice(0, 5).map((track, index) => <TrackRow key={track.id} track={track} onPress={() => music.playTracks(favorites, index).catch(() => undefined)} />)}</Section> : null}
      {!offline && music.history.length ? <Section title="Recently played"><FlatList horizontal data={music.history.slice(0, 8)} keyExtractor={(item) => `history-${item.id}`} showsHorizontalScrollIndicator={false} renderItem={({ item, index }) => <TouchableOpacity onPress={() => music.playTracks(music.history, index).catch(() => undefined)} style={styles.historyCard}><Art uri={item.artwork} size={72} /><Text numberOfLines={1} style={[styles.historyTitle, { color: glass.text }]}>{item.title}</Text><Text numberOfLines={1} style={[styles.historyArtist, { color: glass.mutedText }]}>{item.artist}</Text></TouchableOpacity>} contentContainerStyle={styles.horizontalList} /></Section> : null}
      {!offline && home.popular.length ? <Section title="Popular now">{home.popular.slice(0, 5).map((track, index) => <TrackRow key={track.id} track={track} onPress={() => music.playTracks(home.popular, index).catch(() => undefined)} />)}</Section> : null}
      {catalogTracks.length && !offline ? <Section title="All songs" action={() => navigation.navigate('MusicLibrary', { segment: 'Songs' })} /> : null}
      {loading && !catalogTracks.length ? <ActivityIndicator color={glass.accent} style={{ marginTop: 24 }} /> : null}
      {!loading && !catalogTracks.length ? <EmptyState text={offline ? 'This device needs internet to load music, and there are no downloaded songs.' : 'No music is available yet. Pull down to try again.'} /> : null}
    </>}
  /><ShuffleButton tracks={catalogTracks} /></SafeAreaView></GlassBackground>;
};

const TopSwitch = ({ mode, setMode }: { mode: 'Music' | 'Video'; setMode: (mode: 'Music' | 'Video') => void }) => {
  return <GlassSegmentedControl options={['Music', 'Video'] as const} value={mode} onChange={setMode} style={styles.switchWrap} />;
};

const MusicLibrary = () => {
  const glass = useGlassTheme(); const navigation = useNavigation<any>(); const route = useRoute<any>(); const music = useMusic();
  const netInfo = useNetInfo(); const offline = netInfo.isConnected === false || netInfo.isInternetReachable === false;
  const [tracks, setTracks] = useState<MusicTrack[]>([]); const [segment, setSegment] = useState<LibrarySegment>(route.params?.segment ?? 'Singers'); const [loading, setLoading] = useState(true);
  useEffect(() => { if (route.params?.segment) setSegment(route.params.segment); }, [route.params?.segment]);
  const load = useCallback(async (manual = false) => { if (manual) setLoading(true); try { const cached = await musicApi.getCachedTracks(); if (cached.length) { setTracks(cached); if (!manual) setLoading(false); } if (!offline) setTracks(await musicApi.getTracks({ refresh: manual })); } finally { setLoading(false); } }, [offline]);
  useFocusEffect(useCallback(() => { load().catch(() => setLoading(false)); }, [load]));
  const downloadedTracks = music.downloads.map((item) => item.track ?? tracks.find((track) => track.id === item.trackId) ?? music.history.find((track) => track.id === item.trackId)).filter((item): item is MusicTrack => Boolean(item));
  const availableTracks = tracks.length ? tracks : downloadedTracks;
  const selectedTracks = segment === 'Favorites' ? availableTracks.filter((item) => music.favoriteIds.includes(item.id)) : segment === 'Downloads' ? downloadedTracks : availableTracks;
  return <GlassBackground><SafeAreaView style={styles.fill} edges={['top', 'left', 'right']}><View style={styles.screenHeader}><View><Text style={[styles.screenTitle, { color: glass.text }]}>Your library</Text><Text style={[styles.screenSubtitle, { color: glass.mutedText }]}>{offline ? 'Downloaded music available offline' : 'Songs, albums, artists and saved worship'}</Text></View><TouchableOpacity onPress={() => navigation.navigate('MusicSearch')}><MagnifyingGlassIcon size={24} color={glass.text} /></TouchableOpacity></View><ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.segmentScroller} contentContainerStyle={styles.segments}>{(['Singers', 'Songs', 'Favorites', 'Playlists', 'Downloads', 'Albums'] as const).map((item) => <TouchableOpacity key={item} onPress={() => setSegment(item)} style={[styles.segment, segment === item ? { backgroundColor: glass.accent } : { backgroundColor: glass.glass }]}><Text style={[styles.segmentText, { color: segment === item ? '#fff' : glass.text }]}>{item}</Text></TouchableOpacity>)}</ScrollView>
    {segment === 'Albums' || segment === 'Singers' ? <FlatList data={segment === 'Singers' ? groupArtists(availableTracks) : groupCollections(availableTracks)} keyExtractor={(item) => item.id} renderItem={({ item }) => <TouchableOpacity onPress={() => navigation.navigate('MusicCollection', { collection: item })} style={[styles.libraryCollection, glassSurface(glass, false)]}><Art uri={item.artwork} size={58} /><View style={styles.trackInfo}><Text style={[styles.trackTitle, { color: glass.text }]}>{item.title}</Text><Text style={[styles.trackSubtitle, { color: glass.mutedText }]}>{item.trackCount} songs</Text></View><MusicalNoteIcon size={22} color={glass.accent} /></TouchableOpacity>} ListEmptyComponent={!loading ? <EmptyState text={offline && !downloadedTracks.length ? 'This device needs internet to load music, and there are no downloaded songs.' : `No ${segment.toLocaleLowerCase()} are available.`} /> : null} contentContainerStyle={styles.listContent} refreshControl={<RefreshControl refreshing={loading} onRefresh={() => load(true)} tintColor={glass.accent} />} /> : segment === 'Playlists' ? <PlaylistLibrary allTracks={availableTracks} /> : <FlatList data={selectedTracks} keyExtractor={(item) => item.id} renderItem={({ item, index }) => <TrackRow track={item} onPress={() => music.playTracks(selectedTracks, index).catch(() => undefined)} />} ListEmptyComponent={!loading ? <EmptyState text={offline && !downloadedTracks.length ? 'This device needs internet to load music, and there are no downloaded songs.' : segment === 'Downloads' ? 'No music downloaded yet.' : segment === 'Favorites' ? 'Your favorite songs will appear here.' : 'No songs are available.'} /> : <ActivityIndicator color={glass.accent} />} contentContainerStyle={styles.listContent} refreshControl={<RefreshControl refreshing={loading} onRefresh={() => load(true)} tintColor={glass.accent} />} />}
    {segment !== "Playlists" ? <ShuffleButton tracks={selectedTracks} /> : null}
  </SafeAreaView></GlassBackground>;
};

const groupCollections = (tracks: MusicTrack[]): MusicCollection[] => {
  const groups = new Map<string, MusicTrack[]>();
  tracks.forEach((track) => {
    const id = track.collectionId ?? track.collectionTitle;
    if (id) groups.set(id, [...(groups.get(id) ?? []), track]);
  });
  return Array.from(groups, ([id, songs]) => ({ id, title: collectionDisplayTitle(songs[0]), artwork: songs[0].artwork, trackCount: songs.length, type: 'album' as const, tracks: orderAlbumTracks(songs) })).sort((a, b) => a.title.localeCompare(b.title, undefined, { numeric: true, sensitivity: 'base' }));
};
const groupArtists = (tracks: MusicTrack[]): MusicCollection[] => {
  const groups = new Map<string, MusicTrack[]>();
  tracks.forEach((track) => groups.set(track.artist, [...(groups.get(track.artist) ?? []), track]));
  return Array.from(groups, ([artist, songs]) => ({ id: `artist-${artist}`, title: artist, subtitle: 'Artist', artwork: songs[0].artwork, trackCount: songs.length, tracks: songs }))
    .sort((a, b) => a.title.localeCompare(b.title, undefined, { sensitivity: 'base' }));
};

const PlaylistLibrary = ({ allTracks }: { allTracks: MusicTrack[] }) => {
  const glass = useGlassTheme(); const music = useMusic(); const navigation = useNavigation<any>();
  const [creating, setCreating] = useState(false);
  const [title, setTitle] = useState('');
  const createPlaylist = async () => {
    if (!title.trim()) return;
    try { await music.createPlaylist(title.trim()); setCreating(false); setTitle(''); }
    catch { Alert.alert('Could not create playlist', 'Please try again.'); }
  };
  return <><FlatList data={music.playlists} keyExtractor={(item) => item.id} contentContainerStyle={styles.listContent} ListHeaderComponent={<TouchableOpacity onPress={() => setCreating(true)} style={[styles.newPlaylist, glassSurface(glass, false)]}><PlusIcon size={21} color={glass.accent} /><Text style={[styles.newPlaylistText, { color: glass.text }]}>New playlist</Text></TouchableOpacity>} renderItem={({ item }) => { const collection: MusicCollection = { id: item.id, title: item.title, trackCount: item.trackIds.length, type: 'playlist', tracks: allTracks.filter((track) => item.trackIds.includes(track.id)) }; return <TouchableOpacity onPress={() => navigation.navigate('MusicCollection', { collection })} style={[styles.libraryCollection, glassSurface(glass, false)]}><Art size={58} /><View style={styles.trackInfo}><Text style={[styles.trackTitle, { color: glass.text }]}>{item.title}</Text><Text style={[styles.trackSubtitle, { color: glass.mutedText }]}>{item.trackIds.length} songs{item.pendingSync ? ' · waiting to sync' : ''}</Text></View><QueueListIcon size={22} color={glass.accent} /></TouchableOpacity> }} ListEmptyComponent={<EmptyState text="Create a playlist for your favorite worship songs." />} /><Modal transparent visible={creating} animationType="fade" onRequestClose={() => setCreating(false)}><View style={styles.dialogBackdrop}><View style={[styles.dialog, { backgroundColor: glass.base }]}><Text style={[styles.sectionTitle, { color: glass.text }]}>New playlist</Text><TextInput autoFocus value={title} onChangeText={setTitle} placeholder="Playlist name" placeholderTextColor={glass.mutedText} returnKeyType="done" onSubmitEditing={createPlaylist} style={[styles.dialogInput, { color: glass.text, borderColor: glass.border }]} /><View style={styles.dialogActions}><TouchableOpacity onPress={() => { setCreating(false); setTitle(''); }}><Text style={{ color: glass.mutedText }}>Cancel</Text></TouchableOpacity><TouchableOpacity disabled={!title.trim()} onPress={createPlaylist}><Text style={{ color: glass.accent, opacity: title.trim() ? 1 : .5, fontWeight: '700' }}>Create</Text></TouchableOpacity></View></View></View></Modal></>;
};

const MusicCollectionScreen = () => {
  const glass = useGlassTheme(); const music = useMusic(); const navigation = useNavigation<any>(); const route = useRoute<any>(); const initial = route.params.collection as MusicCollection; const [collection, setCollection] = useState(initial); const [loading, setLoading] = useState(!initial.tracks);
  const scrollY = useRef(new Animated.Value(0)).current;
  const compactRef = useRef(false);
  const [compactVisible, setCompactVisible] = useState(false);
  useEffect(() => {
    let alive = true;
    const playlist = music.playlists.find((item) => item.id === initial.id);
    const request = playlist
      ? musicApi.getTracks().then((all) => ({ ...initial, tracks: playlist.trackIds.map((id) => all.find((track) => track.id === id) ?? music.downloads.find((download) => download.trackId === id)?.track).filter((track): track is MusicTrack => Boolean(track)) }))
      : initial.tracks ? Promise.resolve(initial) : musicApi.getCollection(initial.id);
    request.then((next) => { if (alive && next) setCollection(next); }).finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [initial, music.playlists, music.downloads]);
  const tracks = useMemo(() => collection.type === 'playlist' ? collection.tracks ?? [] : orderAlbumTracks(collection.tracks ?? []), [collection]);
  const isPlaylist = collection.type === 'playlist' || collection.id.startsWith('local-');
  const canDownloadCollection = collection.type === 'folder' || collection.type === 'album' || isPlaylist;
  const pendingDownloads = tracks.filter((track) => music.downloadStates[track.id]);
  const downloadedCount = tracks.filter((track) => music.downloads.some((item) => item.trackId === track.id)).length;
  const compactOpacity = scrollY.interpolate({ inputRange: [140, 230], outputRange: [0, 1], extrapolate: 'clamp' });
  return <GlassBackground><SafeAreaView style={styles.fill} edges={['top', 'left', 'right']}>
    <Animated.ScrollView onScroll={Animated.event([{ nativeEvent: { contentOffset: { y: scrollY } } }], { useNativeDriver: true, listener: (event: any) => { const visible = event.nativeEvent.contentOffset.y > 140; if (compactRef.current !== visible) { compactRef.current = visible; setCompactVisible(visible); } } })} scrollEventThrottle={16} contentContainerStyle={[styles.collectionScreen, { padding: 0, paddingBottom: 160 }]}>
      <View style={styles.collectionHero}>
        {collection.artwork ? <Image source={{ uri: collection.artwork }} style={styles.collectionHeroImage} resizeMode="cover" /> : <View style={[styles.collectionHeroImage, styles.artFallback, { backgroundColor: glass.accent }]}><MusicalNoteIcon size={100} color="#fff" /></View>}
        <View style={[styles.heroShade, { backgroundColor: glass.base }]} />
        <TouchableOpacity accessibilityRole="button" accessibilityLabel="Back to library" onPress={() => navigation.goBack()} style={[styles.heroBack, { backgroundColor: glass.strongGlass }]}><Text style={[styles.heroBackText, { color: glass.text }]}>‹</Text></TouchableOpacity>
      </View>
      <View style={styles.collectionDetails}>
        <View style={styles.collectionTitleRow}><View style={styles.collectionTitleText}><Text style={[styles.collectionHeroTitle, { color: glass.text, textAlign: 'left', marginTop: 0 }]}>{collection.title}</Text><Text style={[styles.collectionHeroMeta, { color: glass.mutedText, textAlign: 'left' }]}>{tracks.length || collection.trackCount || 0} songs{collection.duration ? ` · ${formatDuration(collection.duration)}` : ''}</Text></View><TouchableOpacity accessibilityRole="button" accessibilityLabel="Play collection" disabled={!tracks.length} onPress={() => music.playTracks(tracks).catch(() => undefined)} style={[styles.heroPlay, { backgroundColor: glass.accent, opacity: tracks.length ? 1 : .5 }]}><PlaySolidIcon size={22} color="#fff" /></TouchableOpacity></View>
        {collection.subtitle ? <Text style={[styles.collectionSubtitle, { color: glass.mutedText }]}>{collection.subtitle}</Text> : null}
        <View style={styles.collectionTools}><TouchableOpacity accessibilityRole="button" accessibilityLabel="Shuffle collection" disabled={!tracks.length} onPress={() => music.playTracks(tracks, 0, true).catch(() => undefined)} style={[styles.shuffle, glassSurface(glass, false)]}><ArrowPathIcon size={20} color={glass.text} /></TouchableOpacity>{canDownloadCollection && tracks.some((track) => track.downloadable !== false) ? <TouchableOpacity accessibilityRole="button" accessibilityLabel={pendingDownloads.length ? `Cancel ${isPlaylist ? 'playlist' : 'album'} download` : `Download ${isPlaylist ? 'playlist' : 'album'}`} onPress={() => pendingDownloads.length ? music.cancelAlbumDownload(tracks) : music.downloadAlbum(tracks)} style={[styles.shuffle, glassSurface(glass, false), { marginLeft: 12, flexDirection: 'row', paddingHorizontal: 14, width: 'auto' }]}>{pendingDownloads.length ? <XMarkIcon size={20} color={glass.accent} /> : <ArrowDownTrayIcon size={20} color={glass.text} />}<Text style={{ color: glass.text, marginLeft: 7, fontSize: 13 }}>{pendingDownloads.length ? `Downloading ${downloadedCount}/${tracks.length}` : downloadedCount === tracks.length ? 'Downloaded' : `Download ${downloadedCount}/${tracks.length}`}</Text></TouchableOpacity> : null}</View>
      </View>
      {loading ? <ActivityIndicator color={glass.accent} /> : tracks.map((track, index) => <TrackRow key={track.id} track={track} showDownload={canDownloadCollection} onPress={() => music.playTracks(tracks, index).catch(() => undefined)} />)}
      {!loading && !tracks.length ? <EmptyState text="This collection has no playable songs." /> : null}
      {isPlaylist ? <TouchableOpacity onPress={() => Alert.alert('Delete playlist?', collection.title, [{ text: 'Cancel', style: 'cancel' }, { text: 'Delete', style: 'destructive', onPress: () => { music.deletePlaylist(collection.id).then(() => navigation.goBack()); } }])} style={styles.deletePlaylist}><Text style={styles.deleteText}>Delete playlist</Text></TouchableOpacity> : null}
    </Animated.ScrollView>
    <Animated.View pointerEvents={compactVisible ? 'auto' : 'none'} style={[styles.compactHeader, { backgroundColor: glass.base, opacity: compactOpacity }]}><TouchableOpacity accessibilityRole="button" accessibilityLabel="Back to library" onPress={() => navigation.goBack()} style={styles.compactBack}><Text style={[styles.heroBackText, { color: glass.text }]}>‹</Text></TouchableOpacity><Text numberOfLines={1} style={[styles.compactTitle, { color: glass.text }]}>{collection.title}</Text><TouchableOpacity accessibilityRole="button" accessibilityLabel="Play collection" onPress={() => music.playTracks(tracks).catch(() => undefined)} style={styles.compactPlay}><PlaySolidIcon size={20} color={glass.accent} /></TouchableOpacity></Animated.View>
    <ShuffleButton tracks={tracks} />
  </SafeAreaView></GlassBackground>;
};

const MusicSearch = () => {
  const glass = useGlassTheme(); const music = useMusic(); const navigation = useNavigation<any>(); const [query, setQuery] = useState(''); const [tracks, setTracks] = useState<MusicTrack[]>([]); const [collections, setCollections] = useState<MusicCollection[]>([]); const [recent, setRecent] = useState<string[]>([]); const [loading, setLoading] = useState(false);
  useEffect(() => { musicApi.getRecentSearches().then(setRecent); }, []);
  useEffect(() => { const trimmed = query.trim(); if (!trimmed) { setTracks([]); setCollections([]); return; } const timer = setTimeout(async () => { setLoading(true); const result = await musicApi.search(trimmed); setTracks(result.tracks); setCollections(result.collections); setLoading(false); musicApi.addRecentSearch(trimmed).then(setRecent); }, 280); return () => clearTimeout(timer); }, [query]);
  return <GlassBackground><SafeAreaView style={styles.fill} edges={['left', 'right']}><View style={styles.searchHeader}><TouchableOpacity onPress={() => navigation.goBack()}><Text style={[styles.back, { color: glass.text }]}>‹</Text></TouchableOpacity><View style={[styles.searchBox, { backgroundColor: glass.strongGlass }]}><MagnifyingGlassIcon size={20} color={glass.mutedText} /><TextInput autoFocus value={query} onChangeText={setQuery} placeholder="Search songs, albums, artists" placeholderTextColor={glass.mutedText} style={[styles.searchInput, { color: glass.text }]} /></View></View><FlatList data={tracks} keyExtractor={(item) => item.id} renderItem={({ item, index }) => <TrackRow track={item} onPress={() => music.playTracks(tracks, index).catch(() => undefined)} />} contentContainerStyle={styles.listContent} ListHeaderComponent={<>{!query ? <Section title="Recent searches">{recent.map((item) => <TouchableOpacity key={item} onPress={() => setQuery(item)} style={styles.recentSearch}><MagnifyingGlassIcon size={18} color={glass.mutedText} /><Text style={[styles.recentText, { color: glass.text }]}>{item}</Text></TouchableOpacity>)}{!recent.length ? <Text style={[styles.emptySmall, { color: glass.mutedText }]}>Search in Amharic, Afaan Oromo, or English.</Text> : null}</Section> : null}{collections.length ? <Section title="Collections">{collections.map((item) => <TouchableOpacity key={item.id} onPress={() => navigation.navigate('MusicCollection', { collection: item })} style={[styles.libraryCollection, glassSurface(glass, false)]}><Art uri={item.artwork} size={52} /><View style={styles.trackInfo}><Text style={[styles.trackTitle, { color: glass.text }]}>{item.title}</Text><Text style={[styles.trackSubtitle, { color: glass.mutedText }]}>{item.trackCount ?? 0} songs</Text></View></TouchableOpacity>)}</Section> : null}{query && !loading ? <Section title="Songs" /> : null}</>} ListEmptyComponent={loading ? <ActivityIndicator color={glass.accent} /> : query ? <EmptyState text="No matching songs found." /> : null} /><ShuffleButton tracks={tracks} /></SafeAreaView></GlassBackground>;
};

const EmptyState = ({ text }: { text: string }) => { const glass = useGlassTheme(); return <View style={styles.empty}><MusicalNoteIcon size={34} color={glass.accent} /><Text style={[styles.emptyText, { color: glass.mutedText }]}>{text}</Text></View>; };

export const MusicStack = () => <Stack.Navigator screenOptions={{ headerShown: false, animation: 'slide_from_right' }}><Stack.Screen name="MusicHome" component={MusicHome} /><Stack.Screen name="MusicLibrary" component={MusicLibrary} /><Stack.Screen name="MusicSearch" component={MusicSearch} /><Stack.Screen name="MusicCollection" component={MusicCollectionScreen} /></Stack.Navigator>;

const styles = StyleSheet.create({
  categoryScroller: { flexGrow: 0, height: 58 },
  segmentScroller: { flexGrow: 0, height: 69 },
  floatingShuffle: { position: 'absolute', right: 20, width: 54, height: 54, borderRadius: 27, alignItems: 'center', justifyContent: 'center', ...circularButtonShadow('#000', .25), zIndex: 10 },
  homeCategories: { paddingHorizontal: 20, paddingTop: 18, gap: 8 },
  dialogBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', alignItems: 'center', justifyContent: 'center', padding: 24 },
  dialog: { width: '100%', borderRadius: 20, padding: 22 },
  dialogInput: { marginTop: 18, borderWidth: 1, borderRadius: 12, paddingHorizontal: 14, height: 48, fontSize: 16 },
  dialogActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 28, marginTop: 22 },
  playlistChoices: { maxHeight: 330, marginTop: 12 },
  playlistChoice: { minHeight: 48, justifyContent: 'center' },
  trackMain: { flex: 1, flexDirection: 'row', alignItems: 'center' },
  homeSearch: { height: 50, borderRadius: 16, marginHorizontal: 20, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', gap: 12 },
  homeSearchText: { fontSize: 14 },
  collectionHero: { height: 300, overflow: 'hidden' },
  collectionHeroImage: { width: '100%', height: '100%' },
  heroShade: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 26, opacity: .16 },
  heroBack: { position: 'absolute', left: 20, top: 20, width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  heroBackText: { fontSize: 30, lineHeight: 34 },
  collectionDetails: { paddingHorizontal: 20, paddingTop: 14, paddingBottom: 10 },
  collectionTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  collectionTitleText: { flex: 1 },
  heroPlay: { width: 50, height: 50, borderRadius: 25, alignItems: 'center', justifyContent: 'center' },
  collectionSubtitle: { fontSize: 13, marginTop: 8 },
  collectionTools: { marginTop: 12, flexDirection: 'row' },
  compactHeader: { position: 'absolute', top: 0, left: 0, right: 0, height: 58, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12 },
  compactBack: { width: 42, alignItems: 'center' },
  compactTitle: { flex: 1, textAlign: 'center', fontSize: 16, fontWeight: '700' },
  compactPlay: { width: 42, alignItems: 'center' },
  fill: { flex: 1 }, homeContent: { paddingBottom: 190 }, videoFill: { flex: 1 }, switchWrap: { marginHorizontal: 16, marginTop: 18 }, switchItem: { flex: 1, minHeight: 37, borderRadius: 12, justifyContent: 'center', alignItems: 'center' }, switchText: { fontSize: 14, fontWeight: '700' }, homeHeader: { marginHorizontal: 20, marginTop: 26, marginBottom: 18, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, welcome: { fontSize: 10, letterSpacing: 1.05, fontWeight: '700' }, homeTitle: { fontSize: 27, fontWeight: '700', marginTop: 4 }, roundButton: { width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center' }, continueCard: { minHeight: 70, borderRadius: 20, marginHorizontal: 20, padding: 10, flexDirection: 'row', alignItems: 'center', gap: 10, overflow: 'hidden' }, continueText: { flex: 1, minWidth: 0 }, continueLabel: { fontSize: 9, fontWeight: '800', letterSpacing: .8 }, continueTitle: { fontSize: 14, fontWeight: '700', marginTop: 3 }, section: { marginTop: 25 }, sectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, marginBottom: 11 }, sectionTitle: { fontSize: 19, fontWeight: '700' }, seeAll: { fontSize: 12, fontWeight: '700' }, horizontalList: { paddingLeft: 20, paddingRight: 8 }, collectionCard: { width: 126, marginRight: 13 }, collectionArt: { width: 126, height: 126, borderRadius: 18, overflow: 'hidden' }, collectionTitle: { fontSize: 13, fontWeight: '700', marginTop: 8, lineHeight: 17 }, collectionMeta: { fontSize: 11, marginTop: 3 }, historyCard: { width: 76, marginRight: 12 }, historyTitle: { fontSize: 11, fontWeight: '700', marginTop: 6 }, historyArtist: { fontSize: 10, marginTop: 2 }, folderGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, paddingHorizontal: 20 }, folderCard: { width: '48%', minHeight: 82, borderRadius: 16, padding: 12 }, folderTitle: { fontSize: 13, fontWeight: '700', marginTop: 8 }, folderMeta: { fontSize: 10, marginTop: 3 }, trackRow: { minHeight: 68, paddingHorizontal: 20, flexDirection: 'row', alignItems: 'center' }, trackInfo: { flex: 1, minWidth: 0, marginLeft: 11 }, trackTitle: { fontSize: 14, fontWeight: '700' }, trackSubtitle: { fontSize: 12, marginTop: 3 }, heart: { padding: 12, marginRight: -12 }, artFallback: { alignItems: 'center', justifyContent: 'center' }, screenHeader: { paddingHorizontal: 20, paddingTop: 25, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }, screenTitle: { fontSize: 27, fontWeight: '700' }, screenSubtitle: { fontSize: 12, marginTop: 4 }, segments: { paddingHorizontal: 20, paddingVertical: 18, gap: 8 }, segment: { borderRadius: 16, paddingHorizontal: 14, minHeight: 33, justifyContent: 'center' }, segmentText: { fontSize: 12, fontWeight: '700' }, listContent: { paddingBottom: 180 }, libraryCollection: { marginHorizontal: 20, marginBottom: 10, minHeight: 76, borderRadius: 16, padding: 9, flexDirection: 'row', alignItems: 'center' }, newPlaylist: { minHeight: 52, borderRadius: 15, marginHorizontal: 20, marginBottom: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 }, newPlaylistText: { fontSize: 14, fontWeight: '700' }, collectionScreen: { padding: 20, paddingBottom: 150 }, back: { fontSize: 18, fontWeight: '700', paddingVertical: 7 }, heroArt: { alignSelf: 'center', width: 168, height: 168, borderRadius: 26, marginTop: 12, overflow: 'hidden' }, collectionHeroTitle: { textAlign: 'center', fontSize: 25, fontWeight: '700', marginTop: 18 }, collectionHeroMeta: { textAlign: 'center', fontSize: 13, marginTop: 5 }, collectionActions: { flexDirection: 'row', justifyContent: 'center', marginVertical: 22, gap: 11 }, playAll: { minHeight: 44, paddingHorizontal: 22, borderRadius: 22, flexDirection: 'row', gap: 8, alignItems: 'center' }, playAllText: { color: '#fff', fontSize: 14, fontWeight: '700' }, shuffle: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' }, deletePlaylist: { alignSelf: 'center', marginTop: 26, padding: 12 }, deleteText: { color: '#D84A4A', fontSize: 13, fontWeight: '700' }, searchHeader: { paddingHorizontal: 20, paddingTop: 22, paddingBottom: 14, flexDirection: 'row', alignItems: 'center', gap: 12 }, searchBox: { height: 48, flex: 1, borderRadius: 15, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 13 }, searchInput: { flex: 1, height: 48, marginLeft: 9, fontSize: 14 }, recentSearch: { minHeight: 44, marginHorizontal: 20, flexDirection: 'row', alignItems: 'center', gap: 10 }, recentText: { fontSize: 14 }, empty: { alignItems: 'center', justifyContent: 'center', paddingHorizontal: 40, paddingVertical: 44 }, emptyText: { fontSize: 14, textAlign: 'center', lineHeight: 20, marginTop: 11 }, emptySmall: { paddingHorizontal: 20, fontSize: 13, lineHeight: 19 },
});
