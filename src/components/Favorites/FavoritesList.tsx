import React, { useEffect, useMemo, useState } from 'react';
import { PanResponder, View, Text, FlatList, ActivityIndicator, TouchableOpacity, Platform, Image } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { useSelector, useDispatch } from 'react-redux';
import tw from '../../../tailwind';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { HeartIcon as SolidHeartIcon } from 'react-native-heroicons/solid';
import { MusicalNoteIcon } from 'react-native-heroicons/outline';
import { useBottomContentPadding } from '../../utils/platformUtils';

import { hymnalService, HagerignaHymn } from '../../services/hymnalService';
import { RootState, AppDispatch } from '../../store';
import { loadFavorites, toggleFavorite } from '../../store/favoritesSlice';
import { RootStackParamList } from '../../../App';
import { GlassBackground, GlassGradientBorder, glassSurface, useGlassTheme } from '../glass/GlassBackground';
import { GlassSegmentedControl } from '../glass/GlassSegmentedControl';
import { useMusic } from '../../music/MusicProvider';
import { musicApi } from '../../music/musicApi';
import type { MusicTrack } from '../../music/types';

type FavoritesListNavigationProp = NativeStackNavigationProp<RootStackParamList, 'FavoritesList'>;

interface HymnalSong {
  id: string;
  title: string;
  lyrics: string;
  englishTitle?: string;
  key?: string;
  type: 'hymnal';
}

interface HagerignaFavoriteSong extends HagerignaHymn {
  type: 'hagerigna';
}

type FavoriteSong = HymnalSong | HagerignaFavoriteSong;

const FavoritesList = () => {
  const [allHagerignaHymns, setAllHagerignaHymns] = useState<HagerignaHymn[]>([]);
  const [allHymnalSongs, setAllHymnalSongs] = useState<HymnalSong[]>([]);
  const [selectedType, setSelectedType] = useState<'hymnal' | 'hagerigna' | 'music'>('hagerigna');
  const [musicTracks, setMusicTracks] = useState<MusicTrack[]>([]);
  const [musicLoading, setMusicLoading] = useState(false);
  const [hymnsLoading, setHymnsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const navigation = useNavigation<FavoritesListNavigationProp>();
  const insets = useSafeAreaInsets();
  const headerTopPadding = Platform.OS === 'android' ? Math.max(insets.top + 8, 18) : Math.max(insets.top + 8, 16);
  const contentBottomPadding = useBottomContentPadding(24);
  const dispatch: AppDispatch = useDispatch();

  const { favoriteIds = [], isLoaded: favoritesLoaded = false } = useSelector((state: RootState) => state.favorites) || {};
  const glass = useGlassTheme();
  const music = useMusic();

  useEffect(() => {
    if (selectedType !== 'music') return undefined;
    let active = true;
    setMusicLoading(true);
    musicApi.getTracks().then((tracks) => { if (active) setMusicTracks(tracks); }).finally(() => { if (active) setMusicLoading(false); });
    return () => { active = false; };
  }, [selectedType]);

  useEffect(() => {
    if (!favoritesLoaded) {
      dispatch(loadFavorites());
    }
  }, [dispatch, favoritesLoaded]);

  useEffect(() => {
    const mapHymnalSongs = async () => {
      try {
        const immediateSda = await hymnalService.getImmediateSDAHymns();
        const songs: HymnalSong[] = immediateSda.map((song, index) => {
          const number = song.number ?? index + 1;
          return {
            id: song.id || `hymnal-${number}`,
            title: song.newHymnalTitle || song.title || song.oldHymnalTitle || `Song ${number}`,
            lyrics: song.newHymnalLyrics || song.lyrics || song.oldHymnalLyrics || '',
            englishTitle: song.englishTitleOld || '',
            key: song.key || '',
            type: 'hymnal',
          };
        });
        setAllHymnalSongs(songs);
      } catch (e) {
        setError('Failed to load hymnal songs.');
        console.error(e);
      }
    };

    const loadFavoritesSources = async () => {
      try {
        const [immediateHagerigna] = await Promise.all([
          hymnalService.getImmediateHagerignaHymns(),
          mapHymnalSongs(),
        ]);

        setAllHagerignaHymns(immediateHagerigna);
      } catch (e) {
        setError('Failed to load songs.');
        console.error(e);
      } finally {
        setHymnsLoading(false);
      }

      try {
        const [apiHagerigna, apiSda] = await Promise.all([
          hymnalService.getHagerignaHymnsFromApi(),
          hymnalService.getSDAHymnsFromApi(),
        ]);

        setAllHagerignaHymns(apiHagerigna);
        setAllHymnalSongs(apiSda.map((song, index) => {
          const number = song.number ?? index + 1;
          return {
            id: song.id || `hymnal-${number}`,
            title: song.newHymnalTitle || song.title || song.oldHymnalTitle || `Song ${number}`,
            lyrics: song.newHymnalLyrics || song.lyrics || song.oldHymnalLyrics || '',
            englishTitle: song.englishTitleOld || '',
            key: song.key || '',
            type: 'hymnal',
          };
        }));
      } catch (e) {
        if (__DEV__) {
          console.error('Failed to refresh favorites sources in background', e);
        }
      }
    };

    loadFavoritesSources();
  }, []);

  const favoriteHagerignaHymns = useMemo(() => {
    if (!allHagerignaHymns || allHagerignaHymns.length === 0) return [];
    return allHagerignaHymns
      .filter(hymn => favoriteIds.includes(hymn.id))
      .map(hymn => ({ ...hymn, type: 'hagerigna' as const }));
  }, [allHagerignaHymns, favoriteIds]);

  const favoriteHymnalSongs = useMemo(() => {
    if (!allHymnalSongs || allHymnalSongs.length === 0) return [];
    return allHymnalSongs.filter(song => favoriteIds.includes(song.id));
  }, [allHymnalSongs, favoriteIds]);

  const favoriteMusicTracks = useMemo(() => musicTracks.filter((track) => music.favoriteIds.includes(track.id)), [musicTracks, music.favoriteIds]);
  const currentFavorites = selectedType === 'music' ? favoriteMusicTracks : selectedType === 'hagerigna' ? favoriteHagerignaHymns : favoriteHymnalSongs;

  const swipeResponder = useMemo(() => PanResponder.create({
    onMoveShouldSetPanResponder: (_, gesture) => (
      Math.abs(gesture.dx) > 40 && Math.abs(gesture.dx) > Math.abs(gesture.dy) * 1.4
    ),
    onPanResponderRelease: (_, gesture) => {
      const options = ['hymnal', 'hagerigna', 'music'] as const;
      const index = options.indexOf(selectedType);
      if (gesture.dx < -55) {
        setSelectedType(options[Math.min(index + 1, options.length - 1)]);
      } else if (gesture.dx > 55) {
        setSelectedType(options[Math.max(index - 1, 0)]);
      }
    },
  }), [selectedType]);

  const handlePressSong = (song: FavoriteSong) => {
    if (song.type === 'hagerigna') {
      const songIndex = allHagerignaHymns.findIndex(s => s.id === song.id);
      navigation.navigate('HagerignaDetail', { song: song as HagerignaHymn, songNumber: songIndex + 1 });
    } else {
      const songIndex = allHymnalSongs.findIndex(s => s.id === song.id);
      const hymnalSong = {
        title: song.title,
        lyrics: song.lyrics,
        englishTitle: song.englishTitle,
        key: song.key,
      };
      navigation.navigate('SongDetail', { song: hymnalSong, songNumber: songIndex + 1 });
    }
  };

  const handleToggleFavorite = (songId: string, songTitle: string) => {
    dispatch(toggleFavorite(songId, songTitle));
  };

  const dynamicStyles = {
    songItem: [
      tw`flex-row items-center rounded-2xl mt-2 mx-4 p-4`,
      glassSurface(glass),
    ],
    songTitle: [tw`text-lg font-nokia-bold`, { color: glass.text }],
    artistName: [tw`text-sm font-nokia-bold`, { color: glass.mutedText }],
    emptyText: [tw`text-center font-nokia-bold`, { color: glass.text }],
    header: [tw`flex-row items-center px-5 pb-4`, { borderColor: glass.border }],
  };

  const renderToggleButtons = () => (
    <View style={tw`px-4 pb-2`}>
      <GlassSegmentedControl options={['Hymnal', 'Hagerigna', 'Music'] as const} value={selectedType === 'hymnal' ? 'Hymnal' : selectedType === 'hagerigna' ? 'Hagerigna' : 'Music'} onChange={(value) => setSelectedType(value.toLowerCase() as typeof selectedType)} />
    </View>
  );

  if (currentFavorites.length === 0) {
    return (
      <GlassBackground>
        <SafeAreaView style={tw`flex-1`} edges={['left', 'right']}>
          <View style={[dynamicStyles.header, { paddingTop: headerTopPadding }]}>
            <MusicalNoteIcon size={28} color={glass.accent} />
            <Text style={[tw`text-2xl font-nokia-bold ml-3`, { color: glass.text }]}>
              Favorite Songs
            </Text>
          </View>
          {renderToggleButtons()}
          <View style={tw`flex-1 justify-center items-center`} {...swipeResponder.panHandlers}>
            {(selectedType === 'music' ? musicLoading : hymnsLoading && !favoritesLoaded) ? <ActivityIndicator color={glass.accent} /> : <Text style={[dynamicStyles.emptyText, tw`text-xl`]}>
              {error && selectedType !== 'music' ? error : `No favorite ${selectedType === 'hymnal' ? 'hymnal' : selectedType === 'hagerigna' ? 'Hagerigna' : 'music'} songs yet.`}
            </Text>}
            {!error || selectedType === 'music' ? <Text style={[tw`text-center font-nokia-bold mt-2`, { color: glass.mutedText }]}>
              Tap the heart on a song to add it here.
            </Text> : null}
          </View>
        </SafeAreaView>
      </GlassBackground>
    );
  }
  
  const renderItem = ({ item, index }: { item: FavoriteSong | MusicTrack; index: number }) => {
    if (selectedType === 'music') {
      const track = item as MusicTrack;
      return <TouchableOpacity onPress={() => music.playTracks(favoriteMusicTracks, index).then(music.openPlayer).catch(() => undefined)} style={dynamicStyles.songItem}>
        <GlassGradientBorder radius={16} />
        {track.artwork ? <Image source={{ uri: track.artwork }} style={tw`w-12 h-12 rounded-xl mr-3`} /> : <View style={{ width: 48, marginRight: 12, alignItems: 'center' }}><MusicalNoteIcon size={34} color={glass.accent} /></View>}
        <View style={tw`flex-1`}><Text style={dynamicStyles.songTitle} numberOfLines={1}>{track.title}</Text><Text style={dynamicStyles.artistName} numberOfLines={1}>{track.artist}</Text></View>
        <TouchableOpacity accessibilityLabel={`Remove ${track.title} from favorites`} onPress={(e) => { e.stopPropagation(); music.toggleFavorite(track.id).catch(() => undefined); }} style={tw`p-2 -mr-2`}><SolidHeartIcon size={24} color={glass.accent} /></TouchableOpacity>
      </TouchableOpacity>;
    }
    const favorite = item as FavoriteSong;
    const isHagerigna = favorite.type === 'hagerigna';
    const songIndex = isHagerigna 
      ? allHagerignaHymns.findIndex(s => s.id === favorite.id)
      : allHymnalSongs.findIndex(s => s.id === favorite.id);
    
    return (
      <TouchableOpacity onPress={() => handlePressSong(favorite)} style={dynamicStyles.songItem}>
        <GlassGradientBorder radius={16} />
        <Text style={[tw`text-2xl font-nokia-bold mr-4 min-w-[35px]`, { color: glass.accent }]}>
          {songIndex + 1}
        </Text>
        <View style={tw`ml-3 flex-1`}>
          <Text style={dynamicStyles.songTitle} numberOfLines={2}>
            {favorite.title}
          </Text>
          {isHagerigna && (favorite as HagerignaFavoriteSong).artist && (
            <Text style={[dynamicStyles.artistName, tw`mt-1`]} numberOfLines={1}>
              {(favorite as HagerignaFavoriteSong).artist}
            </Text>
          )}
        </View>
        <TouchableOpacity onPress={(e) => { e.stopPropagation(); handleToggleFavorite(favorite.id, favorite.title); }} style={tw`p-2 -mr-2`}>
          <SolidHeartIcon size={24} color={tw.color('red-500')} />
        </TouchableOpacity>
      </TouchableOpacity>
    );
  };

  return (
    <GlassBackground>
      <SafeAreaView style={tw`flex-1`} edges={['left', 'right']}>
        <View style={[dynamicStyles.header, { paddingTop: headerTopPadding }]}>
          <MusicalNoteIcon size={28} color={glass.accent} />
          <Text style={[tw`text-2xl font-nokia-bold ml-3`, { color: glass.text }]}>
            Favorite Songs
          </Text>
        </View>
        {renderToggleButtons()}
        <View style={tw`flex-1`} {...swipeResponder.panHandlers}>
          <FlatList
            data={currentFavorites}
            keyExtractor={(item) => item.id.toString()}
            renderItem={renderItem}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={[tw`pb-24` as any, { paddingBottom: contentBottomPadding }]}
          />
        </View>
      </SafeAreaView>
    </GlassBackground>
  );
};

export default FavoritesList;
