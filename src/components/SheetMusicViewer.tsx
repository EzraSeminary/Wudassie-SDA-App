import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';
import { ArrowDownTrayIcon, ChevronLeftIcon, ChevronRightIcon, XMarkIcon } from 'react-native-heroicons/outline';
import { useSelector } from 'react-redux';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Gesture, GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { RootState } from '../store';
import tw from '../../tailwind';
import { getDefaultFontStyle } from '../utils/platformUtils';
import { prepareImageExport, showImageExportSuccess } from '../utils/hymnImageExporter';
import { saveSheetMusicPages } from '../utils/sheetMusicDownloads';

interface SheetMusicViewerProps {
  visible: boolean;
  onClose: () => void;
  images: string[];
  title?: string;
}

const MIN_SCALE = 1;
const MAX_SCALE = 8;

interface ZoomableSheetImageProps {
  imageUri: string;
  imageWidth: number;
  imageHeight: number;
  onLoadStart: () => void;
  onLoadEnd: () => void;
}

const ZoomableSheetImage: React.FC<ZoomableSheetImageProps> = ({
  imageUri,
  imageWidth,
  imageHeight,
  onLoadStart,
  onLoadEnd,
}) => {
  const [viewport, setViewport] = useState({ width: imageWidth, height: imageHeight });
  const scale = useSharedValue(1);
  const savedScale = useSharedValue(1);
  const translateX = useSharedValue(0);
  const translateY = useSharedValue(0);
  const startX = useSharedValue(0);
  const startY = useSharedValue(0);

  const resetZoom = () => {
    'worklet';
    scale.value = withTiming(1, { duration: 180 });
    savedScale.value = 1;
    translateX.value = withTiming(0, { duration: 180 });
    translateY.value = withTiming(0, { duration: 180 });
    startX.value = 0;
    startY.value = 0;
  };

  useEffect(() => {
    scale.value = withTiming(1, { duration: 180 });
    savedScale.value = 1;
    translateX.value = withTiming(0, { duration: 180 });
    translateY.value = withTiming(0, { duration: 180 });
    startX.value = 0;
    startY.value = 0;
  }, [imageUri, savedScale, scale, startX, startY, translateX, translateY]);

  const pinchGesture = Gesture.Pinch()
    .onStart(() => {
      savedScale.value = scale.value;
    })
    .onUpdate((event) => {
      const nextScale = Math.min(
        MAX_SCALE,
        Math.max(MIN_SCALE, savedScale.value * event.scale),
      );
      const ratio = nextScale / scale.value;
      const focalX = event.focalX - viewport.width / 2;
      const focalY = event.focalY - viewport.height / 2;
      const maxX = (viewport.width * (nextScale - 1)) / 2;
      const maxY = (viewport.height * (nextScale - 1)) / 2;
      translateX.value = Math.min(maxX, Math.max(-maxX, translateX.value * ratio + focalX * (1 - ratio)));
      translateY.value = Math.min(maxY, Math.max(-maxY, translateY.value * ratio + focalY * (1 - ratio)));
      scale.value = nextScale;

      if (nextScale <= MIN_SCALE) {
        translateX.value = 0;
        translateY.value = 0;
        return;
      }
    })
    .onEnd(() => {
      savedScale.value = scale.value;

      if (scale.value <= 1.02) {
        resetZoom();
        return;
      }

      const maxX = (viewport.width * (scale.value - 1)) / 2;
      const maxY = (viewport.height * (scale.value - 1)) / 2;
      translateX.value = withTiming(Math.min(maxX, Math.max(-maxX, translateX.value)), { duration: 120 });
      translateY.value = withTiming(Math.min(maxY, Math.max(-maxY, translateY.value)), { duration: 120 });
    });

  const panGesture = Gesture.Pan()
    .minDistance(5)
    .maxPointers(1)
    .onBegin(() => {
      startX.value = translateX.value;
      startY.value = translateY.value;
    })
    .onUpdate((event) => {
      if (scale.value <= 1) {
        return;
      }

      const maxX = (viewport.width * (scale.value - 1)) / 2;
      const maxY = (viewport.height * (scale.value - 1)) / 2;
      translateX.value = Math.min(maxX, Math.max(-maxX, startX.value + event.translationX));
      translateY.value = Math.min(maxY, Math.max(-maxY, startY.value + event.translationY));
    });

  const doubleTapGesture = Gesture.Tap()
    .numberOfTaps(2)
    .maxDuration(250)
    .onEnd(() => {
      if (scale.value > 1) {
        resetZoom();
        return;
      }

      scale.value = withTiming(2, { duration: 180 });
      savedScale.value = 2;
    });

  const composedGesture = Gesture.Simultaneous(pinchGesture, panGesture, doubleTapGesture);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: translateX.value },
      { translateY: translateY.value },
      { scale: scale.value },
    ],
  }));

  return (
    <GestureDetector gesture={composedGesture}>
      <View collapsable={false} onLayout={(event) => {
        const { width, height } = event.nativeEvent.layout;
        setViewport((current) => current.width === width && current.height === height ? current : { width, height });
      }} style={tw`flex-1 items-center justify-center overflow-hidden`}>
        <Animated.Image
          source={{ uri: imageUri }}
          resizeMode="contain"
          onLoadStart={onLoadStart}
          onLoad={onLoadEnd}
          onError={onLoadEnd}
          style={[
            {
              width: viewport.width,
              height: viewport.height,
            },
            animatedStyle,
          ]}
        />
      </View>
    </GestureDetector>
  );
};

const SheetMusicViewer: React.FC<SheetMusicViewerProps> = ({
  visible,
  onClose,
  images,
  title,
}) => {
  const isDarkMode = useSelector((state: RootState) => state.theme.isDarkMode);
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const [currentIndex, setCurrentIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savedCount, setSavedCount] = useState(0);

  useEffect(() => {
    if (!visible) {
      return;
    }

    setCurrentIndex(0);
    setLoading(true);
  }, [images, visible]);

  const handlePrevious = () => {
    if (currentIndex <= 0) {
      return;
    }

    setCurrentIndex((prev) => prev - 1);
    setLoading(true);
  };

  const handleNext = () => {
    if (currentIndex >= images.length - 1) {
      return;
    }

    setCurrentIndex((prev) => prev + 1);
    setLoading(true);
  };

  const saveAllPages = async () => {
    if (saving) return;
    setSaving(true);
    setSavedCount(0);
    try {
      if (!await prepareImageExport(images.length)) return;
      await saveSheetMusicPages(images, title, setSavedCount);
      showImageExportSuccess(images.length);
    } catch (error: any) {
      Alert.alert('Could not save sheet music', error?.message ?? 'Please try again.');
    } finally {
      setSaving(false);
    }
  };

  if (!visible || images.length === 0) {
    return null;
  }

  const currentImage = images[currentIndex];
  const imageWidth = Math.max(260, width - 24);
  const imageHeight = Math.max(320, height * 0.68);
  const buttonHitSlop = { top: 14, bottom: 14, left: 14, right: 14 };

  return (
    <Modal
      visible={visible}
      animationType="fade"
      transparent
      onRequestClose={onClose}
    >
      <GestureHandlerRootView style={tw`flex-1 bg-black/95`}>
        <SafeAreaView style={tw`flex-1`}>
          <View
            style={[
              tw`flex-row items-center justify-between px-5 py-4`,
              { paddingTop: Math.max(insets.top, 16) },
            ]}
          >
            <View style={tw`flex-1 pr-4`}>
              {title ? (
                <Text
                  style={[
                    tw`text-lg text-white font-nokia-bold`,
                    getDefaultFontStyle('bold'),
                  ]}
                  numberOfLines={1}
                >
                  {title}
                </Text>
              ) : null}
              <Text
                style={[
                  tw`text-sm mt-1 text-gray-300`,
                  getDefaultFontStyle('regular'),
                ]}
              >
                {saving ? `Saving ${savedCount} of ${images.length} pages…` : `${currentIndex + 1} of ${images.length} • Pinch to zoom, drag to move`}
              </Text>
            </View>
            <TouchableOpacity accessibilityRole="button" accessibilityLabel="Save sheet music to device" onPress={saveAllPages} disabled={saving} hitSlop={buttonHitSlop} style={tw`p-3`}>
              {saving ? <ActivityIndicator size="small" color="#FFFFFF" /> : <ArrowDownTrayIcon size={27} color="#FFFFFF" />}
            </TouchableOpacity>
            <TouchableOpacity onPress={onClose} hitSlop={buttonHitSlop} style={tw`p-3 -mr-2`}>
              <XMarkIcon size={28} color="#FFFFFF" />
            </TouchableOpacity>
          </View>

          <View style={tw`flex-1 px-3 pb-4`}>
            <View
              style={[
                tw`flex-1 rounded-3xl items-center justify-center ${isDarkMode ? 'bg-dark-primary-10' : 'bg-gray-900'}`,
              ]}
            >
              {loading ? (
                <ActivityIndicator
                  size="large"
                  color="#EA9215"
                  style={tw`absolute z-10`}
                />
              ) : null}

              <ZoomableSheetImage
                imageUri={currentImage}
                imageWidth={imageWidth}
                imageHeight={imageHeight}
                onLoadStart={() => setLoading(true)}
                onLoadEnd={() => setLoading(false)}
              />
            </View>
          </View>

          <View style={tw`px-5 pb-6`}>
            <View style={tw`flex-row justify-between items-center`}>
              <TouchableOpacity
                onPress={handlePrevious}
                disabled={currentIndex === 0}
                hitSlop={buttonHitSlop}
                style={[
                  tw`p-4 rounded-full ${isDarkMode ? 'bg-dark-primary-8' : 'bg-gray-800'}`,
                  currentIndex === 0 && tw`opacity-50`,
                ]}
              >
                <ChevronLeftIcon
                  size={24}
                  color={currentIndex === 0 ? '#666666' : '#FFFFFF'}
                />
              </TouchableOpacity>

              <View style={tw`flex-row px-4`}>
                {images.map((_, index) => (
                  <View
                    key={index}
                    style={[
                      tw`w-2 h-2 rounded-full mx-1`,
                      index === currentIndex
                        ? tw`bg-accent-6`
                        : tw`${isDarkMode ? 'bg-dark-primary-6' : 'bg-gray-600'}`,
                    ]}
                  />
                ))}
              </View>

              <TouchableOpacity
                onPress={handleNext}
                disabled={currentIndex === images.length - 1}
                hitSlop={buttonHitSlop}
                style={[
                  tw`p-4 rounded-full ${isDarkMode ? 'bg-dark-primary-8' : 'bg-gray-800'}`,
                  currentIndex === images.length - 1 && tw`opacity-50`,
                ]}
              >
                <ChevronRightIcon
                  size={24}
                  color={currentIndex === images.length - 1 ? '#666666' : '#FFFFFF'}
                />
              </TouchableOpacity>
            </View>
          </View>
        </SafeAreaView>
      </GestureHandlerRootView>
    </Modal>
  );
};

export default SheetMusicViewer;
