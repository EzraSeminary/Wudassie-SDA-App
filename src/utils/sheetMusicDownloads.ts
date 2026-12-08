import { savePngImage } from './hymnImageExporter';

const imageExtension = (mimeOrPath: string) => {
  const lower = mimeOrPath.toLowerCase().split('?')[0];
  if (lower.includes('image/jpeg') || /\.jpe?g$/.test(lower)) return 'jpg';
  if (lower.includes('image/webp') || /\.webp$/.test(lower)) return 'webp';
  if (lower.includes('image/gif') || /\.gif$/.test(lower)) return 'gif';
  if (lower.includes('image/png') || /\.png$/.test(lower)) return 'png';
  return undefined;
};

const extensionFromBase64 = (base64: string) => {
  if (base64.startsWith('/9j/')) return 'jpg';
  if (base64.startsWith('UklGR')) return 'webp';
  if (base64.startsWith('R0lGOD')) return 'gif';
  if (base64.startsWith('iVBOR')) return 'png';
  throw new Error('This sheet music image format cannot be saved.');
};

const safeTitle = (title?: string) => (title || 'sheet-music')
  .replace(/[^a-zA-Z0-9\u1200-\u137F]+/g, '-')
  .replace(/^-+|-+$/g, '')
  .slice(0, 50) || 'sheet-music';

export const saveSheetMusicPages = async (images: string[], title?: string, onProgress?: (saved: number) => void) => {
  const RNFS = require('react-native-fs');
  const prefix = `mezmur-${safeTitle(title)}-${Date.now()}`;
  for (let index = 0; index < images.length; index += 1) {
    const uri = images[index];
    let base64: string;
    let extension: string | undefined;
    let tempPath: string | undefined;
    try {
      if (uri.startsWith('data:')) {
        const [, mime, encoded] = uri.match(/^data:([^;]+);base64,(.+)$/s) ?? [];
        if (!encoded) throw new Error('Invalid sheet music image.');
        base64 = encoded;
        extension = imageExtension(mime);
      } else if (uri.startsWith('file://')) {
        base64 = await RNFS.readFile(uri.replace(/^file:\/\//, ''), 'base64');
        extension = imageExtension(uri);
      } else {
        tempPath = `${RNFS.CachesDirectoryPath}/sheet-music-${Date.now()}-${index}`;
        const response = await RNFS.downloadFile({ fromUrl: uri, toFile: tempPath }).promise;
        if (response.statusCode < 200 || response.statusCode >= 300) throw new Error('Could not download a sheet music page.');
        base64 = await RNFS.readFile(tempPath, 'base64');
        const contentType = Object.entries(response.headers ?? {}).find(([key]) => key.toLowerCase() === 'content-type')?.[1];
        extension = imageExtension(String(contentType ?? '')) ?? imageExtension(uri);
      }
      extension = extension ?? extensionFromBase64(base64);
      await savePngImage(base64, `${prefix}-page-${index + 1}.${extension}`);
      onProgress?.(index + 1);
    } finally {
      if (tempPath) await RNFS.unlink(tempPath).catch(() => undefined);
    }
  }
};
