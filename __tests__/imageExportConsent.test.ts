import { Alert, NativeModules, PermissionsAndroid, Platform } from 'react-native';
import { prepareImageExport, savePngImage, showImageExportSuccess } from '../src/utils/hymnImageExporter';
jest.mock('react-native', () => ({
  Alert: { alert: jest.fn() }, Platform: { OS: 'android', Version: 28 },
  NativeModules: { HymnImageExporter: { saveImage: jest.fn().mockResolvedValue('saved'), saveImages: jest.fn(), shareImage: jest.fn() } },
  PermissionsAndroid: { PERMISSIONS: { WRITE_EXTERNAL_STORAGE: 'storage' }, RESULTS: { GRANTED: 'granted' }, check: jest.fn(), request: jest.fn() },
}));
beforeEach(() => {
  jest.clearAllMocks();
  (Alert.alert as jest.Mock).mockReset();
  (Platform as any).OS = 'android'; (Platform as any).Version = 28;
  (PermissionsAndroid.check as jest.Mock).mockResolvedValue(false);
  (PermissionsAndroid.request as jest.Mock).mockResolvedValue('granted');
});
const choose = (index: number) => (Alert.alert as jest.Mock).mockImplementation((_title, _message, buttons) => buttons[index].onPress());
it('cancels without asking for system permission or writing a file', async () => {
  choose(0);
  const allowed = await prepareImageExport(3);
  expect(allowed).toBe(false);
  expect(PermissionsAndroid.request).not.toHaveBeenCalled();
  expect(NativeModules.HymnImageExporter.saveImage).not.toHaveBeenCalled();
});
it('confirms before requesting storage permission and saving', async () => {
  choose(1);
  expect(await prepareImageExport(1)).toBe(true);
  await savePngImage('data', 'image.png');
  const confirmation = (Alert.alert as jest.Mock).mock.invocationCallOrder[0];
  const permission = (PermissionsAndroid.request as jest.Mock).mock.invocationCallOrder[0];
  const write = NativeModules.HymnImageExporter.saveImage.mock.invocationCallOrder[0];
  expect(confirmation).toBeLessThan(permission);
  expect(permission).toBeLessThan(write);
});
it('does not export when the required system permission is denied', async () => {
  choose(1);
  (PermissionsAndroid.request as jest.Mock).mockResolvedValue('denied');
  await expect(prepareImageExport(2)).rejects.toThrow('Storage permission was denied');
  expect(NativeModules.HymnImageExporter.saveImage).not.toHaveBeenCalled();
});
it.each(['ios', 'android'])('asks for consent on %s without requesting unnecessary legacy permissions', async (os) => {
  (Platform as any).OS = os; (Platform as any).Version = 35;
  choose(1);
  expect(await prepareImageExport(2)).toBe(true);
  expect(Alert.alert).toHaveBeenCalledWith('Allow image export?', expect.stringContaining('2 images'), expect.any(Array), expect.any(Object));
  expect(PermissionsAndroid.request).not.toHaveBeenCalled();
});
it('shows an explicit completion message including the saved destination', () => {
  showImageExportSuccess(3);
  expect(Alert.alert).toHaveBeenCalledWith('Images exported', '3 images have been exported to Downloads/Mezmur.');
});
