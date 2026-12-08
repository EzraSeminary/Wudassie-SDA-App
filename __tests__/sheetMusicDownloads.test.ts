import { saveSheetMusicPages } from '../src/utils/sheetMusicDownloads';
import { savePngImage } from '../src/utils/hymnImageExporter';

jest.mock('../src/utils/hymnImageExporter', () => ({ savePngImage: jest.fn().mockResolvedValue('saved') }));
jest.mock('react-native-fs', () => ({
  CachesDirectoryPath: '/cache',
  downloadFile: jest.fn(() => ({ promise: Promise.resolve({ statusCode: 200, headers: { 'Content-Type': 'image/jpeg' } }) })),
  readFile: jest.fn().mockResolvedValue('/9j/AAAA'),
  unlink: jest.fn().mockResolvedValue(undefined),
}));

it('saves every sheet music page with its image format and reports progress', async () => {
  const progress: number[] = [];
  await saveSheetMusicPages(
    ['data:image/png;base64,iVBORAAAA', 'https://example.com/page-2.jpg'],
    'My song',
    (saved) => progress.push(saved),
  );

  expect(progress).toEqual([1, 2]);
  expect(savePngImage).toHaveBeenCalledTimes(2);
  expect((savePngImage as jest.Mock).mock.calls[0][1]).toMatch(/mezmur-My-song-\d+-page-1\.png$/);
  expect((savePngImage as jest.Mock).mock.calls[1][1]).toMatch(/mezmur-My-song-\d+-page-2\.jpg$/);
});
