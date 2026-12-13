import {
  exportBackup,
  pickBackup,
  BackupTooLarge,
} from '../src/services/backupFiles';
import { getDocumentAsync } from 'expo-document-picker';
import { shareAsync } from 'expo-sharing';
import { MAX_BACKUP_BYTES } from '../src/utils/hydrationBackup';
import { useHydrationStore } from '../src/store/hydrationStore';

const mockWrite = jest.fn(),
  mockRemove = jest.fn(),
  mockRead = jest.fn();
jest.mock('react-native', () => ({ Platform: { OS: 'android' } }));
jest.mock('react-native-mmkv', () => ({
  createMMKV: () => ({
    getString: jest.fn(),
    set: jest.fn(),
    remove: jest.fn(),
  }),
}));
jest.mock('expo-sharing', () => ({
  shareAsync: jest.fn(),
  isAvailableAsync: async () => true,
}));
jest.mock('expo-document-picker', () => ({ getDocumentAsync: jest.fn() }));
jest.mock('expo-file-system', () => ({
  Paths: { cache: { uri: 'file:///cache/' } },
  File: class {
    uri: string;
    exists = true;
    size = 123;
    constructor(path: string | { uri: string }, name?: string) {
      this.uri = typeof path === 'string' ? path : path.uri + name;
    }
    create() {}
    write = mockWrite;
    delete = mockRemove;
    text = mockRead;
  },
}));
beforeEach(() => {
  jest.clearAllMocks();
});

test('waits for a complete file before sharing and removes it even on failure', async () => {
  const failure = new Error('No destination');
  jest.mocked(shareAsync).mockRejectedValueOnce(failure);
  await expect(exportBackup()).rejects.toBe(failure);
  expect(shareAsync).toHaveBeenCalledWith(
    expect.stringMatching(
      /^file:\/\/\/cache\/sipp-backup-\d{4}-\d\d-\d\d\.json$/,
    ),
    expect.objectContaining({ mimeType: 'application/json' }),
  );
  expect(JSON.parse(mockWrite.mock.calls[0][0])).toMatchObject({
    format: 'sipp-hydration',
    version: 1,
  });
  expect(mockRemove).toHaveBeenCalledTimes(1);
  mockWrite.mockRejectedValueOnce(new Error('Full'));
  await expect(exportBackup()).rejects.toThrow('Full');
  expect(shareAsync).toHaveBeenCalledTimes(1);
  expect(mockRemove).toHaveBeenCalledTimes(2);
});

test('cancel and rejected files do not alter the store or delete the source', async () => {
  const before = useHydrationStore.getState();
  const picker = jest.mocked(getDocumentAsync);
  picker.mockResolvedValueOnce({ canceled: true, assets: null });
  expect(await pickBackup()).toBeNull();
  const asset = {
    name: 'file.json',
    uri: 'file:///cache/picker/file.json',
    lastModified: 1,
  };
  picker.mockResolvedValueOnce({
    canceled: false,
    assets: [{ ...asset, size: MAX_BACKUP_BYTES + 1 }],
  });
  await expect(pickBackup()).rejects.toBeInstanceOf(BackupTooLarge);
  expect(mockRead).not.toHaveBeenCalled();
  expect(mockRemove).toHaveBeenCalledTimes(1);
  picker.mockResolvedValueOnce({
    canceled: false,
    assets: [{ ...asset, uri: 'file:///documents/file.json' }],
  });
  mockRead.mockResolvedValueOnce('bad json');
  await expect(pickBackup()).rejects.toThrow();
  expect(mockRemove).toHaveBeenCalledTimes(1);
  expect(useHydrationStore.getState()).toBe(before);
});
