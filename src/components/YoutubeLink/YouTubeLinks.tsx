import { embeddedVideoNavigation } from '../../utils/embeddedVideoNavigation';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import {
  View,
  Text,
  TouchableOpacity,
  FlatList,
  Image,
  ActivityIndicator,
  RefreshControl,
  useWindowDimensions,
  Platform,
  Pressable,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import NetInfo from '@react-native-community/netinfo';
import {
  MusicalNoteIcon,
  PlayIcon,
  PauseIcon,
} from 'react-native-heroicons/outline';
import { useBottomContentPadding } from '../../utils/platformUtils';
import tw from '../../../tailwind';
import YoutubePlayer from 'react-native-youtube-iframe';
import { youtubeService, YouTubeLink } from '../../services/youtubeService';
import { GlassBackground, GlassGradientBorder, glassSurface, useGlassTheme } from '../glass/GlassBackground';

const MusicPlayer = ({ embedded = false }: { embedded?: boolean }) => {
  const glass = useGlassTheme();
  const insets = useSafeAreaInsets();
  const headerTopPadding = embedded ? 18 : Platform.OS === 'android' ? Math.max(insets.top + 8, 18) : Math.max(insets.top + 8, 16);
  const contentBottomPadding = useBottomContentPadding(24);
  const { width } = useWindowDimensions();

  const [links, setLinks] = useState<YouTubeLink[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [playerError, setPlayerError] = useState<string | null>(null);
  const wasOnlineRef = useRef<boolean | null>(null);
  const hasLoadedRef = useRef(false);
  const selectedIdRef = useRef<string | null>(null);
  selectedIdRef.current = selectedId;

  const [compact, setCompact] = useState(false);
  const [playing, setPlaying] = useState(false);
  const scrollOffset = useRef(0);
  const listRef = useRef<FlatList<YouTubeLink>>(null);
  const expandVideo = () => { setCompact(false); listRef.current?.scrollToOffset({ offset: 0, animated: true }); };
  // Resize the preview window, never the iframe viewport or its controls.
  const playerWidth = Math.max(200, Math.min(width - 72, 640));
  const playerHeight = Math.max(200, Math.round(playerWidth * .56));
  const previewWidth = compact ? Math.min(160, width * .42) : playerWidth;
  const previewHeight = compact ? Math.round(previewWidth * .56) : playerHeight;
  const playInsideApp = () => { expandVideo(); setPlaying(true); };

  const selectedLink = useMemo(
    () => links.find((link) => link.id === selectedId) ?? links[0],
    [links, selectedId]
  );

  useEffect(() => {
    if (links.length === 0) {
      return;
    }
    if (!selectedId || !links.some((link) => link.id === selectedId)) {
      setSelectedId(links[0].id);
    }
    setPlayerError(null);
  }, [links, selectedId]);

  useEffect(() => { setPlaying(false); }, [selectedId]);

  const fetchLinks = useCallback(
    async (isRefresh = false, silent = false) => {
      try {
        if (silent) {
          // Keep the current list visible while checking for new videos.
        } else if (isRefresh) {
          setRefreshing(true);
        } else {
          setLoading(true);
        }

        setError(null);

        const cached = await youtubeService.getCachedLinks();
        if (!isRefresh && cached && cached.length > 0) {
          setLinks(cached);
        }

        const netState = await NetInfo.fetch();
        const isOnline = Boolean(netState.isConnected && netState.isInternetReachable !== false);

        let resolved = cached ?? [];

        if (isOnline) {
          const fetched = await youtubeService.getLinks();
          if (fetched.length > 0) {
            resolved = fetched;
            setLinks(fetched);
          }
        } else if (cached && cached.length > 0) {
          setError('Offline: showing cached videos.');
        }

        if (resolved.length === 0) {
          setError(isOnline ? 'No videos available yet.' : 'No internet connection and no cached videos.');
          setSelectedId(null);
          return;
        }

        const hasCurrent = selectedIdRef.current ? resolved.some((link) => link.id === selectedIdRef.current) : false;
        if (!hasCurrent) {
          const dailyRandom = await youtubeService.getDailyRandomLink(resolved);
          if (dailyRandom) {
            setSelectedId(dailyRandom.id);
          }
        }
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    []
  );

  useFocusEffect(useCallback(() => {
    const silent = hasLoadedRef.current;
    hasLoadedRef.current = true;
    fetchLinks(false, silent).catch(() => setLoading(false));
  }, [fetchLinks]));

  useEffect(() => {
    const unsubscribe = NetInfo.addEventListener((state) => {
      const isOnline = Boolean(state.isConnected && state.isInternetReachable !== false);
      const wasOnline = wasOnlineRef.current;

      // Sync once when connection is regained.
      if (wasOnline === false && isOnline) {
        fetchLinks(true);
      }

      wasOnlineRef.current = isOnline;
    });

    return () => {
      unsubscribe();
    };
  }, [fetchLinks]);

  const dynamicStyles = {
    card: [
      tw`rounded-3xl`,
      glassSurface(glass, true),
    ],
    title: [tw`text-base font-nokia-bold`, { color: glass.text }],
    subtitle: [tw`text-sm font-nokia-bold`, { color: glass.mutedText }],
    meta: [tw`text-xs font-nokia-bold`, { color: glass.mutedText }],
  };

  const renderPinnedTop = () => (
    <View style={[tw`px-5 pb-4`, { paddingTop: headerTopPadding }]}>
      <View style={[tw`flex-row items-center mb-4`, compact ? { height: 0, marginBottom: 0, overflow: 'hidden' } : null]}>
        <MusicalNoteIcon size={28} color={glass.accent} />
        <Text style={[tw`text-2xl font-nokia-bold ml-3`, { color: glass.text }]}>
          Music Videos
        </Text>
      </View>

      {loading && links.length === 0 ? (
        <View style={tw`py-10 items-center`}>
          <ActivityIndicator size="large" color={tw.color('accent-6')} />
        </View>
      ) : selectedLink ? (
        <View style={[dynamicStyles.card, tw`p-4`, compact ? { flexDirection: 'row-reverse', alignItems: 'center', gap: 12 } : null]}>
          <GlassGradientBorder radius={24} />
          <View style={compact ? { flex: 1 } : undefined}>
            <Text style={[dynamicStyles.title, compact ? null : tw`mb-3`]} numberOfLines={1}>{selectedLink.title}</Text>
            {compact ? <TouchableOpacity accessibilityRole="button" accessibilityLabel={playing ? 'Pause video' : 'Play video inside app'} onPress={() => setPlaying((value) => !value)} style={{ width: 48, height: 48, borderRadius: 24, marginTop: 6, backgroundColor: glass.accent, alignItems: 'center', justifyContent: 'center' }}>{playing ? <PauseIcon size={26} color="#FFFFFF" /> : <PlayIcon size={26} color="#FFFFFF" />}</TouchableOpacity> : null}
          </View>
          <View style={tw`items-center`}>
            <View style={[tw`overflow-hidden rounded-xl bg-black`, { width: previewWidth, height: previewHeight }]}>
              <View style={{ width: playerWidth, height: playerHeight, marginLeft: -(playerWidth - previewWidth) / 2, marginTop: -(playerHeight - previewHeight) / 2 }}>
              <YoutubePlayer
                key={selectedLink.id}
                height={playerHeight}
                width={playerWidth}
                play={playing}
                onChangeState={(state: string) => {
                  if (state === 'playing') setPlaying(true);
                  else if (state === 'paused' || state === 'ended') setPlaying(false);
                }}
                videoId={selectedLink.videoId}
                forceAndroidAutoplay
                webViewProps={{
                  mediaPlaybackRequiresUserAction: false,
                  allowsInlineMediaPlayback: true,
                  originWhitelist: ['*'],
                  setSupportMultipleWindows: false,
                  onOpenWindow: () => playInsideApp(),
                  onShouldStartLoadWithRequest: (request: { url: string }) => {
                    const action = embeddedVideoNavigation(request.url);
                    if (action === 'play') playInsideApp();
                    return action === 'allow';
                  },
                }}
                initialPlayerParams={{
                  controls: true,
                  rel: false,
                  modestbranding: true,
                  iv_load_policy: 3,
                }}
                onError={(playerErr: string) => {
                  if (playerErr === 'video_not_found') {
                    setPlayerError('This video is unavailable.');
                    return;
                  }
                  if (playerErr === 'embed_not_allowed') {
                    setPlayerError('This video cannot be embedded (YouTube error 153). Please pick another video.');
                    return;
                  }
                  setPlayerError('Unable to load this video. Please try another one.');
                }}
              />
              </View>
              {compact ? <Pressable accessibilityRole="button" accessibilityLabel="Expand playing video" onPress={expandVideo} style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 }} /> : null}
            </View>
          </View>
          {playerError ? (
            <Text style={tw`mt-3 text-xs font-nokia-bold text-red-500`}>
              {playerError}
            </Text>
          ) : null}
          {!compact && selectedLink.channelTitle ? (
            <Text style={[dynamicStyles.subtitle, tw`mt-3`]} numberOfLines={1}>
              {selectedLink.channelTitle}
            </Text>
          ) : null}
        </View>
      ) : (
        <View style={[dynamicStyles.card, tw`p-6 items-center`]}>
          <GlassGradientBorder radius={24} />
          <Text style={dynamicStyles.subtitle}>No videos yet.</Text>
        </View>
      )}

      {error ? (
        <View style={tw`mt-4`}>
          <Text style={tw`text-sm font-nokia-bold text-red-500`}>{error}</Text>
        </View>
      ) : null}
    </View>
  );

  const renderListHeader = () => (
    <View style={tw`px-5 pt-2 pb-2`}>
      <Text style={dynamicStyles.subtitle}>All Videos</Text>
    </View>
  );

  const renderItem = ({ item }: { item: YouTubeLink }) => {
    const isActive = item.id === selectedLink?.id;
    return (
      <TouchableOpacity
        onPress={() => {
          setPlayerError(null);
          setPlaying(false);
          setSelectedId(item.id);
          expandVideo();
        }}
        style={[
          tw`flex-row items-center mx-5 mb-3 p-3 rounded-2xl`,
          glassSurface(glass, isActive),
          isActive ? { borderWidth: 1, borderColor: glass.accent, shadowColor: glass.accent, shadowOpacity: 0.24 } : null,
        ]}
        activeOpacity={0.8}
      >
        <GlassGradientBorder radius={16} />
        <View style={tw`relative`}>
          {item.thumbnailUrl ? (
            <Image
              source={{ uri: item.thumbnailUrl }}
              style={tw`w-24 h-16 rounded-lg`}
              resizeMode="cover"
            />
          ) : (
            <View style={tw`w-24 h-16 rounded-lg bg-gray-200 items-center justify-center`}>
              <PlayIcon size={20} color={glass.accent} />
            </View>
          )}
          {item.duration ? (
            <View style={tw`absolute bottom-1 right-1 bg-black/70 px-1.5 py-0.5 rounded-md`}>
              <Text style={tw`text-[10px] text-white font-nokia-bold`}>{item.duration}</Text>
            </View>
          ) : null}
        </View>
        <View style={tw`ml-3 flex-1`}>
          <Text style={[dynamicStyles.title, tw`text-sm`]} numberOfLines={2}>
            {item.title}
          </Text>
          {item.channelTitle ? (
            <Text style={[dynamicStyles.meta, tw`mt-1`]} numberOfLines={1}>
              {item.channelTitle}
            </Text>
          ) : null}
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <GlassBackground>
      <SafeAreaView style={tw`flex-1`} edges={['left', 'right']}>
        {renderPinnedTop()}
        <FlatList
          ref={listRef}
          scrollEventThrottle={32}
          onScroll={({ nativeEvent }) => {
            const offset = nativeEvent.contentOffset.y;
            if (offset > 50 && offset - scrollOffset.current > 6) setCompact(true);
            scrollOffset.current = offset;
          }}
          data={links}
          keyExtractor={(item) => item.id}
          renderItem={renderItem}
          ListHeaderComponent={renderListHeader}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: contentBottomPadding }}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => fetchLinks(true)}
              tintColor={glass.accent}
            />
          }
          ListEmptyComponent={
            !loading ? (
              <View style={tw`px-5 pb-10`}>
                <Text style={dynamicStyles.subtitle}>No videos available yet.</Text>
              </View>
            ) : null
          }
        />
      </SafeAreaView>
    </GlassBackground>
  );
};

export default MusicPlayer;
