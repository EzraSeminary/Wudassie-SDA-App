import api from '../src/services/api';
import { collectionDisplayTitle, musicApi, orderAlbumTracks, toMusicTrack } from '../src/music/musicApi';

jest.mock('../src/services/api', () => ({ __esModule: true, default: { get: jest.fn() } }));
jest.mock('@react-native-async-storage/async-storage', () => ({ __esModule: true, default: { getItem: jest.fn(), setItem: jest.fn().mockResolvedValue(undefined) } }));

it('loads every catalog page and shares the result with filtered views', async () => {
  const get = api.get as jest.Mock;
  get.mockImplementation(async (_path, options) => {
    const page = options.params.page;
    const start = (page - 1) * 100;
    const count = Math.min(100, 241 - start);
    return { data: { items: Array.from({ length: count }, (_, offset) => {
      const number = start + offset;
      return { id: `song-${number}`, url: `https://example.com/${number}.mp3`, title: `Song ${number}`, artist: number % 2 ? 'Singer B' : 'Singer A', collectionId: 'album' };
    }), page, total: 241, hasMore: page < 3 } };
  });

  const all = await musicApi.getTracks();
  expect(all).toHaveLength(241);
  expect(all[240].id).toBe('song-240');
  expect(get).toHaveBeenCalledTimes(3);
  expect(get.mock.calls.map((call) => call[1].params.page)).toEqual([1, 2, 3]);

  const singer = await musicApi.getTracks({ query: 'Singer B' });
  expect(singer).toHaveLength(120);
  expect(get).toHaveBeenCalledTimes(3);
});

it('shows the parent folder before numbered albums and uses it as the singer', () => {
  const track = toMusicTrack({
    id: 'song', url: 'https://example.com/song.mp3', title: 'Song', artist: 'No. 2',
    collectionPath: '/SDA Songs/Aris Nagel/No. 2', collectionName: 'No. 2',
  });
  expect(track?.artist).toBe('Aris Nagel');
  expect(collectionDisplayTitle(track!)).toBe('Aris Nagel · No. 2');
  expect(collectionDisplayTitle({ collectionId: '/SDA Songs/Filweha', collectionTitle: 'Filweha' })).toBe('Filweha');
});

it('refreshes the catalog and exposes albums added after the cached snapshot', async () => {
  const get = api.get as jest.Mock;
  get.mockClear();
  get.mockResolvedValueOnce({ data: { items: [{ id: 'old', url: 'https://example.com/old.mp3', title: 'Old', artist: 'Singer', collectionId: 'old-album' }], hasMore: false } });
  get.mockResolvedValueOnce({ data: { items: [
    { id: 'old', url: 'https://example.com/old.mp3', title: 'Old', artist: 'Singer', collectionId: 'old-album' },
    { id: 'new', url: 'https://example.com/new.mp3', title: 'New', artist: 'Singer', collectionId: 'new-album' },
  ], hasMore: false } });
  await musicApi.getHome(true);
  const updated = await musicApi.getHome(true, true);
  expect(updated.folders.map((folder) => folder.id)).toEqual(['old-album', 'new-album']);
  expect(get).toHaveBeenCalledTimes(2);
});

it('reports a failed forced refresh to the Settings update action', async () => {
  const get = api.get as jest.Mock;
  get.mockReset();
  get.mockRejectedValueOnce(new Error('Network unavailable'));
  await expect(musicApi.getHome(true, true)).rejects.toThrow('Network unavailable');
});

it('orders numbered album songs and preserves fetched order when numbers are absent', () => {
  const tracks = [
    { id: 'third', title: '3. Third', trackNumber: 3 },
    { id: 'first', title: 'First', trackNumber: 1 },
    { id: 'second', title: '2 - Second' },
  ] as any[];
  expect(orderAlbumTracks(tracks).map((track) => track.id)).toEqual(['first', 'second', 'third']);
  const unnumbered = [{ id: 'b', title: 'B' }, { id: 'a', title: 'A' }] as any[];
  expect(orderAlbumTracks(unnumbered)).toBe(unnumbered);
  expect(toMusicTrack({ id: 'numbered', url: 'https://example.com/song.mp3', title: 'Song', track_number: 7 })?.trackNumber).toBe(7);
});

it('sorts album cards numerically and sorts their songs by track number', async () => {
  (api.get as jest.Mock).mockResolvedValueOnce({ data: { items: [
    { id: 'ten', url: 'https://example.com/ten.mp3', title: '02 Last', collectionId: 'album-10', collectionTitle: 'No. 10' },
    { id: 'two-b', url: 'https://example.com/b.mp3', title: '02 Second', collectionId: 'album-2', collectionTitle: 'No. 2' },
    { id: 'two-a', url: 'https://example.com/a.mp3', title: '01 First', collectionId: 'album-2', collectionTitle: 'No. 2' },
  ], hasMore: false } });
  const home = await musicApi.getHome(true, true);
  expect(home.folders.map((item) => item.title)).toEqual(['No. 2', 'No. 10']);
  expect(home.folders[0].tracks?.map((item) => item.id)).toEqual(['two-a', 'two-b']);
  const calls = (api.get as jest.Mock).mock.calls.length;
  expect((await musicApi.getCachedHome()).allTracks).toHaveLength(3);
  expect((api.get as jest.Mock).mock.calls).toHaveLength(calls);
});

it('matches numeric music searches by exact song number, including leading zeroes', async () => {
  (api.get as jest.Mock).mockResolvedValueOnce({ data: { items: [
    { id: 'one', url: 'https://example.com/1.mp3', title: 'Song', trackNumber: 1 },
    { id: 'eleven', url: 'https://example.com/11.mp3', title: '11 Song' },
    { id: 'prefix', url: 'https://example.com/2.mp3', title: '02. Song' },
  ], hasMore: false } });
  await musicApi.getHome(true, true);
  expect((await musicApi.search('01')).tracks.map((track) => track.id)).toEqual(['one']);
  expect((await musicApi.search('2')).tracks.map((track) => track.id)).toEqual(['prefix']);
});
