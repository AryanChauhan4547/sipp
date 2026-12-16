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
export function useCue(name: keyof typeof sounds) {
  const player = useAudioPlayer(sounds[name]);
  return useCallback(() => {
    if (!useHydrationStore.getState().soundEnabled) return;
    void player
      .seekTo(0)
      .then(() => player.play())
      .catch(() => {});
  }, [player]);
}
