import { Platform, type View } from 'react-native';
import { File, Paths } from 'expo-file-system';
import { shareAsync, isAvailableAsync } from 'expo-sharing';
import { captureRef, releaseCapture } from 'react-native-view-shot';
import { useHydrationStore } from '../store/hydrationStore';
import { caffeine } from '../store/smart';
export async function send(card?: React.ElementRef<typeof View>) {
  const csv = [
    'loggedAt,drinkType,rawMl,effectiveMl,caffeineMg',
    ...useHydrationStore
      .getState()
      .logs.map((l) =>
        [
          l.loggedAt,
          l.drinkType,
          l.amountMl,
          l.hydrationMl,
          caffeine(l).toFixed(1),
        ].join(','),
      ),
  ].join('\r\n');
  if (Platform.OS === 'web') {
    const a = document.createElement('a');
    a.href = card
      ? await captureRef(card, { format: 'png', result: 'data-uri' })
      : URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
    a.download = card ? 'Sipp.png' : 'Sipp.csv';
    a.click();
    if (!card) URL.revokeObjectURL(a.href);
    return;
  }
  if (!(await isAvailableAsync())) throw Error('Sharing is unavailable');
  if (card) {
    const uri = await captureRef(card, { format: 'png', quality: 1 });
    try {
      await shareAsync(uri, { mimeType: 'image/png' });
    } finally {
      releaseCapture(uri);
    }
  } else {
    const file = new File(Paths.cache, 'Sipp.csv');
    file.create({ overwrite: true });
    try {
      file.write(csv);
      await shareAsync(file.uri, { mimeType: 'text/csv' });
    } finally {
      if (file.exists) file.delete();
    }
  }
}
