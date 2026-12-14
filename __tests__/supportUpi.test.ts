import { ActionSheetIOS, Linking, Platform } from 'react-native';
import { openSupportUpi } from '../src/services/supportUpi';

jest.mock('react-native', () => ({
  Platform: { OS: 'android' },
  Linking: { openURL: jest.fn(), canOpenURL: jest.fn() },
  ActionSheetIOS: { showActionSheetWithOptions: jest.fn() },
}));

beforeEach(() => {
  jest.resetAllMocks();
  Platform.OS = 'android';
});

test('Android delegates the amount-free link to the system', async () => {
  await openSupportUpi();
  expect(Linking.canOpenURL).not.toHaveBeenCalled();
  expect(Linking.openURL).toHaveBeenCalledWith(
    'upi://pay?pa=chauhanaryan815-2%40oksbi&pn=Aryan%20Chauhan&cu=INR',
  );
});

test('a missing handler lets the sheet show its copy fallback', async () => {
  jest.mocked(Linking.openURL).mockRejectedValueOnce(Error('Unavailable'));
  await expect(openSupportUpi()).rejects.toThrow('Unavailable');
});

test('iOS only offers installed apps and cancellation opens nothing', async () => {
  Platform.OS = 'ios';
  jest
    .mocked(Linking.canOpenURL)
    .mockImplementation(async (url) => !url.startsWith('phonepe:'));
  jest
    .mocked(ActionSheetIOS.showActionSheetWithOptions)
    .mockImplementation((options, select) => {
      expect(options.options).toEqual(['Google Pay', 'Paytm', 'Cancel']);
      select(2);
    });
  await openSupportUpi();
  expect(Linking.openURL).not.toHaveBeenCalled();
});

test('iOS opens the sole supported app directly', async () => {
  Platform.OS = 'ios';
  jest
    .mocked(Linking.canOpenURL)
    .mockImplementation(async (url) => url.startsWith('phonepe:'));
  await openSupportUpi();
  expect(Linking.openURL).toHaveBeenCalledWith(
    expect.stringMatching(/^phonepe:\/\/pay\?pa=/),
  );
});
