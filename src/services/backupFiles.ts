import { Platform } from 'react-native';
import { File, Paths } from 'expo-file-system';
import { getDocumentAsync } from 'expo-document-picker';
import { shareAsync, isAvailableAsync } from 'expo-sharing';
import { useHydrationStore } from '../store/hydrationStore';
import {
  MAX_BACKUP_BYTES,
  makeBackup,
  parseBackup,
} from '../utils/hydrationBackup';

export class BackupTooLarge extends Error {}
function checkSize(bytes: number) {
  if (bytes > MAX_BACKUP_BYTES) throw new BackupTooLarge();
}

export async function exportBackup() {
  const { filename, json } = makeBackup(useHydrationStore.getState());
  if (Platform.OS === 'web') {
    const blob = new Blob([json], { type: 'application/json' });
    checkSize(blob.size);
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    try {
      a.click();
    } finally {
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    }
    return;
  }
  if (!(await isAvailableAsync())) throw new Error('Sharing unavailable');
  const file = new File(Paths.cache, filename);
  file.create({ overwrite: true });
  try {
    await file.write(json);
    checkSize(file.size);
    await shareAsync(file.uri, {
      mimeType: 'application/json',
      UTI: 'public.json',
      dialogTitle: 'Save Sipp backup',
    });
  } finally {
    if (file.exists) file.delete();
  }
}

export async function pickBackup() {
  const result = await getDocumentAsync({
    type:
      Platform.OS === 'web'
        ? '.json,application/json'
        : ['application/json', 'text/plain', 'application/octet-stream'],
    multiple: false,
    copyToCacheDirectory: true,
    base64: false,
  });
  if (result.canceled || !result.assets.length) return null;
  const asset = result.assets[0];
  if (Platform.OS === 'web') {
    try {
      if (!asset.file) throw new Error('Missing file');
      checkSize(asset.file.size);
      return parseBackup(await asset.file.text());
    } finally {
      URL.revokeObjectURL(asset.uri);
    }
  }
  const copy = new File(asset.uri);
  try {
    checkSize(Math.max(asset.size ?? 0, copy.size));
    return parseBackup(await copy.text());
  } finally {
    // Delete only the picker's disposable copy, never the selected original.
    const cache = Paths.cache.uri.replace(/\/$/, '') + '/';
    if (copy.uri.startsWith(cache) && copy.exists) copy.delete();
  }
}
