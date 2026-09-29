/**
 * Sample React Native App
 * https://github.com/facebook/react-native
 *
 * @format
 */

import React, { useEffect, useState } from 'react';
import { NavigationContainer, getFocusedRouteNameFromRoute } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { Provider, useSelector, useDispatch } from 'react-redux';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AppState, StatusBar, Platform, Text, TextInput } from 'react-native';
import store, { RootState, loadTheme, loadFontSize, loadKeepDisplayOn, AppDispatch } from './src/store';
import { getNokiaFontName } from './src/utils/platformUtils';
import SongList from './src/components/SongList';
import SongDetail from './src/components/SongDetail';
import HagerignaList from './src/components/Hagerigna/HagerignaList';
import HagerignaDetail from './src/components/Hagerigna/HagerignaDetail';
import Settings from './src/components/Settings/Settings';
import MusicPlayer from './src/components/YoutubeLink/YouTubeLinks';
import FavoritesList from './src/components/Favorites/FavoritesList';
import SplashScreen from './src/components/SplashScreen';
import { syncService } from './src/services/syncService';
import { HagerignaHymn } from './src/services/hymnalService';
import Toast from 'react-native-toast-message';
import FontDebug from './src/components/FontDebug';
import SystemNavigationBar from 'react-native-system-navigation-bar';
import { notificationService } from './src/services/notificationService';
import { navigationRef } from './src/navigation/navigationRef';
import notifee, { EventType } from '@notifee/react-native';
import { useGlassTheme } from './src/components/glass/GlassBackground';
import GlassTabBar from './src/components/glass/GlassTabBar';
import KeepAwake from 'react-native-keep-awake';

// Force global default Nokia font for all Text and TextInput components
const _defaultNokiaFont = getNokiaFontName('regular');
if ((Text as any).defaultProps == null) (Text as any).defaultProps = {};
if ((Text as any).defaultProps.style == null) (Text as any).defaultProps.style = { fontFamily: _defaultNokiaFont };
else (Text as any).defaultProps.style = { ...(Text as any).defaultProps.style, fontFamily: _defaultNokiaFont };
if ((TextInput as any).defaultProps == null) (TextInput as any).defaultProps = {};
if ((TextInput as any).defaultProps.style == null) (TextInput as any).defaultProps.style = { fontFamily: _defaultNokiaFont };
else (TextInput as any).defaultProps.style = { ...(TextInput as any).defaultProps.style, fontFamily: _defaultNokiaFont };

export type RootStackParamList = {
  SongDetail: { song: { title: string; lyrics: string; englishTitle?: string; key?: string }; songNumber: number };
  SongList: undefined;
  HagerignaList: undefined;
  HagerignaDetail: {
    song: HagerignaHymn;
    songNumber: number;
  };
  FavoritesList: undefined;
};

const Stack = createNativeStackNavigator<RootStackParamList>();

const SongStack = () => (
  <Stack.Navigator 
    initialRouteName="SongList"
    screenOptions={{
      headerShown: false,
    }}
  >
    <Stack.Screen 
      name="SongList" 
      component={SongList}
    />
    <Stack.Screen 
      name="SongDetail" 
      component={SongDetail}
    />
  </Stack.Navigator>
);

const HagerignaStack = () => (
  <Stack.Navigator 
    initialRouteName="HagerignaList"
    screenOptions={{
      headerShown: false,
    }}
  >
    <Stack.Screen 
      name="HagerignaList" 
      component={HagerignaList}
    />
    <Stack.Screen 
      name="HagerignaDetail" 
      component={HagerignaDetail}
    />
  </Stack.Navigator>
);

const FavoritesStack = () => (
  <Stack.Navigator
    initialRouteName="FavoritesList"
    screenOptions={{
      headerShown: false,
    }}
  >
    <Stack.Screen
      name="FavoritesList"
      component={FavoritesList}
    />
    <Stack.Screen
      name="HagerignaDetail"
      component={HagerignaDetail}
    />
    <Stack.Screen
      name="SongDetail"
      component={SongDetail}
    />
  </Stack.Navigator>
);

const Tab = createBottomTabNavigator();
let startupSyncPromise: Promise<void> | null = null;

const hiddenTabRoutes = new Set(['SongDetail', 'HagerignaDetail']);

const getNestedTabBarStyle = (route: any) => {
  const focusedRoute = getFocusedRouteNameFromRoute(route);
  return hiddenTabRoutes.has(focusedRoute || '') ? { display: 'none' as const } : undefined;
};

const syncSongsOnOpen = async () => {
  if (startupSyncPromise) {
    return startupSyncPromise;
  }

  startupSyncPromise = syncService.checkForUpdates({ respectSyncInterval: false })
    .then((songsUpdated) => {
      if (songsUpdated) {
        Toast.show({
          type: 'success',
          text1: 'Songs updated',
        });
      }
    })
    .finally(() => {
      startupSyncPromise = null;
    });

  return startupSyncPromise;
};

const MainTabs = () => {
  const isDarkMode = useSelector((state: RootState) => state.theme.isDarkMode);

  // Force re-render when theme changes
  const themeKey = isDarkMode ? 'dark' : 'light';

  return (
      <Tab.Navigator 
        key={themeKey}
        tabBar={(props) => <GlassTabBar {...props} />}
        screenOptions={{
          headerShown: false,
        }}
      >
        <Tab.Screen
          name="Hymnals"
          component={SongStack}
          options={({ route }) => ({ tabBarStyle: getNestedTabBarStyle(route) })}
        />
        <Tab.Screen
          name="Hagerigna"
          component={HagerignaStack}
          options={({ route }) => ({ tabBarStyle: getNestedTabBarStyle(route) })}
        />
      <Tab.Screen
        name="Favorites"
        component={FavoritesStack}
        options={({ route }) => ({ tabBarStyle: getNestedTabBarStyle(route) })}
      />
        <Tab.Screen name="Music" component={MusicPlayer} />
        <Tab.Screen name="Settings" component={Settings} />
      </Tab.Navigator>
  );
};

const AppContent = () => {
  const isDarkMode = useSelector((state: RootState) => state.theme.isDarkMode);
  const keepDisplayOn = useSelector((state: RootState) => state.display.keepDisplayOn);
  const glass = useGlassTheme();
  const dispatch = useDispatch<AppDispatch>();
  const [showSplash, setShowSplash] = useState(true);

  useEffect(() => {
    // Load saved theme when app starts
    dispatch(loadTheme());
    dispatch(loadFontSize());
    dispatch(loadKeepDisplayOn());

    // Check for updates when app starts.
    syncSongsOnOpen();

    // Ensure daily reminder is scheduled
    notificationService.ensureDailyReminder().catch(() => {
      // Non-fatal; user can re-enable in settings.
    });

    // Handle notification events while app is in foreground
    const unsubscribe = notifee.onForegroundEvent(async ({ type, detail }) => {
      if (type === EventType.PRESS) {
        await notificationService.handleNotificationPress(detail.notification?.data);
      }
      if (type === EventType.DELIVERED) {
        await notificationService.scheduleNextDailyReminder();
      }
    });

    // Handle notification that launched the app
    notifee.getInitialNotification().then((initial) => {
      if (initial?.pressAction) {
        notificationService.handleNotificationPress(initial.notification?.data);
      }
    }).catch(() => {
      // Ignore.
    });

    return () => {
      unsubscribe();
    };
  }, [dispatch]);

  useEffect(() => {
    let previousState = AppState.currentState;
    const subscription = AppState.addEventListener('change', (nextState) => {
      const wasInBackground = previousState === 'background' || previousState === 'inactive';
      previousState = nextState;

      if (wasInBackground && nextState === 'active') {
        syncSongsOnOpen();
      }
    });

    return () => {
      subscription.remove();
    };
  }, []);

  // Log theme changes for debugging
  useEffect(() => {
    if (__DEV__) {
      console.log('Theme changed to:', isDarkMode ? 'dark' : 'light');
    }
  }, [isDarkMode]);

  // Keep Android system navigation bar in sync with app theme.
  useEffect(() => {
    if (Platform.OS !== 'android') {
      return;
    }

    const navColor = glass.base;
    const barMode = isDarkMode ? 'light' : 'dark';

    SystemNavigationBar.setNavigationColor(navColor, barMode, 'navigation').catch(() => {
      // Non-fatal: some devices/ROMs may restrict system bar styling.
    });
    SystemNavigationBar.setNavigationBarContrastEnforced(false).catch(() => {
      // Ignore when API level does not support it.
    });
  }, [glass.base, isDarkMode]);

  const handleSplashFinish = () => {
    setShowSplash(false);
  };

  // Toggle this to `true` while debugging fonts in development only
  const SHOW_FONT_DEBUG = __DEV__ && false;

  return (
    <>
      <StatusBar 
        barStyle={isDarkMode ? 'light-content' : 'dark-content'}
        backgroundColor={Platform.select({
          android: glass.base,
          ios: 'transparent'
        })}
        translucent={Platform.OS === 'android'}
      />
      {keepDisplayOn ? <KeepAwake /> : null}
      {showSplash ? (
        <SplashScreen onFinish={handleSplashFinish} />
      ) : SHOW_FONT_DEBUG ? (
        <FontDebug />
      ) : (
        <NavigationContainer
          ref={navigationRef}
          onReady={() => {
            notificationService.consumePendingNavigation().catch(() => {
              // Ignore.
            });
          }}
          theme={{
            dark: isDarkMode,
            colors: {
              primary: glass.accent,
              background: glass.base,
              card: glass.glass,
              text: glass.text,
              border: glass.border,
              notification: glass.accent,
            },
            fonts: {
              regular: {
                fontFamily: getNokiaFontName('bold'),
                fontWeight: 'bold' as const,
              },
              medium: {
                fontFamily: getNokiaFontName('bold'),
                fontWeight: 'bold' as const,
              },
              bold: {
                fontFamily: getNokiaFontName('bold'),
                fontWeight: 'bold' as const,
              },
              heavy: {
                fontFamily: getNokiaFontName('bold'),
                fontWeight: 'bold' as const,
              },
            },
          }}
        >
          <MainTabs key={isDarkMode ? 'dark' : 'light'} />
        </NavigationContainer>
      )}
      <Toast />
    </>
  );
};

const App = () => {
  return (
    <SafeAreaProvider>
      <GestureHandlerRootView style={{ flex: 1 }}>
        <Provider store={store}>
          <AppContent />
        </Provider>
      </GestureHandlerRootView>
    </SafeAreaProvider>
  );
};

export default App;
