const mockStore = new Map<string, string>();
jest.mock('@react-native-async-storage/async-storage', () => ({ __esModule: true, default: {
  getItem: jest.fn(async (key: string) => mockStore.get(key) ?? null),
  setItem: jest.fn(async (key: string, value: string) => { mockStore.set(key, value); }),
} }));
jest.mock('../src/services/api', () => ({ __esModule: true, default: { get: jest.fn() } }));

const load = () => {
  const { musicApi } = require('../src/music/musicApi');
  const api = require('../src/services/api').default;
  api.get.mockResolvedValue({ data: { items: [{ id: 'new', url: 'https://example.com/new.mp3', title: 'New' }], hasMore: false } });
  return { musicApi, api };
};
beforeEach(() => {
  jest.resetModules();
  mockStore.clear();
  mockStore.set('music.tracks.v1', JSON.stringify([{ id: 'saved', url: 'https://example.com/saved.mp3', title: 'Saved' }]));
});

it('keeps the saved list across restarts until two weeks have passed', async () => {
  mockStore.set('music.tracks.updatedAt.v1', String(Date.now() - 13 * 86400000));
  const { musicApi, api } = load();
  expect((await musicApi.getHome()).allTracks[0].id).toBe('saved');
  expect((await musicApi.getHome()).allTracks[0].id).toBe('saved');
  expect(api.get).not.toHaveBeenCalled();
});

it('refreshes an expired list and persists the successful refresh time', async () => {
  mockStore.set('music.tracks.updatedAt.v1', String(Date.now() - 15 * 86400000));
  const { musicApi, api } = load();
  expect((await musicApi.getHome()).allTracks[0].id).toBe('new');
  await musicApi.getHome();
  expect(api.get).toHaveBeenCalledTimes(1);
  expect(Number(mockStore.get('music.tracks.updatedAt.v1'))).toBeGreaterThan(Date.now() - 10000);
});

it('allows an explicit manual refresh before the interval expires', async () => {
  mockStore.set('music.tracks.updatedAt.v1', String(Date.now()));
  const { musicApi, api } = load();
  expect((await musicApi.getHome(true)).allTracks[0].id).toBe('new');
  expect(api.get).toHaveBeenCalledTimes(1);
});
