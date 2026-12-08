/**
 * @format
 */

import {AppRegistry, NativeModules} from 'react-native';
// Run font setup first so defaultProps are applied before other modules import Text
import './setupFonts';
import App from './App';
import {name as appName} from './app.json';
import notifee, { EventType } from '@notifee/react-native';
import { notificationService } from './src/services/notificationService';

AppRegistry.registerComponent(appName, () => App);
// Metro can reload JavaScript before a newly-added native pod has been built.
// Avoid crashing that stale binary; the Music UI reports the rebuild requirement.
if (NativeModules.TrackPlayerModule) {
  const TrackPlayer = require('react-native-track-player').default;
  const playbackService = require('./src/music/playbackService').default;
  TrackPlayer.registerPlaybackService(() => playbackService);
}

notifee.onBackgroundEvent(async ({ type, detail }) => {
  if (type === EventType.PRESS) {
    await notificationService.handleNotificationPress(detail.notification?.data);
  }
  if (type === EventType.DELIVERED) {
    await notificationService.scheduleNextDailyReminder();
  }
});
