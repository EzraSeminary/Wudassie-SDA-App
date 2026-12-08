import AsyncStorage from '@react-native-async-storage/async-storage';
import { NativeModules } from 'react-native';
import type { DownloadRecord, MusicTrack } from './types';

const DOWNLOADS_KEY = 'music.downloads.v1';
const safeName = (value: string) => value.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 90);

const records = async (): Promise<DownloadRecord[]> => {
  try {
    const value = await AsyncStorage.getItem(DOWNLOADS_KEY);
    return value ? JSON.parse(value) : [];
  } catch {
    return [];
  }
};

const persist = (items: DownloadRecord[]) => AsyncStorage.setItem(DOWNLOADS_KEY, JSON.stringify(items));

const fileSystem = () => {
  if (!NativeModules.RNFSManager) throw new Error('Native download storage is not linked. Rebuild the app after installing pods.');
  return require('react-native-fs');
};

export const musicDownloads = {
  getAll: records,
  async getForTrack(trackId: string) {
    const RNFS = fileSystem();
    const record = (await records()).find((item) => item.trackId === trackId);
    return record && await RNFS.exists(record.localUrl) ? record : undefined;
  },
  async download(track: MusicTrack, onProgress?: (progress: number) => void, registerCancel?: (cancel: () => void) => void) {
    const RNFS = fileSystem();
    if (!track.downloadable) throw new Error('Downloads are not permitted for this song.');
    const existing = await this.getForTrack(track.id);
    if (existing) return existing;
    const musicDirectory = `${RNFS.DocumentDirectoryPath}/music`;
    await RNFS.mkdir(musicDirectory);
    const extension = track.mimeType?.includes('mpeg') ? 'mp3' : track.url.split('?')[0].split('.').pop() || 'audio';
    const target = `${musicDirectory}/${safeName(track.id)}.${safeName(extension)}`;
    const result = RNFS.downloadFile({
      fromUrl: track.url,
      toFile: target,
      headers: track.headers,
      background: true,
      discretionary: true,
      progressDivider: 4,
      progress: ({ bytesWritten, contentLength }: { bytesWritten: number; contentLength: number }) => onProgress?.(contentLength > 0 ? bytesWritten / contentLength : 0),
    });
    let cancelled = false;
    let didPersist = false;
    registerCancel?.(() => { cancelled = true; try { RNFS.stopDownload(result.jobId); } catch { /* The completion path still discards the file. */ } });
    try {
      const response = await result.promise;
      if (cancelled) throw new Error('Download cancelled');
      if (response.statusCode < 200 || response.statusCode >= 300 || !(await RNFS.exists(target))) {
        throw new Error('The download could not be completed.');
      }
      const stat = await RNFS.stat(target);
      if (cancelled) throw new Error('Download cancelled');
      const record: DownloadRecord = { trackId: track.id, track, localUrl: target, bytes: Number(stat.size) || 0, downloadedAt: new Date().toISOString() };
      await persist([record, ...(await records()).filter((item) => item.trackId !== track.id)]);
      didPersist = true;
      if (cancelled) throw new Error('Download cancelled');
      return record;
    } catch (error) {
      if (didPersist && cancelled) await persist((await records()).filter((item) => item.trackId !== track.id));
      await RNFS.unlink(target).catch(() => undefined);
      throw error;
    }
  },
  async remove(trackId: string) {
    const RNFS = fileSystem();
    const current = await records();
    const record = current.find((item) => item.trackId === trackId);
    if (record && await RNFS.exists(record.localUrl)) await RNFS.unlink(record.localUrl);
    await persist(current.filter((item) => item.trackId !== trackId));
  },
  async clear() {
    const RNFS = fileSystem();
    const current = await records();
    await Promise.all(current.map((item) => RNFS.unlink(item.localUrl).catch(() => undefined)));
    await persist([]);
  },
};
