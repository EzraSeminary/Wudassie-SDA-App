export type VideoNavigation = 'allow' | 'play' | 'block';

// Keep iframe resources inside the WebView and route watch/app links back to
// our existing player. Never hand these navigations to Android's URL launcher.
export function embeddedVideoNavigation(url: string): VideoNavigation {
  if (url === 'about:blank') return 'allow';
  if (/^(?:intent:|vnd\.youtube:|youtube:)/i.test(url)) return 'play';
  // RN 0.78's built-in URL object lacks hostname/pathname on Android.
  const match = url.match(/^https:\/\/([a-z0-9.-]+)(?::443)?(\/[^?#]*)?(?:[?#].*)?$/i);
  if (!match) return 'block';
  const host = match[1].toLowerCase();
  const path = match[2] ?? '/';
  if (host === 'lonelycpp.github.io' && path.startsWith('/react-native-youtube-iframe/')) return 'allow';
  if (['www.youtube.com', 'youtube.com', 'www.youtube-nocookie.com', 'youtube-nocookie.com'].includes(host)) {
    return path.startsWith('/embed/') ? 'allow' : 'play';
  }
  if (host === 'youtu.be') return 'play';
  if (host === 'consent.youtube.com' || host === 'consent.google.com') return 'allow';
  return 'block';
}
