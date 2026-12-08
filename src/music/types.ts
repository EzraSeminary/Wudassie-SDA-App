export type RepeatSetting = 'off' | 'track' | 'queue';

export type MusicTrack = {
  id: string;
  title: string;
  artist: string;
  album?: string;
  artwork?: string;
  url: string;
  duration?: number;
  trackNumber?: number;
  collectionId?: string;
  collectionTitle?: string;
  folderId?: string;
  mimeType?: string;
  downloadable?: boolean;
  headers?: Record<string, string>;
};

export type MusicCollection = {
  id: string;
  title: string;
  subtitle?: string;
  artwork?: string;
  trackCount?: number;
  duration?: number;
  type?: 'album' | 'folder' | 'playlist' | 'featured';
  parentId?: string;
  tracks?: MusicTrack[];
};

export type MusicHome = {
  allTracks: MusicTrack[];
  featured: MusicCollection[];
  recentlyAdded: MusicTrack[];
  popular: MusicTrack[];
  folders: MusicCollection[];
  recommended: MusicCollection[];
};

export type SearchResults = {
  tracks: MusicTrack[];
  collections: MusicCollection[];
  artists: Array<{ id: string; name: string; artwork?: string; trackCount?: number }>;
};

export type DownloadRecord = {
  trackId: string;
  track?: MusicTrack;
  localUrl: string;
  bytes: number;
  downloadedAt: string;
};

export type MusicPlaylist = {
  id: string;
  title: string;
  trackIds: string[];
  updatedAt: string;
  pendingSync?: boolean;
};
