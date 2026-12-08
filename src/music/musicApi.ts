import AsyncStorage from '@react-native-async-storage/async-storage';
import api from '../services/api';
import type { MusicCollection, MusicHome, MusicPlaylist, MusicTrack, SearchResults } from './types';

const HOME_CACHE_KEY = 'music.home.v1';
const TRACK_CACHE_KEY = 'music.tracks.v1';
const FAVORITES_KEY = 'music.favorites.v1';
const HISTORY_KEY = 'music.history.v1';
const PLAYLISTS_KEY = 'music.playlists.v1';
const RECENT_SEARCHES_KEY = 'music.searches.v1';
const CATALOG_TTL_MS = 14 * 24 * 60 * 60 * 1000;
const CATALOG_UPDATED_KEY = 'music.tracks.updatedAt.v1';
let catalogSnapshot: MusicTrack[] | null = null;
let catalogUpdatedAt = 0;
let catalogRequest: Promise<MusicTrack[]> | null = null;

const listFrom = (value: unknown): unknown[] => {
  if (Array.isArray(value)) return value;
  if (!value || typeof value !== 'object') return [];
  const data = value as Record<string, unknown>;
  for (const key of ['data', 'items', 'results', 'tracks', 'songs', 'collections', 'folders']) {
    if (Array.isArray(data[key])) return data[key] as unknown[];
  }
  if (data.data && typeof data.data === 'object') return listFrom(data.data);
  return [];
};

const firstString = (raw: Record<string, unknown>, keys: string[], fallback = '') => {
  for (const key of keys) {
    const value = raw[key];
    if (typeof value === 'string' && value.trim()) return value;
  }
  return fallback;
};

const numberFrom = (value: unknown): number | undefined => {
  const number = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(number) && number >= 0 ? number : undefined;
};

const numberedAlbum = /^No\.\s*\d+$/i;
const parentFolder = (path: string) => {
  const parts = path.split('/').filter(Boolean);
  return parts.length >= 3 ? parts[parts.length - 2] : undefined;
};

export const collectionDisplayTitle = (track: Pick<MusicTrack, 'collectionTitle' | 'album' | 'collectionId'>) => {
  const title = track.collectionTitle ?? track.album ?? 'Songs';
  const parent = parentFolder(track.collectionId ?? '');
  return numberedAlbum.test(title) && parent ? `${parent} · ${title}` : title;
};

export const orderAlbumTracks = (tracks: MusicTrack[]): MusicTrack[] => {
  const songNumber = (track: MusicTrack) => track.trackNumber ?? (() => {
    const match = track.title.match(/^\s*(\d{1,4})(?:[.)_\s-]+)(?=\S)/);
    return match ? Number(match[1]) : undefined;
  })();
  if (!tracks.some((track) => songNumber(track) !== undefined)) return tracks;
  return tracks.map((track, index) => ({ track, index, number: songNumber(track) }))
    .sort((a, b) => (a.number ?? Infinity) - (b.number ?? Infinity) || a.index - b.index)
    .map(({ track }) => track);
};

export const toMusicTrack = (value: unknown): MusicTrack | null => {
  if (!value || typeof value !== 'object') return null;
  const raw = value as Record<string, unknown>;
  const url = firstString(raw, ['streamUrl', 'stream_url', 'audioUrl', 'audio_url', 'url', 'fileUrl', 'file_url']);
  const id = firstString(raw, ['id', '_id', 'fileId', 'file_id', 'path', 'url']);
  if (!id || !url) return null;
  return {
    id,
    url,
    title: firstString(raw, ['title', 'name', 'fileName', 'file_name'], 'Untitled song'),
    artist: (() => {
      const artist = firstString(raw, ['artist', 'artistName', 'artist_name', 'author'], 'Mezmur SDA');
      return numberedAlbum.test(artist) ? parentFolder(firstString(raw, ['collectionPath', 'collection_path', 'filePath', 'file_path'])) ?? artist : artist;
    })(),
    album: firstString(raw, ['album', 'albumTitle', 'collectionTitle', 'collection_title', 'collectionName', 'collection_name']) || undefined,
    artwork: firstString(raw, ['artwork', 'artworkUrl', 'artwork_url', 'coverUrl', 'cover_url', 'thumbnailUrl', 'thumbnail_url']) || undefined,
    duration: numberFrom(raw.duration ?? raw.durationSeconds ?? raw.duration_seconds),
    trackNumber: numberFrom(raw.trackNumber ?? raw.track_number ?? raw.trackNo ?? raw.track_no ?? raw.songNumber ?? raw.song_number ?? raw.number ?? raw.order),
    collectionId: firstString(raw, ['collectionId', 'collection_id', 'albumId', 'album_id', 'collectionPath', 'collection_path']) || undefined,
    collectionTitle: firstString(raw, ['collectionTitle', 'collection_title', 'collectionName', 'collection_name', 'album']) || undefined,
    folderId: firstString(raw, ['folderId', 'folder_id', 'parentId', 'parent_id']) || undefined,
    mimeType: firstString(raw, ['mimeType', 'mime_type', 'contentType', 'content_type', 'mime']) || undefined,
    downloadable: raw.downloadable !== false && raw.allowDownload !== false,
  };
};

export const toCollection = (value: unknown): MusicCollection | null => {
  if (!value || typeof value !== 'object') return null;
  const raw = value as Record<string, unknown>;
  const id = firstString(raw, ['id', '_id', 'folderId', 'folder_id', 'path', 'slug']);
  if (!id) return null;
  const tracks = listFrom(raw.tracks).map(toMusicTrack).filter((item): item is MusicTrack => Boolean(item));
  return {
    id,
    title: firstString(raw, ['title', 'name', 'folderName', 'folder_name'], 'Music collection'),
    subtitle: firstString(raw, ['subtitle', 'artist', 'description']) || undefined,
    artwork: firstString(raw, ['artwork', 'artworkUrl', 'artwork_url', 'coverUrl', 'cover_url', 'thumbnailUrl']) || undefined,
    trackCount: numberFrom(raw.trackCount ?? raw.track_count) ?? (tracks.length || undefined),
    duration: numberFrom(raw.duration ?? raw.durationSeconds ?? raw.duration_seconds),
    type: (firstString(raw, ['type']) as MusicCollection['type']) || 'folder',
    parentId: firstString(raw, ['parentId', 'parent_id']) || undefined,
    tracks: tracks.length ? tracks : undefined,
  };
};

const readArray = async <T>(key: string): Promise<T[]> => {
  try {
    const raw = await AsyncStorage.getItem(key);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
};

const collectionFromTracks = (id: string, tracks: MusicTrack[]): MusicCollection => ({
  id,
  title: tracks[0] ? collectionDisplayTitle(tracks[0]) : 'Music collection',
  subtitle: tracks[0]?.artist,
  artwork: tracks.find((track) => track.artwork)?.artwork,
  trackCount: tracks.length,
  type: 'folder',
  tracks,
});

const homeFromTracks = (tracks: MusicTrack[]): MusicHome => {
  const collections = new Map<string, MusicTrack[]>();
  tracks.forEach((track) => {
    const id = track.collectionId ?? track.collectionTitle;
    if (id) collections.set(id, [...(collections.get(id) ?? []), track]);
  });
  const folders = Array.from(collections.entries()).map(([id, songs]) => collectionFromTracks(id, orderAlbumTracks(songs))).sort((a, b) => a.title.localeCompare(b.title, undefined, { numeric: true, sensitivity: 'base' }));
  return {
    allTracks: tracks,
    featured: folders.slice(0, 10),
    recentlyAdded: tracks.slice(0, 16),
    popular: [],
    folders,
    recommended: folders.slice(0, 10),
  };
};

const filterTracks = (tracks: MusicTrack[], params: { collectionId?: string; folderId?: string; query?: string }) => {
  const collectionId = params.collectionId ?? params.folderId;
  const collectionTracks = collectionId ? tracks.filter((track) => track.collectionId === collectionId || track.collectionTitle === collectionId) : tracks;
  const query = params.query?.trim().toLocaleLowerCase();
  return query ? collectionTracks.filter((track) => `${track.title} ${track.artist} ${track.collectionTitle ?? ''}`.toLocaleLowerCase().includes(query)) : collectionTracks;
};

export const musicApi = {
  getCachedTracks: async () => catalogSnapshot ?? readArray<MusicTrack>(TRACK_CACHE_KEY),
  async getCachedHome(): Promise<MusicHome> {
    return homeFromTracks(await this.getCachedTracks());
  },
  async getHome(refresh = false, strict = false): Promise<MusicHome> {
    try {
      // The deployed shared API exposes the ImageKit catalog at /music/tracks.
      // Derive discovery sections from it instead of calling undocumented routes.
      const tracks = await this.getTracks({ refresh, strict });
      const home = homeFromTracks(tracks);
      await AsyncStorage.setItem(HOME_CACHE_KEY, JSON.stringify(home));
      return home;
    } catch (error) {
      if (strict) throw error;
      const cached = await AsyncStorage.getItem(HOME_CACHE_KEY);
      return cached ? { allTracks: [], ...JSON.parse(cached) } : { allTracks: [], featured: [], recentlyAdded: [], popular: [], folders: [], recommended: [] };
    }
  },

  async getTracks(params: { collectionId?: string; folderId?: string; query?: string; refresh?: boolean; strict?: boolean } = {}): Promise<MusicTrack[]> {
    try {
      if (!params.refresh && !catalogSnapshot) {
        const [cached, updated] = await Promise.all([readArray<MusicTrack>(TRACK_CACHE_KEY), AsyncStorage.getItem(CATALOG_UPDATED_KEY)]);
        if (cached.length) {
          catalogSnapshot = cached;
          // Existing installations receive a full interval before their next refresh.
          catalogUpdatedAt = Number(updated) || Date.now();
          if (!updated) await AsyncStorage.setItem(CATALOG_UPDATED_KEY, String(catalogUpdatedAt));
        }
      }
      if (!params.refresh && catalogSnapshot && Date.now() - catalogUpdatedAt < CATALOG_TTL_MS) {
        return filterTracks(catalogSnapshot, params);
      }
      if (!catalogRequest) {
        catalogRequest = (async () => {
          const tracks: MusicTrack[] = [];
          const seen = new Set<string>();
          let page = 1;
          const limit = 100;
          while (page <= 100) {
            const response = await api.get('/music/tracks', { params: { page, limit }, timeout: 60000 });
            const batch = listFrom(response.data).map(toMusicTrack).filter((item): item is MusicTrack => Boolean(item));
            for (const track of batch) {
              if (!seen.has(track.id)) {
                seen.add(track.id);
                tracks.push(track);
              }
            }
            const payload = response.data as { hasMore?: boolean; total?: number };
            if (!batch.length || payload.hasMore === false || (typeof payload.total === 'number' && tracks.length >= payload.total) || (payload.hasMore == null && batch.length < limit)) break;
            page += 1;
          }
          await AsyncStorage.setItem(TRACK_CACHE_KEY, JSON.stringify(tracks));
          catalogSnapshot = tracks;
          catalogUpdatedAt = Date.now();
          await AsyncStorage.setItem(CATALOG_UPDATED_KEY, String(catalogUpdatedAt));
          return tracks;
        })().finally(() => { catalogRequest = null; });
      }
      return filterTracks(await catalogRequest, params);
    } catch (error) {
      if (params.strict) throw error;
      return filterTracks(catalogSnapshot ?? await readArray<MusicTrack>(TRACK_CACHE_KEY), params);
    }
  },

  async getCollection(collectionId: string): Promise<MusicCollection | null> {
    const tracks = await this.getTracks({ collectionId });
    return tracks.length ? collectionFromTracks(collectionId, tracks) : null;
  },

  async search(query: string): Promise<SearchResults> {
    if (!query.trim()) return { tracks: [], collections: [], artists: [] };
    const all = await this.getTracks();
    const normalized = query.toLocaleLowerCase();
    const tracks = all.filter((track) => /^\d+$/.test(normalized)
      ? (track.trackNumber ?? Number(track.title.match(/^\s*(\d+)(?=[\s._)-]|$)/)?.[1])) === Number(normalized)
      : `${track.title} ${track.artist} ${track.album ?? ''} ${track.collectionTitle ?? ''}`.toLocaleLowerCase().includes(normalized));
    const collections = Array.from(new Map(tracks.filter((track) => track.collectionId).map((track) => [track.collectionId!, collectionFromTracks(track.collectionId!, tracks.filter((item) => item.collectionId === track.collectionId))])).values());
    const artists = Array.from(new Set(tracks.map((track) => track.artist))).map((name) => ({ id: name, name, artwork: tracks.find((track) => track.artist === name)?.artwork, trackCount: tracks.filter((track) => track.artist === name).length }));
    return { tracks, collections, artists };
  },

  getFavorites: () => readArray<string>(FAVORITES_KEY),
  async toggleFavorite(trackId: string) {
    const favorites = await readArray<string>(FAVORITES_KEY);
    const next = favorites.includes(trackId) ? favorites.filter((id) => id !== trackId) : [trackId, ...favorites];
    await AsyncStorage.setItem(FAVORITES_KEY, JSON.stringify(next));
    return next;
  },

  getHistory: () => readArray<MusicTrack>(HISTORY_KEY),
  clearHistory: () => AsyncStorage.removeItem(HISTORY_KEY),
  async recordHistory(track: MusicTrack) {
    const history = await readArray<MusicTrack>(HISTORY_KEY);
    const next = [track, ...history.filter((item) => item.id !== track.id)].slice(0, 30);
    await AsyncStorage.setItem(HISTORY_KEY, JSON.stringify(next));
    return next;
  },

  getPlaylists: () => readArray<MusicPlaylist>(PLAYLISTS_KEY),
  async savePlaylist(playlist: MusicPlaylist) {
    const playlists = await readArray<MusicPlaylist>(PLAYLISTS_KEY);
    const next = [playlist, ...playlists.filter((item) => item.id !== playlist.id)];
    await AsyncStorage.setItem(PLAYLISTS_KEY, JSON.stringify(next));
    return next;
  },
  async deletePlaylist(id: string) {
    const next = (await readArray<MusicPlaylist>(PLAYLISTS_KEY)).filter((item) => item.id !== id);
    await AsyncStorage.setItem(PLAYLISTS_KEY, JSON.stringify(next));
    return next;
  },

  getRecentSearches: () => readArray<string>(RECENT_SEARCHES_KEY),
  async addRecentSearch(query: string) {
    const current = await readArray<string>(RECENT_SEARCHES_KEY);
    const next = [query, ...current.filter((item) => item.toLocaleLowerCase() !== query.toLocaleLowerCase())].slice(0, 8);
    await AsyncStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(next));
    return next;
  },
};
