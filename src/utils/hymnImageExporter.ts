import { Alert, NativeModules, PermissionsAndroid, Platform } from 'react-native';

const LINKING_ERROR =
  'HymnImageExporter native module is not linked. Rebuild the app after adding the native module.';

type HymnImageExporterModule = {
  shareImage: (base64: string, fileName: string) => Promise<string>;
  saveImage: (base64: string, fileName: string) => Promise<string>;
  saveImages: (images: ImageExportItem[]) => Promise<string>;
};

export type ImageExportItem = {
  base64: string;
  fileName: string;
};

const nativeModule = NativeModules.HymnImageExporter as HymnImageExporterModule | undefined;

const getExporter = () => {
  if (!nativeModule) {
    throw new Error(LINKING_ERROR);
  }
  return nativeModule;
};

export const buildImageFileName = (songNumber: number, title: string, sectionLabel?: string) => {
  const safeTitle = title
    .replace(/[^a-zA-Z0-9\u1200-\u137F]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 42);
  const safeSection = sectionLabel
    ? `-${sectionLabel.replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-+|-+$/g, '')}`
    : '';
  return `mezmur-${songNumber}-${safeTitle || 'song'}${safeSection}-${Date.now()}.png`;
};

export const sharePngImage = async (base64: string, fileName: string) => {
  if (Platform.OS !== 'android' && Platform.OS !== 'ios') {
    throw new Error('Image sharing is only supported on Android and iOS.');
  }
  return getExporter().shareImage(base64, fileName);
};

export const savePngImage = async (base64: string, fileName: string) => {
  if (Platform.OS !== 'android' && Platform.OS !== 'ios') {
    throw new Error('Image saving is only supported on Android and iOS.');
  }
  await ensureDownloadPermission();
  return getExporter().saveImage(base64, fileName);
};

export const savePngImages = async (images: ImageExportItem[]) => {
  if (Platform.OS !== 'android' && Platform.OS !== 'ios') {
    throw new Error('Image saving is only supported on Android and iOS.');
  }
  await ensureDownloadPermission();
  return getExporter().saveImages(images);
};

export const imageExportLocation = () => Platform.OS === 'android' ? 'Downloads/Mezmur' : 'Files > Mezmur SDA > Mezmur';

export const prepareImageExport = async (count: number, sharing = false): Promise<boolean> => {
  if (count < 1) return false;
  const confirmed = await new Promise<boolean>((resolve) => {
    Alert.alert(
      sharing ? 'Share image?' : 'Allow image export?',
      sharing ? 'Create this image and open the sharing options?' : `Allow Mezmur SDA to save ${count} ${count === 1 ? 'image' : 'images'} to ${imageExportLocation()}?`,
      [{ text: 'Cancel', style: 'cancel', onPress: () => resolve(false) }, { text: sharing ? 'Share' : 'Allow export', onPress: () => resolve(true) }],
      { cancelable: true, onDismiss: () => resolve(false) },
    );
  });
  if (!confirmed) return false;
  if (!sharing) await ensureDownloadPermission();
  return true;
};

export const showImageExportSuccess = (count: number) => {
  Alert.alert('Images exported', `${count} ${count === 1 ? 'image has' : 'images have'} been exported to ${imageExportLocation()}.`);
};

const ensureDownloadPermission = async () => {
  if (Platform.OS !== 'android' || Platform.Version >= 29) {
    return;
  }

  if (await PermissionsAndroid.check(PermissionsAndroid.PERMISSIONS.WRITE_EXTERNAL_STORAGE)) return;

  const granted = await PermissionsAndroid.request(
    PermissionsAndroid.PERMISSIONS.WRITE_EXTERNAL_STORAGE,
    {
      title: 'Save hymn images',
      message: 'Mezmur SDA needs storage access to save hymn images to your Downloads folder.',
      buttonPositive: 'Allow',
      buttonNegative: 'Cancel',
    },
  );

  if (granted !== PermissionsAndroid.RESULTS.GRANTED) {
    throw new Error('Storage permission was denied.');
  }
};
