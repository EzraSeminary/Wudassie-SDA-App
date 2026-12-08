import { embeddedVideoNavigation } from '../src/utils/embeddedVideoNavigation';
it.each([
  ['https://lonelycpp.github.io/react-native-youtube-iframe/iframe_v2.html?data=x', 'allow'],
  ['https://www.youtube.com/embed/abc123', 'allow'],
  ['https://www.youtube-nocookie.com/embed/abc123', 'allow'],
  ['about:blank', 'allow'],
  ['https://www.youtube.com/watch?v=abc123', 'play'],
  ['https://youtu.be/abc123', 'play'],
  ['intent://www.youtube.com/watch?v=abc123#Intent;scheme=https;end', 'play'],
  ['vnd.youtube:abc123', 'play'],
  ['youtube://watch?v=abc123', 'play'],
  ['https://example.com/', 'block'],
  ['https://youtube.com.example.com/watch?v=abc123', 'block'],
  ['javascript:alert(1)', 'block'],
])('keeps %s inside the app (%s)', (url, expected) => {
  expect(embeddedVideoNavigation(url)).toBe(expected);
});
