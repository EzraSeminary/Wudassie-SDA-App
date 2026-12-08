import React, { useState, useEffect, useMemo, useRef } from 'react';
import { View, Text, TouchableWithoutFeedback, TouchableOpacity, Share, Animated, Platform } from 'react-native';
import { RouteProp, useRoute, useNavigation, useFocusEffect } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useSelector, useDispatch } from 'react-redux';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { RootState, AppDispatch } from '../store';
import { RootStackParamList } from '../../App';
import { ArrowLeftIcon, ArrowsPointingOutIcon, EllipsisVerticalIcon, ArrowUpTrayIcon } from 'react-native-heroicons/outline';
import { HeartIcon as SolidHeartIcon, HashtagIcon as SolidHashtagIcon } from 'react-native-heroicons/solid';
import { HeartIcon as OutlineHeartIcon } from 'react-native-heroicons/outline';
import { loadFavorites, toggleFavorite } from '../store/favoritesSlice';
import FontSizePopup from './CustomBottomSheet';
import NumpadModal from './NumpadModal';
import FullScreenVerse from './FullScreenVerse';
import MoreMenu from './MoreMenu';
import SheetMusicViewer from './SheetMusicViewer';
import AudioPlayer from './AudioPlayer';
import SelectableLyrics, { getLyricSections, LyricSelection } from './SelectableLyrics';
import LyricSelectionSheet from './LyricSelectionSheet';
import HymnImageCreator from './HymnImageCreator';
import SuggestEditSheet from './SuggestEditSheet';
import { hymnalService, SDAHymn } from '../services/hymnalService';
import tw from '../../tailwind';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { runOnJS } from 'react-native-reanimated';
import { circularButtonShadow, useFloatingButtonLayout, getDefaultFontStyle, getStatusBarHeight } from '../utils/platformUtils';
import { buildSongShareMessage } from '../utils/shareUtils';
import { GlassBackground, GlassGradientBorder, glassSurface, glassTextShadow, useGlassTheme } from './glass/GlassBackground';

type SongDetailRouteProp = RouteProp<RootStackParamList, 'SongDetail'>;
type SongDetailNavigationProp = NativeStackNavigationProp<RootStackParamList, 'SongDetail'>;

const SCROLL_THRESHOLD = 55;

const mapSdaSongForDetail = (item: SDAHymn, fallbackNumber: number) => ({
  title: item.newHymnalTitle || item.title || item.oldHymnalTitle || `Song ${item.number ?? fallbackNumber}`,
  englishTitle: item.englishTitleOld || '',
  lyrics: item.newHymnalLyrics || item.lyrics || item.oldHymnalLyrics || '',
  key: item.key || '',
});

const findSdaSongByNumber = (items: SDAHymn[], number: number) =>
  items.find((item) => item.number === number) || items[number - 1];

const SongDetail = () => {
  const { floatingButtonBottom, listBottomPadding } = useFloatingButtonLayout();
  const insets = useSafeAreaInsets();
  const route = useRoute<SongDetailRouteProp>();
  const navigation = useNavigation<SongDetailNavigationProp>();
  const { song, songNumber } = route.params;
  const fontSize = useSelector((state: RootState) => state.fontSize.fontSize);
  const glass = useGlassTheme();
  const topInset = Platform.OS === 'android'
    ? Math.max(insets.top, getStatusBarHeight())
    : insets.top;
  const { favoriteIds = [], isLoaded: favoritesLoaded = false } = useSelector((state: RootState) => state.favorites) || {};
  const dispatch: AppDispatch = useDispatch();

  const scrollY = useRef(new Animated.Value(0)).current;

  const [isFullScreen, setIsFullScreen] = useState(false);
  const [isFontSizePopupVisible, setIsFontSizePopupVisible] = useState(false);
  const [isNumpadVisible, setIsNumpadVisible] = useState(false);
  const [isMoreMenuVisible, setIsMoreMenuVisible] = useState(false);
  const [isSheetMusicVisible, setIsSheetMusicVisible] = useState(false);
  const [isAudioVisible, setIsAudioVisible] = useState(false);
  const [isSuggestEditVisible, setIsSuggestEditVisible] = useState(false);
  const [selectedLyrics, setSelectedLyrics] = useState<LyricSelection | null>(null);
  const [isLyricSelectionVisible, setIsLyricSelectionVisible] = useState(false);
  const [isImageCreatorVisible, setIsImageCreatorVisible] = useState(false);
  const [imageCreatorEntryMode, setImageCreatorEntryMode] = useState<'section' | 'all'>('section');
  const [fullSongData, setFullSongData] = useState<SDAHymn | null>(null);
  const [allSongs, setAllSongs] = useState<SDAHymn[]>([]);
  const displayedKeySignature = fullSongData?.key || song.key || '';
  const lyricSections = useMemo(() => getLyricSections(song.lyrics), [song.lyrics]);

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

  // Generate consistent ID for hymnal songs
  const hymnalSongId = `hymnal-${songNumber}`;
  const isFavorite = favoriteIds.includes(hymnalSongId);

  useEffect(() => {
    if (!favoritesLoaded) {
      dispatch(loadFavorites());
    }
  }, [dispatch, favoritesLoaded]);

  useEffect(() => {
    const fetchFullSongData = async () => {
      try {
        const cachedSongs = allSongs.length > 0 ? allSongs : await hymnalService.getImmediateSDAHymns();
        const foundSong = findSdaSongByNumber(cachedSongs, songNumber) ?? cachedSongs.find(
          (item) => item.newHymnalTitle === song.title || item.title === song.title || item.oldHymnalTitle === song.title
        ) ?? null;
        setFullSongData(foundSong);
      } catch (error) {
        console.error('Error fetching full song data:', error);
      }
    };
    fetchFullSongData();
  }, [allSongs, song.title, songNumber]);

  useEffect(() => {
    const loadSongs = async () => {
      const immediateSongs = await hymnalService.getImmediateSDAHymns();
      setAllSongs(immediateSongs);
    };

    loadSongs();
  }, []);

  useFocusEffect(
    React.useCallback(() => {
      let isActive = true;

      const reloadSongs = async () => {
        try {
          const latestSongs = await hymnalService.getImmediateSDAHymns();
          if (!isActive || latestSongs.length === 0) {
            return;
          }

          setAllSongs(latestSongs);
          const latestSong = findSdaSongByNumber(latestSongs, songNumber)
            || latestSongs.find((item) =>
              item.newHymnalTitle === song.title ||
              item.title === song.title ||
              item.oldHymnalTitle === song.title
            );

          if (latestSong) {
            setFullSongData(latestSong);
          }
        } catch (error) {
          if (__DEV__) {
            console.error('Error reloading SDA song on focus:', error);
          }
        }
      };

      reloadSongs();

      return () => {
        isActive = false;
      };
    }, [song.title, songNumber]),
  );

  const handleOpenPopup = () => setIsFontSizePopupVisible(true);
  const handleClosePopup = () => setIsFontSizePopupVisible(false);
  const handleOpenNumpad = () => setIsNumpadVisible(true);
  const handleCloseNumpad = () => setIsNumpadVisible(false);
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

  const handleToggleFavorite = () => {
    dispatch(toggleFavorite(hymnalSongId, song.title));
  };

  const handleShare = async () => {
    try {
      const shareText = buildSongShareMessage({
        songNumber,
        title: song.title,
        lyrics: song.lyrics,
      });
      await Share.share({ message: shareText, title: song.title });
    } catch (error) {
      console.error('Error sharing song:', error);
    }
  };

  const totalSongs = allSongs.length;

  const handleBackPress = () => navigation.goBack();

  const handleGoToSong = (songNum: number) => {
    setIsNumpadVisible(false);
    const nextSong = findSdaSongByNumber(allSongs, songNum);
    if (!nextSong) {
      return;
    }

    const newSong = mapSdaSongForDetail(nextSong, songNum);

    navigation.navigate('SongDetail', { song: newSong, songNumber: songNum });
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
    handleGoToSong(newSongNum);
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
    subtitle: [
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

  return (
    <GestureDetector gesture={panGesture}>
      <View collapsable={false} style={{ flex: 1 }}>
      <GlassBackground>
        <SafeAreaView style={tw`flex-1`} edges={['left', 'right']}>
          {/* Top bar */}
          <View style={[dynamicStyles.header, { marginTop: Math.max(topInset + 8, 12) }]}>
            <View style={tw`flex-row items-center flex-1 min-w-0`}>
              <TouchableWithoutFeedback onPress={handleBackPress}>
                <View style={tw`p-2`}>
                  <ArrowLeftIcon size={24} color={accentColor} />
                </View>
              </TouchableWithoutFeedback>
              {displayedKeySignature ? (
                <View
                  style={[
                    tw`ml-1 px-3 py-2 rounded-2xl flex-row items-center`,
                    { backgroundColor: `${accentColor}1F` },
                  ]}
                >
                  <Text
                    style={[
                      tw`font-nokia-bold text-sm`,
                      getDefaultFontStyle('bold'),
                      { color: accentColor },
                    ]}
                    numberOfLines={1}
                  >
                    {displayedKeySignature}
                  </Text>
                </View>
              ) : null}
            </View>
            <View style={tw`flex-row items-center`}>
              <TouchableOpacity onPress={handleToggleFavorite} style={tw`p-2`}>
                {isFavorite ? (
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

          {/* Animated track info: number box + title + subtitle */}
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

                {/* Animated subtitle — fades out and collapses on scroll */}
                {song.englishTitle ? (
                  <Animated.View
                    style={{
                      opacity: subtitleOpacity,
                      maxHeight: subtitleMaxHeight,
                      overflow: 'hidden',
                    }}
                  >
                    <View style={tw`flex-row items-center mt-0.5`}>
                      <View style={tw`w-1 h-4 rounded-full bg-accent-6 mr-2`} />
                      <Text style={dynamicStyles.subtitle} numberOfLines={1}>
                        {song.englishTitle}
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
            contentContainerStyle={{
              padding: 16,
              paddingBottom: listBottomPadding,
            }}
            onScroll={Animated.event(
              [{ nativeEvent: { contentOffset: { y: scrollY } } }],
              { useNativeDriver: false },
            )}
            scrollEventThrottle={16}
          >
            <View style={[tw`rounded-3xl px-5 py-6`, glassSurface(glass, true)]}>
              <GlassGradientBorder radius={24} />
              <SelectableLyrics
                text={song.lyrics}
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

        <FullScreenVerse
          song={song}
          isVisible={isFullScreen}
          onClose={() => setIsFullScreen(false)}
        />

        <FontSizePopup visible={isFontSizePopupVisible} onClose={handleClosePopup} previewText={song.title} />
        <NumpadModal
          visible={isNumpadVisible}
          onClose={handleCloseNumpad}
          onJumpToSong={handleGoToSong}
          maxSongs={totalSongs}
          title="Hymnal"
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
        <SuggestEditSheet
          visible={isSuggestEditVisible}
          onClose={handleCloseSuggestEdit}
          hymnalType="sda"
          hymn={fullSongData || {
            id: hymnalSongId,
            title: song.title,
            lyrics: song.lyrics,
            number: songNumber,
            newHymnalTitle: song.title,
            newHymnalLyrics: song.lyrics,
            englishTitleOld: song.englishTitle,
            key: song.key,
          }}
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
          englishTitle={song.englishTitle}
          sourceType="hymnal"
          onClose={handleCloseImageCreator}
        />
      </GlassBackground>
      </View>
    </GestureDetector>
  );
};

export default SongDetail;
