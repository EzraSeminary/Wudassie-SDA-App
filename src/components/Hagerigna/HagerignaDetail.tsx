import React, { useState, useEffect, useMemo, useRef } from 'react';
import { View, Text, TouchableWithoutFeedback, TouchableOpacity, Share, Animated, Platform } from 'react-native';
import { RouteProp, useRoute, useNavigation, useFocusEffect } from '@react-navigation/native';
import { useSelector, useDispatch } from 'react-redux';
import { RootState, AppDispatch } from '../../store';
import { RootStackParamList } from '../../../App';
import { ArrowLeftIcon, ArrowsPointingOutIcon, EllipsisVerticalIcon, ArrowUpTrayIcon } from 'react-native-heroicons/outline';
import { HeartIcon as SolidHeartIcon, HashtagIcon as SolidHashtagIcon } from 'react-native-heroicons/solid';
import { HeartIcon as OutlineHeartIcon } from 'react-native-heroicons/outline';
import FontSizePopup from './../CustomBottomSheet';
import NumpadModal from './../NumpadModal';
import FullScreenVerse from './../FullScreenVerse';
import MoreMenu from './../MoreMenu';
import SheetMusicViewer from './../SheetMusicViewer';
import AudioPlayer from './../AudioPlayer';
import SelectableLyrics, { getLyricSections, LyricSelection } from './../SelectableLyrics';
import LyricSelectionSheet from './../LyricSelectionSheet';
import HymnImageCreator from './../HymnImageCreator';
import SuggestEditSheet from './../SuggestEditSheet';
import { hymnalService, HagerignaHymn } from '../../services/hymnalService';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import tw from '../../../tailwind';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { runOnJS } from 'react-native-reanimated';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { loadFavorites, toggleFavorite } from '../../store/favoritesSlice';
import Orientation from 'react-native-orientation-locker';
import { circularButtonShadow, useFloatingButtonLayout, getDefaultFontStyle, getStatusBarHeight } from '../../utils/platformUtils';
import { buildSongShareMessage } from '../../utils/shareUtils';
import { GlassBackground, GlassGradientBorder, glassSurface, glassTextShadow, useGlassTheme } from '../glass/GlassBackground';

type SongDetailRouteProp = RouteProp<RootStackParamList, 'HagerignaDetail'>;
type HagerignaDetailNavigationProp = NativeStackNavigationProp<RootStackParamList, 'HagerignaDetail'>;

const SCROLL_THRESHOLD = 55;

const HagerignaDetail = () => {
  const { floatingButtonBottom, listBottomPadding } = useFloatingButtonLayout();
  const insets = useSafeAreaInsets();
  const route = useRoute<SongDetailRouteProp>();
  const navigation = useNavigation<HagerignaDetailNavigationProp>();
  const { song: initialSong, songNumber } = route.params;

  const dispatch: AppDispatch = useDispatch();
  const fontSize = useSelector((state: RootState) => state.fontSize.fontSize);
  const glass = useGlassTheme();
  const { favoriteIds = [], isLoaded: favoritesLoaded = false } = useSelector((state: RootState) => state.favorites) || {};
  const topInset = Platform.OS === 'android'
    ? Math.max(insets.top, getStatusBarHeight())
    : insets.top;

  const scrollY = useRef(new Animated.Value(0)).current;

  const [isPopupVisible, setPopupVisible] = useState(false);
  const [isFullScreen, setIsFullScreen] = useState(false);
  const [isNumpadVisible, setNumpadVisible] = useState(false);
  const [isMoreMenuVisible, setIsMoreMenuVisible] = useState(false);
  const [isSheetMusicVisible, setIsSheetMusicVisible] = useState(false);
  const [isAudioVisible, setIsAudioVisible] = useState(false);
  const [isSuggestEditVisible, setIsSuggestEditVisible] = useState(false);
  const [selectedLyrics, setSelectedLyrics] = useState<LyricSelection | null>(null);
  const [isLyricSelectionVisible, setIsLyricSelectionVisible] = useState(false);
  const [isImageCreatorVisible, setIsImageCreatorVisible] = useState(false);
  const [imageCreatorEntryMode, setImageCreatorEntryMode] = useState<'section' | 'all'>('section');
  const [song, setSong] = useState<HagerignaHymn>(initialSong);
  const [fullSongData, setFullSongData] = useState<HagerignaHymn | null>(null);
  const [allSongs, setAllSongs] = useState<HagerignaHymn[]>([]);
  const lyricSections = useMemo(() => getLyricSections(song.song), [song.song]);

  // Animated interpolations for collapsing header
  const subtitleOpacity = scrollY.interpolate({
    inputRange: [0, SCROLL_THRESHOLD * 0.6],
    outputRange: [1, 0],
    extrapolate: 'clamp',
  });
  const subtitleMaxHeight = scrollY.interpolate({
    inputRange: [0, SCROLL_THRESHOLD * 0.6],
    outputRange: [26, 0],
    extrapolate: 'clamp',
  });
  const trackBoxSize = scrollY.interpolate({
    inputRange: [0, SCROLL_THRESHOLD],
    outputRange: [56, 36],
    extrapolate: 'clamp',
  });
  const trackBoxNumberSize = scrollY.interpolate({
    inputRange: [0, SCROLL_THRESHOLD],
    outputRange: [20, 13],
    extrapolate: 'clamp',
  });
  const headerPaddingTop = scrollY.interpolate({
    inputRange: [0, SCROLL_THRESHOLD],
    outputRange: [8, 2],
    extrapolate: 'clamp',
  });
  const headerPaddingBottom = scrollY.interpolate({
    inputRange: [0, SCROLL_THRESHOLD],
    outputRange: [10, 4],
    extrapolate: 'clamp',
  });
  const animTitleFontSize = scrollY.interpolate({
    inputRange: [0, SCROLL_THRESHOLD],
    outputRange: [Math.min(fontSize + 6, 32), Math.min(fontSize + 1, 27)],
    extrapolate: 'clamp',
  });
  const animTitleLineHeight = scrollY.interpolate({
    inputRange: [0, SCROLL_THRESHOLD],
    outputRange: [Math.round((Math.min(fontSize + 6, 32)) * 1.2), Math.round((Math.min(fontSize + 1, 27)) * 1.18)],
    extrapolate: 'clamp',
  });

  const handleOpenPopup = () => setPopupVisible(true);
  const handleClosePopup = () => setPopupVisible(false);
  const handleOpenNumpad = () => setNumpadVisible(true);
  const handleCloseNumpad = () => setNumpadVisible(false);
  const handleOpenMoreMenu = () => setIsMoreMenuVisible(true);
  const handleCloseMoreMenu = () => setIsMoreMenuVisible(false);
  const handleOpenSheetMusic = () => setIsSheetMusicVisible(true);
  const handleCloseSheetMusic = () => setIsSheetMusicVisible(false);
  const handleOpenAudio = () => setIsAudioVisible(true);
  const handleCloseAudio = () => setIsAudioVisible(false);
  const handleCloseSuggestEdit = () => setIsSuggestEditVisible(false);
  const handleSelectLyrics = (selection: LyricSelection) => {
    setSelectedLyrics(selection);
    setImageCreatorEntryMode('section');
    if (Platform.OS === 'android') {
      setIsLyricSelectionVisible(false);
      setIsImageCreatorVisible(true);
      return;
    }
    setIsLyricSelectionVisible(true);
  };
  const handleCloseLyricSelection = () => setIsLyricSelectionVisible(false);
  const handleOpenImageCreator = () => {
    setIsLyricSelectionVisible(false);
    setImageCreatorEntryMode('section');
    setIsImageCreatorVisible(true);
  };
  const handleExportImages = () => {
    setSelectedLyrics(lyricSections[0] || null);
    setIsLyricSelectionVisible(false);
    setImageCreatorEntryMode('all');
    setIsImageCreatorVisible(true);
  };
  const handleCloseImageCreator = () => setIsImageCreatorVisible(false);

  const hasSheetMusic = fullSongData?.sheet_music && fullSongData.sheet_music.length > 0;
  const hasAudio = !!fullSongData?.audio;

  useEffect(() => {
    if (!favoritesLoaded) {
      dispatch(loadFavorites());
    }
  }, [dispatch, favoritesLoaded]);

  useEffect(() => {
    setSong(initialSong);
  }, [initialSong]);

  useEffect(() => {
    const loadSongs = async () => {
      const immediateSongs = await hymnalService.getImmediateHagerignaHymns();
      setAllSongs(immediateSongs);
    };

    loadSongs();
  }, []);

  useFocusEffect(
    React.useCallback(() => {
      let isActive = true;

      const reloadSongs = async () => {
        try {
          const latestSongs = await hymnalService.getImmediateHagerignaHymns();
          if (!isActive || latestSongs.length === 0) {
            return;
          }

          setAllSongs(latestSongs);
          const latestSong = latestSongs.find((s: HagerignaHymn) => s.id === song.id)
            || latestSongs.find((s: HagerignaHymn) => s.title === song.title);
          if (latestSong) {
            setSong(latestSong);
            setFullSongData(latestSong);
            navigation.setParams({ song: latestSong, songNumber });
          }
        } catch (error) {
          if (__DEV__) {
            console.error('Error reloading Hagerigna song on focus:', error);
          }
        }
      };

      reloadSongs();

      return () => {
        isActive = false;
      };
    }, [navigation, song.id, song.title, songNumber]),
  );

  useEffect(() => {
    const fetchFullSongData = async () => {
      try {
        const cachedSongs = allSongs.length > 0 ? allSongs : await hymnalService.getImmediateHagerignaHymns();
        const foundSong = cachedSongs.find((s: HagerignaHymn) => s.id === song.id);
        if (foundSong) {
          setFullSongData(foundSong);
        } else {
          const foundByTitle = cachedSongs.find((s: HagerignaHymn) => s.title === song.title);
          if (foundByTitle) {
            setFullSongData(foundByTitle);
          }
        }
      } catch (error) {
        console.error('Error fetching full song data:', error);
      }
    };
    if (song.id) {
      fetchFullSongData();
    }
  }, [allSongs, song.id, song.title]);

  useEffect(() => {
    if (!isFullScreen) {
      Orientation.lockToPortrait();
    }
  }, [isFullScreen]);

  const handleToggleFavorite = () => {
    dispatch(toggleFavorite(song.id, song.title));
  };

  const handleShare = async () => {
    try {
      const shareText = buildSongShareMessage({
        songNumber,
        title: song.title,
        lyrics: song.song,
        artist: song.artist,
      });
      await Share.share({ message: shareText, title: song.title });
    } catch (error) {
      console.error('Error sharing song:', error);
    }
  };

  const totalSongs = allSongs.length;

  const handleBackPress = () => navigation.goBack();

  const handleJumpToSong = (songNum: number) => {
    const newSongIndex = songNum - 1;
    if (newSongIndex < 0 || newSongIndex >= totalSongs) {
      return;
    }

    setNumpadVisible(false);
    const nextSong = allSongs[newSongIndex];
    if (!nextSong) {
      return;
    }

    navigation.setParams({ song: nextSong, songNumber: songNum });
  };

  const navigateToSong = (direction: 'next' | 'previous') => {
    let newSongNum = songNumber;
    if (direction === 'next' && songNumber < totalSongs) {
      newSongNum = songNumber + 1;
    } else if (direction === 'previous' && songNumber > 1) {
      newSongNum = songNumber - 1;
    } else {
      return;
    }
    handleJumpToSong(newSongNum);
  };

  const handleSwipeNavigation = (direction: 'next' | 'previous') => navigateToSong(direction);

  const panGesture = Gesture.Pan()
    .enabled(!isFullScreen)
    .activeOffsetX([-40, 40])
    .failOffsetY([-24, 24])
    .onEnd((event) => {
      const { translationX, velocityX } = event;
      if (Math.abs(translationX) > 100 && Math.abs(velocityX) > 500) {
        if (translationX > 0) {
          runOnJS(handleSwipeNavigation)('previous');
        } else {
          runOnJS(handleSwipeNavigation)('next');
        }
      }
    });

  const accentColor = glass.accent;
  const mutedIconColor = glass.mutedText;

  const dynamicStyles = {
    header: [tw`flex-row justify-between items-center mx-4 px-3 py-3 rounded-3xl font-nokia-bold`, glassSurface(glass, true)],
    artist: [
      tw`text-sm font-nokia-bold`,
      getDefaultFontStyle('bold'),
      {
        color: glass.mutedText,
        lineHeight: 18,
        paddingTop: 0,
        paddingBottom: 0,
        includeFontPadding: true,
      },
    ],
    lyrics: [
      tw`font-nokia-bold mb-2`,
      getDefaultFontStyle('bold'),
      {
        color: glass.text,
        fontSize,
        lineHeight: Math.round(fontSize * 1.42),
        paddingTop: 0,
        paddingBottom: 4,
        includeFontPadding: true,
        ...glassTextShadow(glass.isDarkMode),
      },
    ],
    divider: [tw`h-px mt-2`, { backgroundColor: glass.isDarkMode ? 'transparent' : glass.border }],
  };

  if (!song) {
    return (
      <GlassBackground>
        <Text style={{ color: glass.text }}>Loading...</Text>
      </GlassBackground>
    );
  }

  return (
    <GestureDetector gesture={panGesture}>
      <View collapsable={false} style={{ flex: 1 }}>
      <GlassBackground>
        <SafeAreaView style={tw`flex-1`} edges={['left', 'right']}>
          {/* Top bar */}
          <View style={[dynamicStyles.header, { marginTop: Math.max(topInset + 8, 12) }]}>
            <TouchableWithoutFeedback onPress={handleBackPress}>
              <View style={tw`p-2`}>
                <ArrowLeftIcon size={24} color={accentColor} />
              </View>
            </TouchableWithoutFeedback>
            <View style={tw`flex-row items-center`}>
              <TouchableOpacity onPress={handleToggleFavorite} style={tw`p-2`}>
                {favoriteIds.includes(song.id) ? (
                  <SolidHeartIcon size={22} color={tw.color('red-500')} />
                ) : (
                  <OutlineHeartIcon size={22} color={mutedIconColor} />
                )}
              </TouchableOpacity>
              <TouchableOpacity onPress={handleShare} style={tw`p-2`}>
                <ArrowUpTrayIcon size={20} color={mutedIconColor} />
              </TouchableOpacity>
              <TouchableWithoutFeedback onPress={() => setIsFullScreen(true)}>
                <View style={tw`p-2`}>
                  <ArrowsPointingOutIcon size={20} color={mutedIconColor} />
                </View>
              </TouchableWithoutFeedback>
              <TouchableOpacity accessibilityRole="button" accessibilityLabel="Reading settings" onPress={handleOpenPopup} style={tw`p-2`}>
                <Text style={[tw`font-nokia-bold text-base`, { color: mutedIconColor }]}>Aa</Text>
              </TouchableOpacity>
              <TouchableWithoutFeedback onPress={handleOpenMoreMenu}>
                <View style={tw`p-2`}>
                  <EllipsisVerticalIcon size={22} color={mutedIconColor} />
                </View>
              </TouchableWithoutFeedback>
            </View>
          </View>

          {/* Animated track info: number box + title + artist */}
          <Animated.View
            style={[
              tw`px-5`,
              { paddingTop: headerPaddingTop, paddingBottom: headerPaddingBottom },
            ]}
          >
            <View style={tw`flex-row items-center`}>
              {/* Animated number box */}
              <Animated.View
                style={[
                  tw`rounded-xl bg-accent-5 items-center justify-center`,
                  { width: trackBoxSize, height: trackBoxSize },
                ]}
              >
                <Animated.Text
                  style={[
                    tw`text-white font-nokia-bold`,
                    getDefaultFontStyle('bold'),
                    { fontSize: trackBoxNumberSize },
                  ]}
                >
                  {songNumber}
                </Animated.Text>
              </Animated.View>

              <View style={tw`flex-1 ml-4 min-w-0`}>
                {/* Animated title */}
                <Animated.Text
                  style={[
                    tw`font-nokia-bold`,
                    getDefaultFontStyle('bold'),
                    {
                      color: glass.text,
                      fontSize: animTitleFontSize,
                      lineHeight: animTitleLineHeight,
                      paddingTop: 2,
                      paddingBottom: 0,
                      includeFontPadding: true,
                    },
                  ]}
                >
                  {song.title}
                </Animated.Text>

                {/* Animated artist — fades out and collapses on scroll */}
                {song.artist ? (
                  <Animated.View
                    style={{
                      opacity: subtitleOpacity,
                      maxHeight: subtitleMaxHeight,
                      overflow: 'hidden',
                    }}
                  >
                    <View style={tw`flex-row items-center mt-0.5`}>
                      <View style={tw`w-1 h-4 rounded-full bg-accent-6 mr-2`} />
                      <Text style={dynamicStyles.artist} numberOfLines={1}>
                        {song.artist}
                      </Text>
                    </View>
                  </Animated.View>
                ) : null}
              </View>
            </View>
            <View style={dynamicStyles.divider} />
          </Animated.View>

          {/* Lyrics with scroll tracking */}
          <Animated.ScrollView
            style={tw`flex-1`}
            showsVerticalScrollIndicator={false}
            scrollEnabled={true}
            nestedScrollEnabled
            keyboardShouldPersistTaps="handled"
            bounces={true}
            contentContainerStyle={{ paddingBottom: listBottomPadding }}
            onScroll={Animated.event(
              [{ nativeEvent: { contentOffset: { y: scrollY } } }],
              { useNativeDriver: false },
            )}
            scrollEventThrottle={16}
          >
            <View style={tw`p-4`}>
              <View style={[tw`rounded-3xl px-5 py-6`, glassSurface(glass, true)]}>
              <GlassGradientBorder radius={24} />
              <SelectableLyrics
                text={song.song}
                style={dynamicStyles.lyrics}
                selectionColor={accentColor}
                onSelectSection={handleSelectLyrics}
              />
              </View>
              {/* <TouchableOpacity
                onPress={handleOpenSuggestEdit}
                activeOpacity={0.82}
                style={[
                  tw`mt-4 rounded-2xl py-4 items-center`,
                  { backgroundColor: glass.accent },
                ]}
              >
                <Text style={tw`text-white font-nokia-bold text-base`}>Suggest Edit</Text>
              </TouchableOpacity> */}
            </View>
          </Animated.ScrollView>
        </SafeAreaView>

        {/* Floating Circular Numpad Button */}
        <TouchableOpacity
          onPress={handleOpenNumpad}
          style={[
            tw`absolute right-5 w-16 h-16 rounded-full items-center justify-center`,
            { bottom: floatingButtonBottom },
            { backgroundColor: glass.accent },
            circularButtonShadow(glass.accent),
          ]}
          activeOpacity={0.8}
        >
          <SolidHashtagIcon size={28} color="#FDFDFD" />
        </TouchableOpacity>

        <FontSizePopup visible={isPopupVisible} onClose={handleClosePopup} previewText={song.title} />
        <NumpadModal
          visible={isNumpadVisible}
          onClose={handleCloseNumpad}
          onJumpToSong={handleJumpToSong}
          maxSongs={totalSongs}
          title="Hagerigna"
        />
        <MoreMenu
          visible={isMoreMenuVisible}
          onClose={handleCloseMoreMenu}
          onFontSize={handleOpenPopup}
          onSheetMusic={handleOpenSheetMusic}
          onAudio={handleOpenAudio}
          onExportImages={handleExportImages}
          hasSheetMusic={hasSheetMusic}
          hasAudio={hasAudio}
        />
        {hasSheetMusic && fullSongData?.sheet_music && (
          <SheetMusicViewer
            visible={isSheetMusicVisible}
            onClose={handleCloseSheetMusic}
            images={fullSongData.sheet_music}
            title={song.title}
          />
        )}
        {hasAudio && fullSongData?.audio && (
          <AudioPlayer
            visible={isAudioVisible}
            onClose={handleCloseAudio}
            audioUrl={fullSongData.audio}
            title={song.title}
          />
        )}

        <FullScreenVerse
          song={{
            title: song.title,
            lyrics: song.song,
            singer: song.artist,
          }}
          isVisible={isFullScreen}
          onClose={() => setIsFullScreen(false)}
        />
        <SuggestEditSheet
          visible={isSuggestEditVisible}
          onClose={handleCloseSuggestEdit}
          hymnalType="hagerigna"
          hymn={fullSongData || song}
        />
        <LyricSelectionSheet
          visible={isLyricSelectionVisible}
          selection={selectedLyrics}
          onClose={handleCloseLyricSelection}
          onCreateImage={handleOpenImageCreator}
        />
        <HymnImageCreator
          visible={isImageCreatorVisible}
          selection={selectedLyrics}
          sections={lyricSections}
          entryMode={imageCreatorEntryMode}
          songTitle={song.title}
          songNumber={songNumber}
          englishTitle={song.artist}
          sourceType="hagerigna"
          onClose={handleCloseImageCreator}
        />
      </GlassBackground>
      </View>
    </GestureDetector>
  );
};

export default HagerignaDetail;
