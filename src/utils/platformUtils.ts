import { Platform, StatusBar, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useMemo } from 'react';

export const isAndroid = Platform.OS === 'android';
export const isIOS = Platform.OS === 'ios';

export const circularButtonShadow = (color: string, opacity = 0.3, radius = 8, offsetY = 4): ViewStyle => (
  Platform.OS === 'ios'
    ? { shadowColor: color, shadowOffset: { width: 0, height: offsetY }, shadowOpacity: opacity, shadowRadius: radius }
    : { elevation: 0, shadowOpacity: 0 }
);

export const getStatusBarHeight = () => {
  if (isAndroid) {
    return StatusBar.currentHeight || 0;
  }
  return 0; // iOS handles this automatically with safe area
};

export const getHeaderPaddingTop = () => {
  if (isAndroid) {
    return getStatusBarHeight() + 16; // status bar height + 16px padding
  }
  return 48; // iOS default with safe area
};

// Remove default Android ripple effect
export const getButtonStyle = () => ({
  android_ripple: null,
  style: {
    elevation: 0,
    shadowOpacity: 0,
    borderRadius: 8,
  },
});

// Remove gray border around rounded corners on Android
export const getCardStyle = () => ({
  elevation: 0,
  shadowOpacity: 0,
  borderWidth: 0,
  overflow: 'hidden' as const,
});

// Custom hook to get consistent tab bar height across all screens
export const useTabBarHeight = () => {
  const insets = useSafeAreaInsets();
  // Matches the custom floating glass tab bar: rail height + bottom inset/gap.
  const tabBarHeight = 70 + Math.max(insets.bottom, 8);

  // Calculate the bottom position for floating buttons
  // Button should be positioned above the tab bar with some padding
  const getFloatingButtonBottom = (additionalOffset: number = 0) => {
    // Position button above the tab bar with a consistent global offset.
    return tabBarHeight + 16 + additionalOffset;
  };

  return {
    tabBarHeight,
    getFloatingButtonBottom,
    safeAreaBottom: insets.bottom,
  };
};

// Hook to compute consistent bottom padding for scroll/list content
export const useBottomContentPadding = (minExtra: number = 24) => {
  const { tabBarHeight } = useTabBarHeight();
  return useMemo(() => tabBarHeight + minExtra, [tabBarHeight, minExtra]);
};

// Shared layout values for screens with a floating action button.
// The custom tab bar is absolutely positioned, so floating controls and list
// padding must reserve the tab bar height explicitly.
export const useFloatingButtonLayout = (
  buttonSize: number = 64,
  minExtraPadding: number = 24,
  buttonGapAboveTab: number = 20,
  listClearanceAboveButton: number = 12
) => {
  const { tabBarHeight } = useTabBarHeight();

  return useMemo(() => {
    const floatingButtonBottom = tabBarHeight + buttonGapAboveTab;
    const listBottomPadding = Math.max(
      minExtraPadding,
      tabBarHeight + buttonGapAboveTab + buttonSize + listClearanceAboveButton
    );
    return {
      floatingButtonBottom,
      listBottomPadding,
    };
  }, [buttonSize, minExtraPadding, buttonGapAboveTab, listClearanceAboveButton, tabBarHeight]);
};

/**
 * Get the correct Nokia font name based on platform and weight
 * This ensures fonts are properly loaded and prevents fallback to system fonts
 */
export const getNokiaFontName = (weight: 'bold' | 'regular' | 'light' | 'ultraLight' | 'extraBold' = 'bold'): string => {
  // Return platform-specific font identifiers.
  // - Android: use the exact asset filename (without extension) present under android/app/src/main/assets/fonts
  // - iOS: prefer the readable font name that iOS expects (PostScript / display name)
  const androidMap: Record<string, string> = {
    regular: 'NOKIAPUREHEADLINE_RG',
    bold: 'Nokia Pure Headline Bold',
    light: 'NokiaPureHeadline_Lt',
    ultraLight: 'Nokia Pure Headline Ultra Light',
    extraBold: 'Nokia Pure Headline Bold',
  };

  const iosMap: Record<string, string> = {
    regular: 'Nokia Pure Headline',
    bold: 'Nokia Pure Headline Bold',
    light: 'Nokia Pure Headline Lt',
    ultraLight: 'Nokia Pure Headline Ultra Light',
    extraBold: 'Nokia Pure Headline Bold',
  };

  return isAndroid ? androidMap[weight] || androidMap.bold : iosMap[weight] || iosMap.bold;
};

/**
 * Get default font family style object to force Nokia font
 * Use this to ensure text always uses Nokia font and doesn't fall back to system fonts
 */
export const getDefaultFontStyle = (weight: 'bold' | 'regular' | 'light' | 'ultraLight' | 'extraBold' = 'bold') => {
  return {
    fontFamily: getNokiaFontName(weight),
  };
};
