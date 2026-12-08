import { NativeModules } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { musicDownloads } from '../src/music/downloads';

jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: { getItem: jest.fn().mockResolvedValue(null), setItem: jest.fn().mockResolvedValue(undefined) },
}));
jest.mock('react-native-fs', () => ({
  DocumentDirectoryPath: '/documents',
  exists: jest.fn().mockResolvedValue(false),
  mkdir: jest.fn().mockResolvedValue(undefined),
  downloadFile: jest.fn(),
  stopDownload: jest.fn(),
  unlink: jest.fn().mockResolvedValue(undefined),
}));

it('stops a song download and removes its partial file', async () => {
  NativeModules.RNFSManager = {};
  const RNFS = require('react-native-fs');
  let rejectDownload!: (error: Error) => void;
  RNFS.downloadFile.mockReturnValue({ jobId: 4, promise: new Promise((_resolve, reject) => { rejectDownload = reject; }) });
  RNFS.stopDownload.mockImplementation(() => rejectDownload(new Error('Download cancelled')));
  let cancel: (() => void) | undefined;
  const pending = musicDownloads.download(
    { id: 'song-1', title: 'Song', artist: 'Singer', url: 'https://example.com/song.mp3', downloadable: true },
    undefined,
    (stop) => { cancel = stop; },
  );
  await new Promise((resolve) => setImmediate(resolve));
  expect(cancel).toBeDefined();
  cancel!();
  await expect(pending).rejects.toThrow('Download cancelled');
  expect(RNFS.stopDownload).toHaveBeenCalledWith(4);
  expect(RNFS.unlink).toHaveBeenCalledWith('/documents/music/song-1.mp3');
  expect(AsyncStorage.setItem).not.toHaveBeenCalled();
});
