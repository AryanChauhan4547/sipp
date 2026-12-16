import { Linking, Platform } from 'react-native';
import { openSupportUpi, payApps } from '../src/services/supportUpi';
const mockOpen = jest.fn();
jest.mock('expo', () => ({
  requireNativeModule: () => ({ openPayment: mockOpen }),
}));
jest.mock('react-native', () => ({
  Platform: { OS: 'android' },
  Linking: { openURL: jest.fn(), canOpenURL: jest.fn() },
}));
beforeEach(() => {
  jest.resetAllMocks();
  Platform.OS = 'android';
});
test.each(payApps)('targets $name without a default resolver', async (app) => {
  mockOpen.mockReturnValue(true);
  await openSupportUpi(app);
  expect(mockOpen).toHaveBeenCalledWith(
    app.package,
    expect.stringMatching(
      /^pa=chauhanaryan815-2%40oksbi&pn=Aryan%20Chauhan&cu=INR$/,
    ),
  );
  expect(Linking.openURL).not.toHaveBeenCalled();
});
test('only the three approved Android identifiers are used', () => {
  expect(payApps.map((a) => a.package)).toEqual([
    'com.google.android.apps.nbu.paisa.user',
    'com.phonepe.app',
    'net.one97.paytm',
  ]);
});
test('unavailable app never falls back to the default UPI handler', async () => {
  await expect(openSupportUpi(payApps[1])).rejects.toThrow();
  Platform.OS = 'ios';
  jest.mocked(Linking.canOpenURL).mockResolvedValue(false);
  await expect(openSupportUpi(payApps[0])).rejects.toThrow();
  expect(Linking.openURL).not.toHaveBeenCalled();
});
test.each(payApps)('iOS asks only $name', async (app) => {
  Platform.OS = 'ios';
  jest.mocked(Linking.canOpenURL).mockResolvedValue(true);
  await openSupportUpi(app);
  expect(Linking.openURL).toHaveBeenCalledWith(
    expect.stringContaining(app.scheme + '?pa='),
  );
});
