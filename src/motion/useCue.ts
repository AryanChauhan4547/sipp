import { useAudioPlayer } from 'expo-audio';
import { useCallback } from 'react';
import { useHydrationStore } from '../store/hydrationStore';

const sounds = {
  select: require('../../assets/select.wav'),
  open: require('../../assets/open.wav'),
  dial: require('../../assets/dial.wav'),
  tab: require('../../assets/tab.wav'),
  pip: require('../../assets/pip.wav'),
  pot: require('../../assets/pot.wav'),
  water: require('../../assets/drop.wav'),
};
async function playEffect(player: ReturnType<typeof useAudioPlayer>) {
  if (!useHydrationStore.getState().soundEnabled) return;
  // Slight level changes keep repeated taps from sounding mechanical.
  player.volume = 0.87 + Math.random() * 0.13;
  await player.seekTo(0);
  if (useHydrationStore.getState().soundEnabled) player.play();
}

export function useCue(name: keyof typeof sounds) {
  const player = useAudioPlayer(sounds[name]);
  return useCallback(() => {
    void playEffect(player).catch(() => {});
  }, [player]);
}
