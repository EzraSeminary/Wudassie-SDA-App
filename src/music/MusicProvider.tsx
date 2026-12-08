import { AppState } from 'react-native';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { musicDownloads } from './downloads';
import { musicApi } from './musicApi';
import { musicPlayer } from './player';
import type { DownloadRecord, MusicPlaylist, MusicTrack, RepeatSetting } from './types';

type PlayerContextValue = {
  ready: boolean;
  currentTrack?: MusicTrack;
  queue: MusicTrack[];
  activeIndex?: number;
  isPlaying: boolean;
  buffering: boolean;
  position: number;
  duration: number;
  repeat: RepeatSetting;
  rate: number;
  error?: string;
  favoriteIds: string[];
  history: MusicTrack[];
  playlists: MusicPlaylist[];
  downloads: DownloadRecord[];
  downloadStates: Record<string, { status: 'queued' | 'downloading'; progress: number }>;
  isPlayerOpen: boolean;
  openPlayer: () => void;
  closePlayer: () => void;
  playTracks: (tracks: MusicTrack[], startIndex?: number, shuffle?: boolean) => Promise<void>;
  toggle: () => Promise<void>;
  dismissPlayer: () => Promise<void>;
  next: () => Promise<void>;
  previous: () => Promise<void>;
  seek: (seconds: number) => Promise<void>;
  setRepeat: (repeat: RepeatSetting) => Promise<void>;
  cycleRepeat: () => Promise<void>;
  setRate: (rate: number) => Promise<void>;
  addNext: (track: MusicTrack) => Promise<void>;
  addToQueue: (track: MusicTrack) => Promise<void>;
  removeFromQueue: (index: number) => Promise<void>;
  moveQueueItem: (from: number, to: number) => Promise<void>;
  shuffleQueue: () => Promise<void>;
  toggleFavorite: (trackId: string) => Promise<void>;
  download: (track: MusicTrack, onProgress?: (progress: number) => void) => Promise<void>;
  downloadAlbum: (tracks: MusicTrack[]) => void;
  cancelDownload: (trackId: string) => void;
  cancelAlbumDownload: (tracks: MusicTrack[]) => void;
  removeDownload: (trackId: string) => Promise<void>;
  clearDownloads: () => Promise<void>;
  clearHistory: () => Promise<void>;
  createPlaylist: (title: string, trackIds?: string[]) => Promise<void>;
  deletePlaylist: (id: string) => Promise<void>;
  updatePlaylist: (playlist: MusicPlaylist) => Promise<void>;
};

const MusicContext = createContext<PlayerContextValue | undefined>(undefined);

type DownloadJob = { track: MusicTrack; onProgress?: (progress: number) => void; resolve: () => void; reject: (error: Error) => void; cancelNative?: () => void; cancelled: boolean; promise: Promise<void> };

export const MusicProvider = ({ children }: { children: React.ReactNode }) => {
  const [ready, setReady] = useState(false);
  const [currentTrack, setCurrentTrack] = useState<MusicTrack>();
  const [queue, setQueue] = useState<MusicTrack[]>([]);
  const [activeIndex, setActiveIndex] = useState<number>();
  const [isPlaying, setIsPlaying] = useState(false);
  const playingRef = useRef(false);
  const seekRequest = useRef(0);
  const pendingSeek = useRef<{ target: number; until: number } | null>(null);
  const toggleRequest = useRef(0);
  const pendingToggleRef = useRef<boolean | null>(null);
  const [buffering, setBuffering] = useState(false);
  const [position, setPosition] = useState(0);
  const [duration, setDuration] = useState(0);
  const [repeat, setRepeatState] = useState<RepeatSetting>('off');
  const [rate, setRateState] = useState(1);
  const [error, setError] = useState<string>();
  const [favoriteIds, setFavoriteIds] = useState<string[]>([]);
  const [history, setHistory] = useState<MusicTrack[]>([]);
  const [playlists, setPlaylists] = useState<MusicPlaylist[]>([]);
  const [downloads, setDownloads] = useState<DownloadRecord[]>([]);
  const [downloadStates, setDownloadStates] = useState<PlayerContextValue['downloadStates']>({});
  const downloadJobs = useRef(new Map<string, DownloadJob>());
  const downloadQueue = useRef<DownloadJob[]>([]);
  const downloadWorker = useRef(false);
  const [isPlayerOpen, setPlayerOpen] = useState(false);

  const syncQueue = useCallback(async () => {
    const [nextQueue, nextIndex] = await Promise.all([musicPlayer.getQueue(), musicPlayer.getActiveIndex()]);
    setQueue(nextQueue);
    setActiveIndex(nextIndex);
  }, []);

  useEffect(() => {
    let mounted = true;
    let initializing = false;
    let initialized = false;
    const initialize = async () => {
      if (!mounted || initializing || initialized) return;
      initializing = true;
      try {
        await musicPlayer.setup();
        const [active, currentQueue, index, progress, state, nextFavorites, nextHistory, nextPlaylists, nextDownloads] = await Promise.all([
          musicPlayer.getActive(), musicPlayer.getQueue(), musicPlayer.getActiveIndex(), musicPlayer.getProgress(), musicPlayer.getState(),
          musicApi.getFavorites(), musicApi.getHistory(), musicApi.getPlaylists(), musicDownloads.getAll(),
        ]);
        if (!mounted) return;
        setCurrentTrack(active);
        setQueue(currentQueue);
        setActiveIndex(index);
        setPosition(progress.position);
        setDuration(progress.duration);
        playingRef.current = state.state === 'playing' || state.state === 'buffering' || state.state === 'loading';
        setIsPlaying(playingRef.current);
        setBuffering(state.state === 'buffering' || state.state === 'loading');
        setFavoriteIds(nextFavorites);
        setHistory(nextHistory);
        setPlaylists(nextPlaylists);
        setDownloads(nextDownloads);
        initialized = true;
        setError(undefined);
        setReady(true);
      } catch (setupError: any) {
        if (mounted) setError('Audio player could not start. Please restart the app and try again.');
      } finally { initializing = false; }
    };
    initialize();
    const subscription = AppState.addEventListener('change', (state) => { if (state === 'active') initialize(); });
    return () => { mounted = false; subscription.remove(); };
  }, []);

  useEffect(() => {
    if (!ready) return undefined;
    const subscriptions = [
      musicPlayer.subscribe('playback-state', (event) => {
        if (event.state === 'buffering' || event.state === 'loading') {
          if (pendingToggleRef.current !== false) {
            setBuffering(true);
          }
          return;
        }
        if (event.state === 'playing' || event.state === 'paused' || event.state === 'stopped' || event.state === 'none' || event.state === 'ready') {
          const playing = event.state === 'playing';
          if (pendingToggleRef.current === null || pendingToggleRef.current === playing) {
            pendingToggleRef.current = null;
            playingRef.current = playing;
            setIsPlaying(playing);
            setBuffering(false);
          }
        }
      }),
      musicPlayer.subscribe('playback-progress-updated', (event) => {
        const pending = pendingSeek.current;
        if (pending && Date.now() < pending.until && Math.abs(event.position - pending.target) > 2) return;
        pendingSeek.current = null;
        setPosition(event.position);
        setDuration(event.duration);
      }),
      musicPlayer.subscribe('playback-active-track-changed', (event) => {
        setCurrentTrack(event.track as MusicTrack | undefined);
        setActiveIndex(event.index);
        pendingSeek.current = null;
        setPosition(0);
        if (event.track) {
          musicApi.recordHistory(event.track as MusicTrack).then(setHistory).catch(() => undefined);
        }
      }),
      musicPlayer.subscribe('playback-error', (event) => {
        pendingToggleRef.current = null;
        playingRef.current = false;
        setIsPlaying(false);
        setBuffering(false);
        setError(event.message || 'This song could not be played.');
      }),
      musicPlayer.subscribe('playback-queue-ended', () => { pendingToggleRef.current = null; playingRef.current = false; setIsPlaying(false); setBuffering(false); }),
    ];
    return () => subscriptions.forEach((subscription) => subscription.remove());
  }, [ready]);

  const localTrack = useCallback(async (track: MusicTrack): Promise<MusicTrack> => {
    const local = downloads.find((item) => item.trackId === track.id);
    return local ? { ...track, url: `file://${local.localUrl}` } : track;
  }, [downloads]);

  const playTracks = useCallback(async (tracks: MusicTrack[], startIndex = 0, shuffle = false) => {
    if (!tracks.length) return;
    setError(undefined);
    pendingToggleRef.current = true;
    playingRef.current = true;
    setIsPlaying(true);
    setBuffering(true);
    try {
      const playable = await Promise.all(tracks.map(localTrack));
      const nextQueue = await musicPlayer.playTracks(playable, startIndex, shuffle);
      setQueue(nextQueue);
      setActiveIndex(shuffle ? 0 : Math.max(0, Math.min(startIndex, nextQueue.length - 1)));
    } catch (error) {
      pendingToggleRef.current = null;
      playingRef.current = false;
      setIsPlaying(false);
      setBuffering(false);
      throw error;
    }
  }, [localTrack]);

  const toggle = useCallback(async () => {
    const request = ++toggleRequest.current;
    const nextPlaying = !playingRef.current;
    pendingToggleRef.current = nextPlaying;
    playingRef.current = nextPlaying;
    setIsPlaying(nextPlaying);
    setBuffering(nextPlaying);
    try {
      if (nextPlaying) await musicPlayer.play();
      else await musicPlayer.pause();
    } catch (error) {
      if (request !== toggleRequest.current) return;
      pendingToggleRef.current = null;
      playingRef.current = !nextPlaying;
      setIsPlaying(!nextPlaying);
      setBuffering(false);
      throw error;
    }
  }, []);

  const dismissPlayer = useCallback(async () => {
    await musicPlayer.stop();
    pendingToggleRef.current = null;
    playingRef.current = false;
    setCurrentTrack(undefined);
    setQueue([]);
    setActiveIndex(undefined);
    setIsPlaying(false);
    setBuffering(false);
    setPosition(0);
    setDuration(0);
    setError(undefined);
    setPlayerOpen(false);
  }, []);

  const next = useCallback(async () => {
    try { await musicPlayer.next(); } catch { setError('You are at the end of the queue.'); }
  }, []);
  const previous = useCallback(async () => {
    try {
      if (position > 4) await musicPlayer.seek(0);
      else await musicPlayer.previous();
    } catch { await musicPlayer.seek(0); }
  }, [position]);
  const seek = useCallback(async (seconds: number) => {
    const request = ++seekRequest.current;
    const target = Math.max(0, seconds);
    const previousPosition = position;
    pendingSeek.current = { target, until: Date.now() + 10000 };
    setPosition(target);
    setBuffering(true);
    try {
      await musicPlayer.seek(target);
      const state = await musicPlayer.getState();
      if (request !== seekRequest.current) return;
      setBuffering(state.state === 'loading' || state.state === 'buffering');
    } catch (seekError) {
      if (request === seekRequest.current) {
        pendingSeek.current = null;
        setPosition(previousPosition);
        setBuffering(false);
      }
      throw seekError;
    }
  }, [position]);
  const setRepeat = useCallback(async (nextRepeat: RepeatSetting) => {
    await musicPlayer.setRepeat(nextRepeat);
    setRepeatState(nextRepeat);
  }, []);
  const cycleRepeat = useCallback(async () => {
    await setRepeat(repeat === 'off' ? 'queue' : repeat === 'queue' ? 'track' : 'off');
  }, [repeat, setRepeat]);
  const changeRate = useCallback(async (nextRate: number) => {
    await musicPlayer.setRate(nextRate);
    setRateState(nextRate);
  }, []);
  const addNext = useCallback(async (track: MusicTrack) => { await musicPlayer.addNext(await localTrack(track)); await syncQueue(); }, [localTrack, syncQueue]);
  const addToQueue = useCallback(async (track: MusicTrack) => { await musicPlayer.addToQueue(await localTrack(track)); await syncQueue(); }, [localTrack, syncQueue]);
  const removeFromQueue = useCallback(async (index: number) => { await musicPlayer.remove(index); await syncQueue(); }, [syncQueue]);
  const moveQueueItem = useCallback(async (from: number, to: number) => {
    if (from === to || from < 0 || to < 0 || from >= queue.length || to >= queue.length) return;
    const next = [...queue];
    next.splice(to, 0, next.splice(from, 1)[0]);
    setQueue(next);
    if (activeIndex !== undefined) setActiveIndex(next.indexOf(queue[activeIndex]));
    try { await musicPlayer.move(from, to); } finally { await syncQueue(); }
  }, [activeIndex, queue, syncQueue]);
  const shuffleQueue = useCallback(async () => {
    if (!queue.length) return;
    // Native moves retain the playing track, its position and pause state.
    const next = [...queue];
    const current = typeof activeIndex === 'number' ? queue[activeIndex] : undefined;
    const rest = next.filter((item) => item !== current);
    for (let index = rest.length - 1; index > 0; index -= 1) {
      const random = Math.floor(Math.random() * (index + 1));
      [rest[index], rest[random]] = [rest[random], rest[index]];
    }
    const desired = current ? [current, ...rest] : rest;
    for (let to = 0; to < desired.length; to += 1) {
      const from = next.indexOf(desired[to]);
      if (from !== to) {
        await musicPlayer.move(from, to);
        next.splice(to, 0, next.splice(from, 1)[0]);
      }
    }
    await syncQueue();
  }, [activeIndex, queue, syncQueue]);
  const toggleFavorite = useCallback(async (trackId: string) => setFavoriteIds(await musicApi.toggleFavorite(trackId)), []);
  const processDownloads = useCallback(async () => {
    if (downloadWorker.current) return;
    downloadWorker.current = true;
    try {
      while (downloadQueue.current.length) {
        const job = downloadQueue.current.shift()!;
        if (job.cancelled) continue;
        const id = job.track.id;
        setDownloadStates((current) => ({ ...current, [id]: { status: 'downloading', progress: 0 } }));
        try {
          const record = await musicDownloads.download(job.track, (progress) => {
            if (job.cancelled) return;
            setDownloadStates((current) => ({ ...current, [id]: { status: 'downloading', progress } }));
            job.onProgress?.(progress);
          }, (cancel) => { job.cancelNative = cancel; if (job.cancelled) cancel(); });
          if (job.cancelled) throw new Error('Download cancelled');
          setDownloads((current) => [record, ...current.filter((item) => item.trackId !== id)]);
          job.resolve();
        } catch (error) { job.reject(error instanceof Error ? error : new Error(String(error))); }
        finally {
          if (downloadJobs.current.get(id) === job) {
            downloadJobs.current.delete(id);
            setDownloadStates((current) => { const next = { ...current }; delete next[id]; return next; });
          }
        }
      }
    } finally { downloadWorker.current = false; }
  }, []);
  const download = useCallback((track: MusicTrack, onProgress?: (progress: number) => void): Promise<void> => {
    if (downloads.some((item) => item.trackId === track.id)) return Promise.resolve();
    const existing = downloadJobs.current.get(track.id);
    if (existing) return existing.promise;
    let resolve!: () => void;
    let reject!: (error: Error) => void;
    const promise = new Promise<void>((done, fail) => { resolve = done; reject = fail; });
    const job: DownloadJob = { track, onProgress, resolve, reject, cancelled: false, promise };
    downloadJobs.current.set(track.id, job);
    downloadQueue.current.push(job);
    setDownloadStates((current) => ({ ...current, [track.id]: { status: 'queued', progress: 0 } }));
    processDownloads();
    return promise;
  }, [downloads, processDownloads]);
  const cancelDownload = useCallback((trackId: string) => {
    const job = downloadJobs.current.get(trackId);
    if (!job || job.cancelled) return;
    job.cancelled = true;
    downloadJobs.current.delete(trackId);
    if (job.cancelNative) job.cancelNative();
    else { downloadQueue.current = downloadQueue.current.filter((item) => item !== job); job.reject(new Error('Download cancelled')); }
    setDownloadStates((current) => { const next = { ...current }; delete next[trackId]; return next; });
  }, []);
  const downloadAlbum = useCallback((tracks: MusicTrack[]) => {
    tracks.filter((track) => track.downloadable !== false).forEach((track) => { download(track).catch(() => undefined); });
  }, [download]);
  const cancelAlbumDownload = useCallback((tracks: MusicTrack[]) => { tracks.forEach((track) => cancelDownload(track.id)); }, [cancelDownload]);
  const removeDownload = useCallback(async (trackId: string) => { await musicDownloads.remove(trackId); setDownloads((current) => current.filter((item) => item.trackId !== trackId)); }, []);
  const clearDownloads = useCallback(async () => { await musicDownloads.clear(); setDownloads([]); }, []);
  const clearHistory = useCallback(async () => { await musicApi.clearHistory(); setHistory([]); }, []);
  const createPlaylist = useCallback(async (title: string, trackIds: string[] = []) => {
    const playlist: MusicPlaylist = { id: `local-${Date.now()}`, title: title.trim(), trackIds, updatedAt: new Date().toISOString() };
    setPlaylists(await musicApi.savePlaylist(playlist));
  }, []);
  const updatePlaylist = useCallback(async (playlist: MusicPlaylist) => setPlaylists(await musicApi.savePlaylist({ ...playlist, updatedAt: new Date().toISOString() })), []);
  const deletePlaylist = useCallback(async (id: string) => setPlaylists(await musicApi.deletePlaylist(id)), []);

  const value = useMemo<PlayerContextValue>(() => ({
    ready, currentTrack, queue, activeIndex, isPlaying, buffering, position, duration, repeat, rate, error, favoriteIds, history, playlists, downloads, downloadStates,
    isPlayerOpen, openPlayer: () => setPlayerOpen(true), closePlayer: () => setPlayerOpen(false),
    playTracks, toggle, dismissPlayer, next, previous, seek, setRepeat, cycleRepeat, setRate: changeRate, addNext, addToQueue, removeFromQueue, moveQueueItem, shuffleQueue,
    toggleFavorite, download, downloadAlbum, cancelDownload, cancelAlbumDownload, removeDownload, clearDownloads, clearHistory, createPlaylist, deletePlaylist, updatePlaylist,
  }), [activeIndex, addNext, addToQueue, buffering, cancelAlbumDownload, cancelDownload, changeRate, clearDownloads, clearHistory, createPlaylist, currentTrack, deletePlaylist, dismissPlayer, download, downloadAlbum, downloads, downloadStates, duration, error, favoriteIds, history, isPlayerOpen, isPlaying, cycleRepeat, moveQueueItem, next, playTracks, playlists, position, previous, queue, rate, ready, removeDownload, removeFromQueue, repeat, seek, setRepeat, shuffleQueue, toggle, toggleFavorite, updatePlaylist]);

  return <MusicContext.Provider value={value}>{children}</MusicContext.Provider>;
};

export const useMusic = () => {
  const context = useContext(MusicContext);
  if (!context) throw new Error('useMusic must be used inside MusicProvider');
  return context;
};
